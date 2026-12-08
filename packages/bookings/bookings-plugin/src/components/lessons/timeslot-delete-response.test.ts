import { describe, expect, it } from "vitest";
import {
  isSuccessfulTimeslotBulkDeleteResponse,
  isSuccessfulTimeslotDeleteResponse,
} from "./timeslot-delete-response";

describe("isSuccessfulTimeslotDeleteResponse", () => {
  it("rejects HTTP error responses", () => {
    const result = isSuccessfulTimeslotDeleteResponse(
      { ok: false, status: 403 },
      { errors: [{ message: "Forbidden" }] },
      15761,
    );
    expect(result).toEqual({ ok: false, message: "Forbidden" });
  });

  it("rejects 2xx responses that omit the deleted doc (false success)", () => {
    // Current DeleteTimeslot only checks response.ok — this is the bug shape:
    // toast success while the row is untouched.
    const result = isSuccessfulTimeslotDeleteResponse(
      { ok: true, status: 200 },
      {},
      15761,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toMatch(/no timeslot was removed/i);
    }
  });

  it("rejects 2xx responses whose doc id does not match", () => {
    const result = isSuccessfulTimeslotDeleteResponse(
      { ok: true, status: 200 },
      { doc: { id: 999 } },
      15761,
    );
    expect(result.ok).toBe(false);
  });

  it("accepts a matching deleted doc", () => {
    const result = isSuccessfulTimeslotDeleteResponse(
      { ok: true, status: 200 },
      { doc: { id: 15761 } },
      15761,
    );
    expect(result).toEqual({ ok: true });
  });

  it("accepts string/number id coercion", () => {
    const result = isSuccessfulTimeslotDeleteResponse(
      { ok: true, status: 200 },
      { doc: { id: "15761" } },
      15761,
    );
    expect(result).toEqual({ ok: true });
  });
});

describe("isSuccessfulTimeslotBulkDeleteResponse", () => {
  it("rejects HTTP error with zero docs", () => {
    const result = isSuccessfulTimeslotBulkDeleteResponse(
      { ok: false, status: 403 },
      { docs: [], errors: [{ message: "Forbidden" }] },
    );
    expect(result).toEqual({ ok: false, message: "Forbidden" });
  });

  it("rejects 2xx with zero docs (DeleteMany false success)", () => {
    const result = isSuccessfulTimeslotBulkDeleteResponse(
      { ok: true, status: 200 },
      { docs: [] },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toMatch(/no timeslots were deleted/i);
    }
  });

  it("accepts 2xx with deleted docs", () => {
    const result = isSuccessfulTimeslotBulkDeleteResponse(
      { ok: true, status: 200 },
      { docs: [{ id: 1 }, { id: 2 }] },
    );
    expect(result).toEqual({ ok: true, deletedCount: 2 });
  });
});
