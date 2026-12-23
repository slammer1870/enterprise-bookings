import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'

/**
 * Viewing a user in admin should list that user's purchased class passes.
 */
describe('users admin class passes join', () => {
  let payload: Payload
  let tenantId: number
  let ownerId: number
  let otherUserId: number
  let classPassTypeId: number
  let ownerPassId: number
  let otherPassId: number
  const runId = Math.random().toString(36).slice(2, 10)

  beforeAll(async () => {
    payload = await getPayload({ config: await config })

    const tenant = await payload.create({
      collection: 'tenants',
      data: {
        name: 'User Class Pass Join Tenant',
        slug: `user-class-pass-join-${Date.now()}`,
      },
      overrideAccess: true,
    })
    tenantId = tenant.id as number

    const owner = await payload.create({
      collection: 'users',
      data: {
        name: `Class Pass Owner ${runId}`,
        email: `class-pass-owner-${runId}@test.com`,
        password: 'test',
        role: ['user'],
        emailVerified: true,
      },
      draft: false,
      overrideAccess: true,
    } as Parameters<typeof payload.create>[0])
    ownerId = owner.id as number

    const other = await payload.create({
      collection: 'users',
      data: {
        name: `Other Pass Owner ${runId}`,
        email: `other-pass-owner-${runId}@test.com`,
        password: 'test',
        role: ['user'],
        emailVerified: true,
      },
      draft: false,
      overrideAccess: true,
    } as Parameters<typeof payload.create>[0])
    otherUserId = other.id as number

    const classPassType = await payload.create({
      collection: 'class-pass-types',
      data: {
        name: 'Join Pack',
        quantity: 5,
        daysUntilExpiration: 30,
        tenant: tenantId,
        priceInformation: { price: 20 },
      },
      overrideAccess: true,
      context: { skipStripeSync: true },
    })
    classPassTypeId = classPassType.id as number

    const expirationDate = new Date()
    expirationDate.setDate(expirationDate.getDate() + 30)
    const passData = {
      type: classPassTypeId,
      quantity: 5,
      expirationDate: expirationDate.toISOString(),
      purchasedAt: new Date().toISOString(),
      status: 'active' as const,
      tenant: tenantId,
    }

    const ownerPass = await payload.create({
      collection: 'class-passes',
      data: { ...passData, user: ownerId },
      overrideAccess: true,
    })
    ownerPassId = ownerPass.id as number

    const otherPass = await payload.create({
      collection: 'class-passes',
      data: { ...passData, user: otherUserId },
      overrideAccess: true,
    })
    otherPassId = otherPass.id as number
  }, 120_000)

  afterAll(async () => {
    if (!payload) return
    try {
      for (const id of [ownerPassId, otherPassId]) {
        if (id) {
          await payload.delete({ collection: 'class-passes', id, overrideAccess: true })
        }
      }
      if (classPassTypeId) {
        await payload.delete({
          collection: 'class-pass-types',
          id: classPassTypeId,
          overrideAccess: true,
        })
      }
      for (const id of [ownerId, otherUserId]) {
        if (id) {
          await payload.delete({ collection: 'users', id, overrideAccess: true })
        }
      }
      if (tenantId) {
        await payload.delete({ collection: 'tenants', id: tenantId, overrideAccess: true })
      }
    } catch {
      // ignore cleanup failures
    }
  })

  it('returns only that user\'s purchased class passes', async () => {
    const users = payload.collections['users'].config
    const join = users.fields.find((field) => 'name' in field && field.name === 'classPasses')
    expect(join).toMatchObject({
      type: 'join',
      collection: 'class-passes',
      on: 'user',
    })

    const owner = await payload.findByID({
      collection: 'users',
      id: ownerId,
      depth: 1,
      overrideAccess: true,
    })

    const docs = owner.classPasses?.docs ?? []
    const ids = docs.map((doc) => (typeof doc === 'object' && doc !== null ? doc.id : doc))
    expect(ids).toContain(ownerPassId)
    expect(ids).not.toContain(otherPassId)
  }, 60_000)
})
