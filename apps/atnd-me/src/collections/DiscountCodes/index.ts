/**
 * Phase 4.5 – Discount codes (Stripe Coupons + Promotion Codes) on tenant Connect account.
 * Tenant-scoped; create syncs to Stripe, archive deactivates promotion code.
 */
import type { CollectionConfig } from 'payload'
import {
  adminOnlyFieldAccess,
  productsRequireStripeConnectCreate,
  productsRequireStripeConnectUpdate,
  productsRequireStripeConnectDelete,
  productsRequireStripeConnectAdmin,
} from '@/access/productsRequireStripeConnect'
import { isAdmin } from '@/access/userTenantAccess'
import { privateBillingReadAccess } from '@/access/privateBillingReadAccess'
import { discountCodeBeforeValidateStripeConnect } from '@/hooks/requireTenantStripeConnectForPricedProducts'
import {
  activateTenantPromotionCode,
  createTenantCouponAndPromoCode,
  deactivateTenantPromotionCode,
} from '@/lib/stripe-connect/coupons'
import { getTenantStripeContext, type TenantStripeLike } from '@/lib/stripe-connect/tenantStripe'
import { isGiftVoucherAdminEligible } from '@/lib/stripe-connect/giftVoucherEligibility'
import {
  downloadGiftVoucherEndpoint,
  sendGiftVoucherEndpoint,
} from './giftVoucherEndpoints'

const stripeImmutableFieldAccess = {
  update: ({ doc }: { doc?: Record<string, unknown> | null }) =>
    !doc?.stripeCouponId && !doc?.stripePromotionCodeId,
}

function toStripeMinorUnitAmount(value: number): number {
  return Math.round(value * 100)
}

function normalizeDiscountCodeData(data: Record<string, unknown>): Record<string, unknown> {
  const type = data.type

  if (type === 'percentage_off') {
    return {
      ...data,
      currency: null,
    }
  }

  return data
}

function restoreStripeImmutableFields(
  data: Record<string, unknown>,
  previousDoc: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...data,
    code: previousDoc.code,
    type: previousDoc.type,
    value: previousDoc.value,
    currency: previousDoc.currency,
    duration: previousDoc.duration,
    durationInMonths: previousDoc.durationInMonths,
    maxRedemptions: previousDoc.maxRedemptions,
    redeemBy: previousDoc.redeemBy,
  }
}

async function getTenantForDoc(
  payload: import('payload').Payload,
  tenantId: number,
): Promise<(TenantStripeLike & { id: number }) | null> {
  const tenant = await payload.findByID({
    collection: 'tenants',
    id: tenantId,
    depth: 0,
    overrideAccess: true,
  })
  return tenant as (TenantStripeLike & { id: number }) | null
}

export const DiscountCodes: CollectionConfig = {
  slug: 'discount-codes',
  labels: { singular: 'Discount Code', plural: 'Discount Codes' },
  admin: {
    useAsTitle: 'code',
    group: 'Products',
    defaultColumns: ['name', 'code', 'type', 'value', 'status'],
    description: 'Promotion codes for customers (e.g. SUMMER20). Synced to Stripe on the tenant Connect account.',
  },
  access: {
    admin: productsRequireStripeConnectAdmin,
    read: privateBillingReadAccess,
    create: productsRequireStripeConnectCreate,
    update: productsRequireStripeConnectUpdate,
    delete: productsRequireStripeConnectDelete,
  },
  endpoints: [sendGiftVoucherEndpoint, downloadGiftVoucherEndpoint],
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Name',
      required: true,
      admin: { description: 'Admin label only (e.g. Summer 2025 – 20% off)' },
    },
    {
      name: 'code',
      type: 'text',
      label: 'Code',
      required: true,
      access: stripeImmutableFieldAccess,
      admin: { description: 'Customer-facing code (e.g. SUMMER20). Uppercase alphanumeric.' },
      validate: (val: unknown) => {
        if (!val || typeof val !== 'string') return 'Code is required'
        if (!/^[A-Z0-9]{3,24}$/i.test(val)) return 'Code must be 3–24 characters, letters and numbers only'
        return true
      },
    },
    {
      name: 'type',
      type: 'select',
      label: 'Discount type',
      required: true,
      access: stripeImmutableFieldAccess,
      options: [
        { label: 'Percentage off', value: 'percentage_off' },
        { label: 'Amount off', value: 'amount_off' },
      ],
    },
    {
      name: 'value',
      type: 'number',
      label: 'Value',
      required: true,
      access: stripeImmutableFieldAccess,
      admin: {
        description: 'For percentage: 1-100. For amount off: amount with up to 2 decimal places (e.g. 5.00).',
        step: 0.01,
        components: {
          Field: '@/components/admin/DiscountCodeValueField#DiscountCodeValueField',
        },
      },
      validate: (val: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (val == null) return 'Value is required'
        const t = siblingData?.type
        if (t === 'percentage_off' && (typeof val !== 'number' || val < 1 || val > 100)) return 'Percentage must be 1–100'
        if (t === 'amount_off') {
          if (typeof val !== 'number' || val <= 0) return 'Amount must be positive'
          if (Math.abs(val * 100 - Math.round(val * 100)) > Number.EPSILON) {
            return 'Amount must have at most 2 decimal places'
          }
        }
        return true
      },
    },
    {
      name: 'currency',
      type: 'select',
      label: 'Currency',
      defaultValue: 'eur',
      access: stripeImmutableFieldAccess,
      options: [
        { label: 'EUR', value: 'eur' },
        { label: 'GBP', value: 'gbp' },
        { label: 'USD', value: 'usd' },
      ],
      admin: { description: 'Required for amount off.', condition: (_: unknown, siblingData: Record<string, unknown> | undefined) => siblingData?.type === 'amount_off' },
      validate: (val: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (
          siblingData?.type === 'amount_off' &&
          (!val || typeof val !== 'string' || !['eur', 'gbp', 'usd'].includes(val))
        ) {
          return 'Currency is required for amount off'
        }
        return true
      },
    },
    {
      name: 'duration',
      type: 'select',
      label: 'Duration',
      required: true,
      access: stripeImmutableFieldAccess,
      options: [
        { label: 'Once', value: 'once' },
        { label: 'Forever', value: 'forever' },
        { label: 'Repeating', value: 'repeating' },
      ],
      admin: {
        description:
          'How long the discount applies. Once: a single invoice or one-time payment (use this for gift vouchers and class-pass / drop-in codes). Forever: every invoice for the life of a subscription. Repeating: a fixed number of subscription invoices (set Duration months below).',
      },
    },
    {
      name: 'durationInMonths',
      type: 'number',
      label: 'Duration (months)',
      access: stripeImmutableFieldAccess,
      admin: { condition: (_: unknown, siblingData: Record<string, unknown> | undefined) => siblingData?.duration === 'repeating' },
      validate: (val: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (siblingData?.duration === 'repeating' && (val == null || typeof val !== 'number' || val < 1)) return 'Required when duration is Repeating (min 1)'
        return true
      },
    },
    {
      name: 'maxRedemptions',
      type: 'number',
      label: 'Max redemptions',
      access: stripeImmutableFieldAccess,
      admin: { description: 'Leave empty for unlimited' },
    },
    {
      name: 'timesRedeemed',
      type: 'number',
      label: 'Times redeemed',
      defaultValue: 0,
      access: adminOnlyFieldAccess,
      admin: {
        description:
          'Drop-in redemptions counted locally (PaymentIntents do not use Stripe promotion codes).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'lastConsumedHoldId',
      type: 'number',
      label: 'Last consumed hold ID',
      access: adminOnlyFieldAccess,
      admin: {
        description: 'Checkout hold that last consumed a redemption (idempotency).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'lastConsumedIdempotencyKey',
      type: 'text',
      label: 'Last consumed idempotency key',
      access: adminOnlyFieldAccess,
      admin: {
        description:
          'PaymentIntent or subscription id that last consumed a redemption (Checkout flows without a hold).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'giftBalanceCreditKey',
      type: 'text',
      label: 'Gift balance credit key',
      access: adminOnlyFieldAccess,
      admin: {
        description:
          'Subscription id used when leftover gift credit was written to Stripe customer balance (idempotency).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'redeemBy',
      type: 'date',
      label: 'Redeem by',
      access: stripeImmutableFieldAccess,
      admin: { description: 'No redemptions after this date' },
    },
    {
      name: 'rootPurchasedAt',
      type: 'date',
      label: 'Root purchased at',
      access: adminOnlyFieldAccess,
      admin: {
        description:
          'Purchase date of the first code in a gift-voucher remainder chain. Remainder codes expire 5 years after this date.',
        position: 'sidebar',
      },
    },
    {
      name: 'parentDiscountCode',
      type: 'relationship',
      relationTo: 'discount-codes',
      label: 'Parent discount code',
      access: adminOnlyFieldAccess,
      admin: {
        description: 'If this code was auto-issued as a remainder, the code that produced it.',
        position: 'sidebar',
      },
    },
    {
      name: 'externalId',
      type: 'text',
      label: 'External ID',
      index: true,
      access: adminOnlyFieldAccess,
      admin: {
        description: 'Idempotency key from an external migration (e.g. old gift voucher id).',
        position: 'sidebar',
      },
    },
    {
      name: 'branch',
      type: 'relationship',
      relationTo: 'locations',
      required: false,
      index: true,
      label: 'Sale branch',
      access: adminOnlyFieldAccess,
      admin: {
        description:
          'Site where this voucher was sold. Copied onto remainder codes. Empty when the sale had no branch.',
        position: 'sidebar',
      },
    },
    {
      name: 'breakageCents',
      type: 'number',
      required: false,
      min: 0,
      label: 'Breakage (cents)',
      access: adminOnlyFieldAccess,
      admin: {
        description:
          'Unused gift-voucher value recognized after redeem-by. The sale branch receives it; an empty branch is tenant-level. Set once.',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'sourceBookingId',
      type: 'number',
      label: 'Source booking ID',
      access: adminOnlyFieldAccess,
      admin: {
        description: 'Booking that triggered remainder issuance (idempotency).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'sourceHoldId',
      type: 'number',
      label: 'Source hold ID',
      access: adminOnlyFieldAccess,
      admin: {
        description: 'Checkout hold that triggered remainder issuance (idempotency).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'sourcePaymentIntentId',
      type: 'text',
      label: 'Source payment intent ID',
      access: adminOnlyFieldAccess,
      admin: {
        description: 'PaymentIntent that triggered remainder issuance (class-pass Checkout idempotency).',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'stripeCouponId',
      type: 'text',
      label: 'Stripe Coupon ID',
      access: adminOnlyFieldAccess,
      admin: { readOnly: true, position: 'sidebar', description: 'Set after sync to Stripe' },
    },
    {
      name: 'stripePromotionCodeId',
      type: 'text',
      label: 'Stripe Promotion Code ID',
      access: adminOnlyFieldAccess,
      admin: { readOnly: true, position: 'sidebar', description: 'Set after sync to Stripe' },
    },
    {
      name: 'skipSync',
      type: 'checkbox',
      defaultValue: false,
      access: adminOnlyFieldAccess,
      admin: {
        position: 'sidebar',
        description: 'Skip Stripe sync (imports only). Requires super-admin to set.',
        condition: (_data, _sibling, { user }) => isAdmin(user),
      },
    },
    {
      name: 'stripePromotionCodeDashboardLink',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Field: {
            path: '@/components/admin/StripeDashboardLinkField#StripeDashboardLinkField',
            clientProps: {
              target: 'promotion-code',
              label: 'View promotion code in Stripe',
            },
          },
        },
      },
    },
    {
      name: 'giftVoucherActions',
      type: 'ui',
      admin: {
        position: 'sidebar',
        condition: (data) => isGiftVoucherAdminEligible(data),
        components: {
          Field: '@/components/admin/GiftVoucherAdminActions#GiftVoucherAdminActions',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Status',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Archived', value: 'archived' },
      ],
    },
  ],
  hooks: {
    beforeValidate: [
      discountCodeBeforeValidateStripeConnect,
      async ({ data }) => {
        if (data?.code && typeof data.code === 'string') {
          data.code = data.code.trim().toUpperCase()
        }
        return data
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (!data) return data

        const normalizedData = normalizeDiscountCodeData(data as Record<string, unknown>)
        if (operation !== 'update' || !originalDoc) return normalizedData
        // Stripe → Payload webhook sync may update code/type/value/currency/duration fields.
        if ((req.context as { stripeWebhookSync?: boolean } | undefined)?.stripeWebhookSync) {
          return normalizedData
        }
        if (!originalDoc.stripeCouponId && !originalDoc.stripePromotionCodeId) return normalizedData

        return restoreStripeImmutableFields(
          normalizedData,
          originalDoc as Record<string, unknown>,
        )
      },
    ],
    afterChange: [
      async ({ doc, operation, req, previousDoc }) => {
        if (req.context?.skipStripeSync) return
        if (doc.skipSync === true) return

        const tenantId = typeof doc.tenant === 'object' && doc.tenant != null ? (doc.tenant as { id: number }).id : doc.tenant
        if (tenantId == null) return

        const tenant = await getTenantForDoc(req.payload, tenantId)
        if (!tenant) return
        const ctx = getTenantStripeContext(tenant)
        if (!ctx.isConnected) return

        if (operation === 'create') {
          const type = doc.type as 'percentage_off' | 'amount_off'
          const duration = doc.duration as 'once' | 'repeating' | 'forever'
          const redeemBy = doc.redeemBy ? Math.floor(new Date(doc.redeemBy as string).getTime() / 1000) : undefined
          const { couponId, promotionCodeId } = await createTenantCouponAndPromoCode({
            tenant,
            code: String(doc.code).toUpperCase(),
            ...(type === 'percentage_off'
              ? { percent_off: Number(doc.value) }
              : {
                  amount_off: toStripeMinorUnitAmount(Number(doc.value)),
                  currency: (doc.currency as string) || 'eur',
                }),
            duration,
            ...(duration === 'repeating' && doc.durationInMonths != null && { duration_in_months: Number(doc.durationInMonths) }),
            ...(doc.maxRedemptions != null && { max_redemptions: Number(doc.maxRedemptions) }),
            ...(redeemBy != null && { redeem_by: redeemBy }),
          })
          // Return nested update so admin form gets the latest updatedAt (avoids "Document modified").
          return await req.payload.update({
            collection: 'discount-codes',
            id: doc.id,
            data: { stripeCouponId: couponId, stripePromotionCodeId: promotionCodeId },
            context: { skipStripeSync: true },
            req,
          })
        }

        if (operation === 'update' && doc.status === 'archived' && previousDoc?.status !== 'archived') {
          const promoId = doc.stripePromotionCodeId ?? (previousDoc as Record<string, unknown>)?.stripePromotionCodeId
          if (promoId && typeof promoId === 'string') {
            await deactivateTenantPromotionCode(tenant, promoId)
          }
        } else if (operation === 'update' && doc.status === 'active' && previousDoc?.status === 'archived') {
          const promoId = doc.stripePromotionCodeId ?? (previousDoc as Record<string, unknown>)?.stripePromotionCodeId
          if (promoId && typeof promoId === 'string') {
            await activateTenantPromotionCode(tenant, promoId)
          }
        }
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const doc = await req.payload.findByID({ collection: 'discount-codes', id, depth: 0 })
        if (!doc) return
        const tenantId = typeof doc.tenant === 'object' && doc.tenant != null ? (doc.tenant as { id: number }).id : doc.tenant
        const promoId = doc.stripePromotionCodeId
        if (tenantId == null || !promoId) return
        const tenant = await getTenantForDoc(req.payload, tenantId)
        if (!tenant) return
        const ctx = getTenantStripeContext(tenant)
        if (!ctx.isConnected) return
        await deactivateTenantPromotionCode(tenant, promoId)
      },
    ],
  },
}
