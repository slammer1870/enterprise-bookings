import { describe, expect, it } from 'vitest'

import { validateSchedulerDayTimeSlotOverlaps } from '@/collections/Scheduler/time-slot-overlaps'

/** Darkhorse Tuesday: winter 5–6pm next to a summer-saved 6–7pm slot. */
const darkhorseTuesdaySlots = [
  { startTime: '2025-12-31T07:00:00.000Z', endTime: '2025-12-31T08:00:00.000Z', location: null },
  { startTime: '2025-12-31T08:00:00.000Z', endTime: '2025-12-31T09:00:00.000Z', location: null },
  { startTime: '2025-12-31T09:00:00.000Z', endTime: '2025-12-31T10:00:00.000Z', location: null },
  { startTime: '2025-12-31T12:00:00.000Z', endTime: '2025-12-31T13:00:00.000Z', location: null },
  { startTime: '2025-12-31T17:00:00.000Z', endTime: '2025-12-31T18:00:00.000Z', location: null },
  { startTime: '2026-08-31T17:00:00.000Z', endTime: '2026-08-31T18:00:00.000Z', location: null },
  { startTime: '2025-12-31T19:00:00.000Z', endTime: '2025-12-31T20:00:00.000Z', location: null },
]

describe('validateSchedulerDayTimeSlotOverlaps', () => {
  it('allows adjacent Dublin slots saved across winter and summer offsets', () => {
    expect(validateSchedulerDayTimeSlotOverlaps(darkhorseTuesdaySlots, 'Europe/Dublin')).toBe(true)
  })

  it('still rejects two slots that overlap at the tenant', () => {
    expect(
      validateSchedulerDayTimeSlotOverlaps(
        [
          { startTime: '2025-12-31T17:00:00.000Z', endTime: '2025-12-31T18:00:00.000Z', location: null },
          { startTime: '2026-08-31T16:30:00.000Z', endTime: '2026-08-31T17:30:00.000Z', location: null },
        ],
        'Europe/Dublin',
      ),
    ).toBe(
      'Time Slot 01 and Time Slot 02 overlap for the same location (null) — please adjust their start or end times',
    )
  })

  it('allows the same clock times at different locations', () => {
    expect(
      validateSchedulerDayTimeSlotOverlaps(
        [
          { startTime: '2025-12-31T17:00:00.000Z', endTime: '2025-12-31T18:00:00.000Z', location: 'studio-a' },
          { startTime: '2026-08-31T16:00:00.000Z', endTime: '2026-08-31T17:00:00.000Z', location: 'studio-b' },
        ],
        'Europe/Dublin',
      ),
    ).toBe(true)
  })
})
