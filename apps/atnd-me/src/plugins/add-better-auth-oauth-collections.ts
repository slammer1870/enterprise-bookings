import type { Config, Plugin } from 'payload'

import { BETTER_AUTH_OAUTH_COLLECTIONS } from '@/collections/BetterAuthOAuth'
import { McpAuditLogs } from '@/collections/McpAuditLogs'
import { McpOAuthPins } from '@/collections/McpOAuthPins'

/** Adds OAuth/MCP collections after payloadAuth rebuilds the collection list. */
export const addBetterAuthOAuthCollections = (): Plugin => (incoming: Config): Config => {
  const existing = new Set((incoming.collections ?? []).map((collection) => collection.slug))
  const extra = [...BETTER_AUTH_OAUTH_COLLECTIONS, McpOAuthPins, McpAuditLogs].filter(
    (collection) => !existing.has(collection.slug),
  )
  return {
    ...incoming,
    collections: [...(incoming.collections ?? []), ...extra],
  }
}
