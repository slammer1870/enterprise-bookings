import { pbkdf2Sync } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { hashPassword, hashPayloadPassword, verifyPassword } from '@repo/auth-next/server'

describe('Payload and Better Auth password compatibility', () => {
  const password = 'fixture-password'
  const salt = 'ab'.repeat(32)

  it('accepts existing Payload credentials', async () => {
    const key = pbkdf2Sync(password, salt, 25_000, 512, 'sha256')
    const hash = `${salt}:${key.toString('hex')}`
    expect(await verifyPassword({ password, hash })).toBe(true)
    expect(await verifyPassword({ password: 'wrong', hash })).toBe(false)
  })

  it('writes the versioned format Payload expects and rejects truncated values', async () => {
    const hash = await hashPayloadPassword(password)
    const [storedSalt, version, digest] = hash.split(':')
    expect(version).toBe('pbkdf2-sha256-v1')
    expect(digest).toBe(pbkdf2Sync(password, storedSalt!, 600_000, 32, 'sha256').toString('hex'))
    expect(await verifyPassword({ password, hash })).toBe(true)
    expect(await verifyPassword({ password: 'wrong', hash })).toBe(false)
    expect(await verifyPassword({ password, hash: hash.slice(0, -2) })).toBe(false)
    expect(await verifyPassword({ password, hash: hash.replace('v1:', 'v2:') })).toBe(false)
  })

  it('keeps native Better Auth accounts usable', async () => {
    const hash = await hashPassword(password)
    expect(await verifyPassword({ password, hash })).toBe(true)
    expect(await verifyPassword({ password: 'wrong', hash })).toBe(false)
  })
})
