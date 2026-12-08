import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildDiscountCodeSyncPatch,
  mapStripeCouponToPayloadFields,
  syncStripePromotionCodeToPayload,
  syncStripeCouponFieldsToExistingDocs,
  archiveDiscountByStripeCouponId,
} from '@/lib/stripe-connect/webhook/sync-discount-codes'

describe('mapStripeCouponToPayloadFields', () => {
  it('maps percent_off', () => {
    const mapped = mapStripeCouponToPayloadFields({
      percent_off: 20,
      duration: 'once',
    })
    expect(mapped).toMatchObject({
      type: 'percentage_off',
      value: 20,
      currency: null,
      duration: 'once',
    })
  })

  it('maps amount_off to currency units', () => {
    const mapped = mapStripeCouponToPayloadFields({
      amount_off: 1050,
      currency: 'eur',
      duration: 'once',
    })
    expect(mapped).toMatchObject({
      type: 'amount_off',
      value: 10.5,
      currency: 'eur',
      duration: 'once',
    })
  })
})

describe('buildDiscountCodeSyncPatch', () => {
  const existing = {
    id: 1,
    name: 'Summer',
    code: 'SUMMER20',
    type: 'percentage_off',
    value: 20,
    currency: null,
    duration: 'once',
    durationInMonths: null,
    maxRedemptions: null,
    redeemBy: '2026-12-31T00:00:00.000Z',
    status: 'active',
    stripeCouponId: 'coup_1',
    stripePromotionCodeId: 'promo_1',
  }

  it('returns null when webhook echo matches existing fields', () => {
    expect(
      buildDiscountCodeSyncPatch(existing, {
        name: 'Summer',
        code: 'summer20',
        type: 'percentage_off',
        value: 20,
        currency: null,
        duration: 'once',
        durationInMonths: null,
        maxRedemptions: null,
        redeemBy: '2026-12-31',
        status: 'active',
        stripeCouponId: 'coup_1',
        stripePromotionCodeId: 'promo_1',
      }),
    ).toBeNull()
  })

  it('patches only changed fields', () => {
    expect(
      buildDiscountCodeSyncPatch(existing, {
        ...existing,
        status: 'archived',
        maxRedemptions: 10,
      }),
    ).toEqual({
      status: 'archived',
      maxRedemptions: 10,
    })
  })
})

describe('discount webhook sync no-op updates', () => {
  const update = vi.fn()
  const find = vi.fn()
  const create = vi.fn()
  const payload = { find, update, create } as any

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('skips promotion sync update when already in sync', async () => {
    find.mockResolvedValue({
      docs: [
        {
          id: 11,
          name: 'Summer',
          code: 'SUMMER20',
          type: 'percentage_off',
          value: 20,
          currency: null,
          duration: 'once',
          durationInMonths: null,
          maxRedemptions: null,
          redeemBy: null,
          status: 'active',
          stripeCouponId: 'coup_1',
          stripePromotionCodeId: 'promo_1',
        },
      ],
    })

    await syncStripePromotionCodeToPayload({
      payload,
      tenantId: 1,
      accountId: 'acct_1',
      promotionCode: { id: 'promo_1', code: 'SUMMER20', active: true },
      coupon: { id: 'coup_1', name: 'Summer', percent_off: 20, duration: 'once' },
    })

    expect(update).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
  })

  it('skips coupon field sync when unchanged', async () => {
    find.mockResolvedValue({
      docs: [
        {
          id: 11,
          name: 'Summer',
          type: 'percentage_off',
          value: 20,
          currency: null,
          duration: 'once',
          durationInMonths: null,
          maxRedemptions: null,
          redeemBy: null,
        },
      ],
    })

    await syncStripeCouponFieldsToExistingDocs({
      payload,
      tenantId: 1,
      coupon: { id: 'coup_1', name: 'Summer', percent_off: 20, duration: 'once' },
    })

    expect(update).not.toHaveBeenCalled()
  })

  it('skips archive when already archived', async () => {
    find.mockResolvedValue({
      docs: [{ id: 11, status: 'archived' }],
    })

    await archiveDiscountByStripeCouponId({
      payload,
      tenantId: 1,
      stripeCouponId: 'coup_1',
    })

    expect(update).not.toHaveBeenCalled()
  })
})
