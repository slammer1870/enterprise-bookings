import type { ReactNode } from 'react'
import { Toaster } from 'sonner'

import '@repo/ui/globals.css'
import '../(frontend)/globals.css'

export default function McpLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center bg-background px-4 py-10 text-foreground">
      {children}
      <Toaster />
    </div>
  )
}
