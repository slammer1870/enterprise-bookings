/**
 * Browser-local calendar day for a list filter ISO (start-of-day in the
 * admin's time zone), as `DD-MM-YYYY`. Must run in the browser — the server's
 * TZ can differ.
 */
export function calendarDayFromListFilterISO(selectedDateISO?: string): string {
  const date = selectedDateISO ? new Date(selectedDateISO) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safe.getFullYear();
  const mm = String(safe.getMonth() + 1).padStart(2, "0");
  const dd = String(safe.getDate()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy}`;
}
