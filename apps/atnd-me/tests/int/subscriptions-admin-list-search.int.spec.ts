import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import { mergeListSearchAndWhere } from 'payload/shared'
import config from '../../src/payload.config'

/**
 * Regression: searching Subscriptions by letters used to blank the admin list.
 * `listSearchableFields` included `status` (Postgres enum), and `ilike` on that
 * type throws — same failure mode as bookings list search.
 */
describe('subscriptions admin list search', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  }, 120_000)

  it('search by letters must not throw', async () => {
    const collectionConfig = payload.collections['subscriptions'].config
    const where = mergeListSearchAndWhere({
      collectionConfig,
      search: 'Sam',
      where: {},
    })

    expect(where).toMatchObject({
      or: expect.arrayContaining([
        { 'user.name': { like: 'Sam' } },
        { 'user.email': { like: 'Sam' } },
      ]),
    })
    expect(JSON.stringify(where)).not.toContain('"status"')

    await expect(
      payload.find({
        collection: 'subscriptions',
        where,
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
    ).resolves.toMatchObject({ docs: expect.any(Array) })
  }, 60_000)
})
