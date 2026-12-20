import { createBetterAuthPluginOptions, createCustomExpiryMagicLinkSender } from '@repo/better-auth-config/server'
import { cimd } from '@better-auth/cimd'
import { fetchClientMetadataResource } from '@better-auth/cimd/node'
import { mcp } from '@better-auth/mcp'
import { customSession, jwt } from 'better-auth/plugins'
import { getMcpResourceUrl, MCP_OAUTH_SCOPES } from '@/lib/mcp/enabled'
import { buildSanitizedBetterAuthCustomSession, sanitizeTenantMemberships } from '@repo/shared-utils'
import { namedHostnameIsAllowed, originHostnamesForTenant } from '@/lib/tenantDbResolve'
import { getServerSideURL } from '@/utilities/getURL'
import { normalizeCustomDomain } from '@/utilities/validateCustomDomain'
import { registrationTenantDatabaseHooks } from '@/lib/auth/registration-tenant-database-hooks'
import { resolveTenantBasedBetterAuthFrom } from '@/lib/resend/resolveTenantEmailFrom'
import {
  resolveTenantForMagicLinkUrl,
  type TenantEmailFromContext,
} from '@/lib/email/resolveTenantForEmailUrl'

/**
 * Generate trusted origins for Better Auth, including wildcard patterns for tenant subdomains.
 * Exported for unit tests.
 */
export function getTrustedOrigins(): string[] {
  const baseURL = getServerSideURL()
  const url = new URL(baseURL)
  const isLocalhost = url.hostname.includes('localhost')
  const protocol = url.protocol
  const hostname = url.hostname
  const port = url.port ? `:${url.port}` : ''

  const origins: string[] = [baseURL] // Always include the base URL

  if (isLocalhost) {
    origins.push(`${protocol}//*.localhost${port}`)
  } else {
    // Use full hostname so *.atnd-me.com works (not *.me.com)
    origins.push(`${protocol}//*.${hostname}`)
  }

  return origins
}

/**
 * Platform origins plus https:// for each tenant custom domain.
 * Use when building trusted origins that include custom domains (e.g. from DB or env).
 */
export function getTrustedOriginsWithCustomDomains(
  customDomains: string[]
): string[] {
  const base = getTrustedOrigins()
  // Playwright custom-domain tests use http://*.nip.io:3000; DB stores hostnames as https-only otherwise.
  // Match payload.config.ts: any truthy PW_E2E_PROFILE (not only the string "true").
  const e2eHttpPort = process.env.PW_E2E_PROFILE ? (process.env.PORT || '3000').trim() : null

  const extra = customDomains
    .filter((d) => d && typeof d === 'string' && d.trim() !== '')
    .flatMap((d) => {
      const value = d.trim()
      const lower = value.toLowerCase()
      // Support either:
      // - hostnames (e.g. "studio.example.com") -> "https://studio.example.com"
      // - full origins (e.g. "http://new.brugrappling.ie") -> "http://new.brugrappling.ie"
      if (lower.startsWith('http://') || lower.startsWith('https://')) {
        try {
          const u = new URL(lower)
          if (u.protocol === 'http:' || u.protocol === 'https:') return [u.origin]
        } catch {
          return []
        }
        return []
      }
      const host = lower.split('/')[0]?.split(':')[0] ?? lower
      const out = [`https://${host}`]
      if (e2eHttpPort && /^\d+$/.test(e2eHttpPort)) {
        out.push(`http://${host}:${e2eHttpPort}`)
      }
      return out
    })
  return [...base, ...extra]
}

/** Extra trusted origins (e.g. tenant custom domains). Comma-separated hostnames. */
export function getExtraTrustedOriginHosts(): string[] {
  const raw = process.env.BETTER_AUTH_TRUSTED_ORIGINS_EXTRA
  if (!raw || typeof raw !== 'string') return []
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

type TenantDomainCacheEntry = { ok: boolean; atMs: number }
const tenantDomainCache = new Map<string, TenantDomainCacheEntry>()

type TenantDomainsCacheAllEntry = { domains: string[]; atMs: number }
let tenantDomainsAllCache: TenantDomainsCacheAllEntry | null = null

async function isNamedTenantHostname(hostname: string): Promise<boolean> {
  const now = Date.now()
  // In E2E, tenants are created after the webServer boots; avoid stale cache.
  const ttlMs = process.env.PW_E2E_PROFILE ? 0 : 5 * 60_000
  const cached = tenantDomainCache.get(hostname)
  if (cached && now - cached.atMs < ttlMs) return cached.ok

  try {
    const { getPayload } = await import('@/lib/payload')
    const payload = await getPayload()
    const ok = await namedHostnameIsAllowed(payload, hostname)
    tenantDomainCache.set(hostname, { ok, atMs: now })
    return ok
  } catch {
    // Fail closed: if we can't verify, don't trust the origin.
    tenantDomainCache.set(hostname, { ok: false, atMs: now })
    return false
  }
}

async function namedHostnamesForTrustedOrigins(): Promise<string[]> {
  const now = Date.now()
  // In E2E, tenants are created after the webServer boots; avoid stale cache.
  const ttlMs = process.env.PW_E2E_PROFILE ? 0 : 5 * 60_000
  if (tenantDomainsAllCache && now - tenantDomainsAllCache.atMs < ttlMs) {
    return tenantDomainsAllCache.domains
  }

  try {
    const { getPayload } = await import('@/lib/payload')
    const payload = await getPayload()
    const result = await payload.find({
      collection: 'tenants',
      limit: 1000,
      depth: 0,
      overrideAccess: true,
      select: { hostnames: true } as any,
    })

    const domains = (result.docs as Array<{ hostnames?: unknown }>).flatMap(
      (doc) => originHostnamesForTenant(doc),
    )

    tenantDomainsAllCache = { domains, atMs: now }
    return domains
  } catch {
    // Fail closed: if we can't load tenant domains, don't trust extra origins.
    tenantDomainsAllCache = { domains: [], atMs: now }
    return []
  }
}

async function trustedOriginsFromRequest(request?: Request): Promise<string[]> {
  // Better Auth also calls this during startup, before Payload can resolve tenants.
  if (!request) return getTrustedOriginsWithCustomDomains(getExtraTrustedOriginHosts())

  // Include:
  // - platform origins (+ wildcard subdomains)
  // - optional env-provided extras (kept for emergency overrides)
  // - every hostname a tenant has named, so Better Auth can validate callbackURL even when
  //   the request lacks an Origin header (common for some auth flows / proxies).
  const namedHostnames = await namedHostnamesForTrustedOrigins()
  const base = getTrustedOriginsWithCustomDomains([
    ...getExtraTrustedOriginHosts(),
    ...namedHostnames,
  ])
  if (
    process.env.E2E_DEBUG_TRUSTED_ORIGINS &&
    process.env.PW_E2E_PROFILE &&
    namedHostnames.some((d) => d.includes('nip.io'))
  ) {
    // eslint-disable-next-line no-console
    console.log('[trustedOriginsFromRequest debug base]', {
      allTenantDomainsCount: namedHostnames.length,
      nipIoDomains: namedHostnames.filter((d) => d.includes('nip.io')).slice(0, 5),
      baseCount: base.length,
    })
  }

  const originHeader = request.headers.get('origin') || ''
  if (!originHeader) return base

  let origin: URL
  try {
    origin = new URL(originHeader)
  } catch {
    return base
  }

  const hostname = normalizeCustomDomain(origin.hostname)
  if (!hostname) return base

  // E2E / Playwright uses http://host:3000 for both platform and tenant custom domains.
  // Allow HTTP origins during tests to avoid rejecting callbackURL validation.
  if (origin.protocol === 'http:' && process.env.PW_E2E_PROFILE) {
    const trusted = [...new Set([...base, origin.origin])]
    if (process.env.E2E_DEBUG_TRUSTED_ORIGINS && hostname.includes('nip.io')) {
      // eslint-disable-next-line no-console
      console.log('[trustedOriginsFromRequest debug]', {
        originHeader,
        hostname,
        originOrigin: origin.origin,
        trustedHasOrigin: trusted.includes(origin.origin),
        trustedCount: trusted.length,
      })
    }
    return trusted
  }

  const isTenant = await isNamedTenantHostname(hostname)
  if (!isTenant) return base

  // Enforce https origins only (we redirect http->https at the edge/app).
  if (origin.protocol !== 'https:') return base

  // Return platform origins + the specific tenant origin that made the request.
  // (Better Auth validates Origin exactly; we do not wildcard custom domains.)
  return [...new Set([...base, origin.origin])]
}

const BOOKING_MAGIC_LINK_EXPIRY_SECONDS = 36 * 60 * 60 // 36 hours

function authFromForTenant(tenant: TenantEmailFromContext | null) {
  return resolveTenantBasedBetterAuthFrom({
    tenantName: tenant?.name,
    hostnames: tenant?.hostnames,
    direction: tenant?.direction,
    slug: tenant?.slug,
    emailDomainVerified: tenant?.emailDomainVerified,
  })
}

const betterAuthConfig = {
  appName: 'ATND ME',
  adminUserIds: ['1'],
  enableMagicLink: true,
  magicLinkDisableSignUp: true,
  includeMagicLinkOptionConfig: true,
  cookieDomainStrategy: 'host' as const,
  disableDefaultPayloadAuth: false,
  hidePluginCollections: true,
  databaseHooks: registrationTenantDatabaseHooks,
  trustedOrigins: trustedOriginsFromRequest,
  resolveMagicLinkAppName: async ({ url }: { url: string }) => (await resolveTenantForMagicLinkUrl(url))?.name ?? null,
  resolveMagicLinkEmailContent: ({ url }: { url: string }) => {
    try {
      const callbackURL = new URL(url).searchParams.get('callbackURL') ?? ''
      const callbackPath = callbackURL.startsWith('http')
        ? new URL(callbackURL).pathname
        : callbackURL
      if (/^\/bookings\/[^/]+\/manage/.test(callbackPath)) {
        return {
          instructions: `You have a pending booking that needs to be completed. Click the button below to complete your booking. This link expires in 36 hours.`,
          ctaText: 'Complete your booking',
        }
      }
    } catch {
      // ignore unparseable URLs
    }
    return null
  },
  resolveMagicLinkFrom: async ({ url }: { url: string }) =>
    authFromForTenant(await resolveTenantForMagicLinkUrl(url)),
  resolveMagicLinkLogoUrl: async ({ url }: { url: string }) =>
    (await resolveTenantForMagicLinkUrl(url))?.logoUrl ?? null,
  resolveResetPasswordAppName: async ({ url }: { url: string }) => (await resolveTenantForMagicLinkUrl(url))?.name ?? null,
  resolveResetPasswordFrom: async ({ url }: { url: string }) =>
    authFromForTenant(await resolveTenantForMagicLinkUrl(url)),
  resolveResetPasswordLogoUrl: async ({ url }: { url: string }) =>
    (await resolveTenantForMagicLinkUrl(url))?.logoUrl ?? null,
  roles: {
    adminRoles: ['super-admin', 'admin', 'staff', 'location-manager'],
    defaultRole: 'user',
    defaultAdminRole: 'super-admin',
    roles: ['user', 'staff', 'admin', 'super-admin', 'location-manager'],
    allowedFields: ['name'],
  },
  sessionExpiresInSeconds: 60 * 60 * 24 * 365, // 1 year
  sessionUpdateAgeSeconds: 60 * 60 * 24 * 30,  // refresh every 30 days of activity
  ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        },
      }
    : {}),
}

const _betterAuthPluginOptionsBase = createBetterAuthPluginOptions(betterAuthConfig)

/**
 * `customSession` injects `tenants` (with per-tenant roles) into Better Auth sessions for
 * portal users. This makes `req.user.tenants` reliably available in access control helpers
 * without a per-request DB lookup, eliminating `loadUserDocForTenantMembership` as a
 * primary path for tenant admin scope resolution.
 *
 * Scope guard: only portal users (admin, staff, location-manager, super-admin) incur the
 * extra DB query. Regular booking users are skipped entirely.
 */
const PORTAL_ROLES = new Set(['admin', 'staff', 'location-manager', 'super-admin'])

const customSessionPlugin = customSession(async ({ user, session }: {
  user: Record<string, unknown>
  session: Record<string, unknown>
}) => {
  const roles = Array.isArray(user.role) ? user.role : user.role ? [user.role] : []
  const isPortalUser = (roles as string[]).some((r) => PORTAL_ROLES.has(r))
  if (!isPortalUser) return { user, session }

  let tenantsOverride: ReturnType<typeof sanitizeTenantMemberships> = undefined
  try {
    const { getPayload } = await import('@/lib/payload')
    const { loadUserDocForTenantMembership } = await import('@/access/tenant-scoped')
    const payload = await getPayload()
    // Full doc (no `select`) — Payload/Drizzle may omit array-join fields like
    // `tenants[].roles` when select is used; empty roles break isTenantAdmin(session).
    const full = await loadUserDocForTenantMembership(payload, Number(user.id))
    tenantsOverride = sanitizeTenantMemberships(
      (full as unknown as Record<string, unknown> | null)?.tenants,
    )
  } catch {
    // Fall through — portal user still gets a sanitized session without tenants.
  }

  const slim = buildSanitizedBetterAuthCustomSession({ user, session }, { tenantsOverride })
  if (!slim) return { user, session }
  return slim
})

const mcpResourceUrl = getMcpResourceUrl()

const mcpPlugin = mcp({
  loginPage: '/mcp/login',
  consentPage: '/mcp/consent',
  resource: mcpResourceUrl,
  // Seed the MCP resource with an explicit scope allowlist. A string-only
  // resource is stored with allowedScopes=null; Payload hasMany then reads
  // that back as [], and RFC 8707 authorize rejects every requested scope.
  resources: [
    {
      identifier: mcpResourceUrl,
      name: 'ATND ME MCP',
      allowedScopes: [...MCP_OAUTH_SCOPES],
    },
  ],
  resourceSeedMode: 'merge',
  scopes: [...MCP_OAUTH_SCOPES],
  allowDynamicClientRegistration: true,
  allowUnauthenticatedClientRegistration: true,
  clientRegistrationDefaultApplicationType: 'infer',
  postLogin: {
    page: '/mcp/select-tenant',
    shouldRedirect: async ({ user, session }) => {
      const { getPayload } = await import('@/lib/payload')
      const { mcpPostLoginShouldRedirect } = await import('@/lib/mcp/pin')
      const payload = await getPayload()
      return mcpPostLoginShouldRedirect({ payload, user, session })
    },
    consentReferenceId: async ({ user, session }) => {
      const { getPayload } = await import('@/lib/payload')
      const { resolvePinnedTenantId } = await import('@/lib/mcp/pin')
      const payload = await getPayload()
      const tenantId = await resolvePinnedTenantId({ payload, user, session })
      if (tenantId == null) {
        throw new Error('A studio must be selected before MCP consent')
      }
      return String(tenantId)
    },
  },
  customAccessTokenClaims: async ({ user, referenceId }) => {
    const tenantId = referenceId && /^\d+$/.test(referenceId) ? Number(referenceId) : null
    return {
      tenantId,
      userId: user && typeof user === 'object' && 'id' in user ? user.id : null,
    }
  },
})

export const betterAuthPluginOptions = {
  ..._betterAuthPluginOptionsBase,
  betterAuthOptions: {
    ..._betterAuthPluginOptionsBase.betterAuthOptions,
    disabledPaths: [
      ...((_betterAuthPluginOptionsBase.betterAuthOptions as { disabledPaths?: string[] } | undefined)
        ?.disabledPaths ?? []),
      '/token',
    ],
    // Replace the shared sanitized customSession — Better Auth errors if two
    // plugins both register GET /get-session (id: "custom-session").
    plugins: [
      ...(_betterAuthPluginOptionsBase.betterAuthOptions?.plugins ?? []).filter(
        (plugin: { id?: string }) => plugin.id !== 'custom-session',
      ),
      jwt({ disableSettingJwtHeader: true }),
      mcpPlugin,
      cimd({
        fetchClientMetadataResource,
        metadataProfile: 'mcp-2026-07-28',
      }),
      customSessionPlugin,
    ],
  },
}

/**
 * Sends a booking completion magic link with a 36-hour expiry,
 * bypassing Better Auth's global `signInMagicLink` (which has a fixed global expiry).
 */
export const sendBookingCompletionMagicLink = createCustomExpiryMagicLinkSender({
  ...betterAuthConfig,
  // Expose the correct expiry so the email display text reflects "36 hours"
  magicLinkExpiresIn: BOOKING_MAGIC_LINK_EXPIRY_SECONDS,
})

export type ConstructedBetterAuthPluginOptions = typeof betterAuthPluginOptions
