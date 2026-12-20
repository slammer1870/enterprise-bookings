const WINDOW_MS = 60_000
const MAX_CALLS = 60

const hits = new Map<string, number[]>()

export function consumeMcpRateLimit(key: string, now = Date.now()): boolean {
  const windowStart = now - WINDOW_MS
  const recent = (hits.get(key) ?? []).filter((at) => at > windowStart)
  if (recent.length >= MAX_CALLS) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  return true
}

export function resetMcpRateLimitForTests(): void {
  hits.clear()
}
