import type { ReactNode } from 'react'

export default function McpLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10">
      {children}
    </div>
  )
}
