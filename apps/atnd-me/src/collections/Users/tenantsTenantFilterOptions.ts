import {
  validations,
  type PayloadRequest,
  type RelationshipFieldValidation,
  type Where,
} from 'payload'

import {
  getTenantMembershipIdsFromUserDoc,
  loadUserDocForTenantMembership,
  resolveOrgAdminTenantIds,
} from '@/access/tenant-scoped'
import { isAdmin } from '@/access/userTenantAccess'
import { extractTenantId } from './tenantHookHelpers'

// Tenants.read scopes the picker for org admins. New and changed IDs must
// still pass Payload's normal relationship validation.
export async function usersTenantsTenantFilterOptions({
  req,
}: {
  req: PayloadRequest
}): Promise<Where | boolean> {
  const user = req?.user
  // Local API / system writes often omit req.user; allow (anonymous REST still has
  // tenants stripped in sanitizeUserTenantsAndRolesForWrite).
  if (!user) return true
  if (isAdmin(user)) return true

  const orgAdminIds = await resolveOrgAdminTenantIds({
    user,
    payload: req.payload,
    context: req.context as Record<string, unknown> | undefined,
  })
  if (orgAdminIds.length > 0) return true

  // Non-admins (location-manager / staff / user): only their memberships, so
  // profile updates don't 400 on existing tenants[] rows.
  let membershipIds = getTenantMembershipIdsFromUserDoc(user)
  if (membershipIds.length === 0) {
    const idRaw =
      typeof user === 'object' && user !== null && 'id' in user
        ? (user as { id: unknown }).id
        : null
    const userId =
      typeof idRaw === 'number' ? idRaw : typeof idRaw === 'string' ? parseInt(idRaw, 10) : NaN
    if (Number.isFinite(userId)) {
      const fullUser = await loadUserDocForTenantMembership(req.payload, userId)
      membershipIds = fullUser ? getTenantMembershipIdsFromUserDoc(fullUser) : []
    }
  }
  if (membershipIds.length === 0) return false
  return { id: { in: membershipIds } }
}

export const validateTenantMembership: RelationshipFieldValidation = async (value, options) => {
  // Payload now checks Tenants.read while validating filterOptions. An org
  // admin cannot read a different org restored by mergeTenantEntriesForAdmin.
  // previousValue comes from the persisted row matched by its array row ID.
  const { operation, previousValue, req } = options
  if (
    options.event === 'submit' &&
    operation === 'update' &&
    typeof value === 'number' &&
    value === extractTenantId(previousValue) &&
    req.user &&
    !isAdmin(req.user)
  ) {
    const ids = await resolveOrgAdminTenantIds({
      user: req.user,
      payload: req.payload,
      context: req.context,
    })
    if (ids.length > 0 && !ids.includes(value)) {
      // Keep required and ID checks without looking up an unchanged foreign row.
      return validations.relationship(value, { ...options, filterOptions: undefined })
    }
  }
  return validations.relationship(value, options)
}
