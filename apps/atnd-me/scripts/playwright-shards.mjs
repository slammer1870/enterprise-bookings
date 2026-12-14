import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appDir = fileURLToPath(new URL('../', import.meta.url))
const config = 'playwright.config.ts'
const fallbackSecondsPerTest = 6

// Keep all tests in a file together. Allocate the longest files first, with
// stable tie-breaking so every CI runner independently creates the same plan.
function balanceSpecs(suites, durations, shardCount) {
  const testCounts = new Map()
  function collect(suite) {
    for (const spec of suite.specs ?? []) {
      testCounts.set(spec.file, (testCounts.get(spec.file) ?? 0) + spec.tests.length)
    }
    for (const child of suite.suites ?? []) collect(child)
  }
  for (const suite of suites) collect(suite)

  const files = Array.from(testCounts, ([file, testCount]) => {
    const recorded = durations[file]
    const seconds = Number.isFinite(recorded) && recorded > 0
      ? recorded
      : Math.max(1, testCount) * fallbackSecondsPerTest
    return { file, testCount, seconds }
  })
  files.sort((a, b) => b.seconds - a.seconds || a.file.localeCompare(b.file, 'en'))

  const shards = Array.from({ length: shardCount }, () => ({ files: [], tests: 0, seconds: 0 }))
  for (const { file, testCount, seconds } of files) {
    const shard = shards.reduce((lightest, candidate) =>
      candidate.seconds < lightest.seconds ? candidate : lightest,
    )
    shard.files.push(file)
    shard.tests += testCount
    shard.seconds += seconds
  }
  return shards
}

function filePattern(file) {
  const escape = (part) => part.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&')
  const separator = '[/\\\\]'
  return '^' + file.split(/[/\\]/).map(escape).join(separator) + '$'
}

function discoverTests(baseArgs) {
  // The CLI can exit successfully with incomplete piped stdout. Have the
  // reporter finish writing a private file before we read the shard plan.
  const dir = mkdtempSync(join(tmpdir(), 'atnd-playwright-'))
  const report = join(dir, 'discovery.json')
  try {
    const list = spawnSync(process.execPath, [...baseArgs, '--list', '--reporter=json'], {
      cwd: appDir,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: report },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      maxBuffer: 16 * 1024 * 1024,
    })
    if (list.error) throw list.error
    if (list.status !== 0) throw new Error('Playwright test discovery failed:\n' + list.stdout)

    return JSON.parse(readFileSync(report, 'utf8'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function run(args, shardName) {
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(shardName)
  const index = Number(match?.[1])
  const shardCount = Number(match?.[2])
  if (!Number.isSafeInteger(index) || !Number.isSafeInteger(shardCount) || index > shardCount) {
    throw new Error('PLAYWRIGHT_SHARD must have the form index/total, with 1 <= index <= total')
  }

  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli')
  const baseArgs = [cli, 'test', '--config', config]
  const env = { ...process.env }
  if (shardCount > 1) {
    const { config: { rootDir }, suites } = discoverTests(baseArgs)
    // Per-file averages from three CI runs, updated when a slow wait is removed.
    const durations = JSON.parse(
      readFileSync(new URL('./playwright-shard-durations.json', import.meta.url), 'utf8'),
    )
    const shard = balanceSpecs(suites, durations, shardCount)[index - 1]
    if (!shard.files.length) throw new Error('No Playwright specs assigned to shard ' + shardName)
    console.log(
      'Playwright shard ' + shardName + ': ' + shard.tests + ' tests in ' + shard.files.length +
      ' files (estimated ' + Math.round(shard.seconds) + 's)',
    )
    env.PW_E2E_SHARD_FILES = JSON.stringify(
      shard.files.map((file) => filePattern(resolve(rootDir, file))),
    )
  }

  const result = spawnSync(process.execPath, [...baseArgs, ...args], {
    cwd: appDir,
    env,
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
}

run(process.argv.slice(2), process.env.PLAYWRIGHT_SHARD || '1/1')
