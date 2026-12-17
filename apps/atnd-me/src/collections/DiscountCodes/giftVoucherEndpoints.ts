import { APIError, type Endpoint, type PayloadRequest } from 'payload'

import {
  buildGiftVoucherPdfBytes,
  loadGiftVoucherPdfLogo,
  sendGiftVoucherEmail,
} from '@/lib/stripe-connect/giftVoucherDelivery'
import { isGiftVoucherAdminEligible } from '@/lib/stripe-connect/giftVoucherEligibility'
import { resolveTenantEmailBranding } from '@/lib/email/tenant-email-branding'

type DiscountCodeDoc = {
  id: number
  code?: string | null
  type?: string | null
  value?: number | null
  currency?: string | null
  maxRedemptions?: number | null
  duration?: string | null
  redeemBy?: string | null
  status?: string | null
  tenant?: number | { id?: number | null } | null
  sourcePaymentIntentId?: string | null
  parentDiscountCode?: number | { id?: number | null } | null
  rootPurchasedAt?: string | null
  externalId?: string | null
}

function parseDocId(raw: unknown): number {
  const id = typeof raw === 'string' || typeof raw === 'number' ? Number(raw) : NaN
  if (!Number.isFinite(id) || id <= 0) {
    throw new APIError('Discount code not found.', 404)
  }
  return id
}

function tenantIdFromDoc(doc: DiscountCodeDoc): number | null {
  if (typeof doc.tenant === 'number' && Number.isFinite(doc.tenant)) return doc.tenant
  if (doc.tenant && typeof doc.tenant === 'object' && typeof doc.tenant.id === 'number') {
    return doc.tenant.id
  }
  return null
}

async function loadGiftVoucherForRequest(
  req: PayloadRequest,
  rawId: unknown,
): Promise<{ doc: DiscountCodeDoc; tenantId: number }> {
  if (!req.user) {
    throw new APIError('Unauthorized', 401)
  }

  const id = parseDocId(rawId)
  // Enforce collection/field read access for the current user (tenant-admins included).
  try {
    await req.payload.findByID({
      collection: 'discount-codes',
      id,
      depth: 0,
      user: req.user,
      overrideAccess: false,
    })
  } catch {
    throw new APIError('Discount code not found.', 404)
  }

  // Reload without field stripping so eligibility sees duration/value even when
  // gift-marker sidebar fields are admin-only for tenant-admins.
  const doc = (await req.payload.findByID({
    collection: 'discount-codes',
    id,
    depth: 0,
    overrideAccess: true,
  })) as DiscountCodeDoc

  if (!isGiftVoucherAdminEligible(doc)) {
    throw new APIError('This discount code is not a gift voucher.', 400)
  }

  const tenantId = tenantIdFromDoc(doc)
  if (tenantId == null) {
    throw new APIError('Discount code is missing a tenant.', 400)
  }

  return { doc, tenantId }
}

function deliveryDetailsFromDoc(doc: DiscountCodeDoc) {
  return {
    code: String(doc.code ?? '').toUpperCase(),
    value: typeof doc.value === 'number' ? doc.value : 0,
    currency: doc.currency ?? 'eur',
    redeemBy: doc.redeemBy ?? null,
  }
}

async function readJsonBody(req: PayloadRequest): Promise<Record<string, unknown>> {
  if (!req.json) return {}
  try {
    const body = await req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export const sendGiftVoucherEndpoint: Endpoint = {
  path: '/:id/send-gift-voucher',
  method: 'post',
  handler: async (req) => {
    const { doc, tenantId } = await loadGiftVoucherForRequest(req, req.routeParams?.id)
    const body = await readJsonBody(req)
    const email = typeof body.email === 'string' ? body.email.trim() : ''
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new APIError('A valid email address is required.', 400)
    }
    const recipientName =
      typeof body.recipientName === 'string' && body.recipientName.trim()
        ? body.recipientName.trim()
        : null

    try {
      await sendGiftVoucherEmail({
        payload: req.payload,
        tenantId,
        to: email,
        details: {
          ...deliveryDetailsFromDoc(doc),
          recipientName,
        },
      })
    } catch (error) {
      req.payload.logger?.error?.(
        `sendGiftVoucher: email failed for ${email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
      throw new APIError('Could not send the gift voucher email.', 400)
    }

    return Response.json({ ok: true })
  },
}

export const downloadGiftVoucherEndpoint: Endpoint = {
  path: '/:id/download-gift-voucher',
  method: 'get',
  handler: async (req) => {
    const { doc, tenantId } = await loadGiftVoucherForRequest(req, req.routeParams?.id)
    const branding = await resolveTenantEmailBranding(req.payload, tenantId)
    const details = deliveryDetailsFromDoc(doc)
    const logo = await loadGiftVoucherPdfLogo(branding.logoUrl)
    const pdf = buildGiftVoucherPdfBytes(
      {
        ...details,
        tenantName: branding.name,
        logoUrl: branding.logoUrl,
      },
      logo,
    )
    const filename = `gift-voucher-${details.code || doc.id}.pdf`

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  },
}
