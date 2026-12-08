"use client";

import { useEffect, useRef, useState } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { Skeleton } from "@repo/ui/components/ui/skeleton";

const STATUS_MESSAGES = [
  {
    afterMs: 0,
    title: "Getting your payment form ready…",
  },
  {
    afterMs: 2500,
    title: "Loading your secure checkout…",
  },
  {
    afterMs: 7000,
    title: "Taking a little longer than usual…",
  },
] as const;

export function statusMessageIndexForElapsed(elapsedMs: number): number {
  let index = 0;
  for (let i = 0; i < STATUS_MESSAGES.length; i++) {
    const message = STATUS_MESSAGES[i];
    if (message && elapsedMs >= message.afterMs) {
      index = i;
    }
  }
  return index;
}

export default function CardSkeleton({
  label,
  startedAt,
}: {
  /** Overrides the progressive status titles when set. */
  label?: string;
  /**
   * Absolute start time for progressive copy. Survives remounts when the
   * checkout shell swaps CardSkeleton instances (PI fetch → Elements ready).
   */
  startedAt?: number;
}) {
  const fallbackStartedAtRef = useRef(startedAt ?? Date.now());
  const effectiveStartedAt = startedAt ?? fallbackStartedAtRef.current;

  const [messageIndex, setMessageIndex] = useState(() =>
    statusMessageIndexForElapsed(Date.now() - effectiveStartedAt),
  );

  useEffect(() => {
    if (label) return;

    const syncIndex = () => {
      setMessageIndex(
        statusMessageIndexForElapsed(Date.now() - effectiveStartedAt),
      );
    };

    syncIndex();

    const timers = STATUS_MESSAGES.slice(1).flatMap((message) => {
      const remaining = message.afterMs - (Date.now() - effectiveStartedAt);
      if (remaining <= 0) return [];
      return [window.setTimeout(syncIndex, remaining)];
    });

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [label, effectiveStartedAt]);

  const status = STATUS_MESSAGES[messageIndex] ?? STATUS_MESSAGES[0];
  const title = label ?? status.title;

  return (
    <Card
      className="w-full"
      aria-busy="true"
      aria-live="polite"
      role="status"
      data-testid="payment-form-loading"
    >
      <CardHeader>
        <div className="flex items-center gap-3">
          <span
            className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-foreground"
            aria-hidden
          />
          <CardTitle className="text-base font-medium text-foreground">
            {title}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Card number skeleton */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>

        {/* Expiry and CVC skeleton */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>

        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
        </div>
      </CardContent>
      <CardFooter>
        <Skeleton className="h-10 w-24 ml-auto" />
      </CardFooter>
    </Card>
  );
}
