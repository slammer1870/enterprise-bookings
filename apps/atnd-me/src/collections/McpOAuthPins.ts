import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access/userTenantAccess'

const adminOnlyAccess = ({ req: { user } }: { req: { user?: unknown } }): boolean =>
  Boolean(user && isAdmin(user))

/** Pending tenant pin for an in-flight MCP OAuth authorize flow. */
export const McpOAuthPins: CollectionConfig = {
  slug: 'mcp-oauth-pins',
  admin: { hidden: true, group: 'Auth' },
  access: {
    admin: adminOnlyAccess,
    read: adminOnlyAccess,
    create: adminOnlyAccess,
    update: adminOnlyAccess,
    delete: adminOnlyAccess,
  },
  timestamps: true,
  fields: [
    { name: 'sessionId', type: 'text', required: true, unique: true, index: true },
    { name: 'userId', type: 'number', required: true, index: true },
    { name: 'tenantId', type: 'number', required: true, index: true },
  ],
}
