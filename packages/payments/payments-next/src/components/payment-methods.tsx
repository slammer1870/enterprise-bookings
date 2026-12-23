"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Timeslot, Booking, DropIn, type Plan } from "@repo/shared-types";
import { useTRPC } from "@repo/trpc/client";
import { keepPreviousData, useQuery, useMutation } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import { Input } from "@repo/ui/components/ui/input";
import { Button } from "@repo/ui/components/ui/button";
import { PlanView } from "@repo/membership-next";
import {
  DropInView,
  type FeeBreakdownComponentProps,
} from "./drop-ins";
import { CheckoutLegalAcceptance } from "./checkout-legal-acceptance";
import type { CheckoutLegalConfig } from "../types/checkout-legal";
import { toast } from "sonner";
import { getMembershipPlansForView } from "./membership-plan-filter";
import {
  eventTypeIdFromTimeslot,
  isCourseAvailableForTimeslot,
} from "./course-available-for-timeslot";
import { useAnalyticsTracker } from "@repo/analytics";
import type { CheckoutAnalyticsAttribution } from "../checkout-analytics";

type PaymentMethodsProps = {
  timeslot: Timeslot;
  /** Quantity of bookings being paid for. When > 1, only payment methods that allow multiple bookings are shown. */
  quantity?: number;
  /** Pending bookings to confirm on payment. When provided, quantity defaults to pendingBookings.length. */
  pendingBookings?: Booking[];
  /** Callback when payment succeeds (e.g. to refresh manage page) */
  onPaymentSuccess?: () => void;
  /**
   * Called when the user has started a payment redirect (e.g. to Stripe).
   * Use this to avoid cancelling pending bookings when the page unloads for the redirect.
   */
  onPaymentRedirectStart?: () => void;
  /**
   * Override the server endpoint used to create a PaymentIntent (drop-ins).
   * Defaults to the bookings-payments plugin endpoint served via Payload's API.
   */
  createPaymentIntentUrl?: string;
  /**
   * Optional component to show fee breakdown (class price, booking fee, total) in the drop-in tab.
   */
  FeeBreakdownComponent?: React.ComponentType<FeeBreakdownComponentProps>;
  /**
   * Optional component to show fee breakdown (class price, booking fee, total) per purchasable class pass card.
   */
  ClassPassFeeBreakdownComponent?: React.ComponentType<ClassPassFeeBreakdownComponentProps>;
  /**
   * Override the endpoint used to create a subscription checkout session.
   * Defaults to tRPC `payments.createCustomerCheckoutSession`.
   */
  createCheckoutSessionUrl?: string;
  /** Optional endpoint used to validate a customer-entered discount code before checkout. */
  validateDiscountCodeUrl?: string;
  /**
   * URL to redirect to after successful payment (checkout session, customer portal, drop-in).
   * Defaults to /dashboard for backwards compatibility with apps that use that route.
   */
  successUrl?: string;
  /** Merge holdId (or other metadata) before creating payment intent when checkout holds are enabled. */
  onReserveCheckoutHold?: (
    _metadata: Record<string, string>
  ) => Promise<Record<string, string> | void>;
  checkoutLegal?: CheckoutLegalConfig;
  /**
   * Limit which payment method tabs are offered.
   * Omit to show all available methods (drop-in, class pass, course, membership).
   * Example: `['dropin']` for card/drop-in only (e.g. public event checkout).
   */
  enabledMethods?: Array<"dropin" | "classpass" | "membership" | "course">;
  analytics?: CheckoutAnalyticsAttribution;
};

type CheckoutSessionInput = {
  priceId: string;
  quantity?: number;
  metadata?: Record<string, string>;
  discountCode?: string;
  successUrl?: string;
  cancelUrl?: string;
  mode: "subscription" | "payment";
};

type ValidatedDiscount = {
  code: string;
  type: "percentage_off" | "amount_off";
  value: number;
  currency?: string | null;
};

/** Pass-like shape from getValidClassPassesForTimeslot */
type ClassPassForTimeslot = {
  id: number;
  quantity?: number;
  creditsForEventType?: number;
  expirationDate?: string;
  type?: number | { name?: string; maxBookingsPerTimeslot?: number | null };
};

type PurchasableClassPassType = {
  id: number;
  name: string;
  description?: string | null;
  quantity: number;
  maxBookingsPerTimeslot?: number | null;
  price?: number | null;
  priceId: string;
};

export type ClassPassFeeBreakdownComponentProps = {
  classPassTypeId: number;
  classPriceCents: number;
};

type CourseEnrollmentForTimeslot = {
  id: number;
  accessEndsAt?: string | null;
  course?: number | { id?: number; title?: string | null } | null;
};

function CourseTabContent({
  enrollments,
  isLoading,
  onConfirm,
}: {
  enrollments: CourseEnrollmentForTimeslot[];
  isLoading?: boolean;
  onConfirm: (_enrollmentId: number) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(
    enrollments.length === 1 && enrollments[0] != null ? enrollments[0].id : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (enrollments.length === 1 && enrollments[0] != null && selectedId == null) {
      setSelectedId(enrollments[0].id);
    }
  }, [enrollments, selectedId]);

  const handleConfirm = async (enrollmentId?: number) => {
    const id = enrollmentId ?? selectedId;
    if (id == null) return;
    setSelectedId(id);
    setIsSubmitting(true);
    try {
      await onConfirm(id);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-md bg-muted/40 p-4 text-sm text-muted-foreground animate-pulse">
        <p>Loading course enrollments…</p>
      </div>
    );
  }

  if (enrollments.length === 0) {
    return (
      <div className="rounded-md bg-yellow-50 p-4 text-sm text-yellow-800">
        <p className="font-medium">No active course enrollment</p>
        <p className="mt-1">
          Enroll in a course that covers this class, then return to confirm your booking.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Use a course enrollment to book this timeslot at no extra charge.
      </p>
      {enrollments.map((enrollment) => {
        const courseTitle =
          typeof enrollment.course === "object" && enrollment.course != null
            ? enrollment.course.title || "Course"
            : "Course";
        const ends =
          enrollment.accessEndsAt != null
            ? new Date(enrollment.accessEndsAt).toLocaleDateString()
            : null;
        return (
          <div
            key={enrollment.id}
            className="flex items-center justify-between rounded-md border p-3"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">{courseTitle}</span>
              {ends ? (
                <span className="text-sm text-muted-foreground">Access until {ends}</span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="radio"
                name="courseEnrollment"
                checked={selectedId === enrollment.id}
                onChange={() => setSelectedId(enrollment.id)}
                className="h-4 w-4"
              />
              <button
                type="button"
                onClick={() => void handleConfirm(enrollment.id)}
                disabled={isSubmitting}
                className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Use this course
              </button>
            </div>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => void handleConfirm()}
        disabled={selectedId == null || isSubmitting}
        className="w-full rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {isSubmitting ? "Booking..." : "Confirm with course"}
      </button>
    </div>
  );
}

function ClassPassTabContent({
  passes,
  purchasablePassTypes,
  quantity,
  eventTypeName,
  creditsUsed,
  isLoading,
  onConfirm,
  onPurchase,
  ClassPassFeeBreakdownComponent,
}: {
  passes: ClassPassForTimeslot[];
  purchasablePassTypes: PurchasableClassPassType[];
  quantity: number;
  eventTypeName?: string;
  creditsUsed?: boolean;
  isLoading?: boolean;
  onConfirm: (_classPassId: number) => Promise<void>;
  onPurchase: (_passType: PurchasableClassPassType) => Promise<void>;
  ClassPassFeeBreakdownComponent?: React.ComponentType<ClassPassFeeBreakdownComponentProps>;
}) {
  const [selectedPassId, setSelectedPassId] = useState<number | null>(
    passes.length === 1 && passes[0] != null ? passes[0].id : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [purchasePassTypeId, setPurchasePassTypeId] = useState<number | null>(null);

  // Auto-select when the single valid pass loads asynchronously (queries resolve after mount)
  useEffect(() => {
    if (passes.length === 1 && passes[0] != null && selectedPassId == null) {
      setSelectedPassId(passes[0].id);
    }
  }, [passes, selectedPassId]);

  const handleConfirm = async () => {
    if (selectedPassId == null) return;
    setIsSubmitting(true);
    try {
      await onConfirm(selectedPassId);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-md bg-muted/40 p-4 text-sm text-muted-foreground animate-pulse">
        <p>Loading class pass options…</p>
      </div>
    );
  }

  if (passes.length === 0 && purchasablePassTypes.length === 0) {
    return (
      <div className="rounded-md bg-yellow-50 p-4 text-sm text-yellow-800">
        <p className="font-medium">{creditsUsed ? "Credits used" : "No valid class pass"}</p>
        <p className="mt-1">
          {creditsUsed
            ? `Your ${eventTypeName ?? "class pass"} credits are used.`
            : "You don't have a valid class pass for this timeslot. Contact the organiser to obtain one."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {creditsUsed && passes.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Your {eventTypeName ?? "class pass"} credits are used.
        </p>
      )}
      {passes.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Use a class pass to book. This will use {quantity} credit{quantity !== 1 ? "s" : ""} from your pass.
          </p>
          <div className="space-y-2">
            {passes.map((pass) => {
              const typeName =
                typeof pass.type === "object" && pass.type != null && "name" in pass.type
                  ? (pass.type as { name?: string }).name
                  : "Class pass";
              const exp =
                pass.expirationDate != null
                  ? new Date(pass.expirationDate).toLocaleDateString()
                  : null;
              return (
                <div
                  key={pass.id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{typeName}</span>
                    <span className="text-sm text-muted-foreground">
                      {creditsForPass(pass)} {eventTypeName ?? "credit"} left
                      {exp ? ` · Expires ${exp}` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="classPass"
                      checked={selectedPassId === pass.id}
                      onChange={() => setSelectedPassId(pass.id)}
                      className="h-4 w-4"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPassId(pass.id);
                        void handleConfirm();
                      }}
                      disabled={isSubmitting}
                      className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      Use this pass
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={selectedPassId == null || isSubmitting}
            className="w-full rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isSubmitting ? "Booking..." : "Confirm with class pass"}
          </button>
        </div>
      )}
      {purchasablePassTypes.length > 0 && (
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">Buy a class pass</p>
            <p className="text-sm text-muted-foreground">
              No valid pass yet? Buy one here, then return to confirm this booking with it.
            </p>
          </div>
          <div className="space-y-2">
            {purchasablePassTypes.map((passType) => (
              <div key={passType.id} className="rounded-md border p-3 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-medium">{passType.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {passType.quantity} credit{passType.quantity !== 1 ? "s" : ""}
                      {passType.price != null ? ` · €${passType.price.toFixed(2)}` : ""}
                    </div>
                    {passType.description ? (
                      <p className="text-sm text-muted-foreground">{passType.description}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setPurchasePassTypeId(passType.id);
                        await onPurchase(passType);
                      } finally {
                        setPurchasePassTypeId((current) => (current === passType.id ? null : current));
                      }
                    }}
                    disabled={purchasePassTypeId != null}
                    className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                  >
                    {purchasePassTypeId === passType.id ? "Redirecting..." : "Buy pass"}
                  </button>
                </div>
                {ClassPassFeeBreakdownComponent != null && passType.price != null && passType.price > 0 && (
                  <ClassPassFeeBreakdownComponent
                    classPassTypeId={passType.id}
                    classPriceCents={Math.round(passType.price * 100)}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function dropInMaxBookingsPerTimeslot(dropIn: unknown): number | typeof Infinity {
  if (!dropIn || typeof dropIn !== "object") return 1;
  const d = dropIn as any;
  const raw = d.maxBookingsPerTimeslot as number | null | undefined;

  if (raw == null) {
    // Legacy fallback while server data is migrating
    if (d.adjustable === false) return 1;
    if (d.adjustable === true) return Infinity;
    return Infinity;
  }

  return Math.max(1, Number(raw));
}

function creditsForPass(pass: { creditsForEventType?: number; quantity?: number }): number {
  if (typeof pass.creditsForEventType === "number") return pass.creditsForEventType;
  return typeof pass.quantity === "number" ? pass.quantity : 0;
}

function eventTypeNameFromTimeslot(timeslot: Timeslot): string | undefined {
  const eventType = timeslot.eventType;
  if (
    eventType &&
    typeof eventType === "object" &&
    "name" in eventType &&
    typeof eventType.name === "string" &&
    eventType.name.length > 0
  ) {
    return eventType.name;
  }
  return undefined;
}

function dropInAllowsQuantity(dropIn: unknown, quantity: number): boolean {
  const max = dropInMaxBookingsPerTimeslot(dropIn);
  return max === Infinity || quantity <= max;
}

function getPendingBookingIds(pendingBookings?: Booking[]): number[] {
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const booking of pendingBookings ?? []) {
    if (String(booking.status).toLowerCase() !== "pending") {
      continue;
    }
    const id = Number(booking.id);
    if (!Number.isFinite(id)) {
      continue;
    }
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/**
 * Component for displaying and managing payment methods for a timeslot.
 * When quantity > 1, only shows payment methods that allow multiple bookings per timeslot.
 * Uses tRPC procedures for data fetching and manipulation.
 */
export function PaymentMethods({
  timeslot,
  quantity: quantityProp,
  pendingBookings,
  onPaymentSuccess: _onPaymentSuccess,
  onPaymentRedirectStart,
  createPaymentIntentUrl,
  createCheckoutSessionUrl,
  validateDiscountCodeUrl,
  FeeBreakdownComponent,
  ClassPassFeeBreakdownComponent,
  successUrl: successUrlProp,
  onReserveCheckoutHold,
  checkoutLegal,
  enabledMethods,
  analytics,
}: PaymentMethodsProps) {
  const trpc = useTRPC();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { trackEvent } = useAnalyticsTracker();
  const methodEnabled = useCallback(
    (method: "dropin" | "classpass" | "membership" | "course") =>
      !enabledMethods || enabledMethods.includes(method),
    [enabledMethods],
  );
  const dropInOnly =
    Array.isArray(enabledMethods) &&
    enabledMethods.length === 1 &&
    enabledMethods[0] === "dropin";
  const initialDiscountCode = (searchParams?.get("discount") || "").trim() || undefined;
  const [discountCodeInput, setDiscountCodeInput] = useState(initialDiscountCode ?? "");
  const [appliedDiscountCode, setAppliedDiscountCode] = useState<string | undefined>(
    validateDiscountCodeUrl ? undefined : initialDiscountCode
  );
  const [appliedDiscount, setAppliedDiscount] = useState<ValidatedDiscount | undefined>();
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [discountSuccess, setDiscountSuccess] = useState<string | null>(
    validateDiscountCodeUrl ? null : initialDiscountCode ? "Promo code applied." : null
  );
  const [isValidatingDiscountCode, setIsValidatingDiscountCode] = useState(false);

  const pendingBookingIds = getPendingBookingIds(pendingBookings);
  const hasPendingBookings = pendingBookingIds.length > 0;
  const quantity = hasPendingBookings ? pendingBookingIds.length : quantityProp ?? 1;
  const trackBookingConversion = (paymentMethod: "membership" | "class_pass" | "course") => {
    if (!analytics) return;
    trackEvent(
      analytics.bookingFlow === "course" ? "Course Purchased" : "Booking Completed",
      {
        booking_flow: analytics.bookingFlow,
        quantity,
        is_trial: timeslot.bookingStatus === "trialable",
        payment_method: paymentMethod,
      },
    );
  };

  const tenantId =
    timeslot.tenant != null
      ? typeof timeslot.tenant === "object" && "id" in timeslot.tenant
        ? timeslot.tenant.id
        : timeslot.tenant
      : null;

  const PlanPriceSummary = useMemo(() => {
    return function PlanPriceSummaryImpl({ plan }: { plan: Plan }) {
      const priceJson = plan?.priceJSON;
      const priceId =
        typeof priceJson === "string"
          ? JSON.parse(priceJson || "{}")?.id
          : (priceJson as any)?.id;

      const qty = 1;
      const enabled = typeof priceId === "string" && priceId.length > 0;
      const queryOpts = trpc.payments.getSubscriptionFeeBreakdown.queryOptions({
        priceId: priceId || "",
        quantity: qty,
        metadata: tenantId != null ? { tenantId: String(tenantId) } : {},
      });
      const { data, isLoading } = useQuery({ ...queryOpts, enabled });

      if (!enabled) return null;
      if (isLoading) {
        return <div className="text-sm text-muted-foreground">Calculating fees…</div>;
      }
      if (!data) return null;
      if ((data.bookingFeeCents ?? 0) <= 0) return null;

      const fmt = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: (data.currency || "eur").toUpperCase(),
      });
      const fee = (data.bookingFeeCents ?? 0) / 100;
      const total = (data.totalCents ?? 0) / 100;

      return (
        <div className="text-sm text-muted-foreground">
          <div className="flex items-center justify-between gap-3">
            <span>Platform fee</span>
            <span>{fmt.format(fee)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Total (est.)</span>
            <span>{fmt.format(total)}</span>
          </div>
        </div>
      );
    };
  }, [tenantId, trpc.payments.getSubscriptionFeeBreakdown]);

  // Get subscription data for this timeslot using tRPC
  const {
    data: subscriptionData,
    isLoading: isLoadingSubscription,
    isFetching: isFetchingSubscription,
  } = useQuery({
    ...trpc.subscriptions.getSubscriptionForTimeslot.queryOptions({
      timeslotId: timeslot.id,
      quantity,
    }),
    enabled: methodEnabled("membership"),
  });

  const {
    data: validCourseEnrollments = [],
    isLoading: isLoadingCourseEnrollments,
    isFetching: isFetchingCourseEnrollments,
  } = useQuery({
    ...trpc.bookings.getValidCourseEnrollmentsForTimeslot.queryOptions({
      timeslotId: timeslot.id,
    }),
    enabled: methodEnabled("course"),
  });

  // Quantity is part of the query key. Keep the previous result while the next
  // quantity loads so the class pass tab does not disappear and fall back to Drop-in.
  const { data: validClassPasses = [], isLoading: isLoadingValidPasses, isFetching: isFetchingValidPasses } = useQuery({
    ...trpc.bookings.getValidClassPassesForTimeslot.queryOptions({
      timeslotId: timeslot.id,
      quantity,
    }),
    enabled: methodEnabled("classpass"),
    placeholderData: keepPreviousData,
  });
  const { data: purchasableClassPassTypes = [], isLoading: isLoadingPurchasable, isFetching: isFetchingPurchasable } = useQuery({
    ...trpc.bookings.getPurchasableClassPassTypesForTimeslot.queryOptions({
      timeslotId: timeslot.id,
      quantity,
    }),
    enabled: methodEnabled("classpass"),
    placeholderData: keepPreviousData,
  });
  const classPassQueriesSettling =
    isLoadingValidPasses || isLoadingPurchasable || isFetchingValidPasses || isFetchingPurchasable;

  const subscription = subscriptionData?.subscription ?? null;
  const subscriptionLimitReached = subscriptionData?.subscriptionLimitReached ?? false;
  const remainingSessions = subscriptionData?.remainingSessions ?? null;
  const needsCustomerPortal = subscriptionData?.needsCustomerPortal ?? false;
  const upgradeOptions = subscriptionData?.upgradeOptions ?? [];
  const eligiblePlansForQuantity = subscriptionData?.eligiblePlansForQuantity ?? null;
  // How many confirmed bookings the user already holds for this timeslot.
  // On the initial booking page this is 0; on the manage page it may be ≥1.
  const confirmedForTimeslot = subscriptionData?.confirmedForTimeslot ?? 0;

  const startCheckoutRedirect = (session: { url: string | null }) => {
    if (session.url) {
      onPaymentRedirectStart?.();
      router.push(session.url);
    } else {
      toast.error("Failed to create checkout session");
    }
  };

  const handleCheckoutError = (error: { message?: string }) => {
    toast.error(error.message || "Failed to create checkout session");
  };

  const validateDiscountCode = useCallback(async (rawDiscountCode: string) => {
    const normalizedCode = rawDiscountCode.trim().toUpperCase();
    if (!normalizedCode) {
      setAppliedDiscountCode(undefined);
      setAppliedDiscount(undefined);
      setDiscountError(null);
      setDiscountSuccess(null);
      return false;
    }

    if (!/^[A-Z0-9]{3,24}$/.test(normalizedCode)) {
      setAppliedDiscountCode(undefined);
      setAppliedDiscount(undefined);
      setDiscountSuccess(null);
      setDiscountError("Code must be 3-24 characters, letters and numbers only.");
      return false;
    }

    if (!validateDiscountCodeUrl) {
      setAppliedDiscountCode(normalizedCode);
      setAppliedDiscount(undefined);
      setDiscountError(null);
      setDiscountSuccess("Promo code applied.");
      return true;
    }

    setIsValidatingDiscountCode(true);
    setDiscountError(null);
    setDiscountSuccess(null);
    try {
      const response = await fetch(validateDiscountCodeUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          discountCode: normalizedCode,
          metadata: tenantId != null ? { tenantId: String(tenantId), timeslotId: String(timeslot.id) } : { timeslotId: String(timeslot.id) },
        }),
      });

      if (!response.ok) {
        let message = "Invalid or inactive discount code.";
        try {
          const payload = await response.json();
          if (typeof payload?.error === "string") {
            message = payload.error;
          }
        } catch {
          // Ignore parse failures and use fallback message
        }
        setAppliedDiscountCode(undefined);
        setAppliedDiscount(undefined);
        setDiscountError(message);
        return false;
      }

      const payload = (await response.json()) as {
        discountCode?: string;
        discount?: {
          type?: ValidatedDiscount["type"];
          value?: number;
          currency?: string | null;
        };
      };
      const resolvedCode =
        typeof payload.discountCode === "string" && payload.discountCode.trim()
          ? payload.discountCode.trim().toUpperCase()
          : normalizedCode;
      setDiscountCodeInput(normalizedCode);
      setAppliedDiscountCode(resolvedCode);
      setAppliedDiscount(
        payload.discount?.type && typeof payload.discount?.value === "number"
          ? {
              code: resolvedCode,
              type: payload.discount.type,
              value: payload.discount.value,
              currency: payload.discount.currency ?? null,
            }
          : undefined
      );
      setDiscountSuccess("Promo code applied.");
      return true;
    } finally {
      setIsValidatingDiscountCode(false);
    }
  }, [timeslot.id, tenantId, validateDiscountCodeUrl]);

  useEffect(() => {
    if (!initialDiscountCode || !validateDiscountCodeUrl) {
      return;
    }
    void validateDiscountCode(initialDiscountCode);
  }, [initialDiscountCode, validateDiscountCode, validateDiscountCodeUrl]);

  // Create checkout session mutation for plans (default: tRPC)
  const { mutateAsync: createCheckoutSessionWithTRPC } = useMutation(
    trpc.payments.createCustomerCheckoutSession.mutationOptions({
      onSuccess: startCheckoutRedirect,
      onError: handleCheckoutError,
    })
  );

  const { mutateAsync: createCheckoutSessionWithAPI } = useMutation({
    mutationFn: async (variables: CheckoutSessionInput) => {
      if (!createCheckoutSessionUrl) {
        throw new Error("Checkout session endpoint is not configured");
      }

      const response = await fetch(createCheckoutSessionUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(variables),
      });

      if (!response.ok) {
        let message = "Failed to create checkout session";
        try {
          const payload = await response.json();
          if (typeof payload?.error === "string") {
            message = payload.error;
          }
        } catch {
          // Ignore parse failures and use fallback message
        }
        throw new Error(message);
      }

      return response.json();
    },
    onSuccess: startCheckoutRedirect,
    onError: handleCheckoutError,
  });

  const createCheckoutSession = createCheckoutSessionUrl
    ? async (variables: CheckoutSessionInput) => createCheckoutSessionWithAPI(variables)
    : async (variables: CheckoutSessionInput) => createCheckoutSessionWithTRPC(variables);

  // Create customer portal mutation
  const { mutateAsync: createCustomerPortal } = useMutation(
    trpc.payments.createCustomerPortal.mutationOptions({
      onSuccess: (session: { url: string | null }) => {
        if (session.url) {
          onPaymentRedirectStart?.();
          router.push(session.url);
        } else {
          toast.error("Failed to create customer portal");
        }
      },
      onError: (error: { message?: string }) => {
        toast.error(error.message || "Failed to create customer portal");
      },
    })
  );

  const { mutateAsync: createCustomerUpgradePortal } = useMutation(
    trpc.payments.createCustomerUpgradePortal.mutationOptions({
      onSuccess: (session: { url: string | null }) => {
        if (session.url) {
          onPaymentRedirectStart?.();
          router.push(session.url);
        } else {
          toast.error("Failed to create upgrade portal");
        }
      },
      onError: (error: { message?: string }) => {
        toast.error(error.message || "Failed to create upgrade portal");
      },
    })
  );

  const { mutateAsync: createBookingsWithSubscription } = useMutation(
    trpc.bookings.createBookings.mutationOptions({
      onSuccess: () => {
        trackBookingConversion("membership");
        onPaymentRedirectStart?.();
        const url = successUrlProp ?? "/dashboard";
        router.push(url.startsWith("http") ? url : `${typeof window !== "undefined" ? window.location.origin : ""}${url.startsWith("/") ? url : `/${url}`}`);
      },
      onError: (error: { message?: string }) => {
        toast.error(error.message || "Failed to book with membership");
      },
    })
  );

  const { mutateAsync: createBookingsWithClassPass } = useMutation(
    trpc.bookings.createBookings.mutationOptions({
      onSuccess: () => {
        trackBookingConversion("class_pass");
        _onPaymentSuccess?.();
        onPaymentRedirectStart?.();
        const url = successUrlProp ?? "/dashboard";
        router.push(url.startsWith("http") ? url : `${typeof window !== "undefined" ? window.location.origin : ""}${url.startsWith("/") ? url : `/${url}`}`);
      },
      onError: (error: { message?: string }) => {
        toast.error(error.message || "Failed to book with class pass");
      },
    })
  );

  const { mutateAsync: createBookingsWithCourse } = useMutation(
    trpc.bookings.createBookings.mutationOptions({
      onSuccess: () => {
        trackBookingConversion("course");
        _onPaymentSuccess?.();
        onPaymentRedirectStart?.();
        const url = successUrlProp ?? "/dashboard";
        router.push(
          url.startsWith("http")
            ? url
            : `${typeof window !== "undefined" ? window.location.origin : ""}${url.startsWith("/") ? url : `/${url}`}`,
        );
      },
      onError: (error: { message?: string }) => {
        toast.error(error.message || "Failed to book with course enrollment");
      },
    }),
  );

  // Wrapper functions that use tRPC
  // planId here is actually the Stripe price ID from the plan's priceJSON
  const handleCreateCheckoutSession = async (
    planId: string,
    metadata?: { [key: string]: string | undefined }
  ) => {
    // Filter out undefined values to match Record<string, string> type
    const cleanMetadata: Record<string, string> = metadata
      ? Object.fromEntries(
          Object.entries(metadata).filter(
            (entry): entry is [string, string] => entry[1] !== undefined
          )
        )
      : {};
    const tenantId =
      timeslot.tenant != null
        ? typeof timeslot.tenant === "object" && "id" in timeslot.tenant
          ? timeslot.tenant.id
          : timeslot.tenant
        : undefined;
    const metaWithTenant: Record<string, string> = {
      ...cleanMetadata,
      timeslotId: String(timeslot.id),
      ...(tenantId != null && { tenantId: String(tenantId) }),
    };
    if (hasPendingBookings) {
      metaWithTenant.bookingIds = pendingBookingIds.join(",");
    }

    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SERVER_URL || "";
    // Include tenant in URL so when Stripe redirects back (cancel/success), middleware can restore
    // tenant context if the redirect lands on root domain (avoids redirect loop to home).
    const hostname =
      typeof window !== "undefined" ? window.location.hostname : "";
    const parts = hostname.split(".");
    const isLocalhost = hostname.includes("localhost");
    const tenantSlug =
      isLocalhost && parts.length > 1 && parts[0] && parts[0] !== "localhost"
        ? parts[0]
        : !isLocalhost && parts.length >= 3 && parts[0]
          ? parts[0]
          : null;
    const tenantQ = tenantSlug ? `?tenant=${encodeURIComponent(tenantSlug)}` : "";
    const baseSuccess = successUrlProp ?? "/dashboard";
    const successPath = baseSuccess.startsWith("http") ? baseSuccess : `${origin}${baseSuccess.startsWith("/") ? "" : "/"}${baseSuccess}`;
    await createCheckoutSession({
      priceId: planId,
      quantity: 1,
      metadata: metaWithTenant,
      mode: "subscription",
      successUrl: `${successPath}${tenantQ}`,
      cancelUrl: `${origin}/bookings/${timeslot.id}${tenantQ}`,
      ...(appliedDiscountCode ? { discountCode: appliedDiscountCode } : {}),
    });
  };

  const handleCreateClassPassCheckout = async (passType: PurchasableClassPassType) => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SERVER_URL || "";
    const currentPath =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search || ""}`
        : `/bookings/${timeslot.id}`;
    const tenantIdForMeta =
      timeslot.tenant != null
        ? typeof timeslot.tenant === "object" && "id" in timeslot.tenant
          ? timeslot.tenant.id
          : timeslot.tenant
        : undefined;

    await createCheckoutSession({
      priceId: passType.priceId,
      quantity: 1,
      mode: "payment",
      metadata: {
        type: "class_pass_purchase",
        classPassTypeId: String(passType.id),
        timeslotId: String(timeslot.id),
        bookingQuantity: String(quantity),
        ...(tenantIdForMeta != null ? { tenantId: String(tenantIdForMeta) } : {}),
        ...(hasPendingBookings ? { bookingIds: pendingBookingIds.join(",") } : {}),
      },
      successUrl: `${origin}${currentPath}`,
      cancelUrl: `${origin}${currentPath}`,
      ...(appliedDiscountCode ? { discountCode: appliedDiscountCode } : {}),
    });
  };

  /** Return to the exact route the user came from after the customer portal (not a fixed success URL). */
  const getCustomerPortalReturnUrl = () => {
    if (typeof window === "undefined") return undefined;
    return `${window.location.origin}${window.location.pathname}${window.location.search || ""}`;
  };

  const handleCreateCustomerPortal = async () => {
    const returnUrl = getCustomerPortalReturnUrl();
    await createCustomerPortal({
      returnUrl,
      ...(tenantId != null ? { tenantId } : {}),
    });
  };

  const handleCreateCustomerUpgradePortal = async (planIdentifier: string | number) => {
    const returnUrl = getCustomerPortalReturnUrl();
    await createCustomerUpgradePortal({ planId: planIdentifier, returnUrl });
  };

  const allowedPlans = timeslot.eventType.paymentMethods?.allowedPlans;
  const allowedPlanDocs: Plan[] = Array.isArray(allowedPlans)
    ? (allowedPlans.filter(
        (p: unknown): p is Plan => typeof p === "object" && p != null && "id" in p
      ) as Plan[])
    : [];
  const allowedDropIn = timeslot.eventType.paymentMethods?.allowedDropIn;

  const plansForView = getMembershipPlansForView({
    allowedPlanDocs,
    eligiblePlansForQuantity,
    quantity,
    subscription,
  });
  let activePlans = plansForView.filter((plan) => plan.status === "active");

  const hasSubscriptionWithPlan =
    subscription &&
    allowedPlanDocs.some((plan) => plan.id === subscription?.plan?.id);

  const userPlanMaxPerTimeslot = (() => {
    const si = subscription?.plan?.sessionsInformation as any;
    const raw = si?.maxBookingsPerTimeslot as number | null | undefined;

    if (raw == null) {
      // Legacy fallback while server data is migrating
      return si?.allowMultipleBookingsPerTimeslot === true ? Infinity : 1;
    }

    return Math.max(1, Number(raw));
  })();

  // Factor in any confirmed bookings already held for this timeslot.
  // e.g. user has 1 confirmed + requesting 1 more = 2 total; a cap=1 plan
  // should not be offered even though the pending delta is only 1.
  const userPlanAllowsQuantity =
    userPlanMaxPerTimeslot === Infinity ||
    quantity + confirmedForTimeslot <= userPlanMaxPerTimeslot;

  const subscriptionUsableForBooking =
    subscription &&
    (subscription.status === "active" || subscription.status === "trialing");

  // For "use current subscription": require (1) valid payment status (active/trialing), (2) session headroom,
  // and (3) when quantity > 1, the plan must allow multiple bookings per timeslot.
  const canUseSubscriptionForQuantity =
    hasSubscriptionWithPlan &&
    Boolean(subscriptionUsableForBooking) &&
    !subscriptionLimitReached &&
    (remainingSessions === null || remainingSessions >= quantity) &&
    userPlanAllowsQuantity;

  const eventTypeName = eventTypeNameFromTimeslot(timeslot);
  const ownedClassPasses: ClassPassForTimeslot[] = Array.isArray(validClassPasses)
    ? validClassPasses.flatMap((p) => {
        if (
          typeof p !== "object" ||
          p == null ||
          typeof (p as { id?: unknown }).id !== "number"
        ) {
          return [];
        }
        return [p as ClassPassForTimeslot];
      })
    : [];
  const classPassCreditsUsed =
    ownedClassPasses.length > 0 &&
    ownedClassPasses.every((pass) => creditsForPass(pass) === 0);
  // Class pass tab: show when class option allows class passes and user has at least one valid pass that can cover quantity
  const classPassesWithEnoughCredits: ClassPassForTimeslot[] = ownedClassPasses.flatMap((p) => {
        if (creditsForPass(p) < quantity) {
          return [];
        }

        // UI secondary check: only allow quantities supported by the class-pass type cap.
        const typeDoc = typeof (p as any).type === "object" ? (p as any).type : null;
        // Treat `null`/`undefined` as "no per-user limit" (Infinity), not "1".
        // Legacy fallback uses `allowMultipleBookingsPerTimeslot` when maxBookingsPerTimeslot
        // wasn't migrated/stored yet.
        const configuredMax = (() => {
          const raw = typeDoc?.maxBookingsPerTimeslot;
          if (raw != null) return raw;
          const legacy = (typeDoc as any)?.allowMultipleBookingsPerTimeslot;
          // Explicitly false => single-booking; anything else/unknown => unlimited.
          return legacy === false ? 1 : null;
        })();
        const effectiveMax = configuredMax == null ? Infinity : Math.max(1, Number(configuredMax));
        if (effectiveMax !== Infinity && quantity > effectiveMax) return [];

        return [p as ClassPassForTimeslot];
      });
  const purchasablePassesForQuantity: PurchasableClassPassType[] = Array.isArray(purchasableClassPassTypes)
    ? purchasableClassPassTypes.flatMap((passType) => {
        if (
          typeof passType !== "object" ||
          passType == null ||
          typeof passType.id !== "number" ||
          typeof passType.priceId !== "string" ||
          passType.priceId.length === 0
        ) {
          return [];
        }

        const rawMax = (passType as any).maxBookingsPerTimeslot as number | null | undefined;
        // For purchasable class-pass types, treat `null`/missing as unlimited.
        // Server already enforces/sanitizes caps; this is a UI-side secondary filter.
        const effectiveMax = rawMax == null ? Infinity : Math.max(1, Number(rawMax));
        if (effectiveMax !== Infinity && quantity > effectiveMax) return [];

        return [passType as PurchasableClassPassType];
      })
    : [];
  // Show the class-pass tab only when the server has returned an active,
  // usable option. The configured relationship alone is not sufficient because
  // its pass type may have been made inactive in the admin dashboard.
  const hasClassPassTab =
    methodEnabled("classpass") &&
    (classPassesWithEnoughCredits.length > 0 ||
      purchasablePassesForQuantity.length > 0 ||
      classPassCreditsUsed);
  // While a quantity refetch is in flight and the tab is still backed by the
  // previous result, keep the pass checkout on screen. The page-level loader
  // is only for the gap where no class pass tab can be shown yet.
  const isLoadingClassPassOptions = classPassQueriesSettling && !hasClassPassTab;

  const allowedCourses = (
    timeslot.eventType as { paymentMethods?: { allowedCourses?: unknown[] } } | null | undefined
  )?.paymentMethods?.allowedCourses;
  // A linked course is not enough: draft, closed, archived, and courses whose
  // window does not cover this timeslot must not open the tab. An enrollment
  // the viewer can already use still does.
  const courseEventTypeId = eventTypeIdFromTimeslot(timeslot.eventType);
  const hasAvailableCourse =
    Array.isArray(allowedCourses) &&
    allowedCourses.some((course) =>
      isCourseAvailableForTimeslot({
        course,
        timeslotStart: timeslot.startTime,
        eventTypeId: courseEventTypeId,
      }),
    );
  const hasCourseTab =
    methodEnabled("course") &&
    quantity <= 1 &&
    (hasAvailableCourse || validCourseEnrollments.length > 0);

  // Membership tab: show if there are plans to subscribe/upgrade to, or user has subscription
  // (so we can show "use subscription", "N sessions left", limit reached, or past due + portal)
  let hasMembershipTab =
    methodEnabled("membership") &&
    (activePlans.length > 0 || Boolean(hasSubscriptionWithPlan));
  // Show drop-in when: (1) no usable membership, (2) quantity > 1 and drop-in allows multiple,
  // or (3) the user's plan caps at 1 booking per timeslot — in that case the membership cannot
  // cover an additional slot so drop-in must remain available as a fallback.
  // Card-only flows (e.g. event checkout) always offer drop-in when configured.
  let hasDropInTab = methodEnabled("dropin")
    ? dropInOnly
      ? Boolean(allowedDropIn)
      : Boolean(allowedDropIn) &&
        (!(hasSubscriptionWithPlan && subscriptionUsableForBooking) ||
          (quantity > 1 && dropInAllowsQuantity(allowedDropIn as DropIn, quantity)) ||
          userPlanMaxPerTimeslot === 1)
    : false;

  if (quantity > 1) {
    hasMembershipTab =
      methodEnabled("membership") &&
      (activePlans.length > 0 ||
        Boolean(hasSubscriptionWithPlan && userPlanAllowsQuantity));
    hasDropInTab =
      hasDropInTab && dropInAllowsQuantity(allowedDropIn as DropIn, quantity);
  }

  // Hide drop-in when the effective total (existing confirmed + requested delta) would exceed
  // the per-timeslot cap. Mirrors the membership plan check above which uses
  // `quantity + confirmedForTimeslot` so that a cap-1 drop-in is correctly hidden when
  // modifying an existing booking rather than showing an option that will fail at checkout.
  if (hasDropInTab && allowedDropIn && confirmedForTimeslot > 0) {
    hasDropInTab = dropInAllowsQuantity(allowedDropIn as DropIn, quantity + confirmedForTimeslot);
  }

  // Once-per-user drop-in products: hide after the viewer has purchased that product.
  // Event-only checkout (dropInOnly) is exempt — once-per-user is for class bookings.
  if (hasDropInTab && timeslot.viewerHasUsedDropIn && !dropInOnly) {
    hasDropInTab = false;
  }

  const availableTabs = useMemo(() => {
    const tabs: string[] = [];
    if (hasDropInTab) tabs.push("dropin");
    if (hasClassPassTab) tabs.push("classpass");
    if (hasCourseTab) tabs.push("course");
    if (hasMembershipTab) tabs.push("membership");
    return tabs;
  }, [hasMembershipTab, hasDropInTab, hasClassPassTab, hasCourseTab]);

  // Controlled tab so we can auto-switch when the active tab is no longer available
  const defaultTab = availableTabs[0] ?? "dropin";
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  // Tracks whether the user has deliberately clicked a tab so we don't override their choice.
  const [tabManuallySelected, setTabManuallySelected] = useState(false);

  // When the active tab is actually gone, switch to a valid one. A class pass
  // quantity refetch can omit that tab for a frame before the previous result
  // is shown; leaving it selected avoids falling back to Drop-in.
  useEffect(() => {
    if (availableTabs.length === 0) return;
    if (availableTabs.includes(activeTab)) return;
    const classPassStillLoading =
      activeTab === "classpass" && methodEnabled("classpass") && classPassQueriesSettling;
    if (classPassStillLoading) return;
    setActiveTab(defaultTab);
  }, [activeTab, availableTabs, defaultTab, methodEnabled, classPassQueriesSettling]);

  // When subscription data resolves and the user has a usable membership, default to
  // the Membership tab. Also default to Membership when the quota is exhausted or
  // there aren't enough sessions left for the selected quantity — the tab then shows
  // the available upgrade plans instead of the usual "use membership" button.
  // Skip if the user has already manually chosen a different tab.
  const shouldDefaultToMembershipTab =
    canUseSubscriptionForQuantity ||
    subscriptionLimitReached ||
    (remainingSessions != null && remainingSessions < quantity);
  useEffect(() => {
    if (shouldDefaultToMembershipTab && hasMembershipTab && !tabManuallySelected) {
      setActiveTab("membership");
    }
  }, [shouldDefaultToMembershipTab, hasMembershipTab, tabManuallySelected]);

  // Class passes, course enrollments, and membership eligibility arrive after the
  // timeslot payload. Until those queries settle, an empty tab list is "still
  // loading", not "nothing is available" — otherwise a class-pass-only booking
  // flashes the empty state on first open.
  const paymentOptionsStillLoading =
    (methodEnabled("classpass") && isLoadingClassPassOptions) ||
    (methodEnabled("course") &&
      (isLoadingCourseEnrollments || isFetchingCourseEnrollments)) ||
    (methodEnabled("membership") &&
      (isLoadingSubscription || isFetchingSubscription));

  // Important: keep this after hooks so changing quantity doesn't break hook order.
  if (!hasMembershipTab && !hasDropInTab && !hasClassPassTab && !hasCourseTab) {
    if (paymentOptionsStillLoading) {
      return (
        <div className="rounded-md bg-muted/40 p-4 text-sm text-muted-foreground animate-pulse">
          <p>Loading payment methods…</p>
        </div>
      );
    }
    return (
      <div className="rounded-md bg-yellow-50 p-4 text-sm text-yellow-800">
        <p>
          {timeslot.viewerHasUsedDropIn
            ? "You have already used this drop-in. Please book with a membership or another payment method."
            : quantity > 1
              ? "No payment methods are available for multiple bookings. Try reducing the quantity or use a different payment method."
              : "No payment methods are available for this timeslot."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h4 className="font-medium">Payment Methods</h4>
        <p className="font-light text-sm">
          Please select a payment method to continue:
        </p>
      </div>
      <Tabs value={activeTab} onValueChange={(v) => { setTabManuallySelected(true); setActiveTab(v); }}>
        <TabsList className="flex w-full justify-around gap-4">
          {hasDropInTab && (
            <TabsTrigger value="dropin" className="w-full">
              Drop-in
            </TabsTrigger>
          )}
          {hasClassPassTab && (
            <TabsTrigger value="classpass" className="w-full">
              Class pass
            </TabsTrigger>
          )}
          {hasCourseTab && (
            <TabsTrigger value="course" className="w-full">
              Course
            </TabsTrigger>
          )}
          {hasMembershipTab && (
            <TabsTrigger value="membership" className="w-full">
              Membership
            </TabsTrigger>
          )}
        </TabsList>
        {hasClassPassTab && (
          <TabsContent value="classpass">
            <ClassPassTabContent
              passes={classPassesWithEnoughCredits}
              purchasablePassTypes={purchasablePassesForQuantity}
              quantity={quantity}
              eventTypeName={eventTypeName}
              creditsUsed={classPassCreditsUsed}
              isLoading={isLoadingClassPassOptions}
              onConfirm={async (classPassId: number) => {
                await createBookingsWithClassPass({
                  timeslotId: timeslot.id,
                  quantity: hasPendingBookings ? pendingBookingIds.length : quantity,
                  classPassId,
                  pendingBookingIds: hasPendingBookings ? pendingBookingIds : undefined,
                });
              }}
              onPurchase={handleCreateClassPassCheckout}
              ClassPassFeeBreakdownComponent={ClassPassFeeBreakdownComponent}
            />
          </TabsContent>
        )}
        {hasCourseTab && (
          <TabsContent value="course">
            <CourseTabContent
              enrollments={validCourseEnrollments as CourseEnrollmentForTimeslot[]}
              isLoading={isLoadingCourseEnrollments || isFetchingCourseEnrollments}
              onConfirm={async (courseEnrollmentId: number) => {
                await createBookingsWithCourse({
                  timeslotId: timeslot.id,
                  quantity: hasPendingBookings ? pendingBookingIds.length : quantity,
                  courseEnrollmentId,
                  pendingBookingIds: hasPendingBookings ? pendingBookingIds : undefined,
                });
              }}
            />
          </TabsContent>
        )}
        {hasMembershipTab && (
          <TabsContent value="membership">
            <PlanView
              allowedPlans={plansForView}
              subscription={subscription}
              timeslotDate={new Date(timeslot.startTime)}
              subscriptionLimitReached={subscriptionLimitReached}
              remainingSessions={remainingSessions}
              eventTypeName={eventTypeName}
              selectedQuantity={quantity}
              canUseSubscriptionForQuantity={Boolean(canUseSubscriptionForQuantity)}
                subscriptionAllowsMultiplePerTimeslot={
                  userPlanMaxPerTimeslot === Infinity ? true : userPlanMaxPerTimeslot >= 2
                }
              needsCustomerPortal={needsCustomerPortal}
              upgradeOptions={upgradeOptions}
              PlanPriceSummary={PlanPriceSummary}
              onCreateCheckoutSession={handleCreateCheckoutSession}
              onCreateCustomerPortal={handleCreateCustomerPortal}
              onCreateCustomerUpgradePortal={handleCreateCustomerUpgradePortal}
              onConfirmBookingWithSubscription={
                subscription?.id != null
                  ? async (subscriptionId: number) => {
                      const pendingIds = hasPendingBookings ? pendingBookingIds : undefined;
                      await createBookingsWithSubscription({
                        timeslotId: timeslot.id,
                        quantity: pendingIds ? pendingIds.length : quantity,
                        subscriptionId,
                        pendingBookingIds: pendingIds,
                      });
                    }
                  : undefined
              }
            />
          </TabsContent>
        )}
        {hasDropInTab && (
          <TabsContent value="dropin">
            <div className="mb-4 rounded-md border p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Promo code</p>
                <p className="text-sm text-muted-foreground">
                  Apply your promo code before completing a drop-in booking.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  aria-label="Promo code"
                  placeholder="Enter promo code"
                  value={discountCodeInput}
                  onChange={(event) => {
                    const nextValue = event.target.value.toUpperCase();
                    setDiscountCodeInput(nextValue);
                    if (
                      appliedDiscountCode &&
                      nextValue.trim().toUpperCase() !== appliedDiscountCode.trim().toUpperCase()
                    ) {
                      setAppliedDiscountCode(undefined);
                      setAppliedDiscount(undefined);
                    }
                    setDiscountError(null);
                    setDiscountSuccess(null);
                  }}
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isValidatingDiscountCode}
                    onClick={() => {
                      void validateDiscountCode(discountCodeInput);
                    }}
                  >
                    {isValidatingDiscountCode ? "Applying..." : "Apply"}
                  </Button>
                  {appliedDiscountCode ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setAppliedDiscountCode(undefined);
                        setAppliedDiscount(undefined);
                        setDiscountError(null);
                        setDiscountSuccess(null);
                      }}
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>
              {discountError ? (
                <p className="text-sm text-destructive">{discountError}</p>
              ) : null}
              {!discountError && discountSuccess ? (
                <p className="text-sm text-green-600">{discountSuccess}</p>
              ) : null}
            </div>
            {allowedDropIn ? (
              <>
                <DropInView
                  bookingStatus={timeslot.bookingStatus}
                  dropIn={allowedDropIn as DropIn}
                  quantity={quantity}
                  discountCode={appliedDiscountCode}
                  discount={appliedDiscount}
                  onPaymentRedirectStart={onPaymentRedirectStart}
                  onReserveCheckoutHold={onReserveCheckoutHold}
                  createPaymentIntentUrl={createPaymentIntentUrl}
                  FeeBreakdownComponent={FeeBreakdownComponent}
                  returnUrl={successUrlProp}
                  metadata={
                    hasPendingBookings
                      ? {
                          bookingIds: pendingBookingIds.join(","),
                          timeslotId: timeslot.id.toString(),
                          ...(dropInOnly ? { eventCheckout: "true" } : {}),
                        }
                      : {
                          timeslotId: timeslot.id.toString(),
                          quantity: String(quantity),
                          ...(dropInOnly ? { eventCheckout: "true" } : {}),
                        }
                  }
                />
                {checkoutLegal ? (
                  <CheckoutLegalAcceptance config={checkoutLegal} />
                ) : null}
              </>
            ) : (
              <div>Drop-in payment option is not available</div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
