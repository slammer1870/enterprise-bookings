/**
 * Server wrapper: hide analytics Home for staff-only (operational nav).
 * Client link handles pathname highlighting / transitions.
 */
import React from 'react'
import type { ServerProps } from 'payload'
import { resolveAdminViewUser } from '@repo/bookings-plugin/src/utils/admin-view-user'
import { isStaffOnlyUser } from '@/access/userTenantAccess'
import { NavHomeLinkClient } from './NavHomeLinkClient'

export default async function NavHomeLink({
  user,
  payload,
}: Pick<ServerProps, 'user' | 'payload'>) {
  const viewer = await resolveAdminViewUser(payload, user)
  if (!viewer || isStaffOnlyUser(viewer)) return null
  return <NavHomeLinkClient />
}
