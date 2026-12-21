import { extractWallClockInTimeZone } from '@repo/shared-utils'

type TimeSlot = { location?: unknown; startTime?: string; endTime?: string }

function wallClockMinutes(time: string, timeZone: string): number {
  const clock = extractWallClockInTimeZone(time, timeZone)
  return clock.hours * 60 + clock.minutes
}

/**
 * Same-day scheduler rows are wall clocks at the tenant. Stored values are
 * instants, so a 6pm slot saved in summer and a 5pm slot saved in winter can
 * share a UTC hour even when the tenant times sit next to each other.
 */
export function validateSchedulerDayTimeSlotOverlaps(
  value: unknown,
  timeZone: string,
): true | string {
  if (!value || !Array.isArray(value)) return true

  for (let i = 0; i < value.length; i++) {
    const currentSlot = value[i] as TimeSlot

    for (let j = i + 1; j < value.length; j++) {
      const otherSlot = value[j] as TimeSlot

      if (currentSlot.location !== otherSlot.location) continue
      if (!currentSlot.startTime || !currentSlot.endTime || !otherSlot.startTime || !otherSlot.endTime) {
        continue
      }

      const currentStartMinutes = wallClockMinutes(currentSlot.startTime, timeZone)
      const currentEndMinutes = wallClockMinutes(currentSlot.endTime, timeZone)
      const otherStartMinutes = wallClockMinutes(otherSlot.startTime, timeZone)
      const otherEndMinutes = wallClockMinutes(otherSlot.endTime, timeZone)

      const hasTimeOverlap =
        currentStartMinutes < otherEndMinutes && otherStartMinutes < currentEndMinutes

      if (hasTimeOverlap) {
        return `Time Slot ${String(i + 1).padStart(2, '0')} and Time Slot ${String(j + 1).padStart(2, '0')} overlap for the same location (${currentSlot.location}) — please adjust their start or end times`
      }
    }
  }

  return true
}

export function schedulerTimeSlotStartMinutes(startTime: string, timeZone: string): number {
  return wallClockMinutes(startTime, timeZone)
}
