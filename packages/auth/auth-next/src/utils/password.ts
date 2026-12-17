import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { hashPassword as betterAuthHash, verifyPassword as betterAuthVerify } from 'better-auth/crypto'

const deriveKey = promisify(pbkdf2)
// Match Payload's local strategy in auth/strategies/local/generatePasswordSaltHash.
// payload-auth stores the salt and the complete (possibly versioned) hash together.
const payloadV1 = { iterations: 600_000, bytes: 32, prefix: 'pbkdf2-sha256-v1:' }
const legacy = { iterations: 25_000, bytes: 512, prefix: '' }

export async function hashPayloadPassword(password: string): Promise<string> {
  const salt = randomBytes(32).toString('hex')
  const key = await deriveKey(password, salt, payloadV1.iterations, payloadV1.bytes, 'sha256')
  return `${salt}:${payloadV1.prefix}${key.toString('hex')}`
}

// Better Auth–only apps keep their native scrypt format.
export async function hashPassword(password: string): Promise<string> {
  return betterAuthHash(password)
}

export async function verifyPassword(data: { password: string; hash: string }): Promise<boolean> {
  try {
    const { hash, password } = data
    const separator = hash.indexOf(':')
    const salt = hash.slice(0, separator)
    if (separator !== 64 || !/^[0-9a-f]{64}$/i.test(salt)) {
      return await betterAuthVerify(data)
    }

    const stored = hash.slice(separator + 1)
    const format = stored.startsWith(payloadV1.prefix) ? payloadV1 : legacy
    const hex = stored.slice(format.prefix.length)
    if (hex.length !== format.bytes * 2 || !/^[0-9a-f]+$/i.test(hex)) return false

    const key = await deriveKey(password, salt, format.iterations, format.bytes, 'sha256')
    return timingSafeEqual(new Uint8Array(key), new Uint8Array(Buffer.from(hex, 'hex')))
  } catch {
    return false
  }
}
