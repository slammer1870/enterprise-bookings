/**
 * Email + downloadable PDF for prepaid gift vouchers (purchase flow + admin).
 * PDF mirrors the customer email card: tenant header + the same body copy.
 */
import type { Payload } from 'payload'

import {
  resolveTenantEmailBranding,
  wrapCustomerEmailHtml,
} from '@/lib/email/tenant-email-branding'

export type GiftVoucherDeliveryDetails = {
  code: string
  value: number
  currency?: string | null
  redeemBy?: string | null
  tenantName?: string | null
  logoUrl?: string | null
  recipientName?: string | null
  /** Extra line after the greeting (e.g. purchase thank-you). */
  introHtml?: string | null
}

const DEFAULT_INTRO_PLAIN = 'Here is your gift voucher code:'
const REDEEM_HINT =
  'Enter this code at checkout on a drop-in, class pass, or membership purchase.'

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function formatGiftVoucherAmount(value: number, currency?: string | null): string {
  const code = (currency || 'eur').toUpperCase()
  try {
    return new Intl.NumberFormat('en-IE', {
      style: 'currency',
      currency: code,
    }).format(value)
  } catch {
    return `€${value.toFixed(2)}`
  }
}

export function formatGiftVoucherExpiry(redeemBy?: string | null): string {
  if (!redeemBy) return 'No expiry'
  const ts = new Date(redeemBy).getTime()
  if (!Number.isFinite(ts)) return 'No expiry'
  return new Date(ts).toLocaleDateString('en-IE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function recipientDisplayName(details: GiftVoucherDeliveryDetails): string {
  return typeof details.recipientName === 'string' && details.recipientName.trim()
    ? details.recipientName.trim()
    : ''
}

function tenantDisplayName(details: GiftVoucherDeliveryDetails): string {
  return typeof details.tenantName === 'string' && details.tenantName.trim()
    ? details.tenantName.trim()
    : 'ATND ME'
}

/** Turn optional intro HTML into a single plain-text line for the PDF. */
function introPlainFromDetails(details: GiftVoucherDeliveryDetails): string {
  if (typeof details.introHtml !== 'string' || !details.introHtml.trim()) {
    return DEFAULT_INTRO_PLAIN
  }
  const plain = details.introHtml
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return plain || DEFAULT_INTRO_PLAIN
}

/** Shared copy used by email HTML and the downloadable PDF. */
export function buildGiftVoucherCopy(details: GiftVoucherDeliveryDetails): {
  subject: string
  tenantName: string
  greeting: string
  introPlain: string
  introHtml: string
  code: string
  amount: string
  expiryLabel: string
  redeemHint: string
} {
  const code = String(details.code).trim().toUpperCase()
  const name = recipientDisplayName(details)
  return {
    subject: `Your gift voucher code: ${code}`,
    tenantName: tenantDisplayName(details),
    greeting: `Hi${name ? ` ${name}` : ''},`,
    introPlain: introPlainFromDetails(details),
    introHtml:
      typeof details.introHtml === 'string' && details.introHtml.trim()
        ? details.introHtml.trim()
        : `<p>${DEFAULT_INTRO_PLAIN}</p>`,
    code,
    amount: formatGiftVoucherAmount(details.value, details.currency),
    expiryLabel: formatGiftVoucherExpiry(details.redeemBy),
    redeemHint: REDEEM_HINT,
  }
}

export function buildGiftVoucherEmailParts(details: GiftVoucherDeliveryDetails): {
  subject: string
  bodyHtml: string
} {
  const copy = buildGiftVoucherCopy(details)
  const bodyHtml = `
        <p>${escapeHtml(copy.greeting)}</p>
        ${copy.introHtml}
        <p><strong>Code:</strong> ${escapeHtml(copy.code)}<br/>
        <strong>Amount:</strong> ${escapeHtml(copy.amount)}<br/>
        <strong>Expires:</strong> ${escapeHtml(copy.expiryLabel)}</p>
          <p>${escapeHtml(copy.redeemHint)}</p>
      `
  return { subject: copy.subject, bodyHtml }
}

function escapePdfText(input: string): string {
  return input.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

/** Strip to WinAnsi-ish printable ASCII so Helvetica can render the line. */
function toPdfLatin1(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/€/g, 'EUR ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
}

function pdfTextAt(
  font: 'F1' | 'F2',
  size: number,
  x: number,
  y: number,
  text: string,
): string {
  const safe = escapePdfText(toPdfLatin1(text))
  return `BT /${font} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${safe}) Tj ET`
}

function pdfCenteredText(
  font: 'F1' | 'F2',
  size: number,
  y: number,
  text: string,
  pageWidth = 612,
): string {
  const safe = toPdfLatin1(text)
  const textWidth = safe.length * size * 0.5
  const x = Math.max(36, (pageWidth - textWidth) / 2)
  return pdfTextAt(font, size, x, y, safe)
}

/**
 * Minimal single-page PDF that mirrors the customer email card layout.
 * Logo images are omitted (email-only); tenant name + body copy match the email.
 */
export function buildGiftVoucherPdfBytes(details: GiftVoucherDeliveryDetails): Uint8Array {
  const copy = buildGiftVoucherCopy(details)

  // Email-like card on #f6f9fc page (US Letter).
  const pageW = 612
  const pageH = 792
  const cardX = 56
  const cardW = 500
  const cardY = 250
  const cardH = 420
  const padX = cardX + 24
  const headerBaseline = cardY + cardH - 48
  const dividerY = cardY + cardH - 72

  const ops: string[] = [
    // Page background (#f6f9fc)
    '0.965 0.976 0.988 rg',
    `0 0 ${pageW} ${pageH} re f`,
    // White card
    '1 1 1 rg',
    `${cardX} ${cardY} ${cardW} ${cardH} re f`,
    // Card border (#eeeeee)
    '0.933 0.933 0.933 RG',
    '1 w',
    `${cardX} ${cardY} ${cardW} ${cardH} re S`,
    // Header divider (#eaeaea)
    '0.918 0.918 0.918 RG',
    `${cardX + 16} ${dividerY} m ${cardX + cardW - 16} ${dividerY} l S`,
    // Header tenant name (email uses 28px bold, centered)
    '0 0 0 rg',
    pdfCenteredText('F2', 22, headerBaseline, copy.tenantName),
    // Body (email body color #444)
    '0.267 0.267 0.267 rg',
    pdfTextAt('F1', 12, padX, dividerY - 36, copy.greeting),
    pdfTextAt('F1', 12, padX, dividerY - 58, copy.introPlain),
    pdfTextAt('F2', 12, padX, dividerY - 96, `Code: ${copy.code}`),
    pdfTextAt('F1', 12, padX, dividerY - 116, `Amount: ${copy.amount}`),
    pdfTextAt('F1', 12, padX, dividerY - 136, `Expires: ${copy.expiryLabel}`),
    pdfTextAt('F1', 11, padX, dividerY - 172, copy.redeemHint),
  ]

  const stream = `${ops.join('\n')}\n`
  const encoder = new TextEncoder()
  const streamLength = encoder.encode(stream).byteLength

  const objects: string[] = []
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
  )
  objects.push(`4 0 obj\n<< /Length ${streamLength} >>\nstream\n${stream}endstream\nendobj\n`)
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n')
  objects.push('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n')

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = [0]
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).byteLength)
    pdf += obj
  }
  const xrefStart = encoder.encode(pdf).byteLength
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`

  return encoder.encode(pdf)
}

export async function sendGiftVoucherEmail(params: {
  payload: Payload
  tenantId: number
  to: string
  details: GiftVoucherDeliveryDetails
}): Promise<void> {
  const email = params.to.trim()
  if (!email) throw new Error('missing_email')

  const branding = await resolveTenantEmailBranding(params.payload, params.tenantId)
  const { subject, bodyHtml } = buildGiftVoucherEmailParts({
    ...params.details,
    recipientName: params.details.recipientName,
  })

  await params.payload.sendEmail({
    to: email,
    subject,
    html: wrapCustomerEmailHtml({
      name: branding.name,
      logoUrl: branding.logoUrl,
      bodyHtml,
      title: subject,
    }),
  })
}
