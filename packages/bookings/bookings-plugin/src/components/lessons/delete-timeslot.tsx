"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { Button } from "@repo/ui/components/ui/button";
import { DropdownMenuItem } from "@repo/ui/components/ui/dropdown-menu";
import {
  isSuccessfulTimeslotDeleteResponse,
  TIMESLOTS_COLLECTION,
} from "./timeslot-delete-response";

export const DeleteTimeslot = ({ timeslotId }: { timeslotId: number }) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      // Always target the timeslots collection — do not derive the slug from
      // pathname segments (locale / tenant prefixes can shift the index).
      const response = await fetch(
        `/api/${TIMESLOTS_COLLECTION}/${timeslotId}?depth=0`,
        {
          method: "DELETE",
          credentials: "include",
          cache: "no-store",
        },
      );

      const data = await response.json().catch(() => ({}));
      const result = isSuccessfulTimeslotDeleteResponse(
        response,
        data,
        timeslotId,
      );

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      // Confirm the row is gone before claiming success (guards against 2xx
      // responses that did not remove the document). Only 404 means gone;
      // 200 / 403 / 5xx mean we cannot trust the delete.
      const verify = await fetch(
        `/api/${TIMESLOTS_COLLECTION}/${timeslotId}?depth=0`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        },
      );
      if (verify.status !== 404) {
        toast.error(
          verify.ok
            ? "Delete reported success but the timeslot is still present. It may be outside your access scope, locked, or already removed."
            : `Delete could not be confirmed (HTTP ${verify.status}). Refresh the list and try again.`,
        );
        return;
      }

      toast.success("Timeslot deleted successfully");
      setOpen(false);
      // Bust list caches: refresh RSC payload for the current admin route.
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <DropdownMenuItem
        className="text-destructive focus:text-destructive"
        onSelect={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
      >
        <Trash2 className="h-4 w-4" />
        Delete
      </DropdownMenuItem>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete timeslot?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this timeslot? Deleting will remove
              all associated bookings.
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
};
