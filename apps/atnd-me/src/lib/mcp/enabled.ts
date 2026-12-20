/** OAuth scopes advertised by the MCP authorization server and allowed on the MCP resource. */
export const MCP_OAUTH_SCOPES = [
  'openid',
  'profile',
  'email',
  'offline_access',
  'mcp:read',
] as const

export function isMcpEnabled(): boolean {
  return process.env.MCP_ENABLED === '1'
}

export function getMcpResourceUrl(): string {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  return `${base}/mcp`
}

export function getMcpIssuerUrl(): string {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  return `${base}/api/auth`
}
