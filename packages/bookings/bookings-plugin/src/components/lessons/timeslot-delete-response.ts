/** Hardcoded collection slug for timeslots admin delete / list actions. */
export const TIMESLOTS_COLLECTION = "timeslots";

/**
 * Shared success check for admin timeslot DELETE responses.
 * Payload returns `{ doc }` on a successful by-id delete. A bare 2xx without
 * that document (or with an id mismatch) is treated as failure so the UI does
 * not toast "deleted" when nothing was removed.
 */
export function isSuccessfulTimeslotDeleteResponse(
  response: { ok: boolean; status: number },
  data: {
    doc?: { id?: unknown } | null;
    errors?: Array<{ message?: string }> | null;
  },
  timeslotId: number | string,
): { ok: true } | { ok: false; message: string } {
  if (!response.ok) {
    return {
      ok: false,
      message: data.errors?.[0]?.message ?? `Delete failed (${response.status})`,
    };
  }

  const deletedId = data.doc?.id;
  if (deletedId == null) {
    return {
      ok: false,
      message: "Delete reported success but no timeslot was removed",
    };
  }

  if (String(deletedId) !== String(timeslotId)) {
    return {
      ok: false,
      message: `Delete returned unexpected timeslot id ${String(deletedId)}`,
    };
  }

  return { ok: true };
}

/**
 * Bulk DELETE returns `{ docs }` (and optional `errors`). Payload's stock
 * DeleteMany toasts success whenever status < 400 — including docs: []. Treat
 * zero deleted docs as failure.
 */
export function isSuccessfulTimeslotBulkDeleteResponse(
  response: { ok: boolean; status: number },
  data: {
    docs?: unknown;
    errors?: Array<{ message?: string }> | null;
  },
):
  | { ok: true; deletedCount: number }
  | { ok: false; message: string } {
  const deletedCount = Array.isArray(data.docs) ? data.docs.length : 0;
  const errors = Array.isArray(data.errors) ? data.errors : [];

  if (deletedCount === 0) {
    return {
      ok: false,
      message:
        errors[0]?.message ??
        (!response.ok
          ? `Bulk delete failed (${response.status})`
          : "No timeslots were deleted. They may be outside your access scope, locked, or already removed."),
    };
  }

  return { ok: true, deletedCount };
}
