import { getPayload } from '@/lib/payload'
import { isMcpEnabled } from '@/lib/mcp/enabled'

async function forward(request: Request, pathname: string): Promise<Response> {
  const payload = await getPayload()
  const url = new URL(request.url)
  url.pathname = pathname
  const headers = new Headers(request.headers)
  headers.delete('content-length')
  return payload.betterAuth.handler(
    new Request(url, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      duplex: 'half',
    } as RequestInit),
  )
}

export async function proxyBetterAuthPath(request: Request, pathname: string): Promise<Response> {
  if (!isMcpEnabled() && (pathname.includes('oauth') || pathname.includes('well-known'))) {
    return new Response('Not found', { status: 404 })
  }
  const first = await forward(request, pathname)
  if (first.status !== 404) return first
  if (!pathname.startsWith('/api/auth')) {
    return forward(request, `/api/auth${pathname.startsWith('/') ? pathname : `/${pathname}`}`)
  }
  return first
}

export async function proxyWellKnown(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const original = await proxyBetterAuthPath(request, url.pathname)
  if (original.status !== 404) return original
  return proxyBetterAuthPath(request, `/api/auth${url.pathname}`)
}
