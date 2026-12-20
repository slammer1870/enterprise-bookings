import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { getPayload } from '@/lib/payload'
import { getCurrentUser } from '@/lib/stripe-connect/api-helpers'
import { isMcpEnabled } from '@/lib/mcp/enabled'
import { listEligibleMcpTenants, writeMcpPin } from '@/lib/mcp/pin'
import { userIdFromUnknown } from '@/lib/mcp/roles'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!isMcpEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const payload = await getPayload()
  const user = await getCurrentUser(payload, request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const tenants = await listEligibleMcpTenants(payload, user)
  return NextResponse.json({ tenants })
}

export async function POST(request: NextRequest) {
  if (!isMcpEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const payload = await getPayload()
  const user = await getCurrentUser(payload, request)
  const userId = userIdFromUnknown(user)
  if (!user || userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { tenantId?: unknown } | null
  const tenantId =
    typeof body?.tenantId === 'number'
      ? body.tenantId
      : typeof body?.tenantId === 'string' && /^\d+$/.test(body.tenantId)
        ? parseInt(body.tenantId, 10)
        : null
  if (tenantId == null) return NextResponse.json({ error: 'tenantId is required' }, { status: 400 })

  const eligible = await listEligibleMcpTenants(payload, user)
  if (!eligible.some((tenant) => tenant.id === tenantId)) {
    return NextResponse.json({ error: 'Studio is not available for MCP' }, { status: 403 })
  }

  const session = await payload.betterAuth.api.getSession({ headers: request.headers })
  const sessionId =
    session && typeof session === 'object' && session.session && typeof session.session === 'object'
      ? String((session.session as { id?: unknown }).id ?? '')
      : ''
  if (!sessionId) return NextResponse.json({ error: 'No session' }, { status: 401 })

  await writeMcpPin({ payload, sessionId, userId, tenantId })
  return NextResponse.json({ ok: true, tenantId })
}
