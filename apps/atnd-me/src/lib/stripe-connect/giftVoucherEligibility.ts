/**
 * Shared gift-voucher eligibility (safe for admin UI + server).
 * A purchased gift voucher or its remainder — not an ordinary promo.
 */

export type PrepaidGiftVoucher = {
  type?: string | null
  value?: number | null
  maxRedemptions?: number | null
  sourcePaymentIntentId?: string | null
  parentDiscountCode?: number | { id?: number | null } | null
  rootPurchasedAt?: string | null
  externalId?: string | null
}

/** A purchased gift voucher or its remainder, not an ordinary promo. */
export function isPrepaidGiftVoucher(doc: PrepaidGiftVoucher | null | undefined): boolean {
  if (!doc || doc.type !== 'amount_off' || doc.maxRedemptions !== 1) return false
  if (typeof doc.value !== 'number' || !(doc.value > 0)) return false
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
