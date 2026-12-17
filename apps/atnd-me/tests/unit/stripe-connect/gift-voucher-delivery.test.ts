import { describe, expect, it } from 'vitest'

import {
  buildGiftVoucherEmailParts,
  buildGiftVoucherPdfBytes,
  formatGiftVoucherAmount,
  formatGiftVoucherExpiry,
} from '@/lib/stripe-connect/giftVoucherDelivery'
import {
  isGiftVoucherAdminEligible,
  isPrepaidGiftVoucher,
} from '@/lib/stripe-connect/giftVoucherEligibility'

describe('gift voucher eligibility', () => {
  it('accepts a purchased amount-off single-use code as prepaid', () => {
    expect(
      isPrepaidGiftVoucher({
        type: 'amount_off',
        value: 50,
        maxRedemptions: 1,
        sourcePaymentIntentId: 'pi_abc',
      }),
    ).toBe(true)
  })

  it('does not treat a manual amount-off code as prepaid without gift markers', () => {
    expect(
      isPrepaidGiftVoucher({
        type: 'amount_off',
        value: 50,
        maxRedemptions: 1,
        duration: 'once',
      }),
    ).toBe(false)
  })

  it('lets admins send/download manual one-time amount-off single-use codes', () => {
    expect(
      isGiftVoucherAdminEligible({
        type: 'amount_off',
        value: 10,
        maxRedemptions: 1,
        duration: 'once',
      }),
    ).toBe(true)
  })

  it('rejects forever amount-off promos for admin gift actions', () => {
    expect(
      isGiftVoucherAdminEligible({
        type: 'amount_off',
        value: 10,
        maxRedemptions: 1,
        duration: 'forever',
      }),
    ).toBe(false)
  })

  it('rejects percentage codes', () => {
    expect(
      isGiftVoucherAdminEligible({
        type: 'percentage_off',
        value: 20,
        maxRedemptions: 1,
        duration: 'once',
        rootPurchasedAt: '2026-01-01T00:00:00.000Z',
      }),
    ).toBe(false)
  })
})

describe('gift voucher delivery copy', () => {
  it('formats amount and expiry for email', () => {
    expect(formatGiftVoucherAmount(42.5, 'eur')).toMatch(/42\.50/)
    expect(formatGiftVoucherExpiry('2027-06-15T00:00:00.000Z')).toMatch(/2027/)
    expect(formatGiftVoucherExpiry(null)).toBe('No expiry')
  })

  it('builds email parts with the code and amount', () => {
    const { subject, bodyHtml } = buildGiftVoucherEmailParts({
      code: 'giftabc',
      value: 25,
      currency: 'eur',
      redeemBy: '2027-01-01T00:00:00.000Z',
      recipientName: 'Sam',
    })
    expect(subject).toBe('Your gift voucher code: GIFTABC')
    expect(bodyHtml).toContain('Hi Sam')
    expect(bodyHtml).toContain('GIFTABC')
    expect(bodyHtml).toContain('25.00')
  })

  it('builds a PDF that includes the code', () => {
    const pdf = buildGiftVoucherPdfBytes({
      code: 'GIFT100',
      value: 100,
      currency: 'eur',
      redeemBy: '2030-01-01T00:00:00.000Z',
      tenantName: 'Float Therapy',
    })
    const text = Buffer.from(pdf).toString('latin1')
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('GIFT100')
    expect(text).toContain('FLOAT THERAPY')
    expect(text).toContain('Gift voucher')
    expect(text).toContain('EUR 100.00')
  })
})
