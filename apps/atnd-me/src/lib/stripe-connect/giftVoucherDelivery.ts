/**
 * Email + downloadable PDF for prepaid gift vouchers (purchase flow + admin).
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

/** Helvetica / WinAnsi-safe amount for PDF content streams. */
export function formatGiftVoucherAmountForPdf(value: number, currency?: string | null): string {
  const code = (currency || 'eur').toUpperCase()
  return `${code} ${value.toFixed(2)}`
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

export function buildGiftVoucherEmailParts(details: GiftVoucherDeliveryDetails): {
  subject: string
  bodyHtml: string
} {
  const code = String(details.code).trim().toUpperCase()
  const amount = formatGiftVoucherAmount(details.value, details.currency)
  const expiryLabel = formatGiftVoucherExpiry(details.redeemBy)
  const name =
    typeof details.recipientName === 'string' && details.recipientName.trim()
      ? details.recipientName.trim()
      : ''
  const subject = `Your gift voucher code: ${code}`
  const intro =
    typeof details.introHtml === 'string' && details.introHtml.trim()
      ? details.introHtml.trim()
      : '<p>Here is your gift voucher code:</p>'
  const bodyHtml = `
        <p>Hi${name ? ` ${escapeHtml(name)}` : ''},</p>
        ${intro}
        <p><strong>Code:</strong> ${escapeHtml(code)}<br/>
        <strong>Amount:</strong> ${escapeHtml(amount)}<br/>
        <strong>Expires:</strong> ${escapeHtml(expiryLabel)}</p>
          <p>Enter this code at checkout on a drop-in, class pass, or membership purchase.</p>
      `
  return { subject, bodyHtml }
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

function pdfTextLine(font: 'F1' | 'F2', size: number, y: number, text: string, pageWidth = 612): string {
  const safe = escapePdfText(toPdfLatin1(text))
  // Approximate centering with Helvetica average glyph width ~0.5em.
  const textWidth = safe.length * size * 0.5
  const x = Math.max(36, (pageWidth - textWidth) / 2)
  return `BT /${font} ${size} Tf ${x.toFixed(2)} ${y} Td (${safe}) Tj ET`
}

/**
 * Minimal single-page PDF (US Letter) for admin download — no external deps.
 */
export function buildGiftVoucherPdfBytes(details: GiftVoucherDeliveryDetails): Uint8Array {
  const code = String(details.code).trim().toUpperCase()
  const amount = formatGiftVoucherAmountForPdf(details.value, details.currency)
  const expiryLabel = formatGiftVoucherExpiry(details.redeemBy)
  const tenantName =
    typeof details.tenantName === 'string' && details.tenantName.trim()
      ? details.tenantName.trim()
      : 'Gift voucher'

  const lines = [
    pdfTextLine('F1', 12, 700, tenantName.toUpperCase()),
    pdfTextLine('F2', 28, 650, 'Gift voucher'),
    pdfTextLine('F2', 36, 580, amount),
    pdfTextLine('F2', 22, 510, code),
    pdfTextLine('F1', 12, 450, `Expires ${expiryLabel}`),
    pdfTextLine('F1', 11, 420, 'Redeem at checkout on a drop-in, class pass, or membership.'),
  ]
  const stream = `${lines.join('\n')}\n`
  const encoder = new TextEncoder()
  const streamLength = encoder.encode(stream).byteLength

  const objects: string[] = []
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
  )
  objects.push(
    `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${stream}endstream\nendobj\n`,
  )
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
