import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { getPayload } from '@/lib/payload'
import { getCurrentUser } from '@/lib/stripe-connect/api-helpers'
import { getMcpResourceUrl, isMcpEnabled } from '@/lib/mcp/enabled'
import { canEnableMcpForTenant, tenantIdFromUnknown, userIdFromUnknown } from '@/lib/mcp/roles'
import { revokeMcpTokens } from '@/lib/mcp/revoke'
import { loadUserDocForTenantMembership } from '@/access/tenant-scoped'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function requireAdminTenant(request: NextRequest) {
  const payload = await getPayload()
  const sessionUser = await getCurrentUser(payload, request)
  const userId = userIdFromUnknown(sessionUser)
  if (!sessionUser || userId == null) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  const user = (await loadUserDocForTenantMembership(payload, userId)) ?? sessionUser
  const tenantId = tenantIdFromUnknown(request.nextUrl.searchParams.get('tenantId'))
  if (tenantId == null) {
    return { error: NextResponse.json({ error: 'tenantId is required' }, { status: 400 }) }
  }
  if (!canEnableMcpForTenant(user, tenantId)) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  return { payload, user, tenantId }
}

export async function GET(request: NextRequest) {
  if (!isMcpEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const resolved = await requireAdminTenant(request)
  if ('error' in resolved && resolved.error) return resolved.error
  const { payload, tenantId } = resolved as Exclude<typeof resolved, { error: NextResponse }>

  const tenant = await payload.findByID({
    collection: 'tenants',
    id: tenantId,
    depth: 0,
    overrideAccess: true,
  })
  const tokens = await payload.find({
    collection: 'oauthRefreshToken',
    where: {
      and: [{ referenceId: { equals: String(tenantId) } }, { revoked: { exists: false } }],
    },
    limit: 100,
    depth: 0,
    overrideAccess: true,
  })
  const audits = await payload.find({
    collection: 'mcp-audit-logs',
    where: { tenantId: { equals: tenantId } },
    limit: 50,
    depth: 0,
    sort: '-createdAt',
    overrideAccess: true,
  })

  return NextResponse.json({
    connectorUrl: getMcpResourceUrl(),
    mcpEnabled: Boolean((tenant as { mcpEnabled?: unknown }).mcpEnabled),
    mcpKillSwitch: Boolean((tenant as { mcpKillSwitch?: unknown }).mcpKillSwitch),
    connections: tokens.docs.map((doc) => ({
      id: doc.id,
      userId: (doc as { userId?: unknown }).userId ?? null,
      clientId: (doc as { clientId?: unknown }).clientId ?? null,
      createdAt: (doc as { createdAt?: unknown }).createdAt ?? null,
    })),
    audit: audits.docs.map((doc) => ({
      id: doc.id,
      tool: (doc as { tool?: unknown }).tool,
      userId: (doc as { userId?: unknown }).userId,
      resultSize: (doc as { resultSize?: unknown }).resultSize,
      ok: (doc as { ok?: unknown }).ok,
      createdAt: (doc as { createdAt?: unknown }).createdAt,
    })),
  })
}

export async function POST(request: NextRequest) {
  if (!isMcpEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const resolved = await requireAdminTenant(request)
  if ('error' in resolved && resolved.error) return resolved.error
  const { payload, tenantId, user } = resolved as Exclude<typeof resolved, { error: NextResponse }>
  const body = (await request.json().catch(() => ({}))) as {
    mcpEnabled?: boolean
    mcpKillSwitch?: boolean
    revokeUserId?: number
    revokeAll?: boolean
  }

  if (typeof body.mcpEnabled === 'boolean' || typeof body.mcpKillSwitch === 'boolean') {
    await payload.update({
      collection: 'tenants',
      id: tenantId,
      data: {
        ...(typeof body.mcpEnabled === 'boolean' ? { mcpEnabled: body.mcpEnabled } : {}),
        ...(typeof body.mcpKillSwitch === 'boolean' ? { mcpKillSwitch: body.mcpKillSwitch } : {}),
      },
      user: user as never,
      overrideAccess: false,
    })
  }

  if (body.mcpEnabled === false || body.mcpKillSwitch === true || body.revokeAll) {
    await revokeMcpTokens({ payload, tenantId })
  } else if (typeof body.revokeUserId === 'number') {
    await revokeMcpTokens({ payload, tenantId, userId: body.revokeUserId })
  }

  return NextResponse.json({ ok: true })
}
