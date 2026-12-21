import type { PayloadRequest } from 'payload'
import { resolveTimeZone } from '@repo/shared-utils'

const SCHEDULER_TIME_ZONE_CONTEXT_KEY = 'schedulerTimeZone'

function relationId(value: unknown): number | null {
  if (value == null || value === '') return null
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return parseInt(value, 10)
  if (typeof value === 'object' && value !== null && 'id' in value) {
    const id = (value as { id: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return id
    if (typeof id === 'string' && /^\d+$/.test(id)) return parseInt(id, 10)
  }
  return null
}

function timeZoneFromTenantValue(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const timeZone = (value as { timeZone?: unknown }).timeZone
  return typeof timeZone === 'string' ? timeZone : null
}

export function schedulerTimeZoneFromRequest(req?: PayloadRequest | null): string {
  const cached = req?.context?.[SCHEDULER_TIME_ZONE_CONTEXT_KEY]
  return resolveTimeZone(typeof cached === 'string' ? cached : null)
}

export async function resolveSchedulerTimeZone(args: {
  tenant?: unknown
  req?: PayloadRequest | null
}): Promise<string> {
  const fromValue = timeZoneFromTenantValue(args.tenant)
  if (fromValue) return resolveTimeZone(fromValue)

  const tenantId = relationId(args.tenant ?? args.req?.context?.tenant)
  if (tenantId == null || !args.req?.payload) {
    return resolveTimeZone(null)
  }

  try {
    const tenant = await args.req.payload.findByID({
      collection: 'tenants',
      id: tenantId,
      depth: 0,
      overrideAccess: true,
      req: args.req,
    })
    return resolveTimeZone(typeof tenant?.timeZone === 'string' ? tenant.timeZone : null)
  } catch {
    return resolveTimeZone(null)
  }
}

export async function cacheSchedulerTimeZoneOnRequest(args: {
  tenant?: unknown
  req: PayloadRequest
}): Promise<string> {
  const timeZone = await resolveSchedulerTimeZone(args)
  args.req.context = {
    ...args.req.context,
    [SCHEDULER_TIME_ZONE_CONTEXT_KEY]: timeZone,
  }
  return timeZone
}
