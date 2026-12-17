'use client'

import { Button, toast, useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import * as React from 'react'

import { isPrepaidGiftVoucher } from '@/lib/stripe-connect/giftVoucherEligibility'

export const GiftVoucherAdminActions: React.FC = () => {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const type = useFormFields(([fields]) => fields.type?.value)
  const value = useFormFields(([fields]) => fields.value?.value)
  const maxRedemptions = useFormFields(([fields]) => fields.maxRedemptions?.value)
  const sourcePaymentIntentId = useFormFields(([fields]) => fields.sourcePaymentIntentId?.value)
  const parentDiscountCode = useFormFields(([fields]) => fields.parentDiscountCode?.value)
  const rootPurchasedAt = useFormFields(([fields]) => fields.rootPurchasedAt?.value)
  const externalId = useFormFields(([fields]) => fields.externalId?.value)

  const [email, setEmail] = React.useState('')
  const [recipientName, setRecipientName] = React.useState('')
  const [sendOpen, setSendOpen] = React.useState(false)
  const [sending, setSending] = React.useState(false)
  const [downloading, setDownloading] = React.useState(false)
  const panelRef = React.useRef<HTMLDivElement | null>(null)

  const docId = typeof id === 'string' || typeof id === 'number' ? String(id) : ''
  const eligible = isPrepaidGiftVoucher({
    type: typeof type === 'string' ? type : null,
    value: typeof value === 'number' ? value : null,
    maxRedemptions: typeof maxRedemptions === 'number' ? maxRedemptions : null,
    sourcePaymentIntentId: typeof sourcePaymentIntentId === 'string' ? sourcePaymentIntentId : null,
    parentDiscountCode:
      typeof parentDiscountCode === 'number' || typeof parentDiscountCode === 'object'
        ? (parentDiscountCode as number | { id?: number | null })
        : null,
    rootPurchasedAt: typeof rootPurchasedAt === 'string' ? rootPurchasedAt : null,
    externalId: typeof externalId === 'string' ? externalId : null,
  })

  React.useEffect(() => {
    if (!sendOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) {
        setSendOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [sendOpen])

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
      const data = (await res.json().catch(() => ({}))) as {
        message?: string
        errors?: Array<{ message?: string }>
      }
      if (!res.ok) {
        throw new Error(
          data.errors?.[0]?.message || data.message || 'Could not send the gift voucher email.',
        )
      }
      toast.success('Gift voucher email sent.')
      setSendOpen(false)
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
        const data = (await res.json().catch(() => ({}))) as {
          message?: string
          errors?: Array<{ message?: string }>
        }
        throw new Error(
          data.errors?.[0]?.message || data.message || 'Could not download the gift voucher.',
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
    <div ref={panelRef} style={{ position: 'relative', display: 'flex', gap: 8, alignItems: 'center' }}>
      <Button
        buttonStyle="secondary"
        disabled={sending}
        onClick={() => setSendOpen((open) => !open)}
        size="small"
        type="button"
      >
        Send gift voucher
      </Button>
      <Button
        buttonStyle="secondary"
        disabled={downloading}
        onClick={() => void download()}
        size="small"
        type="button"
      >
        {downloading ? 'Downloading…' : 'Download gift voucher'}
      </Button>
      {sendOpen ? (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            zIndex: 20,
            width: 320,
            padding: 12,
            borderRadius: 6,
            border: '1px solid var(--theme-elevation-250)',
            background: 'var(--theme-elevation-0)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
            display: 'grid',
            gap: 8,
          }}
        >
          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 12, color: 'var(--theme-elevation-600)' }}>Recipient email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="customer@example.com"
              autoFocus
              style={inputStyle}
            />
          </label>
          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 12, color: 'var(--theme-elevation-600)' }}>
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
          <Button
            buttonStyle="primary"
            disabled={sending || !email.trim()}
            onClick={() => void send()}
            size="small"
            type="button"
          >
            {sending ? 'Sending…' : 'Send email'}
          </Button>
        </div>
      ) : null}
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
