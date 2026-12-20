import { getUserTenantIDs } from '@/access/tenant-scoped'
import { isAdmin } from '@/access/userTenantAccess'

export const MCP_PORTAL_ROLES = ['admin', 'staff', 'location-manager'] as const
export type McpPortalRole = (typeof MCP_PORTAL_ROLES)[number]

export function userIdFromUnknown(user: unknown): number | null {
  if (!user || typeof user !== 'object' || !('id' in user)) return null
  const id = (user as { id: unknown }).id
  if (typeof id === 'number' && Number.isFinite(id)) return id
  if (typeof id === 'string' && /^\d+$/.test(id)) return parseInt(id, 10)
  return null
}

export function tenantIdFromUnknown(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return parseInt(value, 10)
  if (value && typeof value === 'object' && 'id' in value) {
    return tenantIdFromUnknown((value as { id: unknown }).id)
  }
  return null
}

export function membershipRolesForTenant(user: unknown, tenantId: number): string[] {
  if (!user || typeof user !== 'object') return []
  const tenants = (user as { tenants?: unknown }).tenants
  if (!Array.isArray(tenants)) return []
  for (const entry of tenants) {
    if (!entry || typeof entry !== 'object') continue
    const id = tenantIdFromUnknown((entry as { tenant?: unknown }).tenant)
    if (id !== tenantId) continue
    const roles = (entry as { roles?: unknown }).roles
    if (!Array.isArray(roles)) return []
    return roles.flatMap((role) => {
      if (typeof role === 'string' && role) return [role]
      if (role && typeof role === 'object' && 'value' in role) {
        const value = (role as { value: unknown }).value
        return typeof value === 'string' && value ? [value] : []
      }
      return []
    })
  }
  return []
}

export function hasPortalRoleOnTenant(user: unknown, tenantId: number): boolean {
  if (isAdmin(user)) return true
  const roles = membershipRolesForTenant(user, tenantId)
  return roles.some((role) => (MCP_PORTAL_ROLES as readonly string[]).includes(role))
}

export function isTenantAdminOnTenant(user: unknown, tenantId: number): boolean {
  if (isAdmin(user)) return true
  return membershipRolesForTenant(user, tenantId).includes('admin')
}

export function isStaffOnlyOnTenant(user: unknown, tenantId: number): boolean {
  if (isAdmin(user) || isTenantAdminOnTenant(user, tenantId)) return false
  return membershipRolesForTenant(user, tenantId).includes('staff')
}

export function isLocationManagerOnlyOnTenant(user: unknown, tenantId: number): boolean {
  if (isAdmin(user)) return false
  const roles = membershipRolesForTenant(user, tenantId)
  if (!roles.includes('location-manager')) return false
  if (roles.includes('admin') || roles.includes('staff')) return false
  return true
}

export function portalTenantIdsForUser(user: unknown): number[] {
  return getUserTenantIDs(user, [...MCP_PORTAL_ROLES])
}

export function canEnableMcpForTenant(user: unknown, tenantId: number): boolean {
  return isTenantAdminOnTenant(user, tenantId)
}

export function canReadAnalyticsOnTenant(user: unknown, tenantId: number): boolean {
  if (isAdmin(user) || isTenantAdminOnTenant(user, tenantId)) return true
  return membershipRolesForTenant(user, tenantId).includes('staff')
}

export function tenantIsMcpAllowed(tenantId: number): boolean {
  const raw = process.env.MCP_TENANT_ALLOWLIST?.trim()
  if (!raw) return true
  const allowed = raw
    .split(',')
    .map((part) => parseInt(part.trim(), 10))
    .filter((id) => Number.isFinite(id))
  return allowed.includes(tenantId)
}
