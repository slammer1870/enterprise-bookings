import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { originHostnamesForTenant } from '../../src/lib/tenantDbResolve'
import {
  betterAuthPluginOptions,
  getTrustedOrigins,
  getTrustedOriginsWithCustomDomains,
} from '../../src/lib/auth/options'

/**
 * Unit tests for auth trusted origins (Better Auth wildcard for subdomain multi-tenancy).
 * Mocks base URL via NEXT_PUBLIC_SERVER_URL and asserts wildcard pattern (e.g. https://*.atnd-me.com).
 */
describe('getTrustedOrigins', () => {
  const originalServerUrl = process.env.NEXT_PUBLIC_SERVER_URL
  const originalVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL

  afterEach(() => {
    process.env.NEXT_PUBLIC_SERVER_URL = originalServerUrl
    process.env.VERCEL_PROJECT_PRODUCTION_URL = originalVercel
  })

  describe('with NEXT_PUBLIC_SERVER_URL (production / Coolify)', () => {
    beforeEach(() => {
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://atnd-me.com'
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    })

    it('limits requestless Better Auth startup to configured origins', async () => {
      const provider = betterAuthPluginOptions.betterAuthOptions.trustedOrigins
      const previous = process.env.BETTER_AUTH_TRUSTED_ORIGINS_EXTRA
      process.env.BETTER_AUTH_TRUSTED_ORIGINS_EXTRA = 'studio.example.com'
      try {
        expect(await provider()).toEqual([
          'https://atnd-me.com',
          'https://*.atnd-me.com',
          'https://studio.example.com',
        ])
      } finally {
        if (previous == null) delete process.env.BETTER_AUTH_TRUSTED_ORIGINS_EXTRA
        else process.env.BETTER_AUTH_TRUSTED_ORIGINS_EXTRA = previous
      }
    })

    it('includes base URL and wildcard origin for subdomains', () => {
      const origins = getTrustedOrigins()
      expect(origins).toContain('https://atnd-me.com')
      expect(origins).toContain('https://*.atnd-me.com')
    })

    it('uses full hostname so wildcard is *.atnd-me.com not *.me.com', () => {
      const origins = getTrustedOrigins()
      const wildcard = origins.find((o) => o.startsWith('https://*.'))
      expect(wildcard).toBe('https://*.atnd-me.com')
      expect(origins).not.toContain('https://*.me.com')
    })
  })

  describe('without NEXT_PUBLIC_SERVER_URL (localhost fallback)', () => {
    beforeEach(() => {
      delete process.env.NEXT_PUBLIC_SERVER_URL
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    })

    it('includes localhost base and wildcard *.localhost', () => {
      const origins = getTrustedOrigins()
      expect(origins).toContain('http://localhost:3000')
      expect(origins).toContain('http://*.localhost:3000')
    })
  })
})

describe('getTrustedOriginsWithCustomDomains', () => {
  const originalServerUrl = process.env.NEXT_PUBLIC_SERVER_URL
  const originalVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL

  afterEach(() => {
    process.env.NEXT_PUBLIC_SERVER_URL = originalServerUrl
    process.env.VERCEL_PROJECT_PRODUCTION_URL = originalVercel
  })

  it('includes platform origins plus https:// for each custom domain', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://atnd-me.com'
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    const origins = getTrustedOriginsWithCustomDomains([
      'studio.example.com',
      'book.yoga.co',
    ])
    expect(origins).toContain('https://atnd-me.com')
    expect(origins).toContain('https://*.atnd-me.com')
    expect(origins).toContain('https://studio.example.com')
    expect(origins).toContain('https://book.yoga.co')
  })

  it('accepts fully-qualified http(s) origins in customDomains', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://atnd-me.com'
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    const origins = getTrustedOriginsWithCustomDomains([
      'http://new.brugrappling.ie',
      'https://new.brugrappling.ie',
    ])
    expect(origins).toContain('http://new.brugrappling.ie')
    expect(origins).toContain('https://new.brugrappling.ie')
  })

  it('trusts every hostname in a saved list and none when the list is missing or empty', () => {
    expect(
      originHostnamesForTenant({
        hostnames: ['www.example.com', 'example.com'],
      }),
    ).toEqual(['www.example.com', 'example.com'])

    expect(originHostnamesForTenant({ hostnames: null })).toEqual([])
    expect(originHostnamesForTenant({})).toEqual([])
    expect(originHostnamesForTenant({ hostnames: [] })).toEqual([])
  })

  it('returns only platform origins when customDomains is empty', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://atnd-me.com'
    const origins = getTrustedOriginsWithCustomDomains([])
    expect(origins).toEqual(getTrustedOrigins())
  })
})
