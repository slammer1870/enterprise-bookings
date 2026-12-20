import type { McpAuthContext } from '@/lib/mcp/auth'
import { mcpFindArgs } from '@/lib/mcp/auth'
import { resolveDateRange, zonedRangeBounds } from '@/lib/mcp/dates'
import { getAnalyticsDashboardBundle } from '@/lib/analytics'
import { chunkIds } from '@/lib/analytics/analyticsBookingsWhere'
import { getTenantSiteURL } from '@/utilities/getURL'
import {
  canReadRevenue,
  clampPage,
  clampPageSize,
  findCollectionOrEmpty,
  findPinnedTenantMembers,
  findTenantDocs,
  pageMeta,
  publicUserFields,
  tenantWhere,
  timeslotSummary,
} from '@/lib/mcp/tools/helpers'
import {
  bookingIdsForPaymentFilter,
  loadPaymentFacts,
  paymentMixFromFacts,
} from '@/lib/mcp/tools/payments'
import { attributeBookingRevenueCents } from '@/lib/mcp/tools/revenue'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return parseInt(value, 10)
  if (value && typeof value === 'object' && 'id' in value) return relationId((value as { id: unknown }).id)
  return null
}

type BookingStat = {
  confirmedCount: number
  waitingCount: number
  cancelledCount: number
  confirmed: Array<{ bookingId: number; userId: number | null; timeslotId: number }>
}

async function loadTimeslotBookingStats(ctx: McpAuthContext, timeslotIds: number[]) {
  const stats = new Map<number, BookingStat>()
  for (const id of timeslotIds) {
    stats.set(id, { confirmedCount: 0, waitingCount: 0, cancelledCount: 0, confirmed: [] })
  }
  if (timeslotIds.length === 0) return stats

  for (const ids of chunkIds(timeslotIds, 200)) {
    let page = 1
    while (page <= 50) {
      const result = await ctx.payload.find({
        collection: 'bookings',
        where: tenantWhere(ctx, { timeslot: { in: ids } }),
        limit: 100,
        page,
        depth: 0,
        ...mcpFindArgs(ctx),
      })
      for (const doc of result.docs) {
        const row = asRecord(doc)
        const timeslotId = relationId(row.timeslot)
        const bookingId = typeof row.id === 'number' ? row.id : null
        if (timeslotId == null || bookingId == null) continue
        const bucket = stats.get(timeslotId)
        if (!bucket) continue
        if (row.status === 'confirmed') {
          bucket.confirmedCount += 1
          bucket.confirmed.push({
            bookingId,
            userId: relationId(row.user),
            timeslotId,
          })
        } else if (row.status === 'waiting') {
          bucket.waitingCount += 1
        } else if (row.status === 'cancelled') {
          bucket.cancelledCount += 1
        }
      }
      if (!result.hasNextPage) break
      page += 1
    }
  }
  return stats
}

async function revenueByTimeslot(
  ctx: McpAuthContext,
  stats: Map<number, BookingStat>,
): Promise<Map<number, number>> {
  const revenue = new Map<number, number>()
  if (!canReadRevenue(ctx)) return revenue
  const candidates = [...stats.values()].flatMap((bucket) => bucket.confirmed)
  const attributed = await attributeBookingRevenueCents(ctx.payload, candidates, ctx.tenantId)
  for (const [timeslotId, bucket] of stats) {
    let total = 0
    for (const booking of bucket.confirmed) {
      total += attributed.get(booking.bookingId) ?? 0
    }
    revenue.set(timeslotId, total)
  }
  return revenue
}

function classRow(
  ctx: McpAuthContext,
  doc: Record<string, unknown>,
  stats: BookingStat | undefined,
  revenueCents: number | undefined,
) {
  const summary = timeslotSummary(doc, ctx.timeZone)
  const confirmedCount = stats?.confirmedCount ?? 0
  const waitingCount = stats?.waitingCount ?? 0
  const capacity = typeof summary.capacity === 'number' ? summary.capacity : null
  const remainingCapacity =
    typeof summary.remainingCapacity === 'number'
      ? summary.remainingCapacity
      : capacity != null
        ? Math.max(0, capacity - confirmedCount)
        : null
  return {
    ...summary,
    remainingCapacity,
    bookedCount: confirmedCount + waitingCount,
    confirmedCount,
    waitingCount,
    cancelledCount: stats?.cancelledCount ?? 0,
    occupancyPercent:
      capacity && capacity > 0 ? Math.round((confirmedCount / capacity) * 1000) / 10 : null,
    ...(canReadRevenue(ctx) ? { revenueCents: revenueCents ?? 0 } : {}),
  }
}

export async function getStudio(ctx: McpAuthContext) {
  const tenant = await ctx.payload.findByID({
    collection: 'tenants',
    id: ctx.tenantId,
    depth: 0,
    ...mcpFindArgs(ctx),
  })
  const locations = await ctx.payload.find({
    collection: 'locations',
    where: { tenant: { equals: ctx.tenantId } },
    limit: 50,
    depth: 0,
    ...mcpFindArgs(ctx),
  })
  const branchIds =
    ctx.branchScope.kind === 'ids' ? new Set(ctx.branchScope.ids) : null
  return {
    id: ctx.tenantId,
    name: (tenant as { name?: unknown } | null)?.name ?? ctx.tenantName,
    slug: (tenant as { slug?: unknown } | null)?.slug ?? null,
    timeZone: ctx.timeZone,
    publicUrl: getTenantSiteURL(tenant as never),
    locations: locations.docs
      .filter((doc) => !branchIds || branchIds.has(doc.id as number))
      .map((doc) => ({
        id: doc.id,
        name: (doc as { name?: unknown }).name ?? null,
        slug: (doc as { slug?: unknown }).slug ?? null,
        address: (doc as { address?: unknown }).address ?? null,
        timeZone: (doc as { timeZone?: unknown }).timeZone ?? ctx.timeZone,
      })),
  }
}

export async function listClasses(
  ctx: McpAuthContext,
  input: { dateFrom?: string; dateTo?: string; branchId?: number; limit?: number; page?: number },
) {
  const range = resolveDateRange({
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    timeZone: ctx.timeZone,
  })
  const bounds = zonedRangeBounds(range.dateFrom, range.dateTo, ctx.timeZone)
  const extra: Record<string, unknown> = {
    and: [
      { startTime: { greater_than_equal: bounds.startIso } },
      { startTime: { less_than_equal: bounds.endIso } },
    ],
  }
  if (input.branchId != null) {
    extra.and = [...(extra.and as object[]), { branch: { equals: input.branchId } }]
  }
  const limit = clampPageSize(input.limit)
  const page = clampPage(input.page)
  const result = await findTenantDocs(ctx, {
    collection: 'timeslots',
    where: extra as never,
    limit,
    page,
    depth: 1,
    sort: 'startTime',
  })
  const timeslotIds = result.docs
    .map((doc) => doc.id)
    .filter((id): id is number => typeof id === 'number')
  const stats = await loadTimeslotBookingStats(ctx, timeslotIds)
  const revenue = await revenueByTimeslot(ctx, stats)
  return {
    timeZone: ctx.timeZone,
    dateFrom: range.dateFrom,
    dateTo: range.dateTo,
    ...pageMeta({ page, limit, totalDocs: result.totalDocs }),
    classes: result.docs.map((doc) => {
      const row = asRecord(doc)
      const id = typeof row.id === 'number' ? row.id : 0
      return classRow(ctx, row, stats.get(id), revenue.get(id))
    }),
  }
}

export async function getClass(ctx: McpAuthContext, input: { classId: number }) {
  const doc = await ctx.payload.findByID({
    collection: 'timeslots',
    id: input.classId,
    depth: 1,
    ...mcpFindArgs(ctx),
  })
  const row = asRecord(doc)
  if (relationId(row.tenant) !== ctx.tenantId) {
    throw new Error('Class not found')
  }
  if (ctx.branchScope.kind === 'ids') {
    const branchId = relationId(row.branch)
    if (branchId == null || !ctx.branchScope.ids.includes(branchId)) {
      throw new Error('Class not found')
    }
  }
  const stats = await loadTimeslotBookingStats(ctx, [input.classId])
  const bucket = stats.get(input.classId)
  const revenue = await revenueByTimeslot(ctx, stats)
  const facts = await loadPaymentFacts(
    ctx,
    (bucket?.confirmed ?? []).map((booking) => booking.bookingId),
  )
  return {
    ...classRow(ctx, row, bucket, revenue.get(input.classId)),
    paymentMix: paymentMixFromFacts(
      (bucket?.confirmed ?? []).map((booking) => facts.get(booking.bookingId)),
    ),
    timeZone: ctx.timeZone,
  }
}

async function timeslotIdsForBookingScope(
  ctx: McpAuthContext,
  input: { classId?: number; dateFrom?: string; dateTo?: string },
) {
  const needsTimeslotScope = Boolean(input.dateFrom || input.dateTo) || ctx.branchScope.kind === 'ids'
  if (!needsTimeslotScope) return null
  const range = resolveDateRange({
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    timeZone: ctx.timeZone,
  })
  const bounds = zonedRangeBounds(range.dateFrom, range.dateTo, ctx.timeZone)
  const classWhere: Record<string, unknown>[] = []
  if (input.dateFrom || input.dateTo) {
    classWhere.push(
      { startTime: { greater_than_equal: bounds.startIso } },
      { startTime: { less_than_equal: bounds.endIso } },
    )
  }
  if (input.classId != null) classWhere.push({ id: { equals: input.classId } })
  const classes = await findTenantDocs(ctx, {
    collection: 'timeslots',
    where: classWhere.length ? ({ and: classWhere } as never) : undefined,
    limit: 500,
    depth: 0,
  })
  return classes.docs.map((doc) => doc.id)
}

export async function listBookings(
  ctx: McpAuthContext,
  input: {
    classId?: number
    dateFrom?: string
    dateTo?: string
    memberId?: number
    status?: string
    paymentMethod?: string
    dropInOnly?: boolean
    limit?: number
    page?: number
  },
) {
  const extra: Record<string, unknown>[] = []
  if (input.classId != null) extra.push({ timeslot: { equals: input.classId } })
  if (input.memberId != null) extra.push({ user: { equals: input.memberId } })
  if (input.status) extra.push({ status: { equals: input.status } })
  const scopedIds = await timeslotIdsForBookingScope(ctx, input)
  if (scopedIds) {
    if (scopedIds.length === 0) {
      return {
        ...pageMeta({ page: clampPage(input.page), limit: clampPageSize(input.limit), totalDocs: 0 }),
        bookings: [],
      }
    }
    extra.push({ timeslot: { in: scopedIds } })
  }
  const paymentBookingIds = await bookingIdsForPaymentFilter(ctx, {
    paymentMethod: input.paymentMethod,
    dropInOnly: input.dropInOnly,
  })
  if (paymentBookingIds) {
    if (paymentBookingIds.length === 0) {
      return {
        ...pageMeta({ page: clampPage(input.page), limit: clampPageSize(input.limit), totalDocs: 0 }),
        bookings: [],
      }
    }
    extra.push({ id: { in: paymentBookingIds } })
  }
  const limit = clampPageSize(input.limit)
  const page = clampPage(input.page)
  const result = await ctx.payload.find({
    collection: 'bookings',
    where: tenantWhere(ctx, extra.length ? ({ and: extra } as never) : undefined),
    limit,
    page,
    depth: 1,
    sort: '-createdAt',
    ...mcpFindArgs(ctx),
  })
  const bookingIds = result.docs
    .map((doc) => doc.id)
    .filter((id): id is number => typeof id === 'number')
  const facts = await loadPaymentFacts(ctx, bookingIds)
  return {
    ...pageMeta({ page, limit, totalDocs: result.totalDocs }),
    bookings: result.docs.map((doc) => {
      const row = asRecord(doc)
      const user = asRecord(row.user)
      const bookingId = typeof row.id === 'number' ? row.id : 0
      const fact = facts.get(bookingId)
      const paymentMethod =
        fact?.paymentMethod ??
        (typeof row.paymentMethodUsed === 'string' ? row.paymentMethodUsed : null)
      return {
        id: row.id,
        status: row.status ?? null,
        createdAt: row.createdAt ?? null,
        classId: relationId(row.timeslot),
        memberId: relationId(row.user),
        paymentMethod,
        isDropIn: fact?.isDropIn ?? false,
        dropInId: fact?.dropInId ?? null,
        classPassId: fact?.classPassId ?? relationId(row.classPassIdUsed),
        subscriptionId: fact?.subscriptionId ?? relationId(row.subscriptionIdUsed),
        ...(canReadRevenue(ctx) ? { amountCents: fact?.amountCents ?? null } : {}),
        member: publicUserFields({
          user,
          includeContact: false,
          includeAdminFields: ctx.isTenantAdmin || ctx.isSuperAdmin,
        }),
      }
    }),
  }
}

export async function findMember(
  ctx: McpAuthContext,
  input: { query: string; includeContact?: boolean; limit?: number },
) {
  const query = input.query.trim()
  if (!query) return { members: [] }
  const or: Record<string, unknown>[] = [{ name: { contains: query } }]
  if (ctx.isTenantAdmin || ctx.isSuperAdmin) {
    or.push({ email: { contains: query } })
  }
  const docs = await findPinnedTenantMembers(ctx, {
    extra: { or } as never,
    limit: clampPageSize(input.limit),
  })
  return {
    members: docs.map((doc) => {
      const row = asRecord(doc)
      return publicUserFields({
        user: row,
        includeContact: Boolean(input.includeContact) && (ctx.isTenantAdmin || ctx.isSuperAdmin),
        includeAdminFields: ctx.isTenantAdmin || ctx.isSuperAdmin,
      })
    }),
  }
}

function membershipRow(doc: unknown) {
  const row = asRecord(doc)
  const plan = asRecord(row.plan)
  const user = asRecord(row.user)
  return {
    id: row.id,
    memberId: relationId(row.user),
    memberName: typeof user.name === 'string' ? user.name : null,
    planId: relationId(row.plan),
    planName: typeof plan.name === 'string' ? plan.name : null,
    status: row.status ?? null,
    startDate: row.startDate ?? null,
    endDate: row.endDate ?? null,
    cancelAt: row.cancelAt ?? null,
    createdAt: row.createdAt ?? null,
  }
}

function classPassRow(doc: unknown) {
  const row = asRecord(doc)
  const type = asRecord(row.type)
  const user = asRecord(row.user)
  return {
    id: row.id,
    memberId: relationId(row.user),
    memberName: typeof user.name === 'string' ? user.name : null,
    typeId: relationId(row.type),
    typeName: typeof type.name === 'string' ? type.name : null,
    status: row.status ?? null,
    remaining: row.quantity ?? null,
    expirationDate: row.expirationDate ?? null,
    purchasedAt: row.purchasedAt ?? null,
    createdAt: row.createdAt ?? null,
  }
}

export async function listMemberships(
  ctx: McpAuthContext,
  input: { status?: string; memberId?: number; limit?: number; page?: number },
) {
  if (ctx.isLocationManagerOnly) {
    throw new Error('Membership lists are not available for this role')
  }
  const extra: Record<string, unknown>[] = [{ tenant: { equals: ctx.tenantId } }]
  if (input.status) extra.push({ status: { equals: input.status } })
  if (input.memberId != null) extra.push({ user: { equals: input.memberId } })
  const limit = clampPageSize(input.limit)
  const page = clampPage(input.page)
  const result = await findCollectionOrEmpty(ctx, {
    collection: 'subscriptions',
    where: { and: extra } as never,
    limit,
    page,
    depth: 1,
    sort: '-createdAt',
  })
  return {
    ...pageMeta({ page, limit, totalDocs: result.totalDocs }),
    memberships: result.docs.map(membershipRow),
  }
}

export async function listClassPasses(
  ctx: McpAuthContext,
  input: {
    status?: string
    memberId?: number
    expiringBefore?: string
    limit?: number
    page?: number
  },
) {
  if (ctx.isLocationManagerOnly) {
    throw new Error('Class pass lists are not available for this role')
  }
  const extra: Record<string, unknown>[] = [{ tenant: { equals: ctx.tenantId } }]
  if (input.status) extra.push({ status: { equals: input.status } })
  if (input.memberId != null) extra.push({ user: { equals: input.memberId } })
  if (input.expiringBefore) extra.push({ expirationDate: { less_than_equal: input.expiringBefore } })
  const limit = clampPageSize(input.limit)
  const page = clampPage(input.page)
  const result = await findCollectionOrEmpty(ctx, {
    collection: 'class-passes',
    where: { and: extra } as never,
    limit,
    page,
    depth: 1,
    sort: 'expirationDate',
  })
  return {
    ...pageMeta({ page, limit, totalDocs: result.totalDocs }),
    passes: result.docs.map(classPassRow),
  }
}

export async function getMember(
  ctx: McpAuthContext,
  input: { memberId: number; includeContact?: boolean },
) {
  const found = await findPinnedTenantMembers(ctx, {
    extra: { id: { equals: input.memberId } },
    limit: 1,
  })
  const member = found[0]
  if (!member) throw new Error('Member not found')
  const row = asRecord(member)
  const includeContact = Boolean(input.includeContact) && (ctx.isTenantAdmin || ctx.isSuperAdmin)
  const memberships = await findCollectionOrEmpty(ctx, {
    collection: 'subscriptions',
    where: {
      and: [{ tenant: { equals: ctx.tenantId } }, { user: { equals: input.memberId } }],
    },
    limit: 20,
    depth: 1,
  })
  const passes = await findCollectionOrEmpty(ctx, {
    collection: 'class-passes',
    where: {
      and: [{ tenant: { equals: ctx.tenantId } }, { user: { equals: input.memberId } }],
    },
    limit: 20,
    depth: 1,
  })
  const bookings = await ctx.payload.find({
    collection: 'bookings',
    where: {
      and: [
        { tenant: { equals: ctx.tenantId } },
        { user: { equals: input.memberId } },
        { status: { in: ['confirmed', 'waiting', 'pending'] } },
      ],
    },
    limit: 20,
    depth: 1,
    sort: '-createdAt',
    ...mcpFindArgs(ctx),
  })
  return {
    member: publicUserFields({
      user: row,
      includeContact,
      includeAdminFields: ctx.isTenantAdmin || ctx.isSuperAdmin,
    }),
    memberships: memberships.docs.map(membershipRow),
    passes: passes.docs.map(classPassRow),
    upcomingBookings: bookings.docs
      .filter((doc) => {
        if (ctx.branchScope.kind !== 'ids') return true
        const timeslot = asRecord((doc as { timeslot?: unknown }).timeslot)
        const branchId = relationId(timeslot.branch)
        return branchId != null && ctx.branchScope.ids.includes(branchId)
      })
      .map((doc) => ({
        id: doc.id,
        status: (doc as { status?: unknown }).status ?? null,
        class: timeslotSummary(asRecord((doc as { timeslot?: unknown }).timeslot), ctx.timeZone),
      })),
  }
}

export async function getAnalytics(
  ctx: McpAuthContext,
  input: { dateFrom?: string; dateTo?: string; branchId?: number },
) {
  if (!ctx.canReadAnalytics) {
    throw new Error('Analytics is not available for this role')
  }
  const range = resolveDateRange({
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    timeZone: ctx.timeZone,
    defaultDays: 6,
  })
  const bundle = await getAnalyticsDashboardBundle(
    ctx.payload,
    {
      dateFrom: range.dateFrom,
      dateTo: range.dateTo,
      tenantId: ctx.tenantId,
      branchId: input.branchId,
    },
    {
      includeTopCustomers: ctx.isTenantAdmin || ctx.isSuperAdmin,
      includeLikelyChurnCustomers: ctx.isTenantAdmin || ctx.isSuperAdmin,
      includeRevenueEstimate: ctx.isTenantAdmin || ctx.isSuperAdmin,
    },
  )
  const summary = { ...bundle.summary }
  if (ctx.isStaffOnly) {
    summary.revenueEstimateCents = 0
    summary.grossVolumeCents = 0
  }
  const admin = ctx.isTenantAdmin || ctx.isSuperAdmin
  return {
    timeZone: ctx.timeZone,
    dateFrom: range.dateFrom,
    dateTo: range.dateTo,
    summary,
    bookingsOverTime: bundle.bookingsOverTime,
    topCustomers: admin ? bundle.topCustomers : [],
    likelyChurnCustomers: admin ? bundle.likelyChurnCustomers : [],
    likelyChurnCustomersTotal: admin ? bundle.likelyChurnCustomersTotal : 0,
  }
}

export const MCP_TOOL_HANDLERS = {
  get_studio: getStudio,
  list_classes: listClasses,
  get_class: getClass,
  list_bookings: listBookings,
  find_member: findMember,
  get_member: getMember,
  list_memberships: listMemberships,
  list_class_passes: listClassPasses,
  get_analytics: getAnalytics,
} as const
