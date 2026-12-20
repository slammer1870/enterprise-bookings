import { createMcpHandler } from '@modelcontextprotocol/server'
import { requireMcpAuth } from '@better-auth/mcp'
import * as Sentry from '@sentry/nextjs'
import { getPayload } from '@/lib/payload'
import { resolveMcpAuthContext, McpAuthError, type McpJwtClaims } from '@/lib/mcp/auth'
import { getMcpIssuerUrl, getMcpResourceUrl, isMcpEnabled } from '@/lib/mcp/enabled'
import { createAtndMcpServer } from '@/lib/mcp/server'

const mcpHandler = createMcpHandler(
  async (requestContext) => {
    const claims = (requestContext.authInfo?.extra ?? {}) as McpJwtClaims
    const payload = await getPayload()
    const ctx = await resolveMcpAuthContext({ payload, claims })
    return createAtndMcpServer(ctx)
  },
  {
    legacy: 'reject',
    onerror: (error) => {
      Sentry.captureException(error)
    },
  },
)

export async function handleMcpRequest(request: Request): Promise<Response> {
  if (!isMcpEnabled()) {
    return new Response('Not found', { status: 404 })
  }

  try {
    const payload = await getPayload()
    const protectedHandler = requireMcpAuth(
      payload.betterAuth,
      async (req, accessTokenClaims) => {
        try {
          return await mcpHandler.fetch(req, {
            authInfo: {
              token: '',
              clientId: String(accessTokenClaims.azp ?? accessTokenClaims.client_id ?? ''),
              scopes:
                typeof accessTokenClaims.scope === 'string'
                  ? accessTokenClaims.scope.split(/\s+/).filter(Boolean)
                  : [],
              extra: accessTokenClaims as Record<string, unknown>,
            },
          })
        } catch (error) {
          if (error instanceof McpAuthError) {
            return Response.json({ error: error.message }, { status: error.status })
          }
          Sentry.captureException(error)
          return Response.json({ error: 'MCP request failed' }, { status: 500 })
        }
      },
      {
        resource: getMcpResourceUrl(),
        issuer: getMcpIssuerUrl(),
        requiredScopes: ['mcp:read'],
      },
    )
    return await protectedHandler(request)
  } catch (error) {
    Sentry.captureException(error)
    return Response.json({ error: 'MCP request failed' }, { status: 500 })
  }
}
