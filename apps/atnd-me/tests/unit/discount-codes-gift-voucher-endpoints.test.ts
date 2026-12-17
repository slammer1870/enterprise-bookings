import { beforeEach, describe, expect, it, vi } from 'vitest'
import { APIError } from 'payload'

const mockSendGiftVoucherEmail = vi.fn()
const mockResolveTenantEmailBranding = vi.fn()

vi.mock('@/lib/stripe-connect/giftVoucherDelivery', async () => {
  const actual = await vi.importActual<typeof import('@/lib/stripe-connect/giftVoucherDelivery')>(
    '@/lib/stripe-connect/giftVoucherDelivery',
  )
  return {
    ...actual,
    sendGiftVoucherEmail: (...args: unknown[]) => mockSendGiftVoucherEmail(...args),
  }
})

vi.mock('@/lib/email/tenant-email-branding', () => ({
  resolveTenantEmailBranding: (...args: unknown[]) => mockResolveTenantEmailBranding(...args),
}))

import {
  downloadGiftVoucherEndpoint,
  sendGiftVoucherEndpoint,
} from '@/collections/DiscountCodes/giftVoucherEndpoints'

const giftDoc = {
  id: 9,
  code: 'GIFT9',
  type: 'amount_off',
  value: 40,
  currency: 'eur',
  maxRedemptions: 1,
  redeemBy: '2030-01-01T00:00:00.000Z',
  tenant: 3,
  sourcePaymentIntentId: 'pi_gift9',
}

function makeReq(overrides: Record<string, unknown> = {}) {
  // Access check then full reload (tenant-admin path).
  const findByID = vi
    .fn()
    .mockResolvedValueOnce(giftDoc)
    .mockResolvedValue(giftDoc)
  return {
    user: { id: 1 },
    routeParams: { id: '9' },
    json: async () => ({ email: 'a@example.com', recipientName: 'Alex' }),
    payload: {
      findByID,
      logger: { error: vi.fn() },
    },
    ...overrides,
  } as never
}

describe('discount-codes gift voucher endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSendGiftVoucherEmail.mockResolvedValue(undefined)
    mockResolveTenantEmailBranding.mockResolvedValue({ name: 'Studio', logoUrl: null })
  })

  it('sends a gift voucher email for an eligible code', async () => {
    const req = makeReq()
    const res = await sendGiftVoucherEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(mockSendGiftVoucherEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 3,
        to: 'a@example.com',
        details: expect.objectContaining({
          code: 'GIFT9',
          value: 40,
          recipientName: 'Alex',
        }),
      }),
    )
  })

  it('rejects send when email is missing', async () => {
    const req = makeReq({ json: async () => ({}) })
    await expect(sendGiftVoucherEndpoint.handler(req)).rejects.toBeInstanceOf(APIError)
    expect(mockSendGiftVoucherEmail).not.toHaveBeenCalled()
  })

  it('allows send for a manual one-time amount-off gift-shaped code', async () => {
    const manual = {
      ...giftDoc,
      sourcePaymentIntentId: null,
      duration: 'once',
      maxRedemptions: 1,
    }
    const req = makeReq()
    ;(req as { payload: { findByID: ReturnType<typeof vi.fn> } }).payload.findByID
      .mockReset()
      .mockResolvedValueOnce(manual)
      .mockResolvedValue(manual)
    const res = await sendGiftVoucherEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(mockSendGiftVoucherEmail).toHaveBeenCalled()
  })

  it('allows tenant-admins when the access-scoped read omits gift markers', async () => {
    const scoped = {
      id: 9,
      code: 'GIFT0JUJAQK1AV',
      type: 'amount_off',
      value: 25,
      currency: 'eur',
      duration: 'once',
      maxRedemptions: 1,
      tenant: 3,
      // gift markers stripped by admin-only field access
      sourcePaymentIntentId: undefined,
      rootPurchasedAt: undefined,
    }
    const full = {
      ...scoped,
      sourcePaymentIntentId: 'pi_gift',
      rootPurchasedAt: '2026-12-16T00:00:00.000Z',
    }
    const req = makeReq()
    ;(req as { payload: { findByID: ReturnType<typeof vi.fn> } }).payload.findByID
      .mockReset()
      .mockResolvedValueOnce(scoped)
      .mockResolvedValue(full)
    const res = await sendGiftVoucherEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(mockSendGiftVoucherEmail).toHaveBeenCalled()
  })

  it('rejects non-gift discount codes', async () => {
    const notGift = {
      ...giftDoc,
      sourcePaymentIntentId: null,
      duration: 'forever',
      maxRedemptions: 10,
    }
    const req = makeReq()
    ;(req as { payload: { findByID: ReturnType<typeof vi.fn> } }).payload.findByID
      .mockReset()
      .mockResolvedValueOnce(notGift)
      .mockResolvedValue(notGift)
    await expect(sendGiftVoucherEndpoint.handler(req)).rejects.toMatchObject({
      status: 400,
    })
  })

  it('downloads a PDF for an eligible code', async () => {
    const req = makeReq()
    const res = await downloadGiftVoucherEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/pdf')
    expect(res.headers.get('Content-Disposition')).toContain('gift-voucher-GIFT9.pdf')
    const bytes = Buffer.from(await res.arrayBuffer())
    expect(bytes.subarray(0, 5).toString('utf8')).toBe('%PDF-')
    expect(bytes.toString('latin1')).toContain('GIFT9')
    expect(bytes.toString('latin1')).toContain('Studio')
    expect(bytes.toString('latin1')).toContain('Code: GIFT9')
    expect(bytes.toString('latin1')).toContain(
      'Enter this code at checkout on a drop-in, class pass, or membership purchase.',
    )
  })

  it('requires auth', async () => {
    const req = makeReq({ user: null })
    await expect(sendGiftVoucherEndpoint.handler(req)).rejects.toMatchObject({ status: 401 })
  })
})
