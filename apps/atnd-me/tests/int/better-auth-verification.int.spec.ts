import { randomUUID } from 'node:crypto'
import { getPayload, type Payload } from 'payload'
import type { getPayloadAuth } from 'payload-auth/better-auth/plugin'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import config from '@/payload.config'

describe('Better Auth verification on PostgreSQL', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  }, 120_000)

  afterAll(async () => {
    await payload?.db?.destroy?.()
  })

  async function createVerification(expiresAt: Date) {
    const auth = (payload as Awaited<ReturnType<typeof getPayloadAuth>>).betterAuth
    const { adapter, internalAdapter } = await auth.$context
    const row = await internalAdapter.createVerificationValue({
      identifier: randomUUID(),
      value: randomUUID(),
      expiresAt,
    })
    return { row, adapter, internalAdapter }
  }

  it('allows a valid link to be redeemed only once', async () => {
    const { row, internalAdapter } = await createVerification(new Date(Date.now() + 60_000))
    const redeem = () => internalAdapter.consumeVerificationValue(row.identifier)
    expect(await redeem()).toMatchObject({ id: row.id, value: row.value, expiresAt: row.expiresAt })
    expect(await redeem()).toBeNull()
  })

  it('rejects expired links', async () => {
    const { row, internalAdapter } = await createVerification(new Date(Date.now() - 60_000))
    expect(await internalAdapter.consumeVerificationValue(row.identifier)).toBeNull()
  })

  it('returns a verification to exactly one concurrent caller even without the in-process lock', async () => {
    const { row, adapter } = await createVerification(new Date(Date.now() + 60_000))
    const consume = () =>
      adapter.consumeOne({ model: 'verification', where: [{ field: 'id', value: row.id }] })
    const results = await Promise.all([consume(), consume()])
    expect(results.filter(Boolean)).toEqual([
      expect.objectContaining({ id: row.id, value: row.value }),
    ])
    expect(results).toContain(null)
  })
})
