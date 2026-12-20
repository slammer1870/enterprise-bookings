import type { Where } from 'payload'

import { chunkIds } from '@/lib/analytics/analyticsBookingsWhere'
import type { McpAuthContext } from '@/lib/mcp/auth'
import { findCollectionOrEmpty } from '@/lib/mcp/tools/helpers'

const BOOKING_ID_CHUNK = 100

export type PaymentFact = {
  paymentMethod: string | null
  isDropIn: boolean
  dropInId: number | null
  classPassId: number | null
  subscriptionId: number | null
  amountCents: number | null
}

function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number.parseInt(value, 10)
  if (value && typeof value === 'object' && 'id' in value) {
    return relationId((value as { id: unknown }).id)
  }
  return null
}

export async function loadPaymentFacts(
  ctx: McpAuthContext,
  bookingIds: number[],
): Promise<Map<number, PaymentFact>> {
  const facts = new Map<number, PaymentFact>()
  const unique = [...new Set(bookingIds.filter((id) => Number.isFinite(id)))]
  if (unique.length === 0) return facts

  for (const ids of chunkIds(unique, BOOKING_ID_CHUNK)) {
    const result = await findCollectionOrEmpty(ctx, {
      collection: 'transactions',
      where: {
        and: [{ tenant: { equals: ctx.tenantId } }, { booking: { in: ids } }],
      } as Where,
      limit: ids.length,
      depth: 0,
    })
    for (const row of result.docs) {
      const bookingId = relationId((row as { booking?: unknown }).booking)
      if (bookingId == null) continue
      const paymentMethod =
        typeof (row as { paymentMethod?: unknown }).paymentMethod === 'string'
          ? String((row as { paymentMethod?: unknown }).paymentMethod)
          : null
      const dropInId = relationId((row as { dropInId?: unknown }).dropInId)
      facts.set(bookingId, {
        paymentMethod,
        isDropIn: paymentMethod === 'stripe' && dropInId != null,
        dropInId,
        classPassId: relationId((row as { classPassId?: unknown }).classPassId),
        subscriptionId: relationId((row as { subscriptionId?: unknown }).subscriptionId),
        amountCents:
          typeof (row as { amountCents?: unknown }).amountCents === 'number'
            ? ((row as { amountCents: number }).amountCents)
            : null,
      })
    }
  }
  return facts
}

export async function bookingIdsForPaymentFilter(
  ctx: McpAuthContext,
  args: { paymentMethod?: string; dropInOnly?: boolean },
): Promise<number[] | null> {
  if (!args.paymentMethod && !args.dropInOnly) return null
  const clauses: Where[] = [{ tenant: { equals: ctx.tenantId } }]
  if (args.paymentMethod) clauses.push({ paymentMethod: { equals: args.paymentMethod } })
  if (args.dropInOnly) {
    clauses.push({ paymentMethod: { equals: 'stripe' } })
    clauses.push({ dropInId: { exists: true } })
  }
  const ids: number[] = []
  let page = 1
  while (page <= 20) {
    const result = await findCollectionOrEmpty(ctx, {
      collection: 'transactions',
      where: { and: clauses },
      limit: 50,
      page,
      depth: 0,
    })
    for (const row of result.docs) {
      const bookingId = relationId((row as { booking?: unknown }).booking)
      if (bookingId != null) ids.push(bookingId)
    }
    if (result.docs.length < 50) break
    page += 1
  }
  return [...new Set(ids)]
}

export function paymentMixFromFacts(facts: Iterable<PaymentFact | undefined>) {
  const mix = {
    stripe: 0,
    dropIn: 0,
    class_pass: 0,
    subscription: 0,
    course_enrollment: 0,
    unknown: 0,
  }
  for (const fact of facts) {
    if (!fact?.paymentMethod) {
      mix.unknown += 1
      continue
    }
    if (fact.isDropIn) mix.dropIn += 1
    else if (fact.paymentMethod === 'stripe') mix.stripe += 1
    else if (fact.paymentMethod === 'class_pass') mix.class_pass += 1
    else if (fact.paymentMethod === 'subscription') mix.subscription += 1
    else if (fact.paymentMethod === 'course_enrollment') mix.course_enrollment += 1
    else mix.unknown += 1
  }
  return mix
}
