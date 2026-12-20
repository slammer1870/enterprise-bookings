import type { Payload } from 'payload'
import type { DiscountTier } from '@repo/shared-types'

import {
  attributedDropInRevenueCents,
  type PromoDiscount,
} from '@/lib/analytics/dropInRevenue'
import { chunkIds, TIMESLOT_ID_IN_CHUNK_SIZE } from '@/lib/analytics/analyticsBookingsWhere'

const UNLIMITED_MEMBERSHIP_MIN_SESSIONS = 8

type BookingCandidate = {
  bookingId: number
  userId: number | null
  timeslotId: number | null
}

function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number.parseInt(value, 10)
  if (value && typeof value === 'object' && 'id' in value) {
    return relationId((value as { id: unknown }).id)
  }
  return null
}

function priceToCents(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.round(value * 100)
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n) && n >= 0) return Math.round(n * 100)
  }
  return 0
}

function coerceNonNegInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.round(value)
  return null
}

/**
 * Attribute confirmed-booking revenue with the same drop-in, class-pass, and
 * membership rules as the analytics dashboard. Called only after MCP auth.
 */
export async function attributeBookingRevenueCents(
  payload: Payload,
  candidates: BookingCandidate[],
  tenantId: number,
): Promise<Map<number, number>> {
  const revenueByBookingId = new Map<number, number>()
  if (candidates.length === 0) return revenueByBookingId

  const transactionByBookingId = new Map<
    number,
    {
      paymentMethod?: string
      dropInId?: unknown
      classPassId?: unknown
      subscriptionId?: unknown
      amountCents?: unknown
    }
  >()

  for (const ids of chunkIds(
    candidates.map((candidate) => candidate.bookingId),
    TIMESLOT_ID_IN_CHUNK_SIZE,
  )) {
    const result = await payload.find({
      collection: 'transactions',
      where: { and: [{ tenant: { equals: tenantId } }, { booking: { in: ids } }] },
      limit: ids.length,
      depth: 0,
      overrideAccess: true,
    })
    for (const row of result.docs) {
      const bookingId = relationId((row as { booking?: unknown }).booking)
      if (bookingId != null) transactionByBookingId.set(bookingId, row as never)
    }
  }

  const dropInIds = new Set<number>()
  const classPassIds = new Set<number>()
  const subscriptionIds = new Set<number>()
  for (const tx of transactionByBookingId.values()) {
    const dropInId = relationId(tx.dropInId)
    const classPassId = relationId(tx.classPassId)
    const subscriptionId = relationId(tx.subscriptionId)
    if (dropInId != null) dropInIds.add(dropInId)
    if (classPassId != null) classPassIds.add(classPassId)
    if (subscriptionId != null) subscriptionIds.add(subscriptionId)
  }

  const [dropIns, classPasses, subscriptions] = await Promise.all([
    dropInIds.size
      ? payload.find({
          collection: 'drop-ins',
          where: { id: { in: [...dropInIds] } },
          limit: dropInIds.size,
          depth: 0,
          overrideAccess: true,
        })
      : Promise.resolve({ docs: [] }),
    classPassIds.size
      ? payload.find({
          collection: 'class-passes',
          where: { id: { in: [...classPassIds] } },
          limit: classPassIds.size,
          depth: 0,
          overrideAccess: true,
        })
      : Promise.resolve({ docs: [] }),
    subscriptionIds.size
      ? payload.find({
          collection: 'subscriptions',
          where: { id: { in: [...subscriptionIds] } },
          limit: subscriptionIds.size,
          depth: 0,
          overrideAccess: true,
        })
      : Promise.resolve({ docs: [] }),
  ])

  const dropInById = new Map<number, { priceEuros: number; discountTiers: DiscountTier[] }>()
  for (const row of dropIns.docs) {
    const doc = row as { id?: number; price?: unknown; discountTiers?: DiscountTier[] | null }
    if (typeof doc.id === 'number') {
      dropInById.set(doc.id, {
        priceEuros: typeof doc.price === 'number' ? doc.price : Number(doc.price) || 0,
        discountTiers: Array.isArray(doc.discountTiers) ? doc.discountTiers : [],
      })
    }
  }

  const classPassTypeByPassId = new Map<number, number>()
  const classPassTypeIds = new Set<number>()
  for (const row of classPasses.docs) {
    const passId = relationId((row as { id?: unknown }).id)
    const typeId = relationId((row as { type?: unknown }).type)
    if (passId != null && typeId != null) {
      classPassTypeByPassId.set(passId, typeId)
      classPassTypeIds.add(typeId)
    }
  }

  const classPassTypes = classPassTypeIds.size
    ? await payload.find({
        collection: 'class-pass-types',
        where: { id: { in: [...classPassTypeIds] } },
        limit: classPassTypeIds.size,
        depth: 0,
        overrideAccess: true,
      })
    : { docs: [] }
  const classPassValueByTypeId = new Map<number, number>()
  for (const row of classPassTypes.docs) {
    const doc = row as { id?: number; quantity?: unknown; priceInformation?: { price?: unknown } }
    if (typeof doc.id !== 'number' || typeof doc.quantity !== 'number' || doc.quantity <= 0) continue
    classPassValueByTypeId.set(doc.id, Math.round(priceToCents(doc.priceInformation?.price) / doc.quantity))
  }

  const planIds = new Set<number>()
  const subscriptionById = new Map<number, { userId: number | null; planId: number | null }>()
  for (const row of subscriptions.docs) {
    const id = relationId((row as { id?: unknown }).id)
    if (id == null) continue
    const planId = relationId((row as { plan?: unknown }).plan)
    subscriptionById.set(id, {
      userId: relationId((row as { user?: unknown }).user),
      planId,
    })
    if (planId != null) planIds.add(planId)
  }

  const plans = planIds.size
    ? await payload.find({
        collection: 'plans',
        where: { id: { in: [...planIds] } },
        limit: planIds.size,
        depth: 0,
        overrideAccess: true,
      })
    : { docs: [] }
  const planById = new Map<number, { priceCents: number; sessions: number | null }>()
  for (const row of plans.docs) {
    const doc = row as {
      id?: number
      priceInformation?: { price?: unknown }
      sessionsInformation?: { sessions?: unknown }
    }
    if (typeof doc.id !== 'number') continue
    const sessions = doc.sessionsInformation?.sessions
    planById.set(doc.id, {
      priceCents: priceToCents(doc.priceInformation?.price),
      sessions: typeof sessions === 'number' && sessions > 0 ? sessions : null,
    })
  }

  const bookingsByUser = new Map<number, number>()
  for (const candidate of candidates) {
    if (candidate.userId != null) {
      bookingsByUser.set(candidate.userId, (bookingsByUser.get(candidate.userId) ?? 0) + 1)
    }
  }

  for (const candidate of candidates) {
    const tx = transactionByBookingId.get(candidate.bookingId)
    if (!tx) {
      revenueByBookingId.set(candidate.bookingId, 0)
      continue
    }
    if (tx.paymentMethod === 'stripe') {
      const dropInId = relationId(tx.dropInId)
      const dropIn = dropInId != null ? dropInById.get(dropInId) : undefined
      revenueByBookingId.set(
        candidate.bookingId,
        attributedDropInRevenueCents({
          listPriceEuros: dropIn?.priceEuros ?? 0,
          discountTiers: dropIn?.discountTiers,
          trialable: false,
          promo: null as PromoDiscount | null,
          storedAmountCents: coerceNonNegInt(tx.amountCents),
        }),
      )
      continue
    }
    if (tx.paymentMethod === 'class_pass') {
      const passId = relationId(tx.classPassId)
      const typeId = passId != null ? classPassTypeByPassId.get(passId) : undefined
      revenueByBookingId.set(
        candidate.bookingId,
        typeId != null ? (classPassValueByTypeId.get(typeId) ?? 0) : 0,
      )
      continue
    }
    if (tx.paymentMethod === 'subscription') {
      const subscriptionId = relationId(tx.subscriptionId)
      const subscription = subscriptionId != null ? subscriptionById.get(subscriptionId) : undefined
      const plan = subscription?.planId != null ? planById.get(subscription.planId) : undefined
      if (!plan) {
        revenueByBookingId.set(candidate.bookingId, 0)
        continue
      }
      const denominator =
        plan.sessions ??
        Math.max(
          UNLIMITED_MEMBERSHIP_MIN_SESSIONS,
          candidate.userId != null ? (bookingsByUser.get(candidate.userId) ?? 0) : 0,
        )
      revenueByBookingId.set(candidate.bookingId, Math.round(plan.priceCents / denominator))
      continue
    }
    revenueByBookingId.set(candidate.bookingId, 0)
  }

  return revenueByBookingId
}
