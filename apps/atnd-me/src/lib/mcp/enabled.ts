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
