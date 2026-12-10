import type { Access, Where } from 'payload'
import type { User as SharedUser } from '@repo/shared-types'
import { checkRole } from '@repo/shared-utils'

import { isStaffOnlyUser, isTenantAdmin } from '@/access/userTenantAccess'
import {
  loadUserDocForTenantMembership,
  resolveTenantAdminTenantIds,
  tenantScopedCreate,
} from '@/access/tenant-scoped'
import { isPureLocationManager, resolveBranchAssignmentScope } from '@/access/locationManagerScope'

function toUserId(user: unknown): number | null {
  if (user == null || typeof user !== 'object' || !('id' in user)) return null
  const id = (user as { id: unknown }).id
  if (typeof id === 'number' && Number.isFinite(id)) return id
  if (typeof id === 'string' && /^\d+$/.test(id)) return parseInt(id, 10)
  return null
}

/**
 * Sessions sometimes include `tenants[]` rows with empty `roles` (JWT / customSession
 * select quirks). Treat that as incomplete so we hydrate from the user doc.
 */
function sessionHasElevatedMembershipRoles(user: unknown): boolean {
  if (!user || typeof user !== 'object') return false
  const tenants = (user as { tenants?: unknown }).tenants
  if (!Array.isArray(tenants)) return false
  for (const entry of tenants) {
    if (!entry || typeof entry !== 'object') continue
    const roles = (entry as { roles?: unknown }).roles
    if (!Array.isArray(roles)) continue
    if (
      roles.some((r) => {
        const name =
          typeof r === 'string'
            ? r
            : r && typeof r === 'object' && 'value' in r
              ? (r as { value: unknown }).value
              : null
        return (
          name === 'admin' || name === 'staff' || name === 'location-manager'
        )
      })
    ) {
      return true
    }
  }
  return false
}

/**
 * Timeslot creates: staff blocked; tenant + optional branch rules come from {@link tenantScopedCreate}
 * (including pure `location-manager` branch checks).
 */
export const timeslotsCreateAccess: Access = async (args) => {
  if (isStaffOnlyUser(args.req.user)) return false
  return tenantScopedCreate(args)
}

/**
 * Timeslot updates: staff blocked; pure site managers constrained to assigned branches.
 */
export const timeslotsUpdateAccess: Access = async (args) => {
  if (isStaffOnlyUser(args.req.user)) return false
  const { user, payload, context } = args.req
  if (!user) return false
  if (checkRole(['super-admin'], user as unknown as SharedUser)) return true

  const tenantIds = await resolveTenantAdminTenantIds({
    user,
    payload,
    context: context as Record<string, unknown> | undefined,
  })
  if (tenantIds.length === 0) return false

  let accessUser: unknown = user
  if (
    !sessionHasElevatedMembershipRoles(user) &&
    !checkRole(['admin', 'staff', 'location-manager'], user as unknown as SharedUser)
  ) {
    const uid = toUserId(user)
    if (uid != null) {
      const full = await loadUserDocForTenantMembership(payload, uid)
      if (full) accessUser = full
    }
  }

  if (isPureLocationManager(accessUser)) {
    const scope = await resolveBranchAssignmentScope({
      payload,
      user: accessUser,
      tenantIds,
    })
    if (scope.kind === 'unrestricted') {
      return { tenant: { in: tenantIds } } as Where
    }
    if (scope.ids.length === 0) return false
    return {
      and: [{ tenant: { in: tenantIds } }, { branch: { in: scope.ids } }],
    } as Where
  }

  // Platform admin/staff OR tenant-membership admin (role:user + tenants[].roles admin).
  // Same gate as schedulerUpdateAccess — checkRole alone misses tenant admins.
  // Prefer hydrated membership roles when the session left tenants[].roles empty.
  if (
    checkRole(['admin', 'staff'], accessUser as unknown as SharedUser) ||
    isTenantAdmin(accessUser)
  ) {
    return { tenant: { in: tenantIds } }
  }

  return false
}

/** Same tenant + branch scope as {@link timeslotsUpdateAccess}. */
export const timeslotsDeleteAccess: Access = timeslotsUpdateAccess
