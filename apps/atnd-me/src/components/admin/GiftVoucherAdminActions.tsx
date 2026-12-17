'use client'

import { Button, toast, useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import * as React from 'react'

import {
  isGiftVoucherAdminEligible,
  type PrepaidGiftVoucher,
} from '@/lib/stripe-connect/giftVoucherEligibility'

function pickGiftFields(
  source: Record<string, unknown> | null | undefined,
): PrepaidGiftVoucher {
  if (!source) return {}
  return {
    type: typeof source.type === 'string' ? source.type : null,
    value:
      typeof source.value === 'number' || typeof source.value === 'string'
        ? source.value
        : null,
    duration: typeof source.duration === 'string' ? source.duration : null,
    maxRedemptions:
      typeof source.maxRedemptions === 'number' || typeof source.maxRedemptions === 'string'
        ? source.maxRedemptions
        : null,
    sourcePaymentIntentId:
      typeof source.sourcePaymentIntentId === 'string' ? source.sourcePaymentIntentId : null,
    parentDiscountCode:
      typeof source.parentDiscountCode === 'number' || typeof source.parentDiscountCode === 'object'
        ? (source.parentDiscountCode as number | { id?: number | null })
        : null,
    rootPurchasedAt: typeof source.rootPurchasedAt === 'string' ? source.rootPurchasedAt : null,
    externalId: typeof source.externalId === 'string' ? source.externalId : null,
  }
}

export const GiftVoucherAdminActions: React.FC = () => {
  const { id, data } = useDocumentInfo()
  const { config } = useConfig()
  const type = useFormFields(([fields]) => fields.type?.value)
  const value = useFormFields(([fields]) => fields.value?.value)
  const duration = useFormFields(([fields]) => fields.duration?.value)
  const maxRedemptions = useFormFields(([fields]) => fields.maxRedemptions?.value)
  const sourcePaymentIntentId = useFormFields(([fields]) => fields.sourcePaymentIntentId?.value)
  const parentDiscountCode = useFormFields(([fields]) => fields.parentDiscountCode?.value)
  const rootPurchasedAt = useFormFields(([fields]) => fields.rootPurchasedAt?.value)
  const externalId = useFormFields(([fields]) => fields.externalId?.value)

  const [email, setEmail] = React.useState('')
  const [recipientName, setRecipientName] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const [downloading, setDownloading] = React.useState(false)

  const docId = typeof id === 'string' || typeof id === 'number' ? String(id) : ''
  const fromForm = pickGiftFields({
    type,
    value,
    duration,
    maxRedemptions,
    sourcePaymentIntentId,
    parentDiscountCode,
    rootPurchasedAt,
    externalId,
  })
  // Document data covers fields tenant-admins cannot read (gift markers) and
  // any form paths that are not hydrated yet for sidebar-only fields.
  const fromDoc = pickGiftFields((data as Record<string, unknown> | undefined) ?? null)
  const eligible = isGiftVoucherAdminEligible({
    type: fromForm.type ?? fromDoc.type,
    value: fromForm.value ?? fromDoc.value,
    duration: fromForm.duration ?? fromDoc.duration,
    maxRedemptions: fromForm.maxRedemptions ?? fromDoc.maxRedemptions,
    sourcePaymentIntentId: fromForm.sourcePaymentIntentId ?? fromDoc.sourcePaymentIntentId,
    parentDiscountCode: fromForm.parentDiscountCode ?? fromDoc.parentDiscountCode,
    rootPurchasedAt: fromForm.rootPurchasedAt ?? fromDoc.rootPurchasedAt,
    externalId: fromForm.externalId ?? fromDoc.externalId,
  })

  if (!docId || !eligible) {
    return null
  }

  const api = config?.routes?.api || '/api'

  const send = async () => {
    setSending(true)
    try {
      const res = await fetch(`${api}/discount-codes/${encodeURIComponent(docId)}/send-gift-voucher`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          ...(recipientName.trim() ? { recipientName: recipientName.trim() } : {}),
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        message?: string
        errors?: Array<{ message?: string }>
      }
      if (!res.ok) {
        throw new Error(
          body.errors?.[0]?.message || body.message || 'Could not send the gift voucher email.',
        )
      }
      toast.success('Gift voucher email sent.')
    } catch (error) {
      toast.error((error as Error).message || 'Could not send the gift voucher email.')
    } finally {
      setSending(false)
    }
  }

  const download = async () => {
    setDownloading(true)
    try {
      const res = await fetch(
        `${api}/discount-codes/${encodeURIComponent(docId)}/download-gift-voucher`,
        { method: 'GET', credentials: 'include' },
      )
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message?: string
          errors?: Array<{ message?: string }>
        }
        throw new Error(
          body.errors?.[0]?.message || body.message || 'Could not download the gift voucher.',
        )
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = /filename="([^"]+)"/i.exec(disposition)
      const filename = match?.[1] || `gift-voucher-${docId}.html`
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success('Gift voucher downloaded.')
    } catch (error) {
      toast.error((error as Error).message || 'Could not download the gift voucher.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="field-type" style={{ marginBottom: '1rem' }}>
      <p className="field-label">Gift voucher</p>
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        <label style={{ display: 'grid', gap: 4 }}>
          <span style={{ fontSize: 13, color: 'var(--theme-elevation-600)' }}>Recipient email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="customer@example.com"
            style={inputStyle}
          />
        </label>
        <label style={{ display: 'grid', gap: 4 }}>
          <span style={{ fontSize: 13, color: 'var(--theme-elevation-600)' }}>
            Recipient name (optional)
          </span>
          <input
            type="text"
            value={recipientName}
            onChange={(event) => setRecipientName(event.target.value)}
            placeholder="Alex"
            style={inputStyle}
          />
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            buttonStyle="primary"
            disabled={sending || !email.trim()}
            onClick={() => void send()}
            size="medium"
            type="button"
          >
            {sending ? 'Sending…' : 'Send gift voucher'}
          </Button>
          <Button
            buttonStyle="secondary"
            disabled={downloading}
            onClick={() => void download()}
            size="medium"
            type="button"
          >
            {downloading ? 'Downloading…' : 'Download gift voucher'}
          </Button>
        </div>
      </div>
      <p className="field-description">
        Email the code to a customer, or download a printable voucher.
      </p>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 4,
  border: '1px solid var(--theme-elevation-250)',
  background: 'var(--theme-elevation-0)',
  color: 'var(--theme-text)',
}

export default GiftVoucherAdminActions
