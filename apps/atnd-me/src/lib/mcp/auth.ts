import type { Payload } from 'payload'
import type { User } from '@/payload-types'

export type McpJwtClaims = {
  sub?: string
  scope?: string | string[]
  scopes?: unknown
  userId?: unknown
  tenantId?: unknown
  referenceId?: unknown
  azp?: unknown
  client_id?: unknown
  [key: string]: unknown
}

import { loadUserDocForTenantMembership } from '@/access/tenant-scoped'
import { resolveBranchAssignmentScope, type BranchAssignmentScope } from '@/access/locationManagerScope'
import {
  canReadAnalyticsOnTenant,
  hasPortalRoleOnTenant,
  isLocationManagerOnlyOnTenant,
  isStaffOnlyOnTenant,
  isTenantAdminOnTenant,
  tenantIdFromUnknown,
  userIdFromUnknown,
} from '@/lib/mcp/roles'
import { tenantAllowsMcp } from '@/lib/mcp/pin'

export type McpAuthContext = {
  payload: Payload
  user: User
  userId: number
  tenantId: number
  tenantName: string
  timeZone: string
  scopes: string[]
  isSuperAdmin: boolean
  isTenantAdmin: boolean
  isStaffOnly: boolean
  isLocationManagerOnly: boolean
  canReadAnalytics: boolean
  branchScope: BranchAssignmentScope
}

export class McpAuthError extends Error {
  status: number
  constructor(message: string, status = 401) {
    super(message)
    this.status = status
  }
}

function scopesFromClaims(claims: McpJwtClaims): string[] {
  const raw = claims.scope ?? claims.scopes
  if (typeof raw === 'string') return raw.split(/\s+/).filter(Boolean)
  if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === 'string')
  return []
}

export async function resolveMcpAuthContext(args: {
  payload: Payload
  claims: McpJwtClaims
}): Promise<McpAuthContext> {
  const userId =
    userIdFromUnknown({ id: args.claims.sub }) ??
    tenantIdFromUnknown(args.claims.userId) ??
    null
  if (userId == null) throw new McpAuthError('Invalid token subject')

  const tenantId =
    tenantIdFromUnknown(args.claims.tenantId) ??
    tenantIdFromUnknown(args.claims.referenceId) ??
    null
  if (tenantId == null) throw new McpAuthError('Token is missing a pinned tenant', 403)

  const user = (await loadUserDocForTenantMembership(args.payload, userId)) as User | null
  if (!user) throw new McpAuthError('User no longer exists')
  if (!hasPortalRoleOnTenant(user, tenantId)) {
    throw new McpAuthError('Portal role is no longer valid for this studio', 403)
  }
  if (!(await tenantAllowsMcp(args.payload, tenantId))) {
    throw new McpAuthError('MCP is disabled for this studio', 403)
  }

  const tenant = await args.payload.findByID({
    collection: 'tenants',
    id: tenantId,
    depth: 0,
    overrideAccess: true,
    select: { name: true, timeZone: true },
  })
  if (!tenant) throw new McpAuthError('Pinned studio was not found', 403)

  const isLocationManagerOnly = isLocationManagerOnlyOnTenant(user, tenantId)
  const branchScope = isLocationManagerOnly
    ? await resolveBranchAssignmentScope({
        payload: args.payload,
        user,
        tenantIds: [tenantId],
      })
    : { kind: 'unrestricted' as const }

  return {
    payload: args.payload,
    user,
    userId,
    tenantId,
    tenantName: String((tenant as { name?: unknown }).name ?? tenantId),
    timeZone:
      typeof (tenant as { timeZone?: unknown }).timeZone === 'string' &&
      (tenant as { timeZone?: string }).timeZone
        ? String((tenant as { timeZone?: string }).timeZone)
        : 'Europe/Dublin',
    scopes: scopesFromClaims(args.claims),
    isSuperAdmin: Array.isArray(user.role) && user.role.includes('super-admin'),
    isTenantAdmin: isTenantAdminOnTenant(user, tenantId),
    isStaffOnly: isStaffOnlyOnTenant(user, tenantId),
    isLocationManagerOnly,
    canReadAnalytics: canReadAnalyticsOnTenant(user, tenantId),
    branchScope,
  }
}

export function mcpFindArgs(ctx: McpAuthContext) {
  return {
    user: ctx.user,
    overrideAccess: false as const,
    context: { tenant: ctx.tenantId },
  }
}

export function branchWhere(ctx: McpAuthContext): Record<string, unknown> | null {
  if (ctx.branchScope.kind === 'unrestricted') return null
  if (ctx.branchScope.ids.length === 0) return { id: { in: [] } }
  return { branch: { in: ctx.branchScope.ids } }
}
