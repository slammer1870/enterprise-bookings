import type { Where } from 'payload'

import { getDistinctBookingUserIdsForTenants } from '@/access/getDistinctBookingUserIdsForTenants'
import { formatInstantInTimeZone } from '@/lib/mcp/dates'
import type { McpAuthContext } from '@/lib/mcp/auth'
import { branchWhere, mcpFindArgs } from '@/lib/mcp/auth'

export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 50

export function clampPageSize(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? parseInt(value, 10) : NaN
  if (!Number.isFinite(n)) return DEFAULT_PAGE_SIZE
  return Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(n)))
}

export function canReadRevenue(ctx: McpAuthContext): boolean {
  return ctx.isTenantAdmin || ctx.isSuperAdmin
}

export function clampPage(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? parseInt(value, 10) : NaN
  if (!Number.isFinite(n) || n < 1) return 1
  return Math.floor(n)
}

export function pageMeta(args: { page: number; limit: number; totalDocs: number }) {
  return {
    page: args.page,
    limit: args.limit,
    totalDocs: args.totalDocs,
    hasMore: args.page * args.limit < args.totalDocs,
  }
}

export function tenantWhere(
  ctx: McpAuthContext,
  extra?: Where,
  options?: { applyBranch?: boolean },
): Where {
  const clauses: Where[] = [{ tenant: { equals: ctx.tenantId } }]
  if (options?.applyBranch) {
    const branch = branchWhere(ctx)
    if (branch && 'branch' in branch) clauses.push(branch as Where)
  }
  if (extra) clauses.push(extra)
  return clauses.length === 1 ? clauses[0]! : { and: clauses }
}

const BOOKING_USER_IDS_IN_CHUNK = 2000

export async function memberTenantWhere(ctx: McpAuthContext, extra?: Where): Promise<Where> {
  const or: Where[] = [
    { 'tenants.tenant': { equals: ctx.tenantId } },
    { registrationTenant: { equals: ctx.tenantId } },
  ]
  const bookingUserIds = await getDistinctBookingUserIdsForTenants(ctx.payload, [ctx.tenantId])
  for (let i = 0; i < bookingUserIds.length; i += BOOKING_USER_IDS_IN_CHUNK) {
    const chunk = bookingUserIds.slice(i, i + BOOKING_USER_IDS_IN_CHUNK)
    if (chunk.length > 0) or.push({ id: { in: chunk } })
  }
  const membership: Where = { or }
  return extra ? { and: [membership, extra] } : membership
}

/**
 * Staff and location managers cannot query `tenants.tenant` or `registrationTenant`.
 * Resolve roster ids after MCP auth, then re-read those rows as the caller.
 */
export async function findPinnedTenantMembers(
  ctx: McpAuthContext,
  args: { extra?: Where; limit: number },
) {
  const idResult = await ctx.payload.find({
    collection: 'users',
    where: await memberTenantWhere(ctx, args.extra),
    limit: args.limit,
    depth: 0,
    overrideAccess: true,
  })
  const ids = idResult.docs
    .map((doc) => doc.id)
    .filter((id): id is number => typeof id === 'number')
  if (ids.length === 0) return []

  const result = await ctx.payload.find({
    collection: 'users',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 0,
    ...mcpFindArgs(ctx),
  })
  const byId = new Map(result.docs.map((doc) => [doc.id as number, doc]))
  return ids.flatMap((id) => {
    const doc = byId.get(id)
    return doc ? [doc] : []
  })
}

export function memberBelongsToTenant(user: Record<string, unknown>, tenantId: number): boolean {
  const registration = user.registrationTenant
  const registrationId =
    typeof registration === 'number'
      ? registration
      : registration && typeof registration === 'object' && 'id' in registration
        ? Number((registration as { id: unknown }).id)
        : null
  if (registrationId === tenantId) return true
  const tenants = user.tenants
  if (!Array.isArray(tenants)) return false
  return tenants.some((entry) => {
    if (!entry || typeof entry !== 'object') return false
    const tenant = (entry as { tenant?: unknown }).tenant
    if (typeof tenant === 'number') return tenant === tenantId
    if (typeof tenant === 'string' && /^\d+$/.test(tenant)) return parseInt(tenant, 10) === tenantId
    if (tenant && typeof tenant === 'object' && 'id' in tenant) {
      return Number((tenant as { id: unknown }).id) === tenantId
    }
    return false
  })
}

export function publicUserFields(args: {
  user: Record<string, unknown>
  includeContact: boolean
  includeAdminFields: boolean
}): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: args.user.id,
    name: args.user.name ?? null,
  }
  if (args.includeContact) {
    out.email = args.user.email ?? null
  }
  if (args.includeAdminFields && args.includeContact) {
    out.email = args.user.email ?? null
  }
  return out
}

export function timeslotSummary(doc: Record<string, unknown>, timeZone: string) {
  const eventType = doc.eventType
  const eventName =
    eventType && typeof eventType === 'object' && eventType !== null && 'name' in eventType
      ? (eventType as { name?: unknown }).name
      : null
  const capacity =
    eventType && typeof eventType === 'object' && eventType !== null && 'places' in eventType
      ? (eventType as { places?: unknown }).places
      : null
  return {
    id: doc.id,
    name: eventName ?? doc.adminTitle ?? `Class ${doc.id}`,
    start: formatInstantInTimeZone(doc.startTime, timeZone),
    end: formatInstantInTimeZone(doc.endTime, timeZone),
    branchId:
      typeof doc.branch === 'object' && doc.branch && 'id' in (doc.branch as object)
        ? (doc.branch as { id: unknown }).id
        : (doc.branch ?? null),
    remainingCapacity: doc.remainingCapacity ?? null,
    capacity: typeof capacity === 'number' ? capacity : null,
  }
}

function isForbiddenError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /not allowed|forbidden/i.test(message)
}

export async function findCollectionOrEmpty(
  ctx: McpAuthContext,
  args: {
    collection: 'subscriptions' | 'class-passes' | 'bookings' | 'transactions'
    where: Where
    limit?: number
    page?: number
    depth?: number
    sort?: string
  },
) {
  try {
    return await ctx.payload.find({
      collection: args.collection,
      where: args.where,
      limit: args.limit ?? DEFAULT_PAGE_SIZE,
      page: args.page,
      depth: args.depth ?? 0,
      sort: args.sort,
      ...mcpFindArgs(ctx),
    })
  } catch (error) {
    if (isForbiddenError(error)) {
      return { docs: [], totalDocs: 0, totalPages: 0 }
    }
    throw error
  }
}

export async function findTenantDocs(
  ctx: McpAuthContext,
  args: {
    collection: 'timeslots'
    where?: Where
    limit?: number
    page?: number
    depth?: number
    sort?: string
  },
) {
  return ctx.payload.find({
    collection: args.collection,
    where: tenantWhere(ctx, args.where, { applyBranch: true }),
    limit: args.limit ?? DEFAULT_PAGE_SIZE,
    page: args.page,
    depth: args.depth ?? 1,
    sort: args.sort,
    ...mcpFindArgs(ctx),
  })
}
