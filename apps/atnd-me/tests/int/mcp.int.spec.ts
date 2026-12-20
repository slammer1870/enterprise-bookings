import { createHash, randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { GET as mcpGet } from '@/app/mcp/route'
import { getMcpResourceUrl, MCP_OAUTH_SCOPES } from '@/lib/mcp/enabled'
import { GET as authServerMetadata } from '@/app/.well-known/oauth-authorization-server/route'
import { GET as protectedResourceMetadata } from '@/app/.well-known/oauth-protected-resource/route'
import { listEligibleMcpTenants } from '@/lib/mcp/pin'
import { resolveMcpAuthContext } from '@/lib/mcp/auth'
import {
  findMember,
  getAnalytics,
  getClass,
  getMember,
  listBookings,
  listClassPasses,
  listClasses,
  listMemberships,
} from '@/lib/mcp/tools'
import { getAnalyticsDashboardBundle } from '@/lib/analytics'
import { defaultTimeslotFields } from './timeslot-test-data'
import type { McpAuthContext } from '@/lib/mcp/auth'

const HOOK_TIMEOUT = 180_000

describe('Tenant-scoped MCP', () => {
  let payload: Payload
  let tenantA: number
  let tenantB: number
  let staffA: { id: number }
  let member: { id: number }
  let memberB: { id: number }
  let locationManager: { id: number }
  let superAdmin: { id: number }
  let branchA: number
  let classAId: number
  let classBId: number

  beforeAll(async () => {
    payload = await getPayload({ config: await config })

    const a = await payload.create({
      collection: 'tenants',
      data: {
        name: 'MCP Tenant A',
        slug: `mcp-a-${Date.now()}`,
        mcpEnabled: true,
        timeZone: 'Pacific/Auckland',
      },
      overrideAccess: true,
    })
    tenantA = a.id as number

    const b = await payload.create({
      collection: 'tenants',
      data: {
        name: 'MCP Tenant B',
        slug: `mcp-b-${Date.now()}`,
        mcpEnabled: true,
      },
      overrideAccess: true,
    })
    tenantB = b.id as number

    const location = await payload.create({
      collection: 'locations',
      data: { name: 'Branch A', slug: `mcp-branch-${Date.now()}`, tenant: tenantA },
      overrideAccess: true,
    })
    branchA = location.id as number

    superAdmin = (await payload.create({
      collection: 'users',
      data: {
        name: 'MCP Super Admin',
        email: `mcp-super-${Date.now()}@test.com`,
        password: 'test-password',
        role: ['super-admin'],
        emailVerified: true,
      },
      overrideAccess: true,
    })) as { id: number }

    staffA = (await payload.create({
      collection: 'users',
      data: {
        name: 'MCP Staff A',
        email: `mcp-staff-a-${Date.now()}@test.com`,
        password: 'test-password',
        role: ['staff'],
        emailVerified: true,
        tenants: [{ tenant: tenantA, roles: ['staff'] }],
      },
      overrideAccess: true,
    })) as { id: number }

    member = (await payload.create({
      collection: 'users',
      data: {
        name: 'MCP Member',
        email: `mcp-member-${Date.now()}@test.com`,
        password: 'test-password',
        role: ['user'],
        emailVerified: true,
        tenants: [{ tenant: tenantA, roles: ['user'] }],
      },
      overrideAccess: true,
    })) as { id: number }

    memberB = (await payload.create({
      collection: 'users',
      data: {
        name: 'MCP Member B Only',
        email: `mcp-member-b-${Date.now()}@test.com`,
        password: 'test-password',
        role: ['user'],
        emailVerified: true,
        tenants: [{ tenant: tenantB, roles: ['user'] }],
      },
      overrideAccess: true,
    })) as { id: number }

    locationManager = (await payload.create({
      collection: 'users',
      data: {
        name: 'MCP Location Manager',
        email: `mcp-lm-${Date.now()}@test.com`,
        password: 'test-password',
        role: ['location-manager'],
        emailVerified: true,
        tenants: [{ tenant: tenantA, roles: ['location-manager'], locations: [branchA] }],
      },
      overrideAccess: true,
    })) as { id: number }

    const branchB = await payload.create({
      collection: 'locations',
      data: { name: 'Branch B', slug: `mcp-branch-b-${Date.now()}`, tenant: tenantA },
      overrideAccess: true,
    })
    const eventType = await payload.create({
      collection: 'event-types',
      data: {
        tenant: tenantA,
        name: `MCP Class ${Date.now()}`,
        places: 12,
        description: 'MCP branch-scope fixture',
      },
      overrideAccess: true,
    })
    const fields = defaultTimeslotFields(3)
    const classA = await payload.create({
      collection: 'timeslots',
      data: {
        ...fields,
        tenant: tenantA,
        eventType: eventType.id,
        branch: branchA,
        location: 'Mat A',
      },
      overrideAccess: true,
    })
    const classB = await payload.create({
      collection: 'timeslots',
      data: {
        ...fields,
        tenant: tenantA,
        eventType: eventType.id,
        branch: branchB.id,
        location: 'Mat B',
      },
      overrideAccess: true,
    })
    classAId = classA.id as number
    classBId = classB.id as number
  }, HOOK_TIMEOUT)

  afterAll(async () => {
    await payload?.db?.destroy?.()
  })

  async function ctxFor(userId: number, tenantId: number): Promise<McpAuthContext> {
    return resolveMcpAuthContext({
      payload: payload as never,
      claims: { sub: String(userId), tenantId, scope: 'mcp:read' },
    })
  }

  it('hides /mcp when MCP_ENABLED is off', async () => {
    const previous = process.env.MCP_ENABLED
    process.env.MCP_ENABLED = '0'
    const res = await mcpGet(new Request('http://localhost:3000/mcp'))
    process.env.MCP_ENABLED = previous
    expect(res.status).toBe(404)
  })

  it('returns 401 for an unauthenticated MCP request', async () => {
    process.env.MCP_ENABLED = '1'
    const res = await mcpGet(new Request('http://localhost:3000/mcp'))
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate') || '').toMatch(/Bearer/i)
  })

  it('accepts authorize requests that bind the MCP resource', async () => {
    process.env.MCP_ENABLED = '1'
    const { getPayload: getAuthPayload } = await import('@/lib/payload')
    const authPayload = await getAuthPayload()
    const resource = getMcpResourceUrl()
    const redirectUri = 'http://127.0.0.1/callback'
    const register = await authPayload.betterAuth.handler(
      new Request('http://localhost:3000/api/auth/oauth2/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client_name: 'MCP authorize int test',
          redirect_uris: [redirectUri],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }),
      }),
    )
    expect(register.status).toBeLessThan(400)
    const registered = (await register.json()) as { client_id?: string }
    expect(registered.client_id).toBeTruthy()

    const verifier = randomBytes(32).toString('base64url')
    const challenge = createHash('sha256').update(verifier).digest('base64url')
    const authorizeUrl = new URL('http://localhost:3000/api/auth/oauth2/authorize')
    authorizeUrl.searchParams.set('response_type', 'code')
    authorizeUrl.searchParams.set('client_id', registered.client_id!)
    authorizeUrl.searchParams.set('redirect_uri', redirectUri)
    authorizeUrl.searchParams.set('scope', MCP_OAUTH_SCOPES.join(' '))
    authorizeUrl.searchParams.set('state', 'mcp-int')
    authorizeUrl.searchParams.set('code_challenge', challenge)
    authorizeUrl.searchParams.set('code_challenge_method', 'S256')
    authorizeUrl.searchParams.set('resource', resource)

    const authorize = await authPayload.betterAuth.handler(new Request(authorizeUrl))
    const location = authorize.headers.get('location') || ''
    expect(location).not.toMatch(/invalid_scope/)
    expect(authorize.status).toBeGreaterThanOrEqual(300)
    expect(authorize.status).toBeLessThan(400)
    expect(location).toMatch(/\/mcp\/login/)
  })

  it('exchanges an MCP authorization code for an access token', async () => {
    process.env.MCP_ENABLED = '1'
    const { getPayload: getAuthPayload } = await import('@/lib/payload')
    const authPayload = await getAuthPayload()
    const resource = getMcpResourceUrl()
    const redirectUri = 'http://127.0.0.1/callback'
    const email = `mcp-oauth-${Date.now()}@test.com`
    await payload.create({
      collection: 'users',
      data: {
        name: 'MCP OAuth Staff',
        email,
        password: 'test-password',
        role: ['staff'],
        emailVerified: true,
        tenants: [{ tenant: tenantA, roles: ['staff'] }],
      },
      overrideAccess: true,
    })

    const signIn = await authPayload.betterAuth.handler(
      new Request('http://localhost:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ email, password: 'test-password' }),
      }),
    )
    expect(signIn.status).toBeLessThan(400)
    const cookie = signIn.headers
      .getSetCookie()
      .map((entry) => entry.split(';')[0])
      .filter(Boolean)
      .join('; ')
    expect(cookie).toMatch(/session/i)

    const register = await authPayload.betterAuth.handler(
      new Request('http://localhost:3000/api/auth/oauth2/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client_name: 'MCP token int test',
          redirect_uris: [redirectUri],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }),
      }),
    )
    expect(register.status).toBeLessThan(400)
    const registered = (await register.json()) as { client_id?: string }
    expect(registered.client_id).toBeTruthy()

    const verifier = randomBytes(32).toString('base64url')
    const challenge = createHash('sha256').update(verifier).digest('base64url')
    const authorizeUrl = new URL('http://localhost:3000/api/auth/oauth2/authorize')
    authorizeUrl.searchParams.set('response_type', 'code')
    authorizeUrl.searchParams.set('client_id', registered.client_id!)
    authorizeUrl.searchParams.set('redirect_uri', redirectUri)
    authorizeUrl.searchParams.set('scope', MCP_OAUTH_SCOPES.join(' '))
    authorizeUrl.searchParams.set('state', 'mcp-token-int')
    authorizeUrl.searchParams.set('code_challenge', challenge)
    authorizeUrl.searchParams.set('code_challenge_method', 'S256')
    authorizeUrl.searchParams.set('resource', resource)

    const authorize = await authPayload.betterAuth.handler(
      new Request(authorizeUrl, { headers: { cookie, origin: 'http://localhost:3000' } }),
    )
    let location = authorize.headers.get('location') || ''
    if (location.includes('/mcp/consent')) {
      const consentUrl = new URL(location, 'http://localhost:3000')
      const consent = await authPayload.betterAuth.handler(
        new Request('http://localhost:3000/api/auth/oauth2/consent', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie,
            origin: 'http://localhost:3000',
            accept: 'application/json',
          },
          body: JSON.stringify({
            accept: true,
            oauth_query: consentUrl.search.replace(/^\?/, ''),
          }),
        }),
      )
      const consentBody = (await consent.json().catch(() => ({}))) as { url?: string; error?: string }
      expect(consent.status).toBeLessThan(400)
      location = consentBody.url || ''
    }
    expect(location).toContain(redirectUri)
    const callback = new URL(location)
    const code = callback.searchParams.get('code')
    expect(code).toBeTruthy()

    const token = await authPayload.betterAuth.handler(
      new Request('http://localhost:3000/api/auth/oauth2/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: code!,
          redirect_uri: redirectUri,
          client_id: registered.client_id!,
          code_verifier: verifier,
          resource,
        }),
      }),
    )
    const tokenBody = (await token.json().catch(() => ({}))) as {
      access_token?: string
      token_type?: string
      error?: string
      error_description?: string
    }
    expect(tokenBody.error_description || tokenBody.error || '').toBe('')
    expect(token.status).toBe(200)
    expect(tokenBody.access_token).toBeTruthy()
    expect(tokenBody.token_type || '').toMatch(/bearer/i)
  })

  it('serves OAuth discovery documents', async () => {
    process.env.MCP_ENABLED = '1'
    const as = await authServerMetadata(
      new Request('http://localhost:3000/.well-known/oauth-authorization-server'),
    )
    const rs = await protectedResourceMetadata(
      new Request('http://localhost:3000/.well-known/oauth-protected-resource'),
    )
    expect(as.status).toBe(200)
    expect(rs.status).toBe(200)
    const asBody = (await as.json()) as { issuer?: string }
    const rsBody = (await rs.json()) as { resource?: string }
    expect(asBody.issuer || '').toContain('/api/auth')
    expect(rsBody.resource || '').toContain('/mcp')
  })

  it('rejects regular members from MCP tenant selection', async () => {
    const user = await payload.findByID({
      collection: 'users',
      id: member.id,
      overrideAccess: true,
    })
    const tenants = await listEligibleMcpTenants(payload as never, user)
    expect(tenants).toEqual([])
  })

  it('rejects a super-admin token without a pinned tenant', async () => {
    await expect(
      resolveMcpAuthContext({
        payload: payload as never,
        claims: { sub: String(superAdmin.id), scope: 'mcp:read' },
      }),
    ).rejects.toThrow(/pinned tenant/i)
  })

  it('does not let staff of tenant A read tenant B class ids', async () => {
    const ctx = await ctxFor(staffA.id, tenantA)
    await expect(listClasses(ctx, { dateFrom: '2026-01-01', dateTo: '2026-01-02' })).resolves.toEqual(
      expect.objectContaining({ timeZone: 'Pacific/Auckland' }),
    )
    const other = await payload.find({
      collection: 'timeslots',
      where: { tenant: { equals: tenantB } },
      limit: 1,
      overrideAccess: true,
    })
    if (other.docs[0]) {
      const { getClass } = await import('@/lib/mcp/tools')
      await expect(getClass(ctx, { classId: other.docs[0].id as number })).rejects.toThrow()
    }
  })

  it('denies get_analytics for location managers and omits emergency contacts from find_member', async () => {
    const lm = await ctxFor(locationManager.id, tenantA)
    await expect(getAnalytics(lm, {})).rejects.toThrow(/Analytics/i)

    const staff = await ctxFor(staffA.id, tenantA)
    const found = await findMember(staff, { query: 'MCP Member', includeContact: true, limit: 5 })
    expect(found.members.length).toBeGreaterThan(0)
    expect(JSON.stringify(found)).not.toMatch(/emergency/i)
    expect(found.members.every((row) => !('email' in row))).toBe(true)
    expect(found.members.some((row) => row.id === memberB.id)).toBe(false)

    const otherTenant = await findMember(staff, {
      query: 'MCP Member B Only',
      includeContact: true,
      limit: 500,
    })
    expect(otherTenant.members).toEqual([])
    expect(found.members.length).toBeLessThanOrEqual(50)

    const staffMember = await getMember(staff, { memberId: member.id, includeContact: true })
    expect(staffMember.member).not.toHaveProperty('email')

    const admin = await ctxFor(superAdmin.id, tenantA)
    const adminFound = await findMember(admin, {
      query: 'MCP Member',
      includeContact: true,
      limit: 5,
    })
    expect(adminFound.members.some((row) => row.email)).toBe(true)
  })

  it('strips staff analytics revenue and matches the dashboard bundle for admins', async () => {
    const range = { dateFrom: '2026-12-01', dateTo: '2026-12-20' }
    const staff = await ctxFor(staffA.id, tenantA)
    const staffAnalytics = await getAnalytics(staff, range)
    expect(staffAnalytics.summary.revenueEstimateCents).toBe(0)
    expect(staffAnalytics.summary.grossVolumeCents).toBe(0)
    expect(staffAnalytics.topCustomers).toEqual([])

    const admin = await ctxFor(superAdmin.id, tenantA)
    const adminAnalytics = await getAnalytics(admin, range)
    const bundle = await getAnalyticsDashboardBundle(
      payload,
      { ...range, tenantId: tenantA },
      {
        includeTopCustomers: true,
        includeLikelyChurnCustomers: true,
        includeRevenueEstimate: true,
      },
    )
    expect(adminAnalytics.summary.totalBookings).toBe(bundle.summary.totalBookings)
    expect(adminAnalytics.summary.revenueEstimateCents).toBe(bundle.summary.revenueEstimateCents)
  })

  it('scopes location-manager class reads to assigned branches', async () => {
    const lm = await ctxFor(locationManager.id, tenantA)
    const listed = await listClasses(lm, {
      dateFrom: '2026-01-01',
      dateTo: '2027-12-31',
      limit: 50,
    })
    expect(listed.classes.some((row) => row.id === classAId)).toBe(true)
    expect(listed.classes.some((row) => row.id === classBId)).toBe(false)
    await expect(getClass(lm, { classId: classBId })).rejects.toThrow(/not found/i)
    await expect(getClass(lm, { classId: classAId })).resolves.toEqual(
      expect.objectContaining({ id: classAId }),
    )
  })

  it('rejects a staff token after the portal role is removed', async () => {
    await payload.update({
      collection: 'users',
      id: staffA.id,
      data: { tenants: [{ tenant: tenantA, roles: ['user'] }] },
      overrideAccess: true,
    })
    await expect(ctxFor(staffA.id, tenantA)).rejects.toThrow(/Portal role/i)
    await payload.update({
      collection: 'users',
      id: staffA.id,
      data: { tenants: [{ tenant: tenantA, roles: ['staff'] }] },
      overrideAccess: true,
    })
  })

  it('returns low-level facts needed for occupancy, conversion, revenue, and churn questions', async () => {
    const dropIn = await payload.create({
      collection: 'drop-ins',
      data: {
        tenant: tenantA,
        name: `MCP Drop-in ${Date.now()}`,
        isActive: true,
        price: 18,
      },
      overrideAccess: true,
    })
    const booking = await payload.create({
      collection: 'bookings',
      data: {
        tenant: tenantA,
        user: member.id,
        timeslot: classAId,
        status: 'confirmed',
        paymentMethodUsed: 'stripe',
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'transactions',
      data: {
        tenant: tenantA,
        booking: booking.id,
        paymentMethod: 'stripe',
        dropInId: dropIn.id,
        amountCents: 1800,
      },
      overrideAccess: true,
    })
    const plan = await payload.create({
      collection: 'plans',
      data: {
        tenant: tenantA,
        name: `MCP Plan ${Date.now()}`,
        status: 'active',
        skipSync: true,
        sessionsInformation: { sessions: 8, interval: 'month', intervalCount: 1 },
        priceInformation: { price: 80, interval: 'month', intervalCount: 1 },
      },
      overrideAccess: true,
    })
    const membershipStart = new Date()
    membershipStart.setDate(membershipStart.getDate() + 1)
    await payload.create({
      collection: 'subscriptions',
      data: {
        tenant: tenantA,
        user: member.id,
        plan: plan.id,
        status: 'active',
        startDate: membershipStart.toISOString(),
        skipSync: true,
      },
      overrideAccess: true,
    })
    const passType = await payload.create({
      collection: 'class-pass-types',
      data: {
        tenant: tenantA,
        name: `MCP Pass ${Date.now()}`,
        quantity: 10,
        daysUntilExpiration: 60,
        status: 'active',
        skipSync: true,
        priceInformation: { price: 100 },
      },
      overrideAccess: true,
    })
    const expiration = new Date()
    expiration.setDate(expiration.getDate() + 14)
    await payload.create({
      collection: 'class-passes',
      data: {
        tenant: tenantA,
        user: member.id,
        type: passType.id,
        quantity: 7,
        expirationDate: expiration.toISOString(),
        purchasedAt: new Date().toISOString(),
        status: 'active',
      },
      overrideAccess: true,
    })

    const admin = await ctxFor(superAdmin.id, tenantA)
    const listed = await listClasses(admin, {
      dateFrom: '2026-01-01',
      dateTo: '2027-12-31',
      limit: 50,
    })
    const classRow = listed.classes.find((row) => row.id === classAId)
    expect(classRow).toEqual(
      expect.objectContaining({
        id: classAId,
        capacity: 12,
        confirmedCount: 1,
        bookedCount: 1,
        occupancyPercent: expect.any(Number),
        revenueCents: 1800,
      }),
    )

    const oneClass = await getClass(admin, { classId: classAId })
    expect(oneClass.paymentMix.dropIn).toBe(1)
    expect(oneClass.revenueCents).toBe(1800)

    const dropIns = await listBookings(admin, { dropInOnly: true, classId: classAId, limit: 20 })
    expect(dropIns.bookings.some((row) => row.memberId === member.id && row.isDropIn)).toBe(true)
    expect(dropIns.bookings[0]).toEqual(
      expect.objectContaining({
        paymentMethod: 'stripe',
        createdAt: expect.any(String),
        amountCents: 1800,
      }),
    )

    const memberships = await listMemberships(admin, { memberId: member.id, status: 'active' })
    expect(memberships.memberships.some((row) => row.memberId === member.id && row.startDate)).toBe(
      true,
    )

    const memberDetail = await getMember(admin, { memberId: member.id })
    expect(memberDetail.memberships[0]).toEqual(
      expect.objectContaining({ startDate: expect.any(String), status: 'active' }),
    )

    const passes = await listClassPasses(admin, { memberId: member.id, status: 'active' })
    expect(passes.passes.some((row) => row.remaining === 7 && row.expirationDate)).toBe(true)

    const analytics = await getAnalytics(admin, { dateFrom: '2026-12-01', dateTo: '2026-12-20' })
    expect(Array.isArray(analytics.likelyChurnCustomers)).toBe(true)
    expect(analytics).toHaveProperty('likelyChurnCustomersTotal')
    expect(analytics.summary).toHaveProperty('returningCustomerPercent')
    expect(analytics.summary).toHaveProperty('accountToBookingConversionPercent')

    const staff = await ctxFor(staffA.id, tenantA)
    const staffClasses = await listClasses(staff, {
      dateFrom: '2026-01-01',
      dateTo: '2027-12-31',
      limit: 50,
    })
    expect(staffClasses.classes.find((row) => row.id === classAId)).not.toHaveProperty('revenueCents')
    const staffBookings = await listBookings(staff, { classId: classAId, limit: 20 })
    expect(staffBookings.bookings[0]).not.toHaveProperty('amountCents')

    const lm = await ctxFor(locationManager.id, tenantA)
    await expect(listMemberships(lm, {})).rejects.toThrow(/not available/i)
    await expect(listClassPasses(lm, {})).rejects.toThrow(/not available/i)
  })

  it('rejects tokens after the studio kill switch', async () => {
    await payload.update({
      collection: 'tenants',
      id: tenantA,
      data: { mcpKillSwitch: true },
      overrideAccess: true,
    })
    await expect(ctxFor(staffA.id, tenantA)).rejects.toThrow(/disabled/i)
    await payload.update({
      collection: 'tenants',
      id: tenantA,
      data: { mcpKillSwitch: false },
      overrideAccess: true,
    })
  })
})
