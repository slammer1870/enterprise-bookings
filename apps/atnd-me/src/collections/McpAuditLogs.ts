import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access/userTenantAccess'

const adminOnlyAccess = ({ req: { user } }: { req: { user?: unknown } }): boolean =>
  Boolean(user && isAdmin(user))

export const McpAuditLogs: CollectionConfig = {
  slug: 'mcp-audit-logs',
  admin: {
    hidden: true,
    group: 'Auth',
    defaultColumns: ['tool', 'userId', 'tenantId', 'createdAt'],
  },
  access: {
    admin: adminOnlyAccess,
    read: adminOnlyAccess,
    create: adminOnlyAccess,
    update: () => false,
    delete: adminOnlyAccess,
  },
  timestamps: true,
  fields: [
    { name: 'tool', type: 'text', required: true, index: true },
    { name: 'userId', type: 'number', required: true, index: true },
    { name: 'tenantId', type: 'number', required: true, index: true },
    { name: 'resultSize', type: 'number' },
    { name: 'ok', type: 'checkbox', defaultValue: true },
  ],
}
