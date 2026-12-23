import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import { mergeListSearchAndWhere } from 'payload/shared'
import config from '../../src/payload.config'

/**
 * Admins search Class Passes from Billing by the pass owner's name or email.
 * Without listSearchableFields, Payload falls back to useAsTitle (`id`) and
 * a letter query never matches the related user.
 */
describe('class-passes admin list search', () => {
  let payload: Payload
  let tenantId: number
  let userId: number
  let classPassTypeId: number
  let classPassId: number
  const runId = Math.random().toString(36).slice(2, 10)
  const ownerName = `ClassPassSearch Owner ${runId}`
  const ownerEmail = `class-pass-search-${runId}@test.com`

  beforeAll(async () => {
    payload = await getPayload({ config: await config })

    const tenant = await payload.create({
      collection: 'tenants',
      data: {
        name: 'Class Pass List Search Tenant',
        slug: `class-pass-search-${Date.now()}`,
      },
      overrideAccess: true,
    })
    tenantId = tenant.id as number

    const user = await payload.create({
      collection: 'users',
      data: {
        name: ownerName,
        email: ownerEmail,
        password: 'test',
        role: ['user'],
        emailVerified: true,
      },
      draft: false,
      overrideAccess: true,
    } as Parameters<typeof payload.create>[0])
    userId = user.id as number

    const classPassType = await payload.create({
      collection: 'class-pass-types',
      data: {
        name: 'Search Pack',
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

    const classPass = await payload.create({
      collection: 'class-passes',
      data: {
        user: userId,
        type: classPassTypeId,
        quantity: 5,
        expirationDate: expirationDate.toISOString(),
        purchasedAt: new Date().toISOString(),
        status: 'active',
        tenant: tenantId,
      },
      overrideAccess: true,
    })
    classPassId = classPass.id as number
  }, 120_000)

  afterAll(async () => {
    if (!payload) return
    try {
      if (classPassId) {
        await payload.delete({
          collection: 'class-passes',
          id: classPassId,
          overrideAccess: true,
        })
      }
      if (classPassTypeId) {
        await payload.delete({
          collection: 'class-pass-types',
          id: classPassTypeId,
          overrideAccess: true,
        })
      }
      if (userId) {
        await payload.delete({
          collection: 'users',
          id: userId,
          overrideAccess: true,
        })
      }
      if (tenantId) {
        await payload.delete({
          collection: 'tenants',
          id: tenantId,
          overrideAccess: true,
        })
      }
    } catch {
      // ignore cleanup failures
    }
  })

  it('search by owner name or email finds the pass', async () => {
    const collectionConfig = payload.collections['class-passes'].config

    expect(collectionConfig.admin?.listSearchableFields).toEqual([
      'id',
      'user.email',
      'user.name',
    ])

    const nameWhere = mergeListSearchAndWhere({
      collectionConfig,
      search: ownerName,
      where: {},
    })
    const emailWhere = mergeListSearchAndWhere({
      collectionConfig,
      search: ownerEmail,
      where: {},
    })

    expect(nameWhere).toMatchObject({
      or: expect.arrayContaining([
        { 'user.name': { like: ownerName } },
        { 'user.email': { like: ownerName } },
      ]),
    })
    expect(JSON.stringify(nameWhere)).not.toContain('"status"')

    const byName = await payload.find({
      collection: 'class-passes',
      where: nameWhere,
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })
    const byEmail = await payload.find({
      collection: 'class-passes',
      where: emailWhere,
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })

    expect(byName.docs.map((doc) => doc.id)).toContain(classPassId)
    expect(byEmail.docs.map((doc) => doc.id)).toContain(classPassId)
  }, 60_000)
})
