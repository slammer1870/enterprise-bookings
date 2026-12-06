"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import qs from "qs";
import { toast } from "sonner";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { useSelection } from "@payloadcms/ui";
import {
  isSuccessfulTimeslotBulkDeleteResponse,
  TIMESLOTS_COLLECTION,
} from "./timeslot-delete-response";

/**
 * Bulk delete for the custom timeslots admin list.
 *
 * Payload's stock DeleteMany toasts success whenever status < 400 — including
 * when access constraints match zero documents (deletedDocs === 0). That is the
 * false-success shape admins hit when a selected timeslot is outside their
 * delete scope (e.g. null-branch slots for branch-scoped managers).
 */
export function DeleteTimeslotsBulk() {
  const router = useRouter();
  const { count, selectedIDs, toggleAll } = useSelection();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = useCallback(async () => {
    if (selectedIDs.length === 0) return;
    setDeleting(true);
    try {
      const where = {
        id: { in: selectedIDs },
      };
      const url = `/api/${TIMESLOTS_COLLECTION}${qs.stringify(
        {
          limit: 0,
          depth: 0,
          where,
        },
        { addQueryPrefix: true },
      )}`;

      const response = await fetch(url, {
        method: "DELETE",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
      });

      const json = await response.json().catch(() => ({}));
      const result = isSuccessfulTimeslotBulkDeleteResponse(response, json);

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(
        result.deletedCount === 1
          ? "Timeslot deleted successfully"
          : `${result.deletedCount} timeslots deleted successfully`,
      );

      toggleAll();
      setOpen(false);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }, [router, selectedIDs, toggleAll]);

  if (count === 0) return null;

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={() => setOpen(true)}
      >
        Delete ({count})
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {count} timeslot{count === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription>
              This removes the selected timeslots and their bookings.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirm}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
