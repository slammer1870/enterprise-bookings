import { TZDate } from '@date-fns/tz'

const YMD = /^\d{4}-\d{2}-\d{2}$/

function ymdParts(ymd: string): [number, number, number] {
  const [year, month, day] = ymd.split('-').map((part) => parseInt(part, 10))
  return [year ?? 1970, month ?? 1, day ?? 1]
}

export function todayYmdInTimeZone(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function resolveDateRange(args: {
  dateFrom?: string | null
  dateTo?: string | null
  timeZone: string
  defaultDays?: number
}): { dateFrom: string; dateTo: string } {
  const today = todayYmdInTimeZone(args.timeZone)
  const dateFrom = args.dateFrom && YMD.test(args.dateFrom) ? args.dateFrom : today
  if (args.dateTo && YMD.test(args.dateTo)) {
    return { dateFrom, dateTo: args.dateTo < dateFrom ? dateFrom : args.dateTo }
  }
  const days = args.defaultDays ?? 0
  if (days <= 0) return { dateFrom, dateTo: dateFrom }
  const [year, month, day] = dateFrom.split('-').map((part) => parseInt(part, 10))
  const utc = Date.UTC(year!, month! - 1, day! + days)
  const end = new Date(utc)
  const dateTo = `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, '0')}-${String(end.getUTCDate()).padStart(2, '0')}`
  return { dateFrom, dateTo }
}

export function zonedRangeBounds(
  dateFrom: string,
  dateTo: string,
  timeZone: string,
): { startIso: string; endIso: string } {
  const [fromYear, fromMonth, fromDay] = ymdParts(dateFrom)
  const [toYear, toMonth, toDay] = ymdParts(dateTo)
  const start = new TZDate(fromYear, fromMonth - 1, fromDay, 0, 0, 0, 0, timeZone)
  const end = new TZDate(toYear, toMonth - 1, toDay, 23, 59, 59, 999, timeZone)
  return {
    startIso: new Date(start.getTime()).toISOString(),
    endIso: new Date(end.getTime()).toISOString(),
  }
}

export function formatInstantInTimeZone(value: unknown, timeZone: string): string | null {
  if (typeof value !== 'string' && !(value instanceof Date)) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-IE', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
