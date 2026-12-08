import type { Access, Where } from 'payload'
import type { User as SharedUser } from '@repo/shared-types'
import { checkRole } from '@repo/shared-utils'

import { isStaffOnlyUser, isTenantAdmin } from '@/access/userTenantAccess'
import {
  resolveTenantAdminTenantIds,
  tenantScopedCreate,
} from '@/access/tenant-scoped'
import { isPureLocationManager, resolveBranchAssignmentScope } from '@/access/locationManagerScope'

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

  if (isPureLocationManager(user)) {
    const scope = await resolveBranchAssignmentScope({ payload, user, tenantIds })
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
  if (
    checkRole(['admin', 'staff'], user as unknown as SharedUser) ||
    isTenantAdmin(user)
  ) {
    return { tenant: { in: tenantIds } }
  }

  return false
}

/** Same tenant + branch scope as {@link timeslotsUpdateAccess}. */
export const timeslotsDeleteAccess: Access = timeslotsUpdateAccess
