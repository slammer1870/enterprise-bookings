import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'

import { middleware } from '../../src/middleware'

describe('MCP middleware exemptions', () => {
  const originalEnv = process.env.NEXT_PUBLIC_SERVER_URL

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://atnd-me.com'
  })

  afterEach(() => {
    process.env.NEXT_PUBLIC_SERVER_URL = originalEnv
  })

  it('does not apex-redirect /mcp on the platform host', async () => {
    const req = new NextRequest('https://atnd-me.com/mcp', {
      headers: { host: 'atnd-me.com' },
    })
    const res = await middleware(req)
    expect(res.status).not.toBe(301)
    expect(res.headers.get('location')).toBeNull()
  })

  it('does not rewrite /.well-known on a tenant host and sends it to the platform issuer', async () => {
    const req = new NextRequest('https://studio.atnd-me.com/.well-known/oauth-authorization-server', {
      headers: { host: 'studio.atnd-me.com' },
    })
    const res = await middleware(req)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(
      'https://atnd-me.com/.well-known/oauth-authorization-server',
    )
  })

  it('does not rewrite /mcp/consent on a tenant subdomain', async () => {
    const req = new NextRequest('https://studio.atnd-me.com/mcp/consent?client_id=abc', {
      headers: { host: 'studio.atnd-me.com' },
    })
    const res = await middleware(req)
    expect(res.headers.get('x-middleware-rewrite')).toBeNull()
    expect(res.headers.get('location')).toContain('https://atnd-me.com/mcp/consent')
  })
})
