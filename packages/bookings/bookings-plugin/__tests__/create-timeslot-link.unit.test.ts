import { afterEach, describe, expect, it } from "vitest";

import { calendarDayFromListFilterISO } from "../src/utils/calendar-day-from-list-filter";

const ORIGINAL_TZ = process.env.TZ;

afterEach(() => {
  process.env.TZ = ORIGINAL_TZ;
});

describe("calendarDayFromListFilterISO", () => {
  it("uses the browser calendar day of the list filter start-of-day ISO", () => {
    process.env.TZ = "America/Los_Angeles";
    // Start of 20 Dec 2026 in LA is 2026-12-20T08:00:00.000Z (PST).
    expect(calendarDayFromListFilterISO("2026-12-20T08:00:00.000Z")).toBe("20-12-2026");
  });

  it("keeps a Tokyo list day when the UTC date is the previous day", () => {
    process.env.TZ = "Asia/Tokyo";
    // Start of 20 Dec 2026 in Tokyo is 2026-12-19T15:00:00.000Z.
    expect(calendarDayFromListFilterISO("2026-12-19T15:00:00.000Z")).toBe("20-12-2026");
  });
});
