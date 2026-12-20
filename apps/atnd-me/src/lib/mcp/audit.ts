import type { Payload } from 'payload'

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000
const MAX_RESULT_CHARS = 32_000

export function capMcpResult<T>(value: T): { value: T; size: number; truncated: boolean } {
  const json = JSON.stringify(value)
  const size = json.length
  if (size <= MAX_RESULT_CHARS) return { value, size, truncated: false }
  return {
    value: {
      truncated: true,
      message: 'Result exceeded the MCP size limit. Narrow the query.',
    } as T,
    size,
    truncated: true,
  }
}

export async function writeMcpAudit(args: {
  payload: Payload
  tool: string
  userId: number
  tenantId: number
  resultSize: number
  ok: boolean
}): Promise<void> {
  try {
    await args.payload.create({
      collection: 'mcp-audit-logs',
      data: {
        tool: args.tool,
        userId: args.userId,
        tenantId: args.tenantId,
        resultSize: args.resultSize,
        ok: args.ok,
      },
      overrideAccess: true,
    })
  } catch {
    // Audit must not fail the tool call.
  }

  try {
    const cutoff = new Date(Date.now() - RETENTION_MS).toISOString()
    const stale = await args.payload.find({
      collection: 'mcp-audit-logs',
      where: { createdAt: { less_than: cutoff } },
      limit: 50,
      depth: 0,
      overrideAccess: true,
    })
    for (const doc of stale.docs) {
      await args.payload.delete({
        collection: 'mcp-audit-logs',
        id: doc.id,
        overrideAccess: true,
      })
    }
  } catch {
    // Retention is best-effort.
  }
}
