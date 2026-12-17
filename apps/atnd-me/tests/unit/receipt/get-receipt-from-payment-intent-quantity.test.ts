/**
 * Success receipt after drop-in payment must count every slot paid for.
 * Quantity 2 creates 2 bookings + 2 transactions sharing one PaymentIntent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const retrieve = vi.fn()

vi.mock('@/lib/stripe/platform', () => ({
  getPlatformStripe: () => ({
    paymentIntents: { retrieve },
  }),
}))

vi.mock('@repo/shared-services', () => ({
  attachProductAllowLists: vi.fn(async () => undefined),
  relationId: (value: unknown) => {
    if (value == null) return null
    if (typeof value === 'object' && value !== null && 'id' in value) {
      return (value as { id: number }).id
    }
    return typeof value === 'number' ? value : null
  },
}))

vi.mock('@repo/shared-utils/timezone', () => ({
  resolveTimeZone: () => 'Europe/Dublin',
  resolveTimeslotTimeZone: () => 'Europe/Dublin',
}))

import { getReceiptFromPaymentIntent } from '@/lib/receipt/get-receipt-data'

const USER_ID = 5
const TIMESLOT_ID = 10
const PI_ID = 'pi_multi_qty'

function timeslotDoc() {
  return {
    id: TIMESLOT_ID,
    startTime: '2026-12-20T10:00:00.000Z',
    endTime: '2026-12-20T11:00:00.000Z',
    date: '2026-12-20',
    timeZone: 'Europe/Dublin',
    tenant: { timeZone: 'Europe/Dublin' },
    eventType: { name: 'Open Mat', paymentMethods: { allowedDropIn: 1 } },
  }
}

describe('getReceiptFromPaymentIntent multi-quantity drop-in', () => {
  beforeEach(() => {
    retrieve.mockReset()
    retrieve.mockResolvedValue({
      id: PI_ID,
      status: 'succeeded',
      amount: 3000,
      currency: 'eur',
      metadata: {
        userId: String(USER_ID),
        timeslotId: String(TIMESLOT_ID),
        quantity: '2',
        holdId: '50',
      },
    })
  })

  it('counts 2 slots when transactions return booking as numeric ids (Payload select shape)', async () => {
    const find = vi.fn(async (args: { collection: string; where?: unknown }) => {
      if (args.collection === 'transactions') {
        return {
          docs: [{ booking: 101 }, { booking: 102 }],
          totalDocs: 2,
        }
      }
      if (args.collection === 'bookings') {
        // Fallback path: load by ids or recent user+timeslot bookings
        return {
          docs: [
            { id: 101, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
            { id: 102, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
          ],
          totalDocs: 2,
        }
      }
      return { docs: [], totalDocs: 0 }
    })

    const findByID = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === 'timeslots') return timeslotDoc()
      return null
    })

    const payload = {
      find,
      findByID,
      config: { admin: { timezones: { defaultTimezone: 'Europe/Dublin' } } },
    }

    const receipt = await getReceiptFromPaymentIntent(payload as never, PI_ID, USER_ID)

    expect(receipt?.bookingCount).toBe(2)
  })

  it('counts 2 slots when transactions return populated bookings for the payer', async () => {
    const find = vi.fn(async (args: { collection: string; where?: any }) => {
      if (args.collection === 'transactions') {
        return {
          docs: [
            {
              booking: { id: 101, user: USER_ID, timeslot: TIMESLOT_ID },
            },
            {
              booking: { id: 102, user: USER_ID, timeslot: TIMESLOT_ID },
            },
          ],
          totalDocs: 2,
        }
      }
      if (args.collection === 'bookings') {
        const inIds: number[] | undefined = args.where?.id?.in
        const docs = [
          { id: 101, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
          { id: 102, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
        ].filter((doc) => !inIds || inIds.includes(doc.id))
        return { docs, totalDocs: docs.length }
      }
      return { docs: [], totalDocs: 0 }
    })

    const findByID = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === 'timeslots') return timeslotDoc()
      return null
    })

    const payload = {
      find,
      findByID,
      config: { admin: { timezones: { defaultTimezone: 'Europe/Dublin' } } },
    }

    const receipt = await getReceiptFromPaymentIntent(payload as never, PI_ID, USER_ID)

    expect(receipt?.bookingCount).toBe(2)
  })

  it('does not count prior timeslot bookings when falling back via PaymentIntent metadata quantity', async () => {
    // No transactions yet / booking ids only on PI metadata path with quantity.
    const allOnTimeslot = [
      { id: 200, timeslot: TIMESLOT_ID },
      { id: 201, timeslot: TIMESLOT_ID },
      { id: 99, timeslot: TIMESLOT_ID },
    ]
    const find = vi.fn(async (args: { collection: string; where?: any; limit?: number }) => {
      if (args.collection === 'transactions') {
        return { docs: [], totalDocs: 0 }
      }
      if (args.collection === 'bookings') {
        // Payload respects limit: with quantity=2 we only get the 2 most recent.
        const limit = typeof args.limit === 'number' ? args.limit : allOnTimeslot.length
        const docs = allOnTimeslot.slice(0, limit)
        return { docs, totalDocs: docs.length }
      }
      return { docs: [], totalDocs: 0 }
    })

    const findByID = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === 'timeslots') return timeslotDoc()
      return null
    })

    const payload = {
      find,
      findByID,
      config: { admin: { timezones: { defaultTimezone: 'Europe/Dublin' } } },
    }

    const receipt = await getReceiptFromPaymentIntent(payload as never, PI_ID, USER_ID)

    expect(receipt?.bookingCount).toBe(2)
  })

  it('counts 2 slots when transaction bookings lack user (select/depth omits nested fields)', async () => {
    // Payload select:{ booking: true } may return { id } without nested user/timeslot.
    // Receipt must still resolve those booking ids (not fall back to every booking on the timeslot).
    const find = vi.fn(async (args: { collection: string; where?: any }) => {
      if (args.collection === 'transactions') {
        return {
          docs: [{ booking: { id: 101 } }, { booking: { id: 102 } }],
          totalDocs: 2,
        }
      }
      if (args.collection === 'bookings') {
        const inIds: number[] | undefined = args.where?.id?.in
        const docs = [
          { id: 101, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
          { id: 102, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
          { id: 99, timeslot: TIMESLOT_ID, user: USER_ID, status: 'confirmed' },
        ].filter((doc) => !inIds || inIds.includes(doc.id))
        return { docs, totalDocs: docs.length }
      }
      return { docs: [], totalDocs: 0 }
    })

    const findByID = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === 'timeslots') return timeslotDoc()
      return null
    })

    const payload = {
      find,
      findByID,
      config: { admin: { timezones: { defaultTimezone: 'Europe/Dublin' } } },
    }

    const receipt = await getReceiptFromPaymentIntent(payload as never, PI_ID, USER_ID)

    expect(receipt?.bookingCount).toBe(2)
  })
})
