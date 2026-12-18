"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  PaymentElement,
  useStripe,
  useElements,
  Elements,
} from "@stripe/react-stripe-js";

import {
  Appearance,
  loadStripe,
  StripePaymentElementOptions,
} from "@stripe/stripe-js";

import { Button } from "@repo/ui/components/ui/button";

import CardSkeleton from "./card-skeleton";

import { useAnalyticsTracker } from "@repo/analytics";

let stripePromise: ReturnType<typeof loadStripe> | null = null;
const stripePromiseByAccount = new Map<string, ReturnType<typeof loadStripe>>();

type PaymentIntentBootstrapResponse = {
  clientSecret?: string | null;
  stripeAccountId?: string | null;
  zeroAmount?: boolean;
  bookingIds?: number[];
};

function getStripePromise(stripeAccountId?: string | null) {
  const account = typeof stripeAccountId === "string" && stripeAccountId.trim() ? stripeAccountId.trim() : null;
  if (!account) {
    if (stripePromise) return stripePromise;
  } else {
    const existing = stripePromiseByAccount.get(account);
    if (existing) return existing;
  }
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) return null;
  const created = account ? loadStripe(key, { stripeAccount: account }) : loadStripe(key);
  if (!account) {
    stripePromise = created;
    return stripePromise;
  }
  stripePromiseByAccount.set(account, created);
  return created;
}

function PaymentForm({
  priceComponent,
  price,
  onPaymentRedirectStart,
  returnUrl,
  loadingStartedAt,
}: {
  priceComponent: React.ReactNode;
  price: number;
  /**
   * Called once validation succeeds and Stripe confirm is about to run.
   * May return an abort fn invoked if confirm fails without leaving the page.
   */
  onPaymentRedirectStart?: () => void | (() => void);
  /** URL Stripe redirects to after payment. Defaults to /dashboard for backwards compatibility. */
  returnUrl?: string;
  /** Shared across CardSkeleton remounts so progressive copy does not restart. */
  loadingStartedAt: number;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { trackEvent } = useAnalyticsTracker();

  const [message, setMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // useStripe/useElements resolve before PaymentElement's iframe is ready.
  // Confirming too early throws IntegrationError on slower mobile browsers.
  const [elementReady, setElementReady] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!stripe || !elements || !elementReady) {
      // Stripe.js hasn't yet loaded, or Payment Element isn't ready.
      return;
    }

    setIsLoading(true);
    setMessage(null);
    trackEvent("Payment Button Clicked", {
      checkout_value: Number(price.toFixed(2)),
      currency: "EUR",
    });

    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SERVER_URL || "";
    const baseReturn = returnUrl ?? "/dashboard";
    const fullReturnUrl = baseReturn.startsWith("http")
      ? baseReturn
      : `${origin}${baseReturn.startsWith("/") ? baseReturn : `/${baseReturn}`}`;

    let abortPaymentRedirect: (() => void) | undefined;

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setMessage(submitError.message || "An unexpected error occurred.");
        return;
      }

      const maybeAbort = onPaymentRedirectStart?.();
      if (typeof maybeAbort === "function") {
        abortPaymentRedirect = maybeAbort;
      }

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: fullReturnUrl,
        },
        // Cards that do not need extra authentication resolve here instead of
        // leaving the page. Send those customers to the same return URL.
        redirect: "if_required",
      });

      // Redirect-based methods (3DS, iDEAL) leave the page before we get here.
      if (error) {
        abortPaymentRedirect?.();
        abortPaymentRedirect = undefined;
        if (error.type === "card_error" || error.type === "validation_error") {
          setMessage(error.message || "An unexpected error occurred.");
        } else {
          setMessage("An unexpected error occurred.");
        }
        return;
      }

      if (
        paymentIntent?.status === "succeeded" ||
        paymentIntent?.status === "processing"
      ) {
        // Stripe's own redirect (3DS) appends these. The success page settles
        // succeeded and processing returns, so an in-page card must send both.
        const url = new URL(fullReturnUrl);
        if (paymentIntent.id) {
          url.searchParams.set("payment_intent", paymentIntent.id);
        }
        url.searchParams.set("redirect_status", paymentIntent.status);
        window.location.assign(url.toString());
      }
    } catch {
      abortPaymentRedirect?.();
      // IntegrationError (Element not mounted/ready) rejects instead of returning { error }.
      setMessage(
        "Payment form isn't ready. Please wait a moment and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const paymentElementOptions = {
    layout: "accordion",
  };

  return (
    <form id="payment-form" onSubmit={handleSubmit} className="relative flex flex-col">
      {/* Keep PaymentElement mounted (hidden) so Stripe can initialize on slow
          connections; show a prominent pulsing skeleton until onReady. */}
      {!elementReady && <CardSkeleton startedAt={loadingStartedAt} />}
      <div
        className={
          elementReady
            ? undefined
            : "pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
        }
        aria-hidden={!elementReady}
      >
        <PaymentElement
          id="payment-element"
          options={paymentElementOptions as StripePaymentElementOptions}
          onReady={() => setElementReady(true)}
        />
      </div>
      <div className="flex justify-between items-center">
        {priceComponent}
        {elementReady ? (
          <Button
            disabled={isLoading || !stripe || !elements}
            id="submit"
            className="ml-auto"
          >
            <span id="button-text">
              {isLoading ? (
                <div className="spinner" id="spinner">
                  Submitting...
                </div>
              ) : (
                "Pay now"
              )}
            </span>
          </Button>
        ) : null}
      </div>
      {/* Show any error or success messages */}
      {message && <div id="payment-message">{message}</div>}
    </form>
  );
}

export default function CheckoutForm({
  price,
  priceComponent,
  metadata,
  createPaymentIntentUrl,
  onPaymentRedirectStart,
  onReserveCheckoutHold,
  returnUrl,
}: {
  price: number;
  priceComponent: React.ReactNode;
  metadata?: { [key: string]: string };
  /**
   * Override the server endpoint used to create a PaymentIntent.
   * Defaults to the bookings-payments plugin endpoint served via Payload's API:
   * POST /api/stripe/create-payment-intent
   */
  createPaymentIntentUrl?: string;
  /**
   * Called when payment confirm is about to redirect. May return an abort fn that runs if
   * confirm fails without leaving the page.
   */
  onPaymentRedirectStart?: () => void | (() => void);
  /**
   * When checkout holds are enabled, reserve capacity before creating the payment intent.
   * Return metadata to merge (e.g. { holdId: "123" }).
   */
  onReserveCheckoutHold?: (
    _metadata: Record<string, string>
  ) => Promise<Record<string, string> | void>;
  /** URL Stripe redirects to after payment. Defaults to /dashboard for backwards compatibility. */
  returnUrl?: string;
}) {
  const appearance = {
    theme: "stripe",
  } as Appearance;

  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null);
  const [isZeroAmountBooking, setIsZeroAmountBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Stable across the PI-fetch skeleton → Elements skeleton remount so progressive
  // status copy does not restart when clientSecret arrives on slow connections.
  const [loadingStartedAt, setLoadingStartedAt] = useState(() => Date.now());
  const paymentIntentRequestIdRef = useRef(0);

  const metadataKey = useMemo(() => {
    if (!metadata) return "null";

    return JSON.stringify(
      Object.fromEntries(
        Object.entries(metadata).sort(([left], [right]) => left.localeCompare(right))
      )
    );
  }, [metadata]);

  const stableMetadata = useMemo(
    () => (metadataKey === "null" ? undefined : (JSON.parse(metadataKey) as Record<string, string>)),
    [metadataKey]
  );

  const buildReturnUrl = (bookingIds?: number[]) => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SERVER_URL || "";
    const baseReturn = returnUrl ?? "/dashboard";
    const url = new URL(
      baseReturn.startsWith("http")
        ? baseReturn
        : `${origin}${baseReturn.startsWith("/") ? baseReturn : `/${baseReturn}`}`
    );
    if (bookingIds?.length) {
      url.searchParams.set("bookingIds", bookingIds.join(","));
    }
    return url.toString();
  };

  useEffect(() => {
    const controller = new AbortController()

    const createCheckoutSession = async () => {
      const requestId = ++paymentIntentRequestIdRef.current;
      try {
        // Leading abort-aware delay: if a prop change (e.g. rapid quantity clicks) triggers
        // React cleanup before this resolves, controller.abort() fires, rejects this promise,
        // and onReserveCheckoutHold is never called for the stale render.
        // This prevents concurrent hold upserts from exhausting the DB connection pool.
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, 100);
          controller.signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        });

        if (controller.signal.aborted) return;
        setIsLoading(true);
        setLoadingStartedAt(Date.now());
        setError(null);
        setClientSecret(null);
        setStripeAccountId(null);
        setIsZeroAmountBooking(false);

        console.log("Creating payment intent with price:", price);

        const url = createPaymentIntentUrl ?? "/api/stripe/create-payment-intent";
        let requestMetadata = stableMetadata ?? {};
        if (onReserveCheckoutHold) {
          const reserved = await onReserveCheckoutHold(requestMetadata);
          if (controller.signal.aborted || paymentIntentRequestIdRef.current !== requestId) {
            return;
          }
          if (reserved) {
            requestMetadata = { ...requestMetadata, ...reserved };
          }
        }
        // Cleanup aborts this effect, but must not abort the POST itself.
        // Cancelling mid-body makes the server fail request.json() and answer
        // 400 Invalid JSON body. Ignore the result below if we already moved on.
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            price,
            metadata: requestMetadata,
          }),
        });

        if (controller.signal.aborted || paymentIntentRequestIdRef.current !== requestId) {
          return;
        }

        if (!response.ok) {
          const errorText = await response.text();
          console.error("Payment intent creation failed:", {
            status: response.status,
            statusText: response.statusText,
            body: errorText,
          });

          let serverMessage: string | null = null;
          try {
            const parsed = JSON.parse(errorText) as { error?: unknown };
            if (typeof parsed.error === "string" && parsed.error.trim()) {
              serverMessage = parsed.error.trim();
            }
          } catch {
            // body was not JSON
          }

          let errorMessage = "Failed to initialize payment";

          if (response.status === 401) {
            errorMessage = "You must be logged in to make a payment";
          } else if (response.status === 400) {
            errorMessage = serverMessage || "Invalid payment request";
          } else if (response.status >= 500) {
            errorMessage = serverMessage || "Server error - please try again later";
          } else if (serverMessage) {
            errorMessage = serverMessage;
          }

          if (!controller.signal.aborted && paymentIntentRequestIdRef.current === requestId) {
            setError(errorMessage);
          }
          return;
        }

        const data = (await response.json()) as PaymentIntentBootstrapResponse;

        if (controller.signal.aborted || paymentIntentRequestIdRef.current !== requestId) {
          return;
        }

        if (data.zeroAmount) {
          setClientSecret(null);
          setStripeAccountId(null);
          setIsZeroAmountBooking(true);
          return;
        }

        if (!data.clientSecret) {
          console.error("No client secret received from payment intent");
          setError("Failed to initialize payment - missing client secret");
          return;
        }

        console.log("Payment intent created successfully");
        setIsZeroAmountBooking(false);
        setClientSecret(data.clientSecret);
        setStripeAccountId(
          typeof data.stripeAccountId === "string" && data.stripeAccountId.trim()
            ? data.stripeAccountId.trim()
            : null
        );
      } catch (err) {
        // If we're leaving/unmounting, don't surface/retain errors.
        if (controller.signal.aborted) return
        if (err instanceof DOMException && err.name === "AbortError") return

        console.error("Error creating payment intent:", err);
        if (paymentIntentRequestIdRef.current === requestId) {
          setError("Network error - please check your connection and try again");
        }
      } finally {
        // Avoid `return` in `finally` (no-unsafe-finally). Just gate the side effect.
        if (!controller.signal.aborted && paymentIntentRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    };

    createCheckoutSession();

    return () => {
      controller.abort()
    }
  }, [price, metadataKey, createPaymentIntentUrl, onReserveCheckoutHold]);

  if (error) {
    return (
      <div className="p-4 border border-red-200 rounded-md bg-red-50">
        <p className="text-red-800">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 text-sm text-red-600 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (isLoading || !clientSecret) {
    if (isZeroAmountBooking) {
      return (
        <div className="flex flex-col gap-4">
          {priceComponent}
          <Button
            type="button"
            data-testid="complete-free-booking"
            onClick={async () => {
              try {
                setIsLoading(true);
                setError(null);
                const url = createPaymentIntentUrl ?? "/api/stripe/create-payment-intent";
                const response = await fetch(url, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  credentials: "include",
                  body: JSON.stringify({
                    price,
                    metadata: stableMetadata,
                    confirmOnly: true,
                  }),
                });

                const data = (await response.json().catch(() => ({}))) as PaymentIntentBootstrapResponse & {
                  error?: string;
                };

                if (!response.ok) {
                  throw new Error(data.error || "Failed to complete booking");
                }

                onPaymentRedirectStart?.();
                window.location.assign(buildReturnUrl(data.bookingIds));
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed to complete booking");
              } finally {
                setIsLoading(false);
              }
            }}
            disabled={isLoading}
            className="ml-auto"
          >
            {isLoading ? "Completing..." : "Complete booking"}
          </Button>
        </div>
      );
    }

    return (
      <div>
        {priceComponent}
        <CardSkeleton startedAt={loadingStartedAt} />
      </div>
    );
  }

  const stripe = getStripePromise(stripeAccountId);
  // E2E/test mock secret (from create-payment-intent when ENABLE_TEST_WEBHOOKS or placeholder account).
  // Don't pass to Elements or Stripe.js will throw loading the invalid PI.
  const isTestClientSecret =
    typeof clientSecret === "string" &&
    /^pi_test_.*_secret_test$/.test(clientSecret);
  if (!stripe || isTestClientSecret) {
    // If Stripe isn't configured, or we have a test mock PI, render price breakdown only (no card form).
    return (
      <div>
        {priceComponent}
        <div className="text-sm text-muted-foreground" data-testid="stripe-not-configured">
          {isTestClientSecret
            ? "Payment form not available in test mode."
            : "Payments are not available in this environment."}
        </div>
      </div>
    );
  }

  return (
    <Elements
      key={`${stripeAccountId ?? "platform"}:${clientSecret}`}
      stripe={stripe}
      options={{ appearance, clientSecret, loader: "always" }}
    >
      <PaymentForm
        priceComponent={priceComponent}
        price={price}
        onPaymentRedirectStart={onPaymentRedirectStart}
        returnUrl={returnUrl}
        loadingStartedAt={loadingStartedAt}
      />
    </Elements>
  );
}

