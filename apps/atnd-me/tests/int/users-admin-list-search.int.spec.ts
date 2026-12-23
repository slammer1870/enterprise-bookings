import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import { mergeListSearchAndWhere } from 'payload/shared'
import config from '../../src/payload.config'

/**
 * Admins search Users by name or email. Without listSearchableFields,
 * Payload falls back to useAsTitle (`name`) and an email query finds nobody.
 */
describe('users admin list search', () => {
  let payload: Payload
  let userId: number
  const runId = Math.random().toString(36).slice(2, 10)
  const ownerName = `UsersSearch Owner ${runId}`
  const ownerEmail = `users-search-${runId}@test.com`

  beforeAll(async () => {
    payload = await getPayload({ config: await config })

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
  }, 120_000)

  afterAll(async () => {
    if (!payload || !userId) return
    try {
      await payload.delete({
        collection: 'users',
        id: userId,
        overrideAccess: true,
      })
    } catch {
      // ignore cleanup failures
    }
  })

  it('search by name or email finds the user', async () => {
    const collectionConfig = payload.collections['users'].config

    expect(collectionConfig.admin?.listSearchableFields).toEqual(['name', 'email'])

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

    expect(nameWhere).toEqual({
      or: [{ name: { like: ownerName } }, { email: { like: ownerName } }],
    })
    expect(emailWhere).toEqual({
      or: [{ name: { like: ownerEmail } }, { email: { like: ownerEmail } }],
    })

    const byName = await payload.find({
      collection: 'users',
      where: nameWhere,
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })
    const byEmail = await payload.find({
      collection: 'users',
      where: emailWhere,
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })

    expect(byName.docs.map((doc) => doc.id)).toContain(userId)
    expect(byEmail.docs.map((doc) => doc.id)).toContain(userId)
  }, 60_000)
})
