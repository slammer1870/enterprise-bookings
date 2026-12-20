import { proxyWellKnown } from '@/lib/mcp/discovery'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return proxyWellKnown(request)
}
