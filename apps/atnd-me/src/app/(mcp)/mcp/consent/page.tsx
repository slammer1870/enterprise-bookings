'use client'

import { useEffect, useState } from 'react'

export default function McpConsentPage() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [clientId, setClientId] = useState('unknown')
  const [scope, setScope] = useState('mcp:read')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setClientId(params.get('client_id') || 'unknown')
    setScope(params.get('scope') || 'mcp:read')
  }, [])

  async function submit(accept: boolean) {
    setPending(true)
    setError(null)
    try {
      const oauthQuery = window.location.search.replace(/^\?/, '')
      const res = await fetch('/api/auth/oauth2/consent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ accept, oauth_query: oauthQuery }),
      })
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (body.url) {
        window.location.replace(body.url)
        return
      }
      throw new Error(body.error || 'Consent could not be completed')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Consent failed')
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Connect Claude or ChatGPT</h1>
      <p>
        Connecting an AI assistant sends studio data, including class schedules, bookings, and
        member names, to that provider (Anthropic for Claude, OpenAI for ChatGPT). They process
        that data under their own terms.
      </p>
      <p className="text-sm text-neutral-600">
        This connection is read-only and limited to the studio you just selected. You can revoke
        it later from studio MCP settings.
      </p>
      <p className="text-sm text-neutral-600">
        Client: {clientId} · Scopes: {scope}
      </p>
      {error ? <p className="text-red-600">{error}</p> : null}
      <div className="flex gap-3">
        <button
          type="button"
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
          disabled={pending}
          onClick={() => void submit(true)}
        >
          Allow access
        </button>
        <button
          type="button"
          className="rounded border px-4 py-2 disabled:opacity-50"
          disabled={pending}
          onClick={() => void submit(false)}
        >
          Deny
        </button>
      </div>
    </div>
  )
}
