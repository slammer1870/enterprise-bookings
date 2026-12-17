import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const resolveOrgAdminTenantIds = vi.hoisted(() => vi.fn())
const getTenantMembershipIdsFromUserDoc = vi.hoisted(() => vi.fn())
const loadUserDocForTenantMembership = vi.hoisted(() => vi.fn())

vi.mock('@/access/tenant-scoped', () => ({
  resolveOrgAdminTenantIds,
  getTenantMembershipIdsFromUserDoc,
  loadUserDocForTenantMembership,
}))

vi.mock('@/access/userTenantAccess', () => ({
  isAdmin: (user: unknown) => {
    const role = (user as { role?: string | string[] } | null)?.role
    if (Array.isArray(role)) return role.includes('super-admin')
    return role === 'super-admin'
  },
}))

import { validations } from 'payload'
import {
  usersTenantsTenantFilterOptions,
  validateTenantMembership,
} from '@/collections/Users/tenantsTenantFilterOptions'

describe('usersTenantsTenantFilterOptions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('allows all tenants for super-admins', async () => {
    const result = await usersTenantsTenantFilterOptions({
      req: {
        user: { id: 1, role: ['super-admin'] },
        payload: {},
        context: {},
      } as any,
    })
    expect(result).toBe(true)
    expect(resolveOrgAdminTenantIds).not.toHaveBeenCalled()
  })

  it('leaves org admin picker visibility to the Tenants read policy', async () => {
    resolveOrgAdminTenantIds.mockResolvedValue([10])

    const result = await usersTenantsTenantFilterOptions({
      req: {
        user: {
          id: 2,
          role: ['admin'],
          tenants: [
            { tenant: 10, roles: ['admin'] },
            { tenant: 20, roles: ['user'] },
          ],
        },
        payload: {},
        context: {},
      } as any,
    })

    expect(result).toBe(true)
    expect(getTenantMembershipIdsFromUserDoc).not.toHaveBeenCalled()
  })

  it('scopes non-admins to their memberships', async () => {
    resolveOrgAdminTenantIds.mockResolvedValue([])
    getTenantMembershipIdsFromUserDoc.mockReturnValue([10, 20])

    const result = await usersTenantsTenantFilterOptions({
      req: {
        user: {
          id: 3,
          role: ['user'],
          tenants: [
            { tenant: 10, roles: ['user'] },
            { tenant: 20, roles: ['user'] },
          ],
        },
        payload: {},
        context: {},
      } as any,
    })

    expect(result).toEqual({ id: { in: [10, 20] } })
  })
})

describe('membership relationship validation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['unchanged foreign membership', 'update', 20, 20, [10], false],
    ['changed tenant', 'update', 10, 20, [10], true],
    ['new row', 'update', undefined, 20, [10], true],
    ['new user', 'create', undefined, 20, [10], true],
    ['own tenant', 'update', 10, 10, [10], true],
    ['non-admin', 'update', 20, 20, [], true],
  ] as const)(
    'uses the expected membership filter for %s',
    async (_, operation, previousValue, value, ids, checkFilter) => {
      const validate = vi.spyOn(validations, 'relationship').mockResolvedValue(true)
      resolveOrgAdminTenantIds.mockResolvedValue(ids)
      const options = {
        operation,
        event: 'submit',
        previousValue,
        overrideAccess: false,
        req: { user: { id: 2 }, payload: {}, context: {} },
        filterOptions: usersTenantsTenantFilterOptions,
      } as Parameters<typeof validateTenantMembership>[1]

      await validateTenantMembership(value, options)

      expect(validate).toHaveBeenCalledWith(value, {
        ...options,
        filterOptions: checkFilter ? usersTenantsTenantFilterOptions : undefined,
      })
    },
  )
})
