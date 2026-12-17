import configPromise from '@payload-config'
import type { magicLink } from 'better-auth/plugins'
import { getPayloadAuth } from 'payload-auth/better-auth/plugin'

// The shared plugin factory widens the plugin array. This app enables magic links
// in lib/auth/options.ts, so preserve that endpoint in the inferred server API.
type AppAuthOptions = {
  betterAuthOptions: { plugins: [ReturnType<typeof magicLink>] }
}

let cachedPayloadPromise: ReturnType<typeof getPayloadAuth<AppAuthOptions>> | null = null

export const getPayload = () => {
  cachedPayloadPromise ??= getPayloadAuth<AppAuthOptions>(configPromise)
  return cachedPayloadPromise
}
