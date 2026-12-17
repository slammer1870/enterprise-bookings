/**
 * Email + printable HTML for prepaid gift vouchers (purchase flow + admin).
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

export function buildGiftVoucherPrintHtml(details: GiftVoucherDeliveryDetails): string {
  const code = String(details.code).trim().toUpperCase()
  const amount = formatGiftVoucherAmount(details.value, details.currency)
  const expiryLabel = formatGiftVoucherExpiry(details.redeemBy)
  const tenantName =
    typeof details.tenantName === 'string' && details.tenantName.trim()
      ? details.tenantName.trim()
      : 'Gift voucher'
  const logoUrl =
    typeof details.logoUrl === 'string' && details.logoUrl.trim() ? details.logoUrl.trim() : null
  const logoBlock = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(tenantName)}" style="max-height:48px;width:auto;margin:0 auto 16px;display:block;" />`
    : ''

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Gift voucher ${escapeHtml(code)}</title>
    <style>
      :root { color-scheme: light; }
      body {
        margin: 0;
        padding: 40px 16px;
        background: #f4f4f5;
        font-family: Georgia, 'Times New Roman', serif;
        color: #18181b;
      }
      .card {
        max-width: 520px;
        margin: 0 auto;
        background: #fff;
        border: 1px solid #e4e4e7;
        padding: 40px 32px;
        text-align: center;
      }
      .brand { font-size: 14px; letter-spacing: 0.08em; text-transform: uppercase; color: #71717a; margin: 0 0 8px; font-family: system-ui, sans-serif; }
      h1 { font-size: 28px; font-weight: 400; margin: 0 0 28px; }
      .amount { font-size: 40px; margin: 0 0 24px; }
      .code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 22px;
        letter-spacing: 0.12em;
        padding: 14px 18px;
        border: 1px dashed #a1a1aa;
        display: inline-block;
        margin: 0 0 24px;
      }
      .meta { font-family: system-ui, sans-serif; font-size: 14px; color: #52525b; line-height: 1.6; margin: 0; }
      @media print {
        body { background: #fff; padding: 0; }
        .card { border: none; max-width: none; }
      }
    </style>
  </head>
  <body>
    <article class="card">
      ${logoBlock}
      <p class="brand">${escapeHtml(tenantName)}</p>
      <h1>Gift voucher</h1>
      <p class="amount">${escapeHtml(amount)}</p>
      <p class="code">${escapeHtml(code)}</p>
      <p class="meta">Expires ${escapeHtml(expiryLabel)}<br/>Redeem at checkout on a drop-in, class pass, or membership.</p>
    </article>
  </body>
</html>`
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
