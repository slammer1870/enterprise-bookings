import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildLinkedProductSyncPatch,
  getPriceIdFromPriceJSON,
  syncStripeProductToPayload,
} from '@/lib/stripe-connect/webhook/sync-products'

const retrieveProduct = vi.fn()

vi.mock('@/lib/stripe/platform', () => ({
  getPlatformStripe: () => ({
    products: { retrieve: retrieveProduct },
  }),
}))

describe('getPriceIdFromPriceJSON', () => {
  it('reads id from minimal and expanded price JSON', () => {
    expect(getPriceIdFromPriceJSON(JSON.stringify({ id: 'price_1' }))).toBe('price_1')
    expect(
      getPriceIdFromPriceJSON(JSON.stringify({ id: 'price_2', object: 'price', unit_amount: 1000 })),
    ).toBe('price_2')
    expect(getPriceIdFromPriceJSON('not-json')).toBeNull()
  })
})

describe('buildLinkedProductSyncPatch', () => {
  const existing = {
    name: '10 Pack',
    status: 'active',
    stripeProductId: 'prod_1',
    priceJSON: JSON.stringify({ id: 'price_1' }),
    priceInformation: { price: 40 },
  }

  it('returns null when Stripe echo matches Payload (including expanded priceJSON)', () => {
    const patch = buildLinkedProductSyncPatch(existing, {
      name: '10 Pack',
      status: 'active',
      stripeProductId: 'prod_1',
      priceJSON: JSON.stringify({
        id: 'price_1',
        object: 'price',
        unit_amount: 4000,
        currency: 'eur',
      }),
      priceInformation: { price: 40 },
    })
    expect(patch).toBeNull()
  })

  it('patches only changed fields', () => {
    const patch = buildLinkedProductSyncPatch(existing, {
      name: '20 Pack',
      status: 'inactive',
      stripeProductId: 'prod_1',
      priceJSON: JSON.stringify({ id: 'price_1' }),
      priceInformation: { price: 40 },
    })
    expect(patch).toEqual({
      name: '20 Pack',
      status: 'inactive',
    })
  })

  it('rewrites priceJSON when Stripe price id changes', () => {
    const nextPriceJSON = JSON.stringify({ id: 'price_2', unit_amount: 5000 })
    const patch = buildLinkedProductSyncPatch(existing, {
      ...existing,
      priceJSON: nextPriceJSON,
      priceInformation: { price: 50 },
    })
    expect(patch).toEqual({
      priceJSON: nextPriceJSON,
      priceInformation: { price: 50 },
    })
  })
})

describe('syncStripeProductToPayload', () => {
  const update = vi.fn()
  const find = vi.fn()
  const payload = { find, update, logger: { warn: vi.fn(), info: vi.fn() } } as any

  beforeEach(() => {
    vi.clearAllMocks()
    retrieveProduct.mockResolvedValue({
      id: 'prod_1',
      name: '10 Pack',
      active: true,
      default_price: {
        id: 'price_1',
        object: 'price',
        type: 'one_time',
        unit_amount: 4000,
        currency: 'eur',
      },
    })
    find.mockResolvedValue({
      docs: [
        {
          id: 11,
          name: '10 Pack',
          status: 'active',
          stripeProductId: 'prod_1',
          priceJSON: JSON.stringify({ id: 'price_1' }),
          priceInformation: { price: 40 },
        },
      ],
    })
  })

  it('does not update Payload when webhook data is already in sync', async () => {
    await syncStripeProductToPayload({
      payload,
      tenantId: 1,
      accountId: 'acct_1',
      stripeProductId: 'prod_1',
    })

    expect(update).not.toHaveBeenCalled()
  })

  it('updates Payload when Stripe name changed', async () => {
    retrieveProduct.mockResolvedValue({
      id: 'prod_1',
      name: 'Renamed Pack',
      active: true,
      default_price: {
        id: 'price_1',
        object: 'price',
        type: 'one_time',
        unit_amount: 4000,
        currency: 'eur',
      },
    })

    await syncStripeProductToPayload({
      payload,
      tenantId: 1,
      accountId: 'acct_1',
      stripeProductId: 'prod_1',
    })

    expect(update).toHaveBeenCalled()
    for (const call of update.mock.calls) {
      expect(call[0].data).toEqual({ name: 'Renamed Pack' })
      expect(call[0].context.skipStripeSync).toBe(true)
    }
  })
})
