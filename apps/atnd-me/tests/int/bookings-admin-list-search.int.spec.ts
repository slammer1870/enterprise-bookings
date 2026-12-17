import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import { mergeListSearchAndWhere } from 'payload/shared'
import config from '../../src/payload.config'

/**
 * Regression: searching Bookings by user name used to blank the admin list.
 * Payload fell back to useAsTitle (`user`) and ran `like` against the FK integer
 * (`user_id = NaN`), which crashed the list RSC.
 */
describe('bookings admin list search', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  }, 120_000)

  it('search by a user name must not throw', async () => {
    const collectionConfig = payload.collections['bookings'].config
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
    expect(where).not.toMatchObject({
      or: expect.arrayContaining([{ user: { like: 'Sam' } }]),
    })

    await expect(
      payload.find({
        collection: 'bookings',
        where,
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
    ).resolves.toMatchObject({ docs: expect.any(Array) })
  }, 60_000)
})
