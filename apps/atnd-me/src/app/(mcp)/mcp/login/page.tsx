'use client'

import { AuthView } from '@daveyplate/better-auth-ui'
import { useEffect, useState } from 'react'

import { BetterAuthUIProvider } from '@/lib/auth/provider'
import { useSession } from '@/lib/auth/client'

export default function McpLoginPage() {
  const { data: session, isPending } = useSession()
  const [callbackURL, setCallbackURL] = useState('/mcp/login')
  const signedIn = Boolean(session?.session)

  useEffect(() => {
    setCallbackURL(`${window.location.pathname}${window.location.search}`)
  }, [])

  useEffect(() => {
    if (!signedIn) return
    window.location.replace(`/api/auth/oauth2/authorize${window.location.search}`)
  }, [signedIn])

  if (isPending || signedIn) {
    return <p className="text-center text-sm text-neutral-600">Checking your ATND ME session…</p>
  }

  return (
    <BetterAuthUIProvider>
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Sign in to connect your studio</h1>
        <p className="text-sm text-neutral-600">
          Claude or ChatGPT will receive studio data after you sign in, pick a studio, and consent.
        </p>
        <AuthView path="sign-in" redirectTo={callbackURL} callbackURL={callbackURL} />
      </div>
    </BetterAuthUIProvider>
  )
}
