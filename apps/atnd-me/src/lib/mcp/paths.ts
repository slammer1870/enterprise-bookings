/** Paths that must stay on the platform host and skip tenant rewriting. */
export function isMcpPlatformPath(pathname: string): boolean {
  return (
    pathname === '/mcp' ||
    pathname.startsWith('/mcp/') ||
    pathname.startsWith('/.well-known/') ||
    pathname.startsWith('/oauth2/')
  )
}
