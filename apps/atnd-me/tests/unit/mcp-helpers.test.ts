import { describe, expect, it } from 'vitest'

import { isMcpPlatformPath } from '../../src/lib/mcp/paths'
import { resolveDateRange, todayYmdInTimeZone, zonedRangeBounds } from '../../src/lib/mcp/dates'
import {
  canReadAnalyticsOnTenant,
  hasPortalRoleOnTenant,
  isLocationManagerOnlyOnTenant,
  isStaffOnlyOnTenant,
} from '../../src/lib/mcp/roles'
import { clampPage, clampPageSize, publicUserFields } from '../../src/lib/mcp/tools/helpers'
import { capMcpResult } from '../../src/lib/mcp/audit'

describe('MCP helpers', () => {
  it('treats /mcp, well-known, and oauth2 as platform paths', () => {
    expect(isMcpPlatformPath('/mcp')).toBe(true)
    expect(isMcpPlatformPath('/mcp/consent')).toBe(true)
    expect(isMcpPlatformPath('/.well-known/oauth-authorization-server')).toBe(true)
    expect(isMcpPlatformPath('/oauth2/authorize')).toBe(true)
    expect(isMcpPlatformPath('/schedule')).toBe(false)
  })

  it('resolves today in the tenant timezone', () => {
    const dublin = todayYmdInTimeZone('Europe/Dublin', new Date('2026-12-20T23:30:00.000Z'))
    const auckland = todayYmdInTimeZone('Pacific/Auckland', new Date('2026-12-20T23:30:00.000Z'))
    expect(dublin).toBe('2026-12-20')
    expect(auckland).toBe('2026-12-21')
    expect(resolveDateRange({ timeZone: 'Europe/Dublin' }).dateFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const aucklandBounds = zonedRangeBounds('2026-12-21', '2026-12-21', 'Pacific/Auckland')
    expect(aucklandBounds.startIso).toBe('2026-12-20T11:00:00.000Z')
    expect(aucklandBounds.endIso).toBe('2026-12-21T10:59:59.999Z')
  })

  it('enforces portal roles, analytics, and page-size caps', () => {
    const staff = { id: 1, tenants: [{ tenant: 9, roles: ['staff'] }] }
    const manager = { id: 2, tenants: [{ tenant: 9, roles: ['location-manager'] }] }
    const member = { id: 3, tenants: [{ tenant: 9, roles: ['user'] }] }
    expect(hasPortalRoleOnTenant(staff, 9)).toBe(true)
    expect(hasPortalRoleOnTenant(member, 9)).toBe(false)
    expect(canReadAnalyticsOnTenant(staff, 9)).toBe(true)
    expect(canReadAnalyticsOnTenant(manager, 9)).toBe(false)
    expect(isStaffOnlyOnTenant(staff, 9)).toBe(true)
    expect(isLocationManagerOnlyOnTenant(manager, 9)).toBe(true)
    expect(clampPageSize(500)).toBe(50)
    expect(clampPageSize(undefined)).toBe(20)
    expect(clampPage(0)).toBe(1)
    expect(clampPage(3)).toBe(3)
  })

  it('omits email unless contact details are requested for admins', () => {
    const user = { id: 4, name: 'Ada', email: 'ada@example.com', emergencyContacts: { docs: [1] } }
    expect(publicUserFields({ user, includeContact: false, includeAdminFields: false })).toEqual({
      id: 4,
      name: 'Ada',
    })
    expect(
      publicUserFields({ user, includeContact: true, includeAdminFields: true }).email,
    ).toBe('ada@example.com')
  })

  it('caps oversized tool results', () => {
    const huge = { blob: 'x'.repeat(40_000) }
    const capped = capMcpResult(huge)
    expect(capped.truncated).toBe(true)
  })
})
