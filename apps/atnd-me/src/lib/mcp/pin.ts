import type { Payload } from 'payload'

import { loadUserDocForTenantMembership } from '@/access/tenant-scoped'
import { isAdmin } from '@/access/userTenantAccess'
import {
  hasPortalRoleOnTenant,
  portalTenantIdsForUser,
  tenantIsMcpAllowed,
  userIdFromUnknown,
} from '@/lib/mcp/roles'

export type McpPinTenant = { id: number; name: string; slug: string }

function sessionIdFromUnknown(session: unknown): string | null {
  if (!session || typeof session !== 'object' || !('id' in session)) return null
  const id = (session as { id: unknown }).id
  if (typeof id === 'string' && id) return id
  if (typeof id === 'number' && Number.isFinite(id)) return String(id)
  return null
}

export async function loadFullMcpUser(payload: Payload, user: unknown) {
  const userId = userIdFromUnknown(user)
  if (userId == null) return null
  return loadUserDocForTenantMembership(payload, userId)
}

export async function tenantAllowsMcp(payload: Payload, tenantId: number): Promise<boolean> {
  if (!tenantIsMcpAllowed(tenantId)) return false
  try {
    const tenant = await payload.findByID({
      collection: 'tenants',
      id: tenantId,
      depth: 0,
      overrideAccess: true,
      select: { mcpEnabled: true, mcpKillSwitch: true },
    })
    const doc = tenant
    if (!doc) return false
    if (doc.mcpKillSwitch === true) return false
    return doc.mcpEnabled === true
  } catch {
    return false
  }
}

export async function listEligibleMcpTenants(
  payload: Payload,
  user: unknown,
): Promise<McpPinTenant[]> {
  const full = (await loadFullMcpUser(payload, user)) ?? user
  if (!full) return []

  const ids = isAdmin(full)
    ? (
        await payload.find({
          collection: 'tenants',
          limit: 200,
          depth: 0,
          overrideAccess: true,
          select: { name: true, slug: true, mcpEnabled: true, mcpKillSwitch: true },
        })
      ).docs
        .filter((doc) => {
          const row = doc as { id: number; mcpEnabled?: unknown; mcpKillSwitch?: unknown }
          return row.mcpEnabled === true && row.mcpKillSwitch !== true && tenantIsMcpAllowed(row.id)
        })
        .map((doc) => doc.id)
    : portalTenantIdsForUser(full)

  const unique = [...new Set(ids)]
  const out: McpPinTenant[] = []
  for (const id of unique) {
    if (!(await tenantAllowsMcp(payload, id))) continue
    if (!hasPortalRoleOnTenant(full, id)) continue
    try {
      const tenant = await payload.findByID({
        collection: 'tenants',
        id,
        depth: 0,
        overrideAccess: true,
        select: { name: true, slug: true },
      })
      if (!tenant) continue
      out.push({
        id,
        name: String(tenant.name ?? tenant.slug ?? id),
        slug: String(tenant.slug ?? id),
      })
    } catch {
      // Skip missing tenants.
    }
  }
  return out
}

export async function readMcpPin(
  payload: Payload,
  sessionId: string,
): Promise<{ userId: number; tenantId: number } | null> {
  const found = await payload.find({
    collection: 'mcp-oauth-pins',
    where: { sessionId: { equals: sessionId } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = found.docs[0] as { userId?: unknown; tenantId?: unknown } | undefined
  const userId = typeof doc?.userId === 'number' ? doc.userId : null
  const tenantId = typeof doc?.tenantId === 'number' ? doc.tenantId : null
  if (userId == null || tenantId == null) return null
  return { userId, tenantId }
}

export async function writeMcpPin(args: {
  payload: Payload
  sessionId: string
  userId: number
  tenantId: number
}): Promise<void> {
  const existing = await args.payload.find({
    collection: 'mcp-oauth-pins',
    where: { sessionId: { equals: args.sessionId } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const data = {
    sessionId: args.sessionId,
    userId: args.userId,
    tenantId: args.tenantId,
  }
  if (existing.docs[0]) {
    await args.payload.update({
      collection: 'mcp-oauth-pins',
      id: existing.docs[0].id,
      data,
      overrideAccess: true,
    })
    return
  }
  await args.payload.create({
    collection: 'mcp-oauth-pins',
    data,
    overrideAccess: true,
  })
}

export async function resolvePinnedTenantId(args: {
  payload: Payload
  user: unknown
  session: unknown
}): Promise<number | null> {
  const sessionId = sessionIdFromUnknown(args.session)
  const userId = userIdFromUnknown(args.user)
  if (!sessionId || userId == null) return null

  const pin = await readMcpPin(args.payload, sessionId)
  if (pin && pin.userId === userId && (await tenantAllowsMcp(args.payload, pin.tenantId))) {
    const full = (await loadFullMcpUser(args.payload, args.user)) ?? args.user
    if (hasPortalRoleOnTenant(full, pin.tenantId)) return pin.tenantId
  }

  const eligible = await listEligibleMcpTenants(args.payload, args.user)
  if (eligible.length === 1 && !isAdmin(args.user) && !isAdmin((await loadFullMcpUser(args.payload, args.user)) ?? args.user)) {
    await writeMcpPin({
      payload: args.payload,
      sessionId,
      userId,
      tenantId: eligible[0]!.id,
    })
    return eligible[0]!.id
  }
  return null
}

export async function mcpPostLoginShouldRedirect(args: {
  payload: Payload
  user: unknown
  session: unknown
}): Promise<boolean> {
  const full = (await loadFullMcpUser(args.payload, args.user)) ?? args.user
  const eligible = await listEligibleMcpTenants(args.payload, full)
  if (eligible.length === 0) return true
  const pinned = await resolvePinnedTenantId({
    payload: args.payload,
    user: full,
    session: args.session,
  })
  if (pinned != null) return false
  return true
}

export { sessionIdFromUnknown }
