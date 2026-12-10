/**
 * Admin timeslot delete: access + hard-delete persistence, and recreation via
 * scheduler generation (the Dec 25 kids-class shape: null branch, template slot).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import type { User, Tenant } from '@repo/shared-types'
import { SKIP_SCHEDULER_GENERATION } from '@/lib/scheduler/constants'
import { generateTimeslotsFromScheduleWithTenant } from '@/tasks/generate-timeslots-with-tenant'
import { defaultTimeslotFields } from './timeslot-test-data'

const HOOK_TIMEOUT = 300_000
const TEST_TIMEOUT = 90_000

describe('admin timeslot delete', () => {
  let payload: Payload
  let tenant: Tenant
  let tenantAdmin: User
  let locationManager: User
  let eventTypeId: number
  let branchId: number
  let nullBranchTimeslotId: number

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    const ts = Date.now()

    tenant = (await payload.create({
      collection: 'tenants',
      data: {
        name: `Delete TS Tenant ${ts}`,
        slug: `del-ts-${ts}`,
        allowedBlocks: ['location'],
      },
      overrideAccess: true,
    })) as Tenant

    const branch = await payload.create({
      collection: 'locations',
      data: {
        tenant: tenant.id,
        name: `Delete TS Branch ${ts}`,
        slug: `del-ts-b-${ts}`,
      },
      overrideAccess: true,
    })
    branchId = branch.id as number

    tenantAdmin = (await payload.create({
      collection: 'users',
      data: {
        name: 'Delete TS tenant admin',
        email: `del-ts-admin-${ts}@test.com`,
        password: 'test',
        role: ['user'],
        emailVerified: true,
        tenants: [{ tenant: tenant.id, roles: ['admin'] }],
      },
      draft: false,
      overrideAccess: true,
    } as Parameters<typeof payload.create>[0])) as User

    locationManager = (await payload.create({
      collection: 'users',
      data: {
        name: 'Delete TS location manager',
        email: `del-ts-lm-${ts}@test.com`,
        password: 'test',
        role: ['user'],
        emailVerified: true,
        tenants: [
          {
            tenant: tenant.id,
            roles: ['location-manager'],
            locations: [branchId],
          },
        ],
      },
      draft: false,
      overrideAccess: true,
    } as Parameters<typeof payload.create>[0])) as User

    const eventType = await payload.create({
      collection: 'event-types',
      data: {
        tenant: tenant.id,
        name: `Kids Gi Class delete-test ${ts}`,
        places: 12,
        description: 'Delete regression fixture',
      },
      overrideAccess: true,
    })
    eventTypeId = eventType.id as number

    const fields = defaultTimeslotFields(20)
    const nullBranch = await payload.create({
      collection: 'timeslots',
      data: {
        ...fields,
        tenant: tenant.id,
        eventType: eventTypeId,
        location: 'Mat 1',
        // intentionally no branch — matches bru-grappling Dec 25 kids slots
      },
      overrideAccess: true,
    })
    nullBranchTimeslotId = nullBranch.id as number
  }, HOOK_TIMEOUT)

  afterAll(async () => {
    if (!payload) return
    try {
      await payload.delete({
        collection: 'timeslots',
        where: {
          id: { in: [nullBranchTimeslotId].filter(Boolean) },
        },
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'event-types',
        where: { id: { equals: eventTypeId } },
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'locations',
        where: { id: { equals: branchId } },
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'users',
        where: { id: { in: [tenantAdmin.id, locationManager.id] } },
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'tenants',
        where: { id: { equals: tenant.id } },
        overrideAccess: true,
      })
    } catch {
      // ignore cleanup errors
    }
    await payload.db?.destroy?.()
  })

  it(
    'tenant admin can hard-delete a null-branch timeslot (Dec 25 kids shape)',
    async () => {
      const req = {
        ...payload,
        user: tenantAdmin,
        context: { tenant: tenant.id },
      } as Parameters<typeof payload.delete>[0]['req']

      const deleted = await payload.delete({
        collection: 'timeslots',
        id: nullBranchTimeslotId,
        req,
        overrideAccess: false,
      })

      expect(deleted?.id).toBe(nullBranchTimeslotId)

      const stillThere = await payload
        .findByID({
          collection: 'timeslots',
          id: nullBranchTimeslotId,
          overrideAccess: true,
        })
        .catch(() => null)

      expect(stillThere).toBeNull()

      // Recreate for later tests that need a null-branch slot again
      const fields = defaultTimeslotFields(20)
      const recreated = await payload.create({
        collection: 'timeslots',
        data: {
          ...fields,
          tenant: tenant.id,
          eventType: eventTypeId,
          location: 'Mat 1',
        },
        overrideAccess: true,
      })
      nullBranchTimeslotId = recreated.id as number
    },
    TEST_TIMEOUT,
  )

  it(
    'location manager cannot delete a null-branch timeslot (access where excludes it)',
    async () => {
      const req = {
        ...payload,
        user: locationManager,
        context: { tenant: tenant.id },
      } as Parameters<typeof payload.delete>[0]['req']

      await expect(
        payload.delete({
          collection: 'timeslots',
          id: nullBranchTimeslotId,
          req,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      const stillThere = await payload.findByID({
        collection: 'timeslots',
        id: nullBranchTimeslotId,
        overrideAccess: true,
      })
      expect(stillThere.id).toBe(nullBranchTimeslotId)
    },
    TEST_TIMEOUT,
  )

  it(
    'bulk delete with location-manager access returns zero docs for null-branch ids',
    async () => {
      const req = {
        ...payload,
        user: locationManager,
        context: { tenant: tenant.id },
      } as Parameters<typeof payload.delete>[0]['req']

      // Mirrors Payload REST bulk DELETE /timeslots?where[id][in]=...
      const result = await payload.delete({
        collection: 'timeslots',
        where: { id: { in: [nullBranchTimeslotId] } },
        req,
        overrideAccess: false,
      })

      // This is the false-success shape ListSelection/DeleteMany can toast on:
      // HTTP 200-equivalent Local API result with docs: [].
      expect(result.docs).toHaveLength(0)

      const stillThere = await payload.findByID({
        collection: 'timeslots',
        id: nullBranchTimeslotId,
        overrideAccess: true,
      })
      expect(stillThere.id).toBe(nullBranchTimeslotId)
    },
    TEST_TIMEOUT,
  )

  it(
    'Emily-shaped session (global admin + tenants roles user/admin) hard-deletes null-branch',
    async () => {
      const ts = Date.now()
      const emily = (await payload.create({
        collection: 'users',
        data: {
          name: 'Emily-shaped delete admin',
          email: `emily-shape-${ts}@test.com`,
          password: 'test',
          role: ['admin'],
          emailVerified: true,
          tenants: [{ tenant: tenant.id, roles: ['user', 'admin'] }],
        },
        draft: false,
        overrideAccess: true,
      } as Parameters<typeof payload.create>[0])) as User

      const fields = defaultTimeslotFields(21)
      const slot = await payload.create({
        collection: 'timeslots',
        data: {
          ...fields,
          tenant: tenant.id,
          eventType: eventTypeId,
          location: 'Mat 2',
        },
        overrideAccess: true,
      })

      const req = {
        ...payload,
        user: emily,
        context: { tenant: tenant.id },
      } as Parameters<typeof payload.delete>[0]['req']

      const deleted = await payload.delete({
        collection: 'timeslots',
        id: slot.id,
        req,
        overrideAccess: false,
      })
      expect(deleted?.id).toBe(slot.id)

      const stillThere = await payload
        .findByID({
          collection: 'timeslots',
          id: slot.id,
          overrideAccess: true,
        })
        .catch(() => null)
      expect(stillThere).toBeNull()

      await payload.delete({
        collection: 'users',
        id: emily.id,
        overrideAccess: true,
      })
    },
    TEST_TIMEOUT,
  )

  it(
    'shallow session with empty tenants[].roles still hard-deletes when DB membership is admin',
    async () => {
      // Mimics customSession select:{tenants:true} quirk: membership row present, roles [].
      const ts = Date.now()
      const classicAdmin = (await payload.create({
        collection: 'users',
        data: {
          name: 'Classic tenant admin empty-session-roles',
          email: `classic-empty-roles-${ts}@test.com`,
          password: 'test',
          role: ['user'],
          emailVerified: true,
          tenants: [{ tenant: tenant.id, roles: ['admin'] }],
        },
        draft: false,
        overrideAccess: true,
      } as Parameters<typeof payload.create>[0])) as User

      const fields = defaultTimeslotFields(22)
      const slot = await payload.create({
        collection: 'timeslots',
        data: {
          ...fields,
          tenant: tenant.id,
          eventType: eventTypeId,
          location: 'Mat 2',
        },
        overrideAccess: true,
      })

      const shallowSessionUser = {
        id: classicAdmin.id,
        email: classicAdmin.email,
        role: ['user'],
        tenants: [{ tenant: tenant.id, roles: [] as string[] }],
      }

      const req = {
        ...payload,
        user: shallowSessionUser,
        context: { tenant: tenant.id },
      } as Parameters<typeof payload.delete>[0]['req']

      const deleted = await payload.delete({
        collection: 'timeslots',
        id: slot.id,
        req,
        overrideAccess: false,
      })
      expect(deleted?.id).toBe(slot.id)

      const stillThere = await payload
        .findByID({
          collection: 'timeslots',
          id: slot.id,
          overrideAccess: true,
        })
        .catch(() => null)
      expect(stillThere).toBeNull()

      await payload.delete({
        collection: 'users',
        id: classicAdmin.id,
        overrideAccess: true,
      })
    },
    TEST_TIMEOUT,
  )

  it(
    'Emily-shaped user with Better Auth { value: role } objects can hard-delete null-branch',
    async () => {
      // payload-auth / hasMany select can surface roles as `{ value: 'admin' }` on req.user.
      // checkRole / isTenantAdmin historically only accepted plain strings → Forbidden despite
      // Emily literally having admin in the DB.
      const ts = Date.now()
      const emily = (await payload.create({
        collection: 'users',
        data: {
          name: 'Emily value-object roles',
          email: `emily-value-roles-${ts}@test.com`,
          password: 'test',
          role: ['admin'],
          emailVerified: true,
          tenants: [{ tenant: tenant.id, roles: ['user', 'admin'] }],
        },
        draft: false,
        overrideAccess: true,
      } as Parameters<typeof payload.create>[0])) as User

      const fields = defaultTimeslotFields(23)
      const slot = await payload.create({
        collection: 'timeslots',
        data: {
          ...fields,
          tenant: tenant.id,
          eventType: eventTypeId,
          location: 'Mat 2',
        },
        overrideAccess: true,
      })

      const valueObjectSessionUser = {
        id: emily.id,
        email: emily.email,
        role: [{ value: 'admin' }],
        tenants: [
          {
            tenant: tenant.id,
            roles: [{ value: 'user' }, { value: 'admin' }],
          },
        ],
      }

      const req = {
        ...payload,
        user: valueObjectSessionUser,
        context: { tenant: tenant.id },
      } as Parameters<typeof payload.delete>[0]['req']

      const deleted = await payload.delete({
        collection: 'timeslots',
        id: slot.id,
        req,
        overrideAccess: false,
      })
      expect(deleted?.id).toBe(slot.id)

      const stillThere = await payload
        .findByID({
          collection: 'timeslots',
          id: slot.id,
          overrideAccess: true,
        })
        .catch(() => null)
      expect(stillThere).toBeNull()

      await payload.delete({
        collection: 'users',
        id: emily.id,
        overrideAccess: true,
      })
    },
    TEST_TIMEOUT,
  )

  it(
    'select:{tenants:true} must still return nested tenants[].roles (customSession footgun)',
    async () => {
      const withSelect = await payload.findByID({
        collection: 'users',
        id: tenantAdmin.id,
        depth: 0,
        overrideAccess: true,
        select: { tenants: true } as Record<string, boolean>,
      })
      const tenants = (withSelect as { tenants?: Array<{ roles?: unknown }> }).tenants
      expect(Array.isArray(tenants) && tenants.length > 0).toBe(true)
      const roles = tenants![0]?.roles
      expect(Array.isArray(roles) && roles.includes('admin')).toBe(true)
    },
    TEST_TIMEOUT,
  )

  it(
    'scheduler generation recreates a hard-deleted template timeslot',
    async () => {
      const slot = await payload.findByID({
        collection: 'timeslots',
        id: nullBranchTimeslotId,
        overrideAccess: true,
      })

      await payload.delete({
        collection: 'timeslots',
        id: nullBranchTimeslotId,
        overrideAccess: true,
      })

      const start = new Date(slot.startTime as string)
      const end = new Date(slot.endTime as string)
      // Align week template day index to the deleted slot's weekday (Mon=0).
      const dayIndex = (start.getUTCDay() + 6) % 7
      const weekDays = Array.from({ length: 7 }, (_, i) =>
        i === dayIndex
          ? {
              timeSlot: [
                {
                  startTime: start.toISOString(),
                  endTime: end.toISOString(),
                  eventType: eventTypeId,
                  location: 'Mat 1',
                  active: true,
                },
              ],
            }
          : { timeSlot: [] },
      )

      const rangeStart = new Date(start)
      rangeStart.setUTCDate(rangeStart.getUTCDate() - 1)
      const rangeEnd = new Date(start)
      rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1)

      await generateTimeslotsFromScheduleWithTenant({
        input: {
          startDate: rangeStart.toISOString(),
          endDate: rangeEnd.toISOString(),
          week: { days: weekDays },
          clearExisting: false,
          defaultEventType: eventTypeId,
          lockOutTime: 0,
          tenant: tenant.id,
        },
        job: { id: `delete-recreate-${Date.now()}` },
        req: {
          payload,
          context: { tenant: tenant.id, [SKIP_SCHEDULER_GENERATION]: true },
        } as any,
      } as any)

      const recreated = await payload.find({
        collection: 'timeslots',
        where: {
          and: [
            { tenant: { equals: tenant.id } },
            { eventType: { equals: eventTypeId } },
            { startTime: { equals: start.toISOString() } },
          ],
        },
        limit: 5,
        overrideAccess: true,
      })

      expect(recreated.docs.length).toBeGreaterThanOrEqual(1)
      // New row — not the deleted id
      expect(recreated.docs.some((d) => d.id === nullBranchTimeslotId)).toBe(false)
      nullBranchTimeslotId = recreated.docs[0]!.id as number
    },
    TEST_TIMEOUT,
  )
})
