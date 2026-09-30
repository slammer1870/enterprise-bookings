import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { E2E_START_WEBHOOK_SECRET } from './tests/e2e/helpers/e2e-webhook-secret'

// Load the package's established test/development environment. Analytics preflight values
// are explicitly exported by scripts/analytics-preflight.sh; never load generic .env.local
// here because Playwright may run `payload migrate:fresh` against DATABASE_URI.
const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '.env') })

// payload-auth uses directory imports that Node ESM rejects; this import hook registers a resolver.
const payloadAuthRegister = path.resolve(__dirname, 'scripts/register-payload-auth-loader.mjs')
const nodeOptionsWithLoader = `--no-deprecation --import ${payloadAuthRegister}`

import { defineConfig, devices } from '@playwright/test'

// Ensure all Playwright workers inherit these env flags.
// Payload's drizzle adapter will attempt schema push in-process unless this is set,
// which can collide with the already-migrated test DB (e.g. enum type already exists).
process.env.PW_E2E_PROFILE ??= 'true'
// Skip expensive default tenant data creation (class options, pages, timeslots, etc.)
// during test setup to avoid timeouts.
process.env.PW_E2E_SKIP_DEFAULT_TENANT_DATA ??= 'true'
// Ensure Playwright workers use the same Stripe test-mode shortcuts as the web server.
process.env.ENABLE_TEST_WEBHOOKS ??= 'true'
process.env.ENABLE_TEST_MAGIC_LINKS ??= 'true'

// Use production build for e2e tests (faster, more stable, cacheable by Turbo)
const useProductionBuild = process.env.E2E_USE_PROD !== 'false'

// start:e2e verifies with E2E_START_WEBHOOK_SECRET. dotenv above loaded a
// developer STRIPE_CONNECT_WEBHOOK_SECRET that the server will reject.
if (useProductionBuild) {
  process.env.STRIPE_CONNECT_WEBHOOK_SECRET = E2E_START_WEBHOOK_SECRET
}

const truthyEnv = (v: string | undefined) =>
  ['1', 'true', 'yes'].includes((v ?? '').toLowerCase())

/** When set (e.g. CI after `payload migrate:fresh`), webServer only starts the app — no second migrate in the same shell. */
const skipWebserverMigrate = truthyEnv(process.env.PW_E2E_SKIP_WEBSERVER_MIGRATE)
const shardFiles = process.env.PW_E2E_SHARD_FILES

/**
 * Local dev: PW_E2E_FAST=1 tightens timeouts so failures surface sooner.
 * Combine with PW_E2E_BAIL=1 (or `pnpm test:e2e:fast`) to stop after the first failure.
 *
 * Failure threshold (Playwright `maxFailures`):
 * - PW_E2E_BAIL=1 → stop after 1 failure
 * - PW_E2E_MAX_FAILURES=N → stop after N failures (0 / "none" / "off" = unlimited)
 * - default local → 5 (avoid burning the full suite when something is clearly broken)
 * - CI default → unlimited unless PW_E2E_MAX_FAILURES is set
 */
const fastE2E = truthyEnv(process.env.PW_E2E_FAST)
const bailE2E = truthyEnv(process.env.PW_E2E_BAIL)
const DEFAULT_LOCAL_MAX_FAILURES = 5

function resolveWorkers(): number {
  const fromEnv = process.env.PW_E2E_WORKERS
  if (fromEnv !== undefined && fromEnv !== '') {
    const n = parseInt(fromEnv, 10)
    if (Number.isFinite(n) && n > 0) return n
  }
  // Default to a single worker for stability/memory usage.
  // Full-suite e2e is heavy (admin flows + Payload), and parallel workers can OOM during
  // production `next build` + Playwright execution.
  return 1
}

function resolveMaxFailures(): number | undefined {
  if (bailE2E) return 1

  const raw = (process.env.PW_E2E_MAX_FAILURES ?? '').trim().toLowerCase()
  if (raw === '0' || raw === 'none' || raw === 'off' || raw === 'unlimited') {
    return undefined
  }
  if (raw !== '') {
    const n = parseInt(raw, 10)
    if (Number.isFinite(n) && n > 0) return n
  }

  // CI runs the full suite by default; local/turbo stops after a handful of failures.
  if (process.env.CI) return undefined
  return DEFAULT_LOCAL_MAX_FAILURES
}

/** Defaults to 3000. Set E2E_PORT when that port is already taken by another app. */
const e2ePort = process.env.E2E_PORT?.trim() || '3000'
const e2eOrigin = `http://localhost:${e2ePort}`

const prodWebCommand = skipWebserverMigrate
  ? 'pnpm start:e2e'
  : 'pnpm run payload migrate:fresh --force-accept-warning && pnpm start:e2e'

const devWebCommand = skipWebserverMigrate
  ? 'pnpm dev:e2e'
  : 'pnpm run payload migrate:fresh --force-accept-warning && pnpm dev:e2e'

const sharedWebServerEnv = {
  PORT: e2ePort,
  // Host lookup calls the platform origin. Keep it on this server when E2E_PORT
  // is not the port in .env. The default port 3000 matches that file.
  NEXT_PUBLIC_SERVER_URL: e2eOrigin,
  NODE_OPTIONS: nodeOptionsWithLoader,
  ENABLE_TEST_MAGIC_LINKS: 'true',
  ENABLE_TEST_WEBHOOKS: 'true',
  PW_E2E_PROFILE: 'true',
  PW_E2E_SKIP_DEFAULT_TENANT_DATA: 'true',
  // Apex public-host rows in admin. TEST-NET addresses, not the SaaS anycast.
  CLOUDFLARE_APEX_PROXYING_A: '192.0.2.10',
  CLOUDFLARE_APEX_PROXYING_AAAA: '2001:db8::10',
  ...(process.env.DATABASE_URI && { DATABASE_URI: process.env.DATABASE_URI }),
  ...(process.env.PAYLOAD_SECRET && { PAYLOAD_SECRET: process.env.PAYLOAD_SECRET }),
}

export default defineConfig({
  testDir: './tests/e2e',
  ...(shardFiles && {
    testMatch: (JSON.parse(shardFiles) as string[]).map((pattern) => new RegExp(pattern)),
  }),
  forbidOnly: !!process.env.CI,
  retries: fastE2E ? 0 : process.env.CI ? 1 : 0,
  maxFailures: resolveMaxFailures(),
  // Override with PW_E2E_WORKERS=1 if multi-worker runs flake on shared DB state.
  workers: resolveWorkers(),
  timeout: fastE2E ? 35_000 : 60_000,
  // Console-first output (no HTML report).
  reporter: [['list']],
  expect: {
    timeout: fastE2E ? 8_000 : 15_000,
  },
  use: {
    baseURL: e2eOrigin,
    actionTimeout: fastE2E ? 10_000 : 30_000,
    navigationTimeout: fastE2E ? 20_000 : 60_000,
    trace: 'off',
    screenshot: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: useProductionBuild
    ? {
        // Production mode: reuse the existing build, then launch it.
        command: prodWebCommand,
        url: `${e2eOrigin}/admin`,
        // Building the standalone app can exceed 2 minutes on cold or uncached runs.
        timeout: 600000,
        reuseExistingServer: !process.env.CI,
        stdout: 'pipe',
        stderr: 'pipe',
        env: {
          ...sharedWebServerEnv,
          NODE_ENV: 'production',
        },
      }
    : {
        // Dev mode fallback: `next dev` with payload-auth loader (no build required, slower)
        command: devWebCommand,
        url: `${e2eOrigin}/admin`,
        // Admin route compilation can be slow on fresh builds / CI
        timeout: 600000,
        reuseExistingServer: !process.env.CI,
        stdout: 'pipe',
        stderr: 'pipe',
        env: {
          ...sharedWebServerEnv,
          NODE_ENV: 'development',
          CI: 'true',
        },
      },
})
