'use client'

import { AuthView } from '@daveyplate/better-auth-ui'
import { useEffect, useState } from 'react'

import { BetterAuthUIProvider } from '@/lib/auth/provider'
import { authClient } from '@/lib/auth/client'

export default function McpLoginPage() {
  const [ready, setReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [callbackURL, setCallbackURL] = useState('/mcp/login')

  useEffect(() => {
    const nextCallback = `${window.location.pathname}${window.location.search}`
    setCallbackURL(nextCallback)
    const search = window.location.search
    void authClient
      .getSession()
      .then((result) => {
        if (result.data?.session) {
          setSignedIn(true)
          window.location.replace(`/api/auth/oauth2/authorize${search}`)
          return
        }
        setReady(true)
      })
      .catch(() => {
        setReady(true)
      })
  }, [])

  if (!ready || signedIn) {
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
