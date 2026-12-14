import { getPayload } from '@/lib/payload'
import type {
  BetterAuthAccount,
  BetterAuthDeviceSession,
  BetterAuthApi,
  BetterAuthUser,
} from '@repo/shared-types'

export type Session = NonNullable<Awaited<ReturnType<BetterAuthApi<typeof getPayload>['getSession']>>>
export type User = BetterAuthUser<typeof getPayload>
export type Account = BetterAuthAccount<typeof getPayload>
export type DeviceSession = BetterAuthDeviceSession<typeof getPayload>
