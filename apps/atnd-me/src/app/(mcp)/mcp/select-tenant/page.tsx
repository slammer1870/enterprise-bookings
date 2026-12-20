'use client'

import { useEffect, useState } from 'react'

type TenantOption = { id: number; name: string; slug: string }

export default function McpSelectTenantPage() {
  const [tenants, setTenants] = useState<TenantOption[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<number | null>(null)

  useEffect(() => {
    void fetch('/api/mcp/pin')
      .then(async (res) => {
        if (res.status === 401) {
          window.location.replace(`/mcp/login${window.location.search}`)
          return
        }
        const body = (await res.json()) as { tenants?: TenantOption[]; error?: string }
        if (!res.ok) throw new Error(body.error || 'Could not load studios')
        setTenants(body.tenants ?? [])
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Could not load studios')
      })
  }, [])

  async function choose(tenantId: number) {
    setPending(tenantId)
    setError(null)
    try {
      const pin = await fetch('/api/mcp/pin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tenantId }),
      })
      if (!pin.ok) {
        const body = (await pin.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error || 'Could not pin studio')
      }
      const oauthQuery = window.location.search.replace(/^\?/, '')
      const continued = await fetch('/api/auth/oauth2/continue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ postLogin: true, oauth_query: oauthQuery }),
      })
      const body = (await continued.json().catch(() => ({}))) as {
        redirect?: boolean
        url?: string
        error?: string
      }
      if (body.url) {
        window.location.replace(body.url)
        return
      }
      if (!continued.ok) throw new Error(body.error || 'Could not continue authorization')
      window.location.replace(`/mcp/consent${window.location.search}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not continue')
      setPending(null)
    }
  }

  if (error && !tenants) return <p className="text-red-600">{error}</p>
  if (!tenants) return <p>Loading studios…</p>
  if (tenants.length === 0) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">MCP is not available</h1>
        <p>
          Only studio admins, staff, and location managers can connect Claude or ChatGPT, and the
          studio admin must enable MCP first. Member accounts cannot connect.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Choose a studio</h1>
      <p className="text-sm text-neutral-600">
        This connection is pinned to one studio. Super-admins must pick a studio before tools can
        read data.
      </p>
      {error ? <p className="text-red-600">{error}</p> : null}
      <ul className="space-y-2">
        {tenants.map((tenant) => (
          <li key={tenant.id}>
            <button
              type="button"
              className="w-full rounded border px-4 py-3 text-left hover:bg-neutral-50"
              disabled={pending != null}
              onClick={() => void choose(tenant.id)}
            >
              {tenant.name}
              <span className="ml-2 text-sm text-neutral-500">{tenant.slug}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
