"use client";

import Link from "next/link";
import { Button } from "@payloadcms/ui";

import { calendarDayFromListFilterISO } from "../../utils/calendar-day-from-list-filter";

/**
 * Create New that carries the list calendar day onto `/create?date=DD-MM-YYYY`
 * so the timeslot date field can seed from the day the admin was viewing.
 */
export const CreateTimeslotLink = ({
  collectionSlug,
  selectedDateISO,
}: {
  collectionSlug: string;
  selectedDateISO?: string;
}) => {
  const date = calendarDayFromListFilterISO(selectedDateISO);

  return (
    <Link
      href={`/admin/collections/${collectionSlug}/create?date=${encodeURIComponent(date)}`}
    >
      <Button buttonStyle="pill" size="small" className="whitespace-nowrap">
        Create New
      </Button>
    </Link>
  );
};
