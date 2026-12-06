"use client";

import { useEffect, useState } from "react";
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
    detail: "This is usually quick.",
  },
  {
    afterMs: 2500,
    title: "Still loading your secure checkout…",
    detail: "Thanks for waiting — slower connections can take a moment.",
  },
  {
    afterMs: 7000,
    title: "Taking a little longer than usual…",
    detail: "Hang tight. Your payment details stay private and encrypted.",
  },
] as const;

export default function CardSkeleton({
  label,
}: {
  /** Overrides the progressive status titles when set. */
  label?: string;
}) {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (label) return;

    const timers = STATUS_MESSAGES.slice(1).map((message, index) =>
      window.setTimeout(() => {
        setMessageIndex(index + 1);
      }, message.afterMs),
    );

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [label]);

  const status = STATUS_MESSAGES[messageIndex] ?? STATUS_MESSAGES[0];
  const title = label ?? status.title;
  const detail = label
    ? "This is usually quick."
    : status.detail;

  return (
    <Card
      className="w-full"
      aria-busy="true"
      aria-live="polite"
      role="status"
      data-testid="payment-form-loading"
    >
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-3">
          <span
            className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-foreground"
            aria-hidden
          />
          <CardTitle className="text-base font-medium text-foreground">
            {title}
          </CardTitle>
        </div>
        <p className="text-sm text-muted-foreground pl-8">{detail}</p>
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
