import { execFileSync } from 'node:child_process'

// Keep the existing per-package filters, including Turbo's dependency selection.
const packages = [
  'auth-plugin',
  'bookings-plugin',
  'bookings-next',
  'bookings-payments',
  'payments-plugin',
  'memberships',
  'integration-testing',
  'plugin-clearable-tenant',
  'shared-services',
]

const suffix = process.env.TURBO_FILTER_SUFFIX
const selected = suffix
  ? packages.filter((name) => {
      const filter = `@repo/${name}${suffix}`
      const plan = execFileSync('turbo', ['run', 'test', '--dry=json', `--filter=${filter}`], {
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      })
      // Only omit a job when Turbo explicitly reports an empty task list.
      const { tasks } = JSON.parse(plan)
      if (!Array.isArray(tasks)) throw new Error(`Invalid Turbo plan for ${filter}`)
      return tasks.length > 0
    })
  : packages

console.log(`packages=${JSON.stringify(selected)}`)
