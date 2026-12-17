/**
 * Shared gift-voucher eligibility (safe for admin UI + server).
 * A purchased gift voucher or its remainder — not an ordinary promo.
 */

export type PrepaidGiftVoucher = {
  type?: string | null
  value?: number | string | null
  maxRedemptions?: number | string | null
  duration?: string | null
  sourcePaymentIntentId?: string | null
  parentDiscountCode?: number | { id?: number | null } | null
  rootPurchasedAt?: string | null
  externalId?: string | null
}

function asPositiveNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

/** A purchased gift voucher or its remainder, not an ordinary promo. */
export function isPrepaidGiftVoucher(doc: PrepaidGiftVoucher | null | undefined): boolean {
  if (!doc || doc.type !== 'amount_off') return false
  if (asPositiveNumber(doc.maxRedemptions) !== 1) return false
  const value = asPositiveNumber(doc.value)
  if (value == null || !(value > 0)) return false
  if (typeof doc.sourcePaymentIntentId === 'string' && doc.sourcePaymentIntentId.trim()) return true
  if (typeof doc.parentDiscountCode === 'number' && Number.isFinite(doc.parentDiscountCode)) return true
  if (
    doc.parentDiscountCode &&
    typeof doc.parentDiscountCode === 'object' &&
    typeof doc.parentDiscountCode.id === 'number'
  ) {
    return true
  }
  if (typeof doc.rootPurchasedAt === 'string' && doc.rootPurchasedAt.trim()) return true
  if (typeof doc.externalId === 'string' && doc.externalId.trim()) return true
  return false
}

/**
 * Codes admins may send/download as gift vouchers: prepaid markers, or a
 * manually created one-time amount-off code with a single redemption.
 */
export function isGiftVoucherAdminEligible(doc: PrepaidGiftVoucher | null | undefined): boolean {
  if (isPrepaidGiftVoucher(doc)) return true
  if (!doc || doc.type !== 'amount_off') return false
  if (doc.duration != null && doc.duration !== 'once') return false
  if (asPositiveNumber(doc.maxRedemptions) !== 1) return false
  const value = asPositiveNumber(doc.value)
  return value != null && value > 0
}
