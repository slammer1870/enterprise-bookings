import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import {
  buildGiftVoucherEmailParts,
  buildGiftVoucherPdfBytes,
  formatGiftVoucherAmount,
  formatGiftVoucherExpiry,
  loadGiftVoucherPdfLogo,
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

  it('builds a PDF that mirrors the email body layout', () => {
    const pdf = buildGiftVoucherPdfBytes({
      code: 'GIFT100',
      value: 100,
      currency: 'eur',
      redeemBy: '2030-01-01T00:00:00.000Z',
      tenantName: 'Float Therapy',
      recipientName: 'Sam',
      introHtml: '<p>Thank you for your purchase. Here is your gift voucher code:</p>',
    })
    const text = Buffer.from(pdf).toString('latin1')
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('Float Therapy')
    expect(text).toContain('Hi Sam,')
    expect(text).toContain('Thank you for your purchase. Here is your gift voucher code:')
    expect(text).toContain('Code: GIFT100')
    expect(text).toContain('Amount:')
    expect(text).toMatch(/100\.00/)
    expect(text).toContain('Expires:')
    expect(text).toContain(
      'Enter this code at checkout on a drop-in, class pass, or membership purchase.',
    )
  })

  it('embeds a JPEG logo in the PDF header', async () => {
    const jpeg = await sharp({
      create: {
        width: 80,
        height: 40,
        channels: 3,
        background: { r: 200, g: 40, b: 40 },
      },
    })
      .jpeg()
      .toBuffer()

    const pdf = buildGiftVoucherPdfBytes(
      {
        code: 'GIFT100',
        value: 100,
        currency: 'eur',
        tenantName: 'Float Therapy',
      },
      { jpeg: new Uint8Array(jpeg), width: 80, height: 40 },
    )
    const bytes = Buffer.from(pdf)
    const text = bytes.toString('latin1')
    expect(text).toContain('/Subtype /Image')
    expect(text).toContain('/Im1 Do')
    expect(text).toContain('/Filter /DCTDecode')
    expect(bytes.includes(Buffer.from([0xff, 0xd8]))).toBe(true)
  })

  it('returns null when logo URL is missing', async () => {
    expect(await loadGiftVoucherPdfLogo(null)).toBeNull()
    expect(await loadGiftVoucherPdfLogo('')).toBeNull()
  })
})
