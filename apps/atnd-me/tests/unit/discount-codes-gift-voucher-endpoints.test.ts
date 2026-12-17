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
  const findByID = vi.fn().mockResolvedValue(giftDoc)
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

  it('rejects non-gift discount codes', async () => {
    const req = makeReq()
    ;(req as { payload: { findByID: ReturnType<typeof vi.fn> } }).payload.findByID.mockResolvedValue({
      ...giftDoc,
      sourcePaymentIntentId: null,
      maxRedemptions: 10,
    })
    await expect(sendGiftVoucherEndpoint.handler(req)).rejects.toMatchObject({
      status: 400,
    })
  })

  it('downloads printable HTML for an eligible code', async () => {
    const req = makeReq()
    const res = await downloadGiftVoucherEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/html')
    expect(res.headers.get('Content-Disposition')).toContain('gift-voucher-GIFT9.html')
    const html = await res.text()
    expect(html).toContain('GIFT9')
    expect(html).toContain('Studio')
  })

  it('requires auth', async () => {
    const req = makeReq({ user: null })
    await expect(sendGiftVoucherEndpoint.handler(req)).rejects.toMatchObject({ status: 401 })
  })
})
