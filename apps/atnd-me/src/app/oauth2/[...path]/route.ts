import { proxyBetterAuthPath } from '@/lib/mcp/discovery'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function handle(request: Request, path: string[]) {
  return proxyBetterAuthPath(request, `/api/auth/oauth2/${path.join('/')}`)
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  return handle(request, path)
}

export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  return handle(request, path)
}
