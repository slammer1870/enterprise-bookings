'use client'

import { useEffect, useState } from 'react'

type Settings = {
  connectorUrl: string
  mcpEnabled: boolean
  mcpKillSwitch: boolean
  connections: Array<{ id: string | number; userId: unknown; clientId: unknown; createdAt: unknown }>
  audit: Array<{ id: string | number; tool: unknown; userId: unknown; ok: unknown; createdAt: unknown }>
}

export default function McpSettingsPage() {
  const [tenantId, setTenantId] = useState('')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load(id: string) {
    setError(null)
    const res = await fetch(`/api/mcp/settings?tenantId=${encodeURIComponent(id)}`)
    const body = (await res.json()) as Settings & { error?: string }
    if (!res.ok) {
      setError(body.error || 'Could not load MCP settings')
      setSettings(null)
      return
    }
    setSettings(body)
  }

  useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get('tenantId')
    if (fromQuery) {
      setTenantId(fromQuery)
      void load(fromQuery)
    }
  }, [])

  async function update(patch: Record<string, unknown>) {
    const res = await fetch(`/api/mcp/settings?tenantId=${encodeURIComponent(tenantId)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      setError(body.error || 'Update failed')
      return
    }
    await load(tenantId)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Studio MCP settings</h1>
      <p className="text-sm text-neutral-600">
        Only studio admins can enable Claude or ChatGPT access. Connecting an assistant sends studio
        data to Anthropic or OpenAI.
      </p>
      <label className="block text-sm">
        Studio ID
        <input
          className="mt-1 w-full rounded border px-3 py-2"
          value={tenantId}
          onChange={(event) => setTenantId(event.target.value)}
        />
      </label>
      <button type="button" className="rounded border px-3 py-2" onClick={() => void load(tenantId)}>
        Load
      </button>
      {error ? <p className="text-red-600">{error}</p> : null}
      {settings ? (
        <div className="space-y-4">
          <p>
            Connector URL: <code>{settings.connectorUrl}</code>
          </p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.mcpEnabled}
              onChange={(event) => void update({ mcpEnabled: event.target.checked })}
            />
            Enable MCP for this studio
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.mcpKillSwitch}
              onChange={(event) => void update({ mcpKillSwitch: event.target.checked })}
            />
            Kill switch (immediately revoke outstanding tokens)
          </label>
          <button
            type="button"
            className="rounded border px-3 py-2"
            onClick={() => void update({ revokeAll: true })}
          >
            Revoke all connections
          </button>
          <section>
            <h2 className="font-medium">Active connections</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {settings.connections.map((row) => (
                <li key={String(row.id)}>
                  User {String(row.userId)} · {String(row.clientId)}
                  <button
                    type="button"
                    className="ml-2 underline"
                    onClick={() => void update({ revokeUserId: Number(row.userId) })}
                  >
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-medium">Recent audit</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {settings.audit.map((row) => (
                <li key={String(row.id)}>
                  {String(row.createdAt)} · {String(row.tool)} · user {String(row.userId)} ·{' '}
                  {row.ok ? 'ok' : 'error'}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  )
}
