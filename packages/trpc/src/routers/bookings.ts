import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { TRPCRouterRecord } from "@trpc/server";
import type Stripe from "stripe";
import {
  protectedProcedure,
  requireBookingCollections,
  requireCollections,
} from "../trpc";
import {
  findByIdSafe,
  findSafe,
  createSafe,
  updateSafe,
  hasCollection,
} from "../utils/collections";
import {
  getTenantSlug,
  resolveTenantId,
  resolveTenantIdFromTimeslotId,
  assertTimeslotBelongsToTenant,
  getDocTenantId,
  populateTimeslotEventType,
  createPayloadLocalReqFromTrpc,
  deriveTenantIdFromTimeslot,
} from "../utils/tenant";

import {
  Booking,
  EventType,
  Timeslot,
  TimeslotScheduleState,
  Subscription,
} from "@repo/shared-types";
import { checkRole, stripe } from "@repo/shared-utils";
import { maxBookableQuantity } from "@repo/shared-utils/booking-capacity";
import {
  getMaxSubscriptionQuantityPerTimeslot,
  hasReachedSubscriptionLimit,
  getRemainingSessionsInPeriod,
  canUseSubscriptionForBooking,
  filterValidClassPassesForTimeslot,
  classPassesForPaymentTab,
  attachProductAllowLists,
  relationId,
  creditsRemainingForEventType,
  maxBookingsPerTimeslotForEventType,
  withMaxBookingsPerTimeslotOverride,
  filterValidEnrollmentsForTimeslot,
  type EventTypeOverrideRow,
  courseEnrollmentBookingFields,
  type TimeslotLike,
  type ClassPassLike,
  type CourseEnrollmentLike,
} from "@repo/shared-services";
import {
  upsertCheckoutHold as upsertCheckoutHoldService,
  adjustCheckoutHoldQuantity as adjustCheckoutHoldQuantityService,
  releaseCheckoutHold as releaseCheckoutHoldService,
  extendCheckoutHold as extendCheckoutHoldService,
  getActiveCheckoutHold as getActiveCheckoutHoldService,
  CHECKOUT_HOLD_COLLECTION_SLUG,
  previewCancelRefundForBooking,
  adjustClassPassForEventType,
  applyCustomerRefundPolicyContext,
} from "@repo/bookings-payments";

export const bookingsRouter = {
  /**
   * Schedule booking shortcut — called by the "Book" CTA for every timeslot.
   * The server decides whether to book immediately or send the viewer to the booking page:
   *
   * 1. Child timeslot → redirect /bookings/children/[id]
   * 2. Already has a confirmed booking → no-op (stay on schedule)
   * 3. No payment methods on the lesson → book immediately (free/unlimited)
   * 4. Active subscription covering this lesson, within session limit → book immediately
   * 5. Valid class pass covering this lesson (active, credits > 0, not expired) → book immediately, decrement 1 credit
   * 6. Valid course enrollment covering this lesson (active, in access window) → book immediately
   * 7. Subscription limit reached / no entitlement → redirect to /bookings/[id] for payment
   */
  bookSingleSlotTimeslotOrRedirect: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings", "eventTypes"))
    .use(requireCollections("subscriptions"))
    .use(requireBookingCollections("classPasses"))
    .input(z.object({ timeslotId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { timeslotId } = input;

      // Load timeslot with overrideAccess first: production hosts (custom domains, proxies) often
      // omit tenant cookies / Host-derived slug, so tenantScopedPublicReadStrict would deny reads
      // when overrideAccess is false. This procedure is authenticated and user-scoped; we derive
      // tenant from the document and assert against host tenant when both exist.
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        timeslotId,
        {
          depth: 2,
          overrideAccess: true,
          user: ctx.user,
        },
      );
      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${timeslotId} not found`,
        });
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = deriveTenantIdFromTimeslot(timeslot);
      }

      const payloadReq = createPayloadLocalReqFromTrpc({
        payload: ctx.payload,
        user: ctx.user,
        headers: ctx.headers,
        tenantId,
      });

      if (tenantId)
        assertTimeslotBelongsToTenant(timeslot, tenantId, timeslotId);

      const eventTypeId =
        typeof timeslot.eventType === "object" && timeslot.eventType !== null
          ? (timeslot.eventType as any).id
          : (timeslot.eventType as any);
      const eventType =
        typeof timeslot.eventType === "object" && timeslot.eventType !== null
          ? (timeslot.eventType as any)
          : eventTypeId != null
            ? await findByIdSafe<EventType>(
                ctx.payload,
                ctx.bookingsSlugs.eventTypes,
                eventTypeId,
                {
                  depth: 2,
                  overrideAccess: true,
                  user: ctx.user,
                  req: payloadReq,
                },
              )
            : null;

      if (eventType && typeof eventType === "object") {
        await attachProductAllowLists(ctx.payload, eventType, {
          tenantId,
        });
      }

      // Child timeslots are handled on the children booking page.
      if ((eventType as any)?.type === "child") {
        return { redirectUrl: `/bookings/children/${timeslotId}` };
      }

      const paymentMethods = (eventType as any)?.paymentMethods as
        | {
            allowedDropIn?: any;
            allowedPlans?: any[];
            allowedClassPasses?: any[];
            allowedCourses?: any[];
          }
        | undefined;
      const hasPaymentMethods = Boolean(
        paymentMethods?.allowedDropIn ||
        (paymentMethods?.allowedPlans?.length ?? 0) > 0 ||
        (paymentMethods?.allowedClassPasses?.length ?? 0) > 0 ||
        (paymentMethods?.allowedCourses?.length ?? 0) > 0,
      );

      const timeslotTenantId =
        typeof timeslot.tenant === "object" && timeslot.tenant !== null
          ? (timeslot.tenant as { id: number }).id
          : typeof timeslot.tenant === "number"
            ? timeslot.tenant
            : null;

      // Helper: create one confirmed booking and return the result.
      const bookOneSlot = async (extra: Record<string, unknown> = {}) =>
        createSafe<Booking>(
          ctx.payload,
          "bookings",
          {
            timeslot: Number(timeslotId),
            user: Number(ctx.user.id),
            status: "confirmed",
            ...(timeslotTenantId != null ? { tenant: timeslotTenantId } : {}),
            ...extra,
          } as unknown as Record<string, unknown>,
          { overrideAccess: true },
        );

      // 2. Already booked → no-op (stay on schedule).
      const existingConfirmed = await findSafe<Booking>(
        ctx.payload,
        "bookings",
        {
          where: {
            and: [
              { timeslot: { equals: timeslotId } },
              {
                user: {
                  equals:
                    typeof ctx.user.id === "string"
                      ? parseInt(ctx.user.id, 10)
                      : ctx.user.id,
                },
              },
              { status: { equals: "confirmed" } },
            ],
          },
          depth: 0,
          limit: 1,
          overrideAccess: true,
          user: ctx.user,
          req: payloadReq,
        },
      );
      if (existingConfirmed.docs.length > 0) {
        return { redirectUrl: null };
      }

      // 3. No payment methods → free lesson, book immediately.
      if (!hasPaymentMethods) {
        await bookOneSlot();
        return { redirectUrl: null };
      }

      // 4. Active subscription for this timeslot, within session limit → book immediately.
      const allowedPlanIds =
        (paymentMethods as any)?.allowedPlans?.map((p: any) =>
          typeof p === "object" && p != null ? p.id : p,
        ) ?? [];

      if (Array.isArray(allowedPlanIds) && allowedPlanIds.length > 0) {
        const subs = await findSafe<Subscription>(
          ctx.payload,
          "subscriptions",
          {
            where: {
              and: [
                { user: { equals: ctx.user.id } },
                { plan: { in: allowedPlanIds } },
              ],
            },
            depth: 2,
            limit: 25,
            overrideAccess: true,
            user: ctx.user,
            req: payloadReq,
          },
        );

        const timeslotStart = new Date(timeslot.startTime);
        const usableSub = subs.docs.find((s: any) =>
          canUseSubscriptionForBooking(s?.status),
        );

        if (usableSub) {
          const limitReached = await hasReachedSubscriptionLimit(
            usableSub as any,
            ctx.payload,
            timeslotStart,
            relationId(eventType),
          );
          if (limitReached) {
            // Subscription exhausted — send to booking page to pay another way.
            return { redirectUrl: `/bookings/${timeslotId}` };
          }
          await bookOneSlot({
            paymentMethodUsed: "subscription",
            subscriptionIdUsed: Number((usableSub as any).id),
          });
          return { redirectUrl: null };
        }
      }

      // 5. Valid class pass for this timeslot → book immediately, decrement 1 credit.
      const allowedClassPassTypeIds: number[] = (
        (paymentMethods as any)?.allowedClassPasses ?? []
      )
        .map((cp: any) => (typeof cp === "object" && cp != null ? cp.id : cp))
        .filter((id: unknown): id is number => typeof id === "number");

      if (allowedClassPassTypeIds.length > 0 && timeslotTenantId != null) {
        const now = new Date().toISOString();
        const passResult = await findSafe(
          ctx.payload,
          ctx.bookingsSlugs.classPasses,
          {
            where: {
              and: [
                { user: { equals: ctx.user.id } },
                { tenant: { equals: timeslotTenantId } },
                { type: { in: allowedClassPassTypeIds } },
                { status: { equals: "active" } },
                { expirationDate: { greater_than: now } },
              ],
            },
            limit: 50,
            depth: 1,
            sort: "expirationDate",
            overrideAccess: true,
          },
        );

        const usablePass = (
          filterValidClassPassesForTimeslot(
            timeslot as unknown as TimeslotLike,
            passResult.docs as ClassPassLike[],
            new Date(),
            1,
          ) as any[]
        )[0];

        if (usablePass != null) {
          const passId = (usablePass as any).id as number;

          await bookOneSlot({
            paymentMethodUsed: "class_pass",
            classPassIdUsed: passId,
          });

          // Decrement the bucket for this event type.
          // Note: createDecrementClassPassHook cannot see the transaction that
          // createBookingTransactionOnCreate just created (same-request DB visibility),
          // so the decrement must happen explicitly here. The transaction itself is
          // created solely by the createBookingTransactionOnCreate afterChange hook —
          // do NOT add a manual payload.create for transactions here.
          const adjusted = await adjustClassPassForEventType({
            payload: ctx.payload,
            passId,
            eventTypeId: relationId(eventType),
            delta: -1,
          });
          if (!adjusted.ok) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: adjusted.error,
            });
          }

          return { redirectUrl: null };
        }
      }

      // 6. Valid course enrollment for this timeslot → book immediately (no credits to decrement).
      // The course owns entitlement through its allowed event types.
      if (
        timeslotTenantId != null &&
        hasCollection(ctx.payload, ctx.bookingsSlugs.courseEnrollments)
      ) {
        const slotStartIso =
          typeof timeslot.startTime === "string"
            ? timeslot.startTime
            : new Date(
                timeslot.startTime as string | number | Date,
              ).toISOString();
        const enrollmentResult = await findSafe(
          ctx.payload,
          ctx.bookingsSlugs.courseEnrollments,
          {
            where: {
              and: [
                { user: { equals: ctx.user.id } },
                { tenant: { equals: timeslotTenantId } },
                { status: { equals: "active" } },
                { accessStartsAt: { less_than_equal: slotStartIso } },
                { accessEndsAt: { greater_than_equal: slotStartIso } },
              ],
            },
            limit: 10,
            depth: 2,
            sort: "accessEndsAt",
            overrideAccess: true,
          },
        );

        const lessonForFilter = {
          ...timeslot,
          eventType: eventType ?? timeslot.eventType,
        };

        const usableEnrollment = filterValidEnrollmentsForTimeslot(
          lessonForFilter as Parameters<
            typeof filterValidEnrollmentsForTimeslot
          >[0],
          enrollmentResult.docs as CourseEnrollmentLike[],
        )[0];

        if (usableEnrollment?.id != null) {
          await bookOneSlot(
            courseEnrollmentBookingFields(Number(usableEnrollment.id)),
          );
          return { redirectUrl: null };
        }
      }

      // 7. No entitlement — redirect to booking page for payment.
      return { redirectUrl: `/bookings/${timeslotId}` };
    }),
  checkIn: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .input(z.object({ timeslotId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { timeslotId } = input;
      const tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));

      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        timeslotId,
        {
          depth: 3,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${timeslotId} not found`,
        });
      }
      if (tenantId)
        assertTimeslotBelongsToTenant(timeslot, tenantId, timeslotId);

      const timeslotTenantId = deriveTenantIdFromTimeslot(timeslot);

      // Business Logic: Handle children's timeslots differently
      if (timeslot.eventType.type === "child") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "REDIRECT_TO_CHILDREN_BOOKING",
          cause: { redirectUrl: `/bookings/children/${timeslotId}` },
        });
      }

      // Try to create/update booking - this will use existing access controls
      // which handle membership validation, subscription limits, etc.
      try {
        const existingBooking = await findSafe<Booking>(
          ctx.payload,
          "bookings",
          {
            where: {
              timeslot: { equals: timeslotId },
              user: { equals: ctx.user.id },
              ...(timeslotTenantId != null
                ? { tenant: { equals: timeslotTenantId } }
                : {}),
            },
            depth: 2,
            limit: 1,
            overrideAccess: true,
          },
        );

        if (existingBooking.docs.length === 0) {
          // Create new booking (coerce IDs to number for Payload relationship fields)
          return await createSafe(
            ctx.payload,
            "bookings",
            {
              timeslot: Number(timeslotId),
              user: Number(ctx.user.id),
              status: "confirmed",
            },
            {
              overrideAccess: true,
              user: ctx.user,
            },
          );
        } else {
          // Update existing booking
          return await updateSafe(
            ctx.payload,
            "bookings",
            existingBooking.docs[0]?.id as number,
            {
              status: "confirmed",
            },
            {
              overrideAccess: true,
              user: ctx.user,
            },
          );
        }
      } catch (error: any) {
        // If booking creation/update fails due to membership/payment issues
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "REDIRECT_TO_BOOKING_PAYMENT",
          cause: {
            redirectUrl: `/bookings/${timeslotId}`,
            originalError: error.message,
          },
        });
      }
    }),
  kioskCreateOrConfirmBooking: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections("bookings", "users"))
    .input(z.object({ timeslotId: z.number(), userId: z.number() }))
    .mutation(async ({ ctx, input }): Promise<Booking> => {
      // Kiosk is an admin-only flow: an admin checks a user into a timeslot.
      if (!checkRole(["admin"], ctx.user as any)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not authorized" });
      }

      const selectedUser = await findByIdSafe<any>(
        ctx.payload,
        "users",
        input.userId,
        {
          depth: 2,
          overrideAccess: true,
        },
      );

      if (!selectedUser) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `User with id ${input.userId} not found`,
        });
      }

      const kioskTimeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        { depth: 0, overrideAccess: true },
      );
      const kioskTenantId = kioskTimeslot
        ? deriveTenantIdFromTimeslot(kioskTimeslot)
        : null;

      // Look up an existing booking using the admin context (read access).
      const existingBooking = await findSafe<Booking>(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.timeslotId },
          user: { equals: input.userId },
          ...(kioskTenantId != null
            ? { tenant: { equals: kioskTenantId } }
            : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      // Create/update using the selected user context so existing access controls run
      // as if that user is making the booking (membership checks, child-parent logic, etc.).
      if (existingBooking.docs.length > 0) {
        const updated = await updateSafe(
          ctx.payload,
          "bookings",
          existingBooking.docs[0]?.id as number,
          {
            status: "confirmed",
          },
          {
            overrideAccess: true,
            user: selectedUser,
          },
        );
        return updated as Booking;
      }

      const created = await createSafe<Booking>(
        ctx.payload,
        "bookings",
        {
          timeslot: Number(input.timeslotId),
          user: Number(input.userId),
          status: "confirmed",
        },
        {
          overrideAccess: true,
          user: selectedUser,
        },
      );

      return created as Booking;
    }),
  createBooking: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .use(requireCollections("subscriptions", "users"))
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));

      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.id,
        {
          depth: 3,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${input.id} not found`,
        });
      }
      if (tenantId) assertTimeslotBelongsToTenant(timeslot, tenantId, input.id);

      const booking = await createSafe<Booking>(
        ctx.payload,
        "bookings",
        {
          timeslot: Number(input.id),
          user: Number(ctx.user.id),
          status: "confirmed",
        },
        {
          overrideAccess: true,
          user: ctx.user,
        },
      );

      return booking;
    }),
  createBookings: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .use(requireCollections("subscriptions"))
    .input(
      z.object({
        timeslotId: z.number(),
        quantity: z.number().min(1),
        status: z.enum(["confirmed", "pending"]).optional(),
        /** When provided, bookings are created as confirmed using this subscription (no payment). */
        subscriptionId: z.number().optional(),
        /** When provided with subscriptionId, these pending booking IDs are confirmed (updated) instead of creating new ones. */
        pendingBookingIds: z.array(z.number()).optional(),
        /** When provided, bookings are created as confirmed using this class pass (no payment). */
        classPassId: z.number().optional(),
        /** When provided, bookings are created as confirmed using this course enrollment (no payment). */
        courseEnrollmentId: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<Booking[]> => {
      const {
        timeslotId,
        quantity,
        status: statusInput,
        subscriptionId,
        pendingBookingIds,
        classPassId,
        courseEnrollmentId,
      } = input;
      const status =
        subscriptionId != null ||
        classPassId != null ||
        courseEnrollmentId != null
          ? "confirmed"
          : (statusInput ?? "confirmed");
      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = await resolveTenantIdFromTimeslotId(
          ctx.payload,
          timeslotId,
          ctx.bookingsSlugs.timeslots,
        );
      }

      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        timeslotId,
        {
          depth: 0,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${timeslotId} not found`,
        });
      }
      if (tenantId)
        assertTimeslotBelongsToTenant(timeslot, tenantId, timeslotId);

      const timeslotTenantId = deriveTenantIdFromTimeslot(timeslot);

      const viewerIdRaw: unknown = (ctx.user as { id?: unknown })?.id;
      const parsedViewerId =
        typeof viewerIdRaw === "string" ? parseInt(viewerIdRaw, 10) : viewerIdRaw;
      const viewerUserId =
        typeof parsedViewerId === "number" && Number.isFinite(parsedViewerId)
          ? parsedViewerId
          : null;

      // Business eligibility for booking creation (including "pending" bookings for checkout).
      // UI may mark the timeslot as closed after startTime, but we still allow users to
      // create bookings until endTime so late arrivals can complete booking via link.
      const now = new Date();
      const end = new Date(timeslot.endTime);
      const endMs = end.getTime();
      const lockOutTime =
        typeof (timeslot as any).lockOutTime === "number"
          ? (timeslot as any).lockOutTime
          : 0;

      const creationClosed =
        Number.isFinite(endMs) &&
        (now.getTime() >= endMs ||
          (lockOutTime > 0 && now.getTime() >= endMs - lockOutTime * 60_000));

      if (creationClosed) {
        // Late-completion bypass:
        // If the user already has a pending/waiting booking for this timeslot,
        // allow them to complete their booking even if the timeslot endTime has passed.
        const hasPendingOrWaiting = viewerUserId != null
          ? (
              await ctx.payload.find({
                collection: ctx.bookingsSlugs.bookings as any,
                where: {
                  and: [
                    { timeslot: { equals: timeslotId } },
                    { user: { equals: viewerUserId } },
                    { status: { in: ["pending", "waiting"] } },
                    ...(timeslotTenantId != null
                      ? [{ tenant: { equals: timeslotTenantId } }]
                      : []),
                  ],
                },
                depth: 0,
                limit: 1,
                overrideAccess: true,
              })
            ).totalDocs > 0
          : false;

        if (!hasPendingOrWaiting) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Timeslot is closed",
          });
        }
      }

      // Only load a fully populated eventType if we need its payment method config.
      if (
        (subscriptionId != null || classPassId != null) &&
        hasCollection(ctx.payload, ctx.bookingsSlugs.eventTypes)
      ) {
        const co = timeslot.eventType as any;
        const coId = typeof co === "object" && co != null ? co.id : co;
        const needsFetch =
          typeof co !== "object" ||
          co == null ||
          (typeof co === "object" &&
            co != null &&
            (co as any).paymentMethods === undefined);

        if (coId != null && needsFetch) {
          const populated = await findByIdSafe<EventType>(
            ctx.payload,
            ctx.bookingsSlugs.eventTypes,
            coId,
            {
              depth: 2,
              overrideAccess: Boolean(tenantId),
              user: ctx.user,
            },
          );
          if (populated) {
            (timeslot as any).eventType = populated as any;
          }
        }
      }

      if (timeslot.eventType && typeof timeslot.eventType === "object") {
        await attachProductAllowLists(
          ctx.payload,
          timeslot.eventType as {
            id?: unknown;
            paymentMethods?: Record<string, unknown> | null;
          },
          { tenantId: timeslotTenantId },
        );
      }

      // Validate quantity against remaining capacity.
      // Global remaining already subtracts the viewer's checkout hold. Add that
      // hold back so the owner can book the places they are holding.
      let ownHoldQuantity = 0;
      if (
        viewerUserId != null &&
        hasCollection(ctx.payload, CHECKOUT_HOLD_COLLECTION_SLUG)
      ) {
        const activeHold = await getActiveCheckoutHoldService(ctx.payload, {
          timeslotId,
          userId: viewerUserId,
        });
        ownHoldQuantity = activeHold?.quantity ?? 0;
      }
      const maxQuantity = maxBookableQuantity(
        timeslot.remainingCapacity,
        ownHoldQuantity,
      );
      if (quantity > maxQuantity) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot book more than ${maxQuantity} slot${maxQuantity !== 1 ? "s" : ""}. Only ${maxQuantity} available.`,
        });
      }

      if (quantity < 1) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Quantity must be at least 1",
        });
      }

      let paymentMethodUsed:
        | "subscription"
        | "class_pass"
        | "course_enrollment"
        | undefined;
      let subscriptionIdUsed: number | undefined;

      if (subscriptionId != null) {
        if (status !== "confirmed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Booking with subscription must be confirmed.",
          });
        }
        const allowedPlanIds =
          (timeslot.eventType as EventType)?.paymentMethods?.allowedPlans?.map(
            (p: { id?: number }) =>
              typeof p === "object" && p != null ? p.id : p,
          ) ?? [];
        if (!allowedPlanIds?.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This timeslot does not allow membership booking.",
          });
        }
        const subResult = await findSafe<Subscription>(
          ctx.payload,
          "subscriptions",
          {
            where: {
              id: { equals: subscriptionId },
              user: { equals: ctx.user.id },
              plan: { in: allowedPlanIds },
              ...(timeslotTenantId != null
                ? { tenant: { equals: timeslotTenantId } }
                : {}),
            },
            limit: 1,
            depth: 2,
            overrideAccess: true,
          },
        );
        const subscription = subResult.docs[0];
        if (!subscription) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid or unauthorized subscription for this timeslot.",
          });
        }
        if (!canUseSubscriptionForBooking(subscription.status)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Your membership payment is past due. Please update payment in the customer portal.",
          });
        }
        const limitReached = await hasReachedSubscriptionLimit(
          subscription,
          ctx.payload,
          new Date(timeslot.startTime),
          relationId(timeslot.eventType),
        );
        if (limitReached) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "You have reached your membership session limit for this period.",
          });
        }
        const remaining = await getRemainingSessionsInPeriod(
          subscription,
          ctx.payload,
          new Date(timeslot.startTime),
          relationId(timeslot.eventType),
        );
        if (remaining != null && remaining < quantity) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `You have ${remaining} session${remaining === 1 ? "" : "s"} left this period. Reduce quantity or use another payment method.`,
          });
        }
        paymentMethodUsed = "subscription";
        subscriptionIdUsed = subscriptionId;
      }

      let classPassIdUsed: number | undefined;
      if (classPassId != null) {
        if (status !== "confirmed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Booking with class pass must be confirmed.",
          });
        }
        if (!hasCollection(ctx.payload, ctx.bookingsSlugs.classPasses)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Class passes are not available in this application.",
          });
        }
        const eventTypeWithPasses = timeslot.eventType as EventType & {
          paymentMethods?: { allowedClassPasses?: (number | { id: number })[] };
        };
        const allowedTypeIds =
          eventTypeWithPasses?.paymentMethods?.allowedClassPasses?.map(
            (p: { id?: number } | number) =>
              typeof p === "object" && p != null && "id" in p ? p.id : p,
          ) ?? [];
        if (allowedTypeIds.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This timeslot does not allow class pass booking.",
          });
        }
        if (timeslotTenantId == null) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Timeslot has no tenant.",
          });
        }
        const passResult = await findSafe(
          ctx.payload,
          ctx.bookingsSlugs.classPasses,
          {
            where: {
              id: { equals: classPassId },
              user: { equals: ctx.user.id },
              tenant: { equals: timeslotTenantId },
              type: { in: allowedTypeIds },
            status: { equals: "active" },
            expirationDate: { greater_than: new Date().toISOString() },
            },
            limit: 1,
            depth: 2,
            overrideAccess: true,
          },
        );
        const passDoc = passResult.docs[0] as
          | {
              id: number;
              quantity: number;
              type?:
                | number
                | { id: number; maxBookingsPerTimeslot?: number | null };
            }
          | undefined;
        if (!passDoc) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid or unauthorized class pass for this timeslot.",
          });
        }
        const passTypeId =
          typeof passDoc.type === "object" && passDoc.type != null
            ? (passDoc.type as { id: number }).id
            : passDoc.type;
        let passType: {
          maxBookingsPerTimeslot?: number | null;
          eventTypeOverrides?: EventTypeOverrideRow[] | null;
        } | null = null;
        if (
          passTypeId != null &&
          hasCollection(ctx.payload, ctx.bookingsSlugs.classPassTypes)
        ) {
          const typeDoc = await findByIdSafe(
            ctx.payload,
            ctx.bookingsSlugs.classPassTypes,
            passTypeId,
            { depth: 0, overrideAccess: true },
          );
          passType = typeDoc as {
            maxBookingsPerTimeslot?: number | null;
            eventTypeOverrides?: EventTypeOverrideRow[] | null;
          } | null;
        }

        const creditsForEventType = creditsRemainingForEventType(
          passDoc,
          relationId(timeslot.eventType),
        );
        if (creditsForEventType < quantity) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Not enough credits on this pass. You have ${creditsForEventType}; need ${quantity}.`,
          });
        }

        // Secondary check (per-viewer) for class-pass multi-booking limits:
        // existing confirmed bookings + requested quantity must not exceed the per-timeslot max.
        //
        // Important: when both checks would fail, surface "not enough credits" first
        // (expected by `class-pass-booking-ui.int.spec.ts`).
        const existingConfirmedResult = await findSafe<Booking>(
          ctx.payload,
          "bookings",
          {
            where: {
              and: [
                { timeslot: { equals: timeslotId } },
                { user: { equals: ctx.user.id } },
                { status: { equals: "confirmed" } },
                ...(timeslotTenantId != null
                  ? [{ tenant: { equals: timeslotTenantId } }]
                  : []),
              ],
            },
            depth: 0,
            limit: 0,
            overrideAccess: true,
          },
        );
        const existingConfirmedCount = existingConfirmedResult.totalDocs ?? 0;

        const configuredMax = maxBookingsPerTimeslotForEventType(
          passType?.eventTypeOverrides,
          relationId(timeslot.eventType),
          passType?.maxBookingsPerTimeslot ?? null,
        );
        const maxPerTimeslot =
          configuredMax == null ? Infinity : Math.max(1, Number(configuredMax));

        const remainingAllowed =
          maxPerTimeslot === Infinity
            ? Infinity
            : Math.max(0, maxPerTimeslot - existingConfirmedCount);

        if (remainingAllowed !== Infinity && quantity > remainingAllowed) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              remainingAllowed === 0
                ? "This class pass has reached its per-timeslot booking limit. Reduce quantity or use a different pass."
                : `This class pass allows at most ${maxPerTimeslot} bookings per timeslot. You can add ${remainingAllowed} more.`,
          });
        }
        paymentMethodUsed = "class_pass";
        classPassIdUsed = classPassId;
      }

      let courseEnrollmentIdUsed: number | undefined;
      if (courseEnrollmentId != null) {
        if (status !== "confirmed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Booking with course enrollment must be confirmed.",
          });
        }
        if (!hasCollection(ctx.payload, ctx.bookingsSlugs.courseEnrollments)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Course enrollments are not available in this application.",
          });
        }
        if (timeslotTenantId == null) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Timeslot has no tenant.",
          });
        }

        // Ensure event type is populated for the course entitlement check.
        if (
          (typeof timeslot.eventType !== "object" ||
            timeslot.eventType == null) &&
          hasCollection(ctx.payload, ctx.bookingsSlugs.eventTypes)
        ) {
          const coId =
            typeof timeslot.eventType === "number" ? timeslot.eventType : null;
          if (coId != null) {
            const populated = await findByIdSafe<EventType>(
              ctx.payload,
              ctx.bookingsSlugs.eventTypes,
              coId,
              { depth: 1, overrideAccess: true },
            );
            if (populated) (timeslot as any).eventType = populated;
          }
        }

        const enrollmentResult = await findSafe(
          ctx.payload,
          ctx.bookingsSlugs.courseEnrollments,
          {
            where: {
              and: [
                { id: { equals: courseEnrollmentId } },
                { user: { equals: ctx.user.id } },
                { tenant: { equals: timeslotTenantId } },
                { status: { equals: "active" } },
              ],
            },
            limit: 1,
            depth: 2,
            overrideAccess: true,
          },
        );
        const usableEnrollment = filterValidEnrollmentsForTimeslot(
          timeslot as Parameters<typeof filterValidEnrollmentsForTimeslot>[0],
          enrollmentResult.docs as CourseEnrollmentLike[],
        )[0];
        if (!usableEnrollment) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Invalid or unauthorized course enrollment for this timeslot.",
          });
        }
        paymentMethodUsed = "course_enrollment";
        courseEnrollmentIdUsed = courseEnrollmentId;
      }

      // When booking via subscription (status confirmed), enforce allowMultipleBookingsPerTimeslot
      if (status === "confirmed") {
        const maxSubQty = await getMaxSubscriptionQuantityPerTimeslot(
          Number(ctx.user.id),
          timeslot,
          ctx.payload,
        );
        if (maxSubQty != null && quantity > maxSubQty) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              maxSubQty === 0
                ? "You already have the maximum bookings for this timeslot with your membership."
                : `Your membership allows ${maxSubQty} more slot${maxSubQty !== 1 ? "s" : ""} for this timeslot. Reduce quantity or use a different payment method.`,
          });
        }
      }

      const decrementClassPassCredits = async (count: number) => {
        if (classPassIdUsed == null || count <= 0) return;
        const adjusted = await adjustClassPassForEventType({
          payload: ctx.payload,
          passId: classPassIdUsed,
          eventTypeId: relationId(timeslot.eventType),
          delta: -count,
        });
        if (!adjusted.ok) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: adjusted.error,
          });
        }
      };

      // When subscriptionId or classPassId + pendingBookingIds are provided, confirm those pending bookings instead of creating new ones
      const confirmedBookings: Booking[] = [];
      const postBookingEmailBatchSize = quantity;
      let postBookingEmailBatchIndex = 0;
      const confirmPendingWithClassPass =
        classPassId != null &&
        pendingBookingIds != null &&
        pendingBookingIds.length > 0 &&
        paymentMethodUsed === "class_pass" &&
        classPassIdUsed != null;

      if (
        subscriptionId != null &&
        pendingBookingIds != null &&
        pendingBookingIds.length > 0 &&
        paymentMethodUsed === "subscription" &&
        subscriptionIdUsed != null
      ) {
        if (pendingBookingIds.length > quantity) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "pendingBookingIds count cannot exceed quantity.",
          });
        }
        const pendingResult = await findSafe<Booking>(ctx.payload, "bookings", {
          where: {
            id: { in: pendingBookingIds },
            timeslot: { equals: timeslotId },
            user: { equals: ctx.user.id },
            status: { equals: "pending" },
            ...(timeslotTenantId != null
              ? { tenant: { equals: timeslotTenantId } }
              : {}),
          },
          limit: pendingBookingIds.length + 1,
          depth: 1,
          overrideAccess: true,
        });
        if (pendingResult.docs.length !== pendingBookingIds.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Invalid or unauthorized pending bookings for this timeslot.",
          });
        }
        for (const doc of pendingResult.docs) {
          const id = doc.id as number;
          const updated = await updateSafe<Booking>(
            ctx.payload,
            "bookings",
            id,
            {
              status: "confirmed",
              paymentMethodUsed: "subscription",
              subscriptionIdUsed,
            } as Partial<Booking>,
            // System operation: confirming pending bookings after membership selection.
            // Ownership was validated by the pendingResult query above.
            {
              overrideAccess: true,
              context: {
                postBookingEmailBatch: {
                  batchSize: postBookingEmailBatchSize,
                  batchIndex: postBookingEmailBatchIndex,
                },
              },
            },
          );
          postBookingEmailBatchIndex += 1;
          confirmedBookings.push(updated as Booking);
          if (hasCollection(ctx.payload, "transactions")) {
            const existingTx = await ctx.payload.find({
              collection: "transactions" as import("payload").CollectionSlug,
              where: { booking: { equals: id } },
              limit: 1,
              overrideAccess: true,
            });
            if (existingTx.totalDocs === 0) {
              await ctx.payload.create({
                collection: "transactions" as import("payload").CollectionSlug,
                data: {
                  booking: id,
                  paymentMethod: "subscription",
                  subscriptionId: subscriptionIdUsed,
                  ...(timeslotTenantId != null
                    ? { tenant: timeslotTenantId }
                    : {}),
                } as Record<string, unknown>,
                overrideAccess: true,
              });
            }
          }
        }
      }

      if (confirmPendingWithClassPass) {
        if (pendingBookingIds!.length > quantity) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "pendingBookingIds count cannot exceed quantity.",
          });
        }
        const pendingResult = await findSafe<Booking>(ctx.payload, "bookings", {
          where: {
            id: { in: pendingBookingIds! },
            timeslot: { equals: timeslotId },
            user: { equals: ctx.user.id },
            status: { equals: "pending" },
            ...(timeslotTenantId != null
              ? { tenant: { equals: timeslotTenantId } }
              : {}),
          },
          limit: pendingBookingIds!.length + 1,
          depth: 1,
          overrideAccess: true,
        });
        if (pendingResult.docs.length !== pendingBookingIds!.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Invalid or unauthorized pending bookings for this timeslot.",
          });
        }
        for (const doc of pendingResult.docs) {
          const id = doc.id as number;
          const updated = await updateSafe<Booking>(
            ctx.payload,
            "bookings",
            id,
            {
              status: "confirmed",
              paymentMethodUsed: "class_pass",
              classPassIdUsed: classPassIdUsed!,
            } as Partial<Booking>,
            // System operation: confirming pending bookings after selecting a class pass.
            // Ownership was validated by the pendingResult query above.
            {
              overrideAccess: true,
              context: {
                postBookingEmailBatch: {
                  batchSize: postBookingEmailBatchSize,
                  batchIndex: postBookingEmailBatchIndex,
                },
              },
            },
          );
          postBookingEmailBatchIndex += 1;
          confirmedBookings.push(updated as Booking);
          if (hasCollection(ctx.payload, "transactions")) {
            const existingTx = await ctx.payload.find({
              collection: "transactions" as import("payload").CollectionSlug,
              where: { booking: { equals: id } },
              limit: 1,
              overrideAccess: true,
            });
            if (existingTx.totalDocs === 0) {
              await ctx.payload.create({
                collection: "transactions" as import("payload").CollectionSlug,
                data: {
                  booking: id,
                  paymentMethod: "class_pass",
                  classPassId: classPassIdUsed!,
                  ...(timeslotTenantId != null
                    ? { tenant: timeslotTenantId }
                    : {}),
                } as Record<string, unknown>,
                overrideAccess: true,
              });
            }
          }
        }
        await decrementClassPassCredits(confirmedBookings.length);
      }

      // Create any additional new bookings (when not confirming pending, or quantity > pendingBookingIds.length)
      const createCount =
        confirmedBookings.length > 0
          ? quantity - confirmedBookings.length
          : quantity;
      const baseData: Record<string, unknown> = {
        timeslot: Number(timeslotId),
        user: Number(ctx.user.id),
        status: status,
      };
      if (paymentMethodUsed)
        (baseData as any).paymentMethodUsed = paymentMethodUsed;
      if (subscriptionIdUsed != null)
        (baseData as any).subscriptionIdUsed = subscriptionIdUsed;
      if (classPassIdUsed != null)
        (baseData as any).classPassIdUsed = classPassIdUsed;
      if (courseEnrollmentIdUsed != null) {
        Object.assign(
          baseData,
          courseEnrollmentBookingFields(courseEnrollmentIdUsed),
        );
      }

      const shouldSkipSideEffects = status === "pending";
      for (let i = 0; i < createCount; i++) {
        const booking = await createSafe<Booking>(
          ctx.payload,
          "bookings",
          baseData,
          {
            // Access and capacity have already been validated in this mutation using the
            // authenticated user and tenant-scoped timeslot lookup above. Create with
            // elevated access so pending manage-flow bookings are not rejected by
            // collection access during this server-side operation.
            overrideAccess: true,
            context: {
              ...(shouldSkipSideEffects
                ? { skipBookingSideEffects: true }
                : {}),
              postBookingEmailBatch: {
                batchSize: postBookingEmailBatchSize,
                batchIndex: postBookingEmailBatchIndex + i,
              },
            },
          },
        );
        confirmedBookings.push(booking as Booking);
        // Decrement class pass credit for this newly confirmed booking.
        // The transaction is created by createBookingTransactionOnCreate (afterChange hook)
        // which fires because this is a create operation with paymentMethodUsed='class_pass'.
        // Do NOT add a manual payload.create for transactions here — the hook handles it and
        // the existingTx guard cannot see the hook's transaction within the same request context,
        // so it would always create a duplicate.
        if (paymentMethodUsed === "class_pass" && classPassIdUsed != null) {
          await decrementClassPassCredits(1);
        }
      }

      // Manage-page checkout holds: class-pass confirmation creates confirmed bookings
      // directly (not via Stripe fulfill). Mark the active hold consumed so capacity
      // is not double-counted and the hold does not linger after payment.
      if (
        paymentMethodUsed === "class_pass" &&
        confirmedBookings.length > 0 &&
        hasCollection(ctx.payload, CHECKOUT_HOLD_COLLECTION_SLUG)
      ) {
        if (viewerUserId != null) {
          const activeHold = await getActiveCheckoutHoldService(ctx.payload, {
            timeslotId,
            userId: viewerUserId,
          });
          if (activeHold?.id != null && activeHold.status === "active") {
            await updateSafe(
              ctx.payload,
              CHECKOUT_HOLD_COLLECTION_SLUG,
              activeHold.id,
              { status: "consumed" },
              { overrideAccess: true },
            );
          }
        }
      }

      return confirmedBookings;
    }),

  /**
   * Returns valid course enrollments for the current user for the given timeslot.
   */
  getValidCourseEnrollmentsForTimeslot: protectedProcedure
    .input(z.object({ timeslotId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (
        !hasCollection(ctx.payload, ctx.bookingsSlugs.timeslots) ||
        !hasCollection(ctx.payload, ctx.bookingsSlugs.courseEnrollments)
      ) {
        return [];
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = await resolveTenantIdFromTimeslotId(
          ctx.payload,
          input.timeslotId,
          ctx.bookingsSlugs.timeslots,
        );
      }
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        {
          depth: 2,
          // This is already a protected procedure; the enrollment query below
          // explicitly scopes results to the current user and timeslot tenant.
          overrideAccess: true,
          user: ctx.user,
        },
      );
      if (!timeslot) return [];

      await populateTimeslotEventType(
        ctx.payload,
        timeslot,
        ctx.bookingsSlugs.eventTypes,
        ctx.bookingsSlugs.classPassTypes,
      );

      const timeslotTenantId =
        typeof timeslot.tenant === "object" && timeslot.tenant != null
          ? (timeslot.tenant as { id: number }).id
          : ((timeslot.tenant as number | undefined) ?? null);
      if (timeslotTenantId == null) return [];

      const slotStartIso =
        typeof timeslot.startTime === "string"
          ? timeslot.startTime
          : new Date(
              timeslot.startTime as string | number | Date,
            ).toISOString();

      const result = await findSafe(
        ctx.payload,
        ctx.bookingsSlugs.courseEnrollments,
        {
          where: {
            and: [
              { user: { equals: ctx.user.id } },
              { tenant: { equals: timeslotTenantId } },
              { status: { equals: "active" } },
              { accessStartsAt: { less_than_equal: slotStartIso } },
              { accessEndsAt: { greater_than_equal: slotStartIso } },
            ],
          },
          limit: 25,
          depth: 2,
          sort: "accessEndsAt",
          overrideAccess: true,
        },
      );

      return filterValidEnrollmentsForTimeslot(
        timeslot as Parameters<typeof filterValidEnrollmentsForTimeslot>[0],
        result.docs as CourseEnrollmentLike[],
      );
    }),

  /**
   * Returns valid class passes for the current user for the given timeslot.
   * Passes that belong to the timeslot's tenant and match the lesson's allowed pass types.
   * Includes a pass that can cover the quantity, and a pass whose credits for this
   * event type are already 0 so the payment tab can say those credits are used.
   */
  getValidClassPassesForTimeslot: protectedProcedure
    .input(
      z.object({
        timeslotId: z.number(),
        quantity: z.number().min(1).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (
        !hasCollection(ctx.payload, ctx.bookingsSlugs.timeslots) ||
        !hasCollection(ctx.payload, ctx.bookingsSlugs.classPasses)
      ) {
        return [];
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = await resolveTenantIdFromTimeslotId(
          ctx.payload,
          input.timeslotId,
          ctx.bookingsSlugs.timeslots,
        );
      }
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        {
          depth: 2,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );
      if (!timeslot) {
        return [];
      }
      await populateTimeslotEventType(
        ctx.payload,
        timeslot,
        ctx.bookingsSlugs.eventTypes,
        ctx.bookingsSlugs.classPassTypes,
      );
      const eventType =
        typeof timeslot.eventType === "object" ? timeslot.eventType : null;
      const eventTypeWithPasses = eventType as typeof eventType & {
        paymentMethods?: { allowedClassPasses?: unknown[] };
      };
      const allowedClassPasses =
        eventTypeWithPasses?.paymentMethods?.allowedClassPasses;
      if (
        !allowedClassPasses ||
        !Array.isArray(allowedClassPasses) ||
        allowedClassPasses.length === 0
      ) {
        return [];
      }
      const allowedTypeIds = (allowedClassPasses as (number | { id: number })[])
        .map((p) =>
          typeof p === "object" && p != null && "id" in p ? p.id : p,
        )
        .filter((id): id is number => typeof id === "number");
      if (allowedTypeIds.length === 0) return [];

      const timeslotTenantId =
        typeof timeslot.tenant === "object" && timeslot.tenant != null
          ? (timeslot.tenant as { id: number }).id
          : ((timeslot.tenant as number | undefined) ?? null);
      if (timeslotTenantId == null) return [];

      const activeAllowedTypeResult = await findSafe(
        ctx.payload,
        ctx.bookingsSlugs.classPassTypes,
        {
          where: {
            id: { in: allowedTypeIds },
            status: { equals: "active" },
            tenant: { equals: timeslotTenantId },
          },
          limit: allowedTypeIds.length,
          depth: 0,
          overrideAccess: true,
        },
      );
      const activeAllowedTypeIds = activeAllowedTypeResult.docs
        .map((type) => type?.id)
        .filter((id): id is number => typeof id === "number");
      if (activeAllowedTypeIds.length === 0) return [];

      const now = new Date().toISOString();
      // Same `withTenantAccess` / empty session tenants issue as getPurchasableClassPassTypesForTimeslot.
      const result = await findSafe(
        ctx.payload,
        ctx.bookingsSlugs.classPasses,
        {
          where: {
            user: { equals: ctx.user.id },
            tenant: { equals: timeslotTenantId },
            type: { in: activeAllowedTypeIds },
            status: { in: ["active", "used"] },
            expirationDate: { greater_than: now },
          },
          limit: 50,
          depth: 2,
          sort: "expirationDate",
          overrideAccess: true,
        },
      );
      const eventTypeId = relationId(timeslot.eventType);
      return classPassesForPaymentTab(
        timeslot as unknown as TimeslotLike,
        result.docs as ClassPassLike[],
        new Date(),
        input.quantity ?? 1,
      ).map((pass) => {
        const type = pass.type;
        if (type == null || typeof type !== "object") return pass;
        const typeForTimeslot = withMaxBookingsPerTimeslotOverride(
          type,
          type.eventTypeOverrides,
          eventTypeId,
        );
        if (typeForTimeslot === type) return pass;
        return { ...pass, type: typeForTimeslot };
      });
    }),

  getPurchasableClassPassTypesForTimeslot: protectedProcedure
    .input(
      z.object({
        timeslotId: z.number(),
        quantity: z.number().min(1).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (
        !hasCollection(ctx.payload, ctx.bookingsSlugs.timeslots) ||
        !hasCollection(ctx.payload, ctx.bookingsSlugs.classPassTypes)
      ) {
        return [];
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = await resolveTenantIdFromTimeslotId(
          ctx.payload,
          input.timeslotId,
          ctx.bookingsSlugs.timeslots,
        );
      }

      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        {
          depth: 2,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );
      if (!timeslot) {
        return [];
      }

      await populateTimeslotEventType(
        ctx.payload,
        timeslot,
        ctx.bookingsSlugs.eventTypes,
        ctx.bookingsSlugs.classPassTypes,
      );
      const eventType =
        typeof timeslot.eventType === "object" ? timeslot.eventType : null;
      const eventTypeWithPasses = eventType as typeof eventType & {
        paymentMethods?: { allowedClassPasses?: unknown[] };
      };
      const allowedClassPasses =
        eventTypeWithPasses?.paymentMethods?.allowedClassPasses;
      if (
        !Array.isArray(allowedClassPasses) ||
        allowedClassPasses.length === 0
      ) {
        return [];
      }

      const allowedTypeIds = (allowedClassPasses as (number | { id: number })[])
        .map((passType) =>
          typeof passType === "object" && passType != null && "id" in passType
            ? passType.id
            : passType,
        )
        .filter((id): id is number => typeof id === "number");
      if (allowedTypeIds.length === 0) return [];

      const timeslotTenantId =
        typeof timeslot.tenant === "object" && timeslot.tenant != null
          ? (timeslot.tenant as { id: number }).id
          : ((timeslot.tenant as number | undefined) ?? null);
      if (timeslotTenantId == null) {
        return [];
      }
      const tenantDoc = hasCollection(ctx.payload, "tenants")
        ? await ctx.payload
            .findByID({
              collection: "tenants" as any,
              id: timeslotTenantId,
              depth: 0,
              overrideAccess: true,
            })
            .catch(() => null)
        : null;
      const tenantStripeAccountId =
        tenantDoc &&
        typeof (tenantDoc as any)?.stripeConnectAccountId === "string" &&
        (tenantDoc as any).stripeConnectAccountId.trim() &&
        (tenantDoc as any)?.stripeConnectOnboardingStatus === "active"
          ? String((tenantDoc as any).stripeConnectAccountId).trim()
          : null;
      const stripeOpts = tenantStripeAccountId
        ? ({
            stripeAccount: tenantStripeAccountId,
          } satisfies Stripe.RequestOptions)
        : undefined;

      // `withTenantAccess` on class-pass-types adds tenant { in: sessionUser.tenants }.
      // Better Auth sessions often omit populated tenants, yielding `in: []` and a 403 from Payload.
      // Allowed IDs and tenant come from the timeslot's event type; scope is enforced in `where` below.
      const accessible = await findSafe(
        ctx.payload,
        ctx.bookingsSlugs.classPassTypes,
        {
          where: {
            id: { in: allowedTypeIds },
            status: { equals: "active" },
            tenant: { equals: timeslotTenantId },
          },
          limit: allowedTypeIds.length,
          depth: 0,
          overrideAccess: true,
        },
      );

      const requiredQuantity = Math.max(1, input.quantity ?? 1);
      const docs = await Promise.all(
        accessible.docs.map(async (doc) => {
          const typeId = typeof doc?.id === "number" ? doc.id : null;
          if (typeId == null) return null;

          const fullDoc = await findByIdSafe<{
            quantity?: number | null;
            maxBookingsPerTimeslot?: number | null;
            allowMultipleBookingsPerTimeslot?: boolean | null;
            eventTypeOverrides?: EventTypeOverrideRow[] | null;
          }>(
            ctx.payload,
            ctx.bookingsSlugs.classPassTypes,
            typeId,
            {
              depth: 0,
              overrideAccess: true,
            },
          );
          if (!fullDoc) return null;

          const passQuantity =
            typeof fullDoc.quantity === "number" ? fullDoc.quantity : 0;
          const rawMax = fullDoc.maxBookingsPerTimeslot;
          const legacyAllowMultiple = fullDoc.allowMultipleBookingsPerTimeslot === true;

          // `null` means explicitly unlimited.
          // `undefined` means the numeric field was never set (legacy row): fall back to the
          // boolean field. Do NOT apply this fallback when rawMax is a real number — the
          // numeric value is the source of truth and must not be overridden by the legacy
          // boolean (which defaults to `false` in the DB for all rows, including new ones).
          const productCap =
            rawMax === null
              ? Infinity
              : rawMax === undefined
                ? legacyAllowMultiple
                  ? Infinity
                  : 1
                : Math.max(1, Number(rawMax));
          const maxPerTimeslot = maxBookingsPerTimeslotForEventType(
            fullDoc.eventTypeOverrides,
            relationId(timeslot.eventType),
            productCap,
          );

          if (passQuantity < requiredQuantity) return null;
          if (requiredQuantity > maxPerTimeslot) return null;

          // Extract priceId from priceJSON (may be a JSON string or a stored object)
          const rawPriceJsonField = (fullDoc as { priceJSON?: unknown })
            .priceJSON;
          let priceId: string | null = null;
          let priceSource:
            | "priceJSON-string"
            | "priceJSON-object"
            | "stripeProduct-default_price"
            | "missing" = "missing";
          if (
            typeof rawPriceJsonField === "string" &&
            rawPriceJsonField.trim().startsWith("{")
          ) {
            try {
              const parsed = JSON.parse(rawPriceJsonField) as { id?: unknown };
              if (
                typeof parsed?.id === "string" &&
                parsed.id.trim().length > 0
              ) {
                priceId = parsed.id.trim();
                priceSource = "priceJSON-string";
              }
            } catch {
              priceId = null;
            }
          } else if (
            typeof rawPriceJsonField === "object" &&
            rawPriceJsonField !== null
          ) {
            const obj = rawPriceJsonField as { id?: unknown };
            if (typeof obj.id === "string" && obj.id.trim().length > 0) {
              priceId = obj.id.trim();
              priceSource = "priceJSON-object";
            }
          }
          // Fall back to stripeProductId: fetch the product's default price from Stripe
          if (priceId == null) {
            const stripeProductId =
              typeof (fullDoc as { stripeProductId?: unknown })
                .stripeProductId === "string"
                ? (fullDoc as { stripeProductId: string }).stripeProductId
                : null;
            if (stripeProductId && stripe) {
              try {
                const product = await stripe.products.retrieve(
                  stripeProductId,
                  {
                    expand: ["default_price"],
                  },
                  stripeOpts,
                );
                const defaultPrice = product.default_price as
                  | { id?: string }
                  | null
                  | undefined;
                if (
                  typeof defaultPrice?.id === "string" &&
                  defaultPrice.id.trim().length > 0
                ) {
                  priceId = defaultPrice.id.trim();
                  priceSource = "stripeProduct-default_price";
                }
              } catch {
                priceId = null;
              }
            }
          }
          ctx.payload.logger.info?.(
            {
              timeslotId: input.timeslotId,
              tenantId: timeslotTenantId,
              stripeAccount: tenantStripeAccountId,
              classPassTypeId: typeId,
              stripeProductId:
                typeof (fullDoc as { stripeProductId?: unknown })
                  .stripeProductId === "string"
                  ? (fullDoc as { stripeProductId: string }).stripeProductId
                  : null,
              priceId,
              priceSource,
            },
            "[bookings] resolved purchasable class pass price",
          );

          return {
            id: typeId,
            name:
              typeof (fullDoc as { name?: unknown }).name === "string"
                ? (fullDoc as { name: string }).name
                : "Class pass",
            description:
              typeof (fullDoc as { description?: unknown }).description ===
              "string"
                ? (fullDoc as { description: string }).description
                : null,
            quantity: passQuantity,
            maxBookingsPerTimeslot:
              maxPerTimeslot === Infinity ? null : maxPerTimeslot,
            price:
              typeof (fullDoc as { priceInformation?: { price?: unknown } })
                .priceInformation?.price === "number"
                ? (fullDoc as { priceInformation: { price: number } })
                    .priceInformation.price
                : null,
            priceId,
          };
        }),
      );

      return docs.filter(
        (doc): doc is NonNullable<typeof doc> =>
          doc != null && doc.priceId != null,
      );
    }),

  /**
   * List the current user's class passes for the active tenant (paginated).
   * Uses overrideAccess because atnd-me staff-scopes class-passes read access.
   * `cursor` is a 0-based offset for infinite/load-more queries.
   */
  listMyClassPasses: protectedProcedure
    .use(requireBookingCollections("classPasses", "classPassTypes"))
    .input(
      z.object({
        cursor: z.number().int().min(0).nullish(),
        limit: z.number().int().min(1).max(50).default(10),
      }),
    )
    .query(async ({ ctx, input }) => {
      const limit = input.limit ?? 10;
      const offset = input.cursor ?? 0;

      const empty = {
        items: [] as Array<{
          id: number;
          status: string | null;
          quantity: number;
          expirationDate: string | null;
          purchasedAt: string | null;
          typeId: number | null;
          typeName: string;
          eventTypeOverrides: Array<{
            quantity: number | null;
            eventTypeCount: number;
          }>;
        }>,
        nextCursor: undefined as number | undefined,
      };

      const tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        return empty;
      }

      const userId =
        typeof ctx.user?.id === "number"
          ? ctx.user.id
          : typeof ctx.user?.id === "string" && /^\d+$/.test(ctx.user.id)
            ? parseInt(ctx.user.id, 10)
            : null;
      if (userId == null) {
        return empty;
      }

      const page = Math.floor(offset / limit) + 1;
      const result = await findSafe(ctx.payload, ctx.bookingsSlugs.classPasses, {
        where: {
          and: [
            { user: { equals: userId } },
            { tenant: { equals: tenantId } },
            { status: { in: ["active", "used", "expired"] } },
          ],
        },
        limit,
        page,
        depth: 1,
        sort: "-purchasedAt",
        overrideAccess: true,
      });

      const items = result.docs
        .map((raw) => {
          const doc = raw as unknown as {
            id?: unknown;
            status?: unknown;
            quantity?: unknown;
            expirationDate?: unknown;
            purchasedAt?: unknown;
            type?: unknown;
            eventTypeOverrides?: Array<{
              quantity?: number | null;
              eventTypes?: unknown;
            }> | null;
          };

          const type =
            doc.type != null && typeof doc.type === "object"
              ? (doc.type as { id?: number; name?: string | null })
              : null;
          const typeId =
            type != null && typeof type.id === "number"
              ? type.id
              : typeof doc.type === "number"
                ? doc.type
                : null;

          const eventTypeOverrides = Array.isArray(doc.eventTypeOverrides)
            ? doc.eventTypeOverrides.map((row) => ({
                quantity:
                  typeof row?.quantity === "number" ? row.quantity : null,
                eventTypeCount: Array.isArray(row?.eventTypes)
                  ? row.eventTypes.length
                  : 0,
              }))
            : [];

          const id = typeof doc.id === "number" ? doc.id : null;
          if (id == null) return null;

          return {
            id,
            status: typeof doc.status === "string" ? doc.status : null,
            quantity: typeof doc.quantity === "number" ? doc.quantity : 0,
            expirationDate:
              typeof doc.expirationDate === "string"
                ? doc.expirationDate
                : null,
            purchasedAt:
              typeof doc.purchasedAt === "string" ? doc.purchasedAt : null,
            typeId,
            typeName:
              type != null && typeof type.name === "string"
                ? type.name
                : "Class pass",
            eventTypeOverrides,
          };
        })
        .filter((pass): pass is NonNullable<typeof pass> => pass != null);

      return {
        items,
        nextCursor: result.hasNextPage ? offset + limit : undefined,
      };
    }),

  createOrUpdateBooking: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["confirmed", "cancelled"]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<Booking> => {
      const { id, status = "confirmed" } = input;

      const tsForTenant = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        id,
        {
          depth: 0,
          overrideAccess: true,
        },
      );
      const timeslotTenantId = tsForTenant
        ? deriveTenantIdFromTimeslot(tsForTenant)
        : null;

      const booking = await findSafe<Booking>(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: id },
          user: { equals: ctx.user.id },
          ...(timeslotTenantId != null
            ? { tenant: { equals: timeslotTenantId } }
            : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      if (booking.docs.length === 0) {
        return await createSafe(
          ctx.payload,
          "bookings",
          {
            timeslot: Number(id),
            user: Number(ctx.user.id),
            status,
          },
          {
            overrideAccess: true,
            user: ctx.user,
          },
        );
      }

      const updatedBooking = await updateSafe(
        ctx.payload,
        "bookings",
        booking.docs[0]?.id as number,
        {
          status,
        },
        {
          overrideAccess: true,
          user: ctx.user,
        },
      );

      return updatedBooking as Booking;
    }),
  /**
   * Preview whether cancelling a booking will refund Stripe / restore class-pass credit
   * under the tenant refund policy.
   */
  getCancelRefundPreview: protectedProcedure
    .use(requireCollections("bookings"))
    .input(z.object({ bookingId: z.number() }))
    .query(async ({ ctx, input }) => {
      const tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      const booking = await findSafe<Booking>(ctx.payload, "bookings", {
        where: {
          id: { equals: input.bookingId },
          user: { equals: ctx.user.id },
          ...(tenantId != null ? { tenant: { equals: tenantId } } : {}),
        },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      });
      if (booking.docs.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Booking with id ${input.bookingId} not found`,
        });
      }
      return previewCancelRefundForBooking({
        payload: ctx.payload,
        bookingId: input.bookingId,
      });
    }),

  cancelBooking: protectedProcedure
    .use(requireCollections("bookings"))
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }): Promise<Booking> => {
      const { id } = input;
      const tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));

      const booking = await findSafe<Booking>(ctx.payload, "bookings", {
        where: {
          id: { equals: id },
          user: { equals: ctx.user.id },
          ...(tenantId != null ? { tenant: { equals: tenantId } } : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      if (booking.docs.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Booking with id ${input.id} not found`,
        });
      }

      if (tenantId) {
        const docTenantId = getDocTenantId(booking.docs[0] as any);
        if (docTenantId != null && docTenantId !== tenantId) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Booking with id ${input.id} not found`,
          });
        }
      }

      const previousStatus = booking.docs[0]?.status;
      const shouldSkipSideEffects =
        previousStatus === "pending" || previousStatus === "waiting";

      // Refund / class-pass restore runs via bookings afterChange hook
      // (createApplyRefundPolicyOnCancelHook) on confirmed → cancelled.
      const updatedBooking = await updateSafe(
        ctx.payload,
        "bookings",
        id,
        {
          status: "cancelled",
        },
        {
          overrideAccess: tenantId ? true : false,
          user: ctx.user,
          context: {
            ...applyCustomerRefundPolicyContext,
            ...(shouldSkipSideEffects ? { skipBookingSideEffects: true } : {}),
          },
        },
      );

      return updatedBooking as Booking;
    }),

  /**
   * Cancel all of the current user's pending bookings for a timeslot.
   * Used when the user leaves the booking checkout page so capacity is released.
   */
  cancelPendingBookingsForTimeslot: protectedProcedure
    .use(requireCollections("bookings"))
    .input(z.object({ timeslotId: z.number() }))
    .mutation(async ({ ctx, input }): Promise<{ cancelled: number }> => {
      const pending = await findSafe(ctx.payload, "bookings", {
        where: {
          and: [
            { timeslot: { equals: input.timeslotId } },
            { user: { equals: ctx.user.id } },
            { status: { equals: "pending" } },
          ],
        },
        limit: 100,
        depth: 0,
        // This endpoint is explicitly used to release reserved capacity when a user
        // leaves checkout, so we must cancel *all* of the user's pending bookings for
        // this timeslot regardless of tenant-scoped access controls.
        overrideAccess: true,
        user: ctx.user,
      });

      let cancelled = 0;
      for (const doc of pending.docs) {
        const id = doc.id as number;
        if (id == null) continue;
        await updateSafe(
          ctx.payload,
          "bookings",
          id,
          { status: "cancelled" },
          {
            overrideAccess: true,
            user: ctx.user,
            context: { skipBookingSideEffects: true },
          },
        );
        cancelled += 1;
      }
      return { cancelled };
    }),

  /**
   * Cancel the newest `count` pending bookings for the current user + timeslot.
   * Used by the checkout "autosave quantity" control to avoid N sequential cancellations
   * from the client.
   */
  cancelNewestPendingBookingsForTimeslot: protectedProcedure
    .use(requireCollections("bookings"))
    .input(z.object({ timeslotId: z.number(), count: z.number().min(1) }))
    .mutation(
      async ({
        ctx,
        input,
      }): Promise<{ cancelled: number; cancelledIds: number[] }> => {
        const pending = await findSafe(ctx.payload, "bookings", {
          where: {
            and: [
              { timeslot: { equals: input.timeslotId } },
              { user: { equals: ctx.user.id } },
              { status: { equals: "pending" } },
            ],
          },
          limit: Math.min(100, input.count),
          depth: 0,
          overrideAccess: true,
          sort: "-createdAt",
          // System operation: releasing reserved capacity when user changes checkout quantity.
          // We must cancel for this timeslot regardless of tenant-scoped access controls.
          user: ctx.user,
        });

        const cancelledIds: number[] = [];
        for (const doc of pending.docs) {
          const id = doc.id as number | undefined;
          if (id == null) continue;

          await updateSafe(
            ctx.payload,
            "bookings",
            id,
            { status: "cancelled" },
            {
              overrideAccess: true,
              user: ctx.user,
              context: { skipBookingSideEffects: true },
            },
          );

          cancelledIds.push(id);
        }

        return { cancelled: cancelledIds.length, cancelledIds };
      },
    ),

  joinWaitlist: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections("bookings"))
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const ts = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.id,
        {
          depth: 0,
          overrideAccess: true,
        },
      );
      const timeslotTenantId = ts ? deriveTenantIdFromTimeslot(ts) : null;

      const existingBooking = await findSafe(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.id },
          user: { equals: ctx.user.id },
          ...(timeslotTenantId != null
            ? { tenant: { equals: timeslotTenantId } }
            : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      if (existingBooking.docs.length > 0) {
        const updatedBooking = await updateSafe(
          ctx.payload,
          "bookings",
          existingBooking.docs[0]?.id as number,
          {
            status: "waiting",
          },
          {
            overrideAccess: true,
            user: ctx.user,
          },
        );

        return updatedBooking as Booking;
      }

      const booking = await createSafe(
        ctx.payload,
        "bookings",
        {
          timeslot: Number(input.id),
          user: Number(ctx.user.id),
          status: "waiting",
        },
        {
          overrideAccess: true,
          user: ctx.user,
        },
      );

      return booking as Booking;
    }),
  leaveWaitlist: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections("bookings"))
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const ts = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.id,
        {
          depth: 0,
          overrideAccess: true,
        },
      );
      const timeslotTenantId = ts ? deriveTenantIdFromTimeslot(ts) : null;

      const booking = await findSafe(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.id },
          user: { equals: ctx.user.id },
          status: { equals: "waiting" },
          ...(timeslotTenantId != null
            ? { tenant: { equals: timeslotTenantId } }
            : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      if (booking.docs.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Booking with id ${input.id} not found`,
        });
      }

      const updatedBooking = await updateSafe(
        ctx.payload,
        "bookings",
        booking.docs[0]?.id as number,
        {
          status: "cancelled",
        },
        {
          overrideAccess: true,
          user: ctx.user,
        },
      );

      return updatedBooking as Booking;
    }),
  canBookChild: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.id,
        {
          depth: 3,
          overrideAccess: true,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${input.id} not found`,
        });
      }

      if (timeslot.remainingCapacity && timeslot.remainingCapacity <= 0) {
        return false;
      }

      const eventType = timeslot.eventType as EventType;
      if (!eventType || eventType.type !== "child") {
        return false;
      }

      const timeslotTenantId = deriveTenantIdFromTimeslot(timeslot);
      await attachProductAllowLists(ctx.payload, eventType, {
        tenantId: timeslotTenantId,
      });

      const plans = eventType.paymentMethods?.allowedPlans;

      if (plans && plans.length > 0) {
        const subscription = await findSafe(ctx.payload, "subscriptions", {
          where: {
            user: {
              equals: ctx.user.id,
            },
            plan: {
              in: plans.map((plan) => plan.id),
            },
            startDate: {
              less_than_equal: new Date(),
            },
            endDate: {
              greater_than_equal: new Date(),
            },
            status: {
              equals: "active",
            },
            ...(timeslotTenantId != null
              ? { tenant: { equals: timeslotTenantId } }
              : {}),
            and: [
              {
                or: [
                  { cancelAt: { greater_than: new Date(timeslot.startTime) } },
                  { cancelAt: { exists: false } },
                ],
              },
            ],
          },
          depth: 2,
          limit: 1,
          overrideAccess: true,
        });

        if (subscription.docs.length === 0) {
          return false;
        }

        const subscriptionDoc = subscription.docs[0] as Subscription;

        const planQuantity = subscriptionDoc.plan.quantity;

        // First, get all children of the parent user
        const childrenQuery = await findSafe(ctx.payload, "users", {
          where: {
            parentUser: { equals: ctx.user.id },
          },
          depth: 1,
          overrideAccess: true,
        });

        const childrenIds = childrenQuery.docs.map((child: any) => child.id);

        const bookedSessions = await findSafe(ctx.payload, "bookings", {
          where: {
            timeslot: {
              equals: timeslot.id,
            },
            user: { in: childrenIds },
            ...(timeslotTenantId != null
              ? { tenant: { equals: timeslotTenantId } }
              : {}),
          },
          depth: 2,
          overrideAccess: true,
        });

        const bookedSessionsCount = bookedSessions.docs.length;

        if (planQuantity && planQuantity <= bookedSessionsCount) {
          return false;
        }
      }

      return true;
    }),
  createChildBooking: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .use(requireCollections("users"))
    .input(
      z.object({
        timeslotId: z.number(),
        childId: z.number(),
        status: z.enum(["confirmed", "pending"]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { status = "pending" } = input;
      const child = await findByIdSafe<any>(
        ctx.payload,
        "users",
        input.childId,
        {
          depth: 4,
          overrideAccess: true,
        },
      );

      if (!child) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Child with id ${input.childId} not found`,
        });
      }

      const childTs = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        { depth: 0, overrideAccess: true },
      );
      const childTimeslotTenantId = childTs
        ? deriveTenantIdFromTimeslot(childTs)
        : null;

      const existingBooking = await findSafe(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.timeslotId },
          user: { equals: child.id },
          ...(childTimeslotTenantId != null
            ? { tenant: { equals: childTimeslotTenantId } }
            : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      if (existingBooking.docs.length > 0) {
        const updatedBooking = await updateSafe(
          ctx.payload,
          "bookings",
          existingBooking.docs[0]?.id as number,
          {
            status: status,
          },
          {
            overrideAccess: true,
            user: child,
          },
        );

        return updatedBooking as Booking;
      }

      const booking = await createSafe(
        ctx.payload,
        "bookings",
        {
          timeslot: Number(input.timeslotId),
          user: Number(child.id),
          status: status,
        },
        {
          overrideAccess: true,
          user: child,
        },
      );
      return booking as Booking;
    }),
  cancelChildBooking: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections("bookings"))
    .input(z.object({ timeslotId: z.number(), childId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const cancelTs = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        { depth: 0, overrideAccess: true },
      );
      const cancelTimeslotTenantId = cancelTs
        ? deriveTenantIdFromTimeslot(cancelTs)
        : null;

      const booking = await findSafe(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.timeslotId },
          user: { equals: input.childId },
          ...(cancelTimeslotTenantId != null
            ? { tenant: { equals: cancelTimeslotTenantId } }
            : {}),
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      });

      if (booking.docs.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Booking with timeslot id ${input.timeslotId} and user id ${input.childId} not found`,
        });
      }

      const child = await findByIdSafe<any>(
        ctx.payload,
        "users",
        input.childId,
        {
          depth: 4,
          overrideAccess: true,
        },
      );

      if (!child) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Child with id ${input.childId} not found`,
        });
      }

      const updatedBooking = await updateSafe(
        ctx.payload,
        "bookings",
        booking.docs[0]?.id as number,
        {
          status: "cancelled",
        },
        {
          overrideAccess: true,
          user: child,
          context: applyCustomerRefundPolicyContext,
        },
      );

      return updatedBooking as Booking;
    }),
  getChildrensBookings: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections("bookings"))
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const gcbTs = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.id,
        {
          depth: 0,
          overrideAccess: true,
        },
      );
      const gcbTenantId = gcbTs ? deriveTenantIdFromTimeslot(gcbTs) : null;

      const bookings = await findSafe(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.id },
          "user.parentUser": { equals: ctx.user.id },
          status: { not_equals: "cancelled" },
          ...(gcbTenantId != null ? { tenant: { equals: gcbTenantId } } : {}),
        },
        depth: 2,
        overrideAccess: true,
      });

      return bookings.docs.map((booking: any) => booking as Booking);
    }),
  getUserBookingsForTimeslot: protectedProcedure
    .use(requireCollections("bookings"))
    .input(z.object({ timeslotId: z.number() }))
    .query(async ({ ctx, input }) => {
      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = await resolveTenantIdFromTimeslotId(
          ctx.payload,
          input.timeslotId,
          ctx.bookingsSlugs.timeslots,
        );
      }

      const bookings = await findSafe(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: input.timeslotId },
          user: { equals: ctx.user.id },
          status: { not_equals: "cancelled" },
          ...(tenantId != null ? { tenant: { equals: tenantId } } : {}),
        },
        depth: 2,
        overrideAccess: true,
      });

      const filteredBookings = tenantId
        ? bookings.docs.filter((b: any) => {
            const docTid = getDocTenantId(b);
            return docTid === null || docTid === tenantId;
          })
        : bookings.docs;

      return filteredBookings.map((booking: any) => booking as Booking);
    }),
  /**
   * Unified schedule mutation: set the current viewer's booking intent for a timeslot.
   *
   * This is designed for the schedule button UX:
   * - one endpoint for book/cancel/waitlist actions
   * - returns a scheduleState snapshot so the UI can update predictably
   */
  setMyBookingForTimeslot: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .input(
      z.object({
        timeslotId: z.number(),
        intent: z.enum(["confirm", "cancel", "joinWaitlist", "leaveWaitlist"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { timeslotId, intent } = input;

      const viewerIdRaw: any = (ctx.user as any)?.id;
      const viewerId =
        typeof viewerIdRaw === "string"
          ? parseInt(viewerIdRaw, 10)
          : viewerIdRaw;
      if (!viewerId || Number.isNaN(viewerId)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid user ID",
        });
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = await resolveTenantIdFromTimeslotId(
          ctx.payload,
          timeslotId,
          ctx.bookingsSlugs.timeslots,
        );
      }

      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        timeslotId,
        {
          depth: 0,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${timeslotId} not found`,
        });
      }
      if (tenantId)
        assertTimeslotBelongsToTenant(timeslot, tenantId, timeslotId);

      const timeslotTenantId = deriveTenantIdFromTimeslot(timeslot);

      const eventTypeId =
        typeof timeslot.eventType === "object" && timeslot.eventType !== null
          ? (timeslot.eventType as any).id
          : (timeslot.eventType as any);
      const eventType =
        typeof timeslot.eventType === "object" && timeslot.eventType !== null
          ? (timeslot.eventType as any)
          : eventTypeId != null &&
              hasCollection(ctx.payload, ctx.bookingsSlugs.eventTypes)
            ? await findByIdSafe<EventType>(
                ctx.payload,
                ctx.bookingsSlugs.eventTypes,
                eventTypeId,
                {
                  depth: 0,
                  overrideAccess: Boolean(tenantId),
                  user: ctx.user,
                },
              )
            : null;

      // Postgres `numeric` often arrives as a string via Payload/drizzle.
      const placesRaw = eventType ? (eventType as any).places : null;
      const places =
        typeof placesRaw === "number" && Number.isFinite(placesRaw)
          ? Math.max(0, Math.trunc(placesRaw))
          : typeof placesRaw === "string" &&
              placesRaw.trim() !== "" &&
              Number.isFinite(Number(placesRaw))
            ? Math.max(0, Math.trunc(Number(placesRaw)))
            : null;
      const isChildClass = eventType && (eventType as any).type === "child";

      const computeScheduleState = async (): Promise<
        TimeslotScheduleState & { creationClosed: boolean; isFull: boolean }
      > => {
        const now = new Date();
        const start = new Date(timeslot.startTime);
        const startMs = start.getTime();
        const end = new Date(timeslot.endTime);
        const endMs = end.getTime();
        const lockOutTime =
          typeof (timeslot as any).lockOutTime === "number"
            ? (timeslot as any).lockOutTime
            : 0;
        const hasPendingOrWaiting =
          (
            await ctx.payload.find({
              collection: ctx.bookingsSlugs.bookings as any,
              where: {
                and: [
                  { timeslot: { equals: timeslotId } },
                  { user: { equals: viewerId } },
                  { status: { in: ["pending", "waiting"] } },
                  ...(timeslotTenantId != null
                    ? [{ tenant: { equals: timeslotTenantId } }]
                    : []),
                ],
              },
              depth: 0,
              limit: 1,
              overrideAccess: true,
            })
          ).totalDocs > 0;

        // UI "closed" state: show closed once the session start time has passed.
        const startClosed =
          Number.isFinite(startMs) &&
          (now.getTime() >= startMs ||
            (lockOutTime > 0 &&
              now.getTime() >= startMs - lockOutTime * 60_000));

        // Eligibility cutoff for bookings: allow booking until the session end time.
        // lockOutTime is interpreted as "minutes before the end" for booking eligibility.
        const creationClosed =
          Number.isFinite(endMs) &&
          !hasPendingOrWaiting &&
          (now.getTime() >= endMs ||
            (lockOutTime > 0 && now.getTime() >= endMs - lockOutTime * 60_000));

        const confirmedCountResult = await findSafe<Booking>(
          ctx.payload,
          "bookings",
          {
            where: {
              and: [
                { timeslot: { equals: timeslotId } },
                { status: { equals: "confirmed" } },
                ...(timeslotTenantId != null
                  ? [{ tenant: { equals: timeslotTenantId } }]
                  : []),
              ],
            },
            depth: 0,
            limit: 0,
            overrideAccess: true,
          },
        );
        const totalConfirmedCount = confirmedCountResult.totalDocs;
        const isFull =
          typeof places === "number" ? totalConfirmedCount >= places : false;

        const viewerBookingsResult = await findSafe<Booking>(
          ctx.payload,
          "bookings",
          {
            where: {
              and: [
                { timeslot: { equals: timeslotId } },
                { status: { in: ["confirmed", "waiting"] } },
                isChildClass
                  ? { "user.parentUser": { equals: viewerId } }
                  : { user: { equals: viewerId } },
                ...(timeslotTenantId != null
                  ? [{ tenant: { equals: timeslotTenantId } }]
                  : []),
              ],
            },
            depth: 0,
            limit: 0,
            overrideAccess: true,
          },
        );

        const viewerConfirmedIds = (viewerBookingsResult.docs as any[])
          .filter((b) => b.status === "confirmed")
          .map((b) => Number(b.id))
          .filter((n) => Number.isFinite(n));
        const viewerWaitingIds = (viewerBookingsResult.docs as any[])
          .filter((b) => b.status === "waiting")
          .map((b) => Number(b.id))
          .filter((n) => Number.isFinite(n));

        const availability: TimeslotScheduleState["availability"] = startClosed
          ? "closed"
          : isFull
            ? "full"
            : "open";

        let action: TimeslotScheduleState["action"] = "book";
        if (availability === "closed") action = "closed";
        else if (isChildClass) action = "manageChildren";
        else if (viewerConfirmedIds.length >= 2) action = "modify";
        else if (viewerConfirmedIds.length === 1) action = "cancel";
        else if (viewerWaitingIds.length > 0) action = "leaveWaitlist";
        else if (availability === "full") action = "joinWaitlist";
        else action = "book";

        const labelByAction: Record<TimeslotScheduleState["action"], string> = {
          book: "Book",
          cancel: "Cancel Booking",
          modify: "Modify Booking",
          joinWaitlist: "Join Waitlist",
          leaveWaitlist: "Leave Waitlist",
          closed: "Closed",
          loginToBook: "Book",
          manageChildren: "Manage Children",
        };

        return {
          availability,
          // Additional fields for intent gating (UI and eligibility can differ).
          creationClosed,
          isFull,
          viewer: {
            confirmedIds: viewerConfirmedIds,
            confirmedCount: viewerConfirmedIds.length,
            waitingIds: viewerWaitingIds,
            waitingCount: viewerWaitingIds.length,
          },
          action,
          label: labelByAction[action],
        };
      };

      // Child timeslots are handled on the dedicated children booking page.
      if (isChildClass) {
        return {
          scheduleState: await computeScheduleState(),
          redirectUrl: `/bookings/children/${timeslotId}`,
        };
      }

      const currentState = await computeScheduleState();

      // Execute intent
      if (intent === "confirm") {
        // Keep UI "closed" after start, but allow booking until end-time cutoff.
        if (currentState.creationClosed) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Timeslot is closed",
          });
        }
        if (currentState.viewer.confirmedCount === 0) {
          await createSafe(
            ctx.payload,
            "bookings",
            {
              timeslot: Number(timeslotId),
              user: Number(viewerId),
              status: "confirmed",
            },
            {
              overrideAccess: true,
              user: ctx.user,
            },
          );
        }
      } else if (intent === "cancel") {
        if (currentState.viewer.confirmedCount >= 2) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Multiple bookings exist; manage bookings to cancel",
          });
        }
        const bookingId = currentState.viewer.confirmedIds[0];
        if (bookingId) {
          await updateSafe(
            ctx.payload,
            "bookings",
            bookingId,
            { status: "cancelled" },
            {
              overrideAccess: true,
              user: ctx.user,
              context: applyCustomerRefundPolicyContext,
            },
          );
        }
      } else if (intent === "joinWaitlist") {
        // Keep "closed" UI visible, but still allow join-waitlist while eligible.
        if (!currentState.isFull) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Timeslot is not full",
          });
        }
        if (currentState.creationClosed) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Timeslot is closed",
          });
        }
        if (
          currentState.viewer.waitingCount === 0 &&
          currentState.viewer.confirmedCount === 0
        ) {
          // A customer can join without being a tenant administrator. Only the
          // server assigns the tenant, from the timeslot checked against the
          // request above. Keep the signed-in customer as the booking owner.
          const scoped = tenantId != null && tenantId === timeslotTenantId;
          await createSafe(
            ctx.payload,
            "bookings",
            {
              timeslot: Number(timeslotId),
              user: Number(viewerId),
              status: "waiting",
              ...(scoped ? { tenant: timeslotTenantId } : {}),
            },
            {
              overrideAccess: true,
              user: scoped ? undefined : ctx.user,
            },
          );
        }
      } else if (intent === "leaveWaitlist") {
        for (const bookingId of currentState.viewer.waitingIds) {
          await updateSafe(
            ctx.payload,
            "bookings",
            bookingId,
            { status: "cancelled" },
            {
              overrideAccess: true,
              user: ctx.user,
            },
          );
        }
      }

      return {
        scheduleState: await computeScheduleState(),
      };
    }),
  /**
   * Called server-side when an authenticated user lands on /bookings/[id].
   * Uses the same entitlement logic as bookSingleSlotTimeslotOrRedirect:
   *   - Free lesson (no payment methods) → book immediately
   *   - Active subscription within session limit → book with subscription
   *   - Valid class pass → book with class pass
   *   - Payment required but no entitlement → return shouldRedirect:false so the
   *     booking page renders and the user can choose a payment method
   *
   * Returns { bookedImmediately: true } when the booking was created automatically so
   * createBookingPage can redirect straight to onSuccessRedirect without rendering the UI.
   */
  validateAndAttemptCheckIn: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings", "eventTypes"))
    .use(requireCollections("subscriptions"))
    .use(requireBookingCollections("classPasses"))
    .input(z.object({ timeslotId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { timeslotId } = input;
      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));

      // Load with depth:2 so eventType.paymentMethods (and nested plan docs) are populated.
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        timeslotId,
        {
          depth: 2,
          overrideAccess: true,
          user: ctx.user,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${timeslotId} not found`,
        });
      }

      if (tenantId == null) tenantId = deriveTenantIdFromTimeslot(timeslot);
      if (tenantId)
        assertTimeslotBelongsToTenant(timeslot, tenantId, timeslotId);

      const timeslotTenantId = deriveTenantIdFromTimeslot(timeslot);

      const payloadReq = createPayloadLocalReqFromTrpc({
        payload: ctx.payload,
        user: ctx.user,
        headers: ctx.headers,
        tenantId,
      });

      // Child timeslots are handled on a dedicated page.
      const eventType =
        typeof timeslot.eventType === "object" && timeslot.eventType !== null
          ? (timeslot.eventType as any)
          : null;

      if (eventType) {
        await attachProductAllowLists(ctx.payload, eventType, {
          tenantId: timeslotTenantId,
        });
      }

      if (eventType?.type === "child") {
        return {
          shouldRedirect: false,
          bookedImmediately: false,
          error: "REDIRECT_TO_CHILDREN_BOOKING",
          redirectUrl: `/bookings/children/${timeslotId}`,
        };
      }

      // Already confirmed → treat as success so the user is redirected to /success.
      const existingConfirmed = await findSafe<Booking>(
        ctx.payload,
        "bookings",
        {
          where: {
            and: [
              { timeslot: { equals: timeslotId } },
              { user: { equals: ctx.user.id } },
              { status: { equals: "confirmed" } },
            ],
          },
          depth: 0,
          limit: 1,
          overrideAccess: true,
          user: ctx.user,
          req: payloadReq,
        },
      );
      if (existingConfirmed.docs.length > 0) {
        return { shouldRedirect: false, bookedImmediately: true, error: null };
      }

      const userId =
        typeof ctx.user.id === "string"
          ? parseInt(ctx.user.id, 10)
          : ctx.user.id;

      const bookOneSlot = async (extra: Record<string, unknown> = {}) =>
        createSafe<Booking>(
          ctx.payload,
          "bookings",
          {
            timeslot: Number(timeslotId),
            user: Number(userId),
            status: "confirmed",
            ...(timeslotTenantId != null ? { tenant: timeslotTenantId } : {}),
            ...extra,
          } as unknown as Record<string, unknown>,
          { overrideAccess: true },
        );

      const paymentMethods = eventType?.paymentMethods as
        | {
            allowedDropIn?: any;
            allowedPlans?: any[];
            allowedClassPasses?: any[];
            allowedCourses?: any[];
          }
        | undefined;

      const allowedPlanIds: number[] = (paymentMethods?.allowedPlans ?? [])
        .map((p: any) => (typeof p === "object" && p != null ? p.id : p))
        .filter((id: unknown): id is number => typeof id === "number");

      const hasPaymentMethods = Boolean(
        paymentMethods?.allowedDropIn ||
        allowedPlanIds.length > 0 ||
        (paymentMethods?.allowedClassPasses?.length ?? 0) > 0 ||
        (paymentMethods?.allowedCourses?.length ?? 0) > 0,
      );

      // No payment methods:
      // - In this codebase that includes the "pay at door" flow (no paymentMethods configured).
      // - Do NOT auto-book on page load; the client should show the booking UI so the user
      //   explicitly clicks "Book" to create the confirmed booking.
      if (!hasPaymentMethods) {
        return { shouldRedirect: false, bookedImmediately: false, error: null };
      }

      // Active subscription within session limit → book immediately.
      if (allowedPlanIds.length > 0) {
        const subs = await findSafe<Subscription>(
          ctx.payload,
          "subscriptions",
          {
            where: {
              and: [
                { user: { equals: ctx.user.id } },
                { plan: { in: allowedPlanIds } },
              ],
            },
            depth: 2,
            limit: 25,
            overrideAccess: true,
            user: ctx.user,
            req: payloadReq,
          },
        );

        const timeslotStart = new Date(timeslot.startTime);
        const usableSub = subs.docs.find((s: any) =>
          canUseSubscriptionForBooking(s?.status),
        );

        if (usableSub) {
          // Only auto-book when the plan explicitly restricts to 1 booking per timeslot.
          // null/undefined means unlimited — the user may want to book multiple spots,
          // so let them land on /bookings/[id] to pick their quantity.
          const planDoc = (usableSub as any).plan;
          const planSessions = planDoc?.sessionsInformation;
          const planMaxPerTimeslot = maxBookingsPerTimeslotForEventType(
            planSessions?.eventTypeOverrides,
            relationId(eventType),
            planSessions?.maxBookingsPerTimeslot,
          );
          if (planMaxPerTimeslot !== 1) {
            return {
              shouldRedirect: false,
              bookedImmediately: false,
              error: null,
            };
          }

          const limitReached = await hasReachedSubscriptionLimit(
            usableSub as any,
            ctx.payload,
            timeslotStart,
            relationId(eventType),
          );
          if (!limitReached) {
            await bookOneSlot({
              paymentMethodUsed: "subscription",
              subscriptionIdUsed: Number((usableSub as any).id),
            });
            return {
              shouldRedirect: false,
              bookedImmediately: true,
              error: null,
            };
          }
        }
      }

      // Valid class pass → book immediately, decrement 1 credit.
      const allowedClassPassTypeIds: number[] = (
        paymentMethods?.allowedClassPasses ?? []
      )
        .map((cp: any) => (typeof cp === "object" && cp != null ? cp.id : cp))
        .filter((id: unknown): id is number => typeof id === "number");

      if (allowedClassPassTypeIds.length > 0 && timeslotTenantId != null) {
        const now = new Date().toISOString();
        const passResult = await findSafe(
          ctx.payload,
          ctx.bookingsSlugs.classPasses,
          {
            where: {
              and: [
                { user: { equals: ctx.user.id } },
                { tenant: { equals: timeslotTenantId } },
                { type: { in: allowedClassPassTypeIds } },
                { status: { equals: "active" } },
                { expirationDate: { greater_than: now } },
              ],
            },
            limit: 50,
            depth: 1,
            sort: "expirationDate",
            overrideAccess: true,
          },
        );

        const usablePass = (
          filterValidClassPassesForTimeslot(
            timeslot as unknown as TimeslotLike,
            passResult.docs as ClassPassLike[],
            new Date(),
            1,
          ) as any[]
        )[0];

        if (usablePass != null) {
          // Do not auto-book class passes on booking-page load.
          // The booking UI (class pass tab) should confirm the booking explicitly,
          // which keeps upgrade/multi-step flows deterministic.
          return {
            shouldRedirect: false,
            bookedImmediately: false,
            error: null,
          };
        }
      }

      // Valid course enrollment → book immediately.
      // The course owns entitlement through its allowed event types.
      if (
        timeslotTenantId != null &&
        hasCollection(ctx.payload, ctx.bookingsSlugs.courseEnrollments)
      ) {
        const slotStartIso =
          typeof timeslot.startTime === "string"
            ? timeslot.startTime
            : new Date(
                timeslot.startTime as string | number | Date,
              ).toISOString();
        const enrollmentResult = await findSafe(
          ctx.payload,
          ctx.bookingsSlugs.courseEnrollments,
          {
            where: {
              and: [
                { user: { equals: ctx.user.id } },
                { tenant: { equals: timeslotTenantId } },
                { status: { equals: "active" } },
                { accessStartsAt: { less_than_equal: slotStartIso } },
                { accessEndsAt: { greater_than_equal: slotStartIso } },
              ],
            },
            limit: 10,
            depth: 2,
            sort: "accessEndsAt",
            overrideAccess: true,
            user: ctx.user,
            req: payloadReq,
          },
        );

        const lessonForFilter = {
          ...timeslot,
          eventType: eventType ?? timeslot.eventType,
        };
        const usableEnrollment = filterValidEnrollmentsForTimeslot(
          lessonForFilter as Parameters<
            typeof filterValidEnrollmentsForTimeslot
          >[0],
          enrollmentResult.docs as CourseEnrollmentLike[],
        )[0];

        if (usableEnrollment?.id != null) {
          await bookOneSlot(
            courseEnrollmentBookingFields(Number(usableEnrollment.id)),
          );
          return {
            shouldRedirect: false,
            bookedImmediately: true,
            error: null,
          };
        }
      }

      // Payment is required but the user has no valid entitlement — let the booking
      // page render so they can choose drop-in, subscribe, or buy a class pass.
      return { shouldRedirect: false, bookedImmediately: false, error: null };
    }),
  setMyBookingQuantityForTimeslot: protectedProcedure
    .use(requireBookingCollections("timeslots", "bookings"))
    .input(
      z.object({
        timeslotId: z.number(),
        desiredQuantity: z.number().min(0),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<Booking[]> => {
      const { timeslotId, desiredQuantity } = input;
      const tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));

      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        timeslotId,
        {
          depth: 0,
          overrideAccess: Boolean(tenantId),
          user: ctx.user,
        },
      );

      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Timeslot with id ${timeslotId} not found`,
        });
      }
      if (tenantId)
        assertTimeslotBelongsToTenant(timeslot, tenantId, timeslotId);

      const qtyTimeslotTenantId = deriveTenantIdFromTimeslot(timeslot);

      // Ensure eventType has paymentMethods if we need subscription-based quantity rules.
      if (hasCollection(ctx.payload, ctx.bookingsSlugs.eventTypes)) {
        const co = timeslot.eventType as any;
        const coId = typeof co === "object" && co != null ? co.id : co;
        const needsFetch =
          typeof co !== "object" ||
          co == null ||
          (typeof co === "object" &&
            co != null &&
            (co as any).paymentMethods === undefined);
        if (coId != null && needsFetch) {
          const populated = await findByIdSafe<EventType>(
            ctx.payload,
            ctx.bookingsSlugs.eventTypes,
            coId,
            {
              depth: 2,
              overrideAccess: Boolean(tenantId),
              user: ctx.user,
            },
          );
          if (populated) {
            (timeslot as any).eventType = populated as any;
          }
        }
      }

      if (timeslot.eventType && typeof timeslot.eventType === "object") {
        await attachProductAllowLists(
          ctx.payload,
          timeslot.eventType as {
            id?: unknown;
            paymentMethods?: Record<string, unknown> | null;
          },
          { tenantId: qtyTimeslotTenantId },
        );
      }

      const currentBookings = await findSafe<Booking>(ctx.payload, "bookings", {
        where: {
          timeslot: { equals: timeslotId },
          user: { equals: ctx.user.id },
          status: { not_equals: "cancelled" },
          ...(qtyTimeslotTenantId != null
            ? { tenant: { equals: qtyTimeslotTenantId } }
            : {}),
        },
        depth: 1,
        overrideAccess: true,
      });

      const filteredBookings = tenantId
        ? currentBookings.docs.filter((b: any) => {
            const docTid = getDocTenantId(b);
            return docTid === null || docTid === tenantId;
          })
        : currentBookings.docs;

      // Compute current confirmed bookings count
      const confirmedBookings = filteredBookings.filter(
        (booking) => booking.status === "confirmed",
      );
      const currentConfirmed = confirmedBookings.length;
      const hasCourseEnrollmentBooking = confirmedBookings.some(
        (booking: any) =>
          booking.paymentMethodUsed === "course_enrollment" ||
          booking.courseEnrollmentIdUsed != null,
      );

      // No-op: desired equals current
      if (desiredQuantity === currentConfirmed) {
        return confirmedBookings as Booking[];
      }

      // Increasing quantity: create additional bookings
      if (desiredQuantity > currentConfirmed) {
        if (hasCourseEnrollmentBooking) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Course enrollments allow only one booking per person per timeslot.",
          });
        }

        const additional = desiredQuantity - currentConfirmed;

        // Validate capacity
        const maxAdditional = timeslot.remainingCapacity || 0;
        if (additional > maxAdditional) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Cannot book more than ${maxAdditional} additional slot${maxAdditional !== 1 ? "s" : ""}. Only ${maxAdditional} available.`,
          });
        }

        // Enforce subscription allowMultipleBookingsPerTimeslot when adding confirmed bookings
        const maxSubQty = await getMaxSubscriptionQuantityPerTimeslot(
          Number(ctx.user.id),
          timeslot,
          ctx.payload,
        );
        if (maxSubQty != null) {
          const maxAdditionalFromSub = Math.max(0, maxSubQty);
          if (additional > maxAdditionalFromSub) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message:
                maxAdditionalFromSub === 0
                  ? "You already have the maximum bookings for this timeslot with your membership."
                  : `Your membership allows ${maxAdditionalFromSub} more slot${maxAdditionalFromSub !== 1 ? "s" : ""} for this timeslot. Reduce quantity.`,
            });
          }
        }

        // Create additional bookings
        const newBookings: Booking[] = [];
        const lastCreationIndex = additional - 1;
        for (let i = 0; i < additional; i++) {
          const booking = await createSafe<Booking>(
            ctx.payload,
            "bookings",
            {
              timeslot: Number(timeslotId),
              user: Number(ctx.user.id),
              status: "confirmed",
            },
            {
              // Same as createBookings: access and capacity already validated in this mutation.
              overrideAccess: true,
              context: {
                skipBookingSideEffects: i < lastCreationIndex,
                postBookingEmailBatch: {
                  batchSize: additional,
                  batchIndex: i,
                },
              },
            },
          );
          newBookings.push(booking as Booking);
        }

        // Fetch the newly created bookings with same depth as existing ones for consistency
        const newBookingIds = newBookings
          .map((b) => b.id)
          .filter((id): id is number => typeof id === "number");
        if (newBookingIds.length > 0) {
          const fetchedNewBookings = await findSafe<Booking>(
            ctx.payload,
            "bookings",
            {
              where: {
                id: { in: newBookingIds },
                ...(qtyTimeslotTenantId != null
                  ? { tenant: { equals: qtyTimeslotTenantId } }
                  : {}),
              },
              depth: 1,
              overrideAccess: true,
            },
          );

          // Return all confirmed bookings (existing + newly fetched with consistent depth)
          return [
            ...confirmedBookings,
            ...fetchedNewBookings.docs,
          ] as Booking[];
        }

        // Return all confirmed bookings (existing + new)
        return [...confirmedBookings, ...newBookings] as Booking[];
      }

      // Decreasing quantity: cancel some bookings (newest-first by createdAt)
      if (desiredQuantity < currentConfirmed) {
        const toCancel = currentConfirmed - desiredQuantity;

        // Sort confirmed bookings by createdAt descending (newest first)
        const sortedBookings = [...confirmedBookings].sort((a, b) => {
          const aTime = new Date(a.createdAt || 0).getTime();
          const bTime = new Date(b.createdAt || 0).getTime();
          return bTime - aTime; // Descending order
        });

        // Cancel the newest bookings
        const lastCancellationIndex =
          Math.min(toCancel, sortedBookings.length) - 1;
        for (let i = 0; i < toCancel && i < sortedBookings.length; i++) {
          const bookingToCancel = sortedBookings[i];
          if (!bookingToCancel) continue;

          const bookingId = bookingToCancel.id;
          if (!bookingId) continue;

          await updateSafe(
            ctx.payload,
            "bookings",
            bookingId as number,
            {
              status: "cancelled",
            },
            {
              overrideAccess: true,
              user: ctx.user,
              // Avoid sending waitlist emails for intermediate cancellations inside a bulk
              // quantity update, which otherwise runs the hook multiple times and can block.
              // skipBookingSideEffects skips waitlist/lockout work only — refund policy still
              // runs for each confirmed → cancelled booking (shared PaymentIntent siblings).
              context: {
                ...applyCustomerRefundPolicyContext,
                skipWaitlistEmails: i < lastCancellationIndex,
                skipBookingSideEffects: i < lastCancellationIndex,
              },
            },
          );
        }

        // Return remaining confirmed bookings
        const remainingBookings = sortedBookings.slice(toCancel);
        return remainingBookings as Booking[];
      }

      // Should never reach here, but return empty array as fallback
      return [];
    }),

  upsertCheckoutHold: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections(CHECKOUT_HOLD_COLLECTION_SLUG))
    .input(
      z.object({
        timeslotId: z.number(),
        quantity: z.number().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        { depth: 0, overrideAccess: true, user: ctx.user },
      );
      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Timeslot not found",
        });
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) {
        tenantId = deriveTenantIdFromTimeslot(timeslot);
      }
      if (tenantId != null) {
        assertTimeslotBelongsToTenant(timeslot, tenantId, input.timeslotId);
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Tenant context not found for timeslot",
        });
      }

      try {
        return await upsertCheckoutHoldService(ctx.payload, {
          timeslotId: input.timeslotId,
          userId: Number(ctx.user.id),
          tenantId,
          quantity: input.quantity,
          timeslotsSlug: ctx.bookingsSlugs
            .timeslots as import("payload").CollectionSlug,
          eventTypesSlug: ctx.bookingsSlugs
            .eventTypes as import("payload").CollectionSlug,
          bookingsSlug: ctx.bookingsSlugs
            .bookings as import("payload").CollectionSlug,
        });
      } catch (e) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            e instanceof Error ? e.message : "Failed to reserve checkout hold",
        });
      }
    }),

  adjustCheckoutHoldQuantity: protectedProcedure
    .use(requireBookingCollections("timeslots"))
    .use(requireCollections(CHECKOUT_HOLD_COLLECTION_SLUG))
    .input(
      z.object({
        timeslotId: z.number(),
        quantity: z.number().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const timeslot = await findByIdSafe<Timeslot>(
        ctx.payload,
        ctx.bookingsSlugs.timeslots,
        input.timeslotId,
        { depth: 0, overrideAccess: true, user: ctx.user },
      );
      if (!timeslot) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Timeslot not found",
        });
      }

      let tenantId = await resolveTenantId(ctx.payload, getTenantSlug(ctx));
      if (tenantId == null) tenantId = deriveTenantIdFromTimeslot(timeslot);
      if (tenantId == null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Tenant context not found for timeslot",
        });
      }

      try {
        return await adjustCheckoutHoldQuantityService(ctx.payload, {
          timeslotId: input.timeslotId,
          userId: Number(ctx.user.id),
          tenantId,
          quantity: input.quantity,
          timeslotsSlug: ctx.bookingsSlugs
            .timeslots as import("payload").CollectionSlug,
          eventTypesSlug: ctx.bookingsSlugs
            .eventTypes as import("payload").CollectionSlug,
          bookingsSlug: ctx.bookingsSlugs
            .bookings as import("payload").CollectionSlug,
        });
      } catch (e) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            e instanceof Error ? e.message : "Failed to adjust checkout hold",
        });
      }
    }),

  releaseCheckoutHold: protectedProcedure
    .use(requireCollections(CHECKOUT_HOLD_COLLECTION_SLUG))
    .input(z.object({ timeslotId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return releaseCheckoutHoldService(ctx.payload, {
        timeslotId: input.timeslotId,
        userId: Number(ctx.user.id),
      });
    }),

  extendCheckoutHold: protectedProcedure
    .use(requireCollections(CHECKOUT_HOLD_COLLECTION_SLUG))
    .input(z.object({ timeslotId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await extendCheckoutHoldService(ctx.payload, {
          timeslotId: input.timeslotId,
          userId: Number(ctx.user.id),
        });
      } catch (e) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            e instanceof Error ? e.message : "Failed to extend checkout hold",
        });
      }
    }),

  getActiveCheckoutHold: protectedProcedure
    .use(requireCollections(CHECKOUT_HOLD_COLLECTION_SLUG))
    .input(z.object({ timeslotId: z.number() }))
    .query(async ({ ctx, input }) => {
      const hold = await getActiveCheckoutHoldService(ctx.payload, {
        timeslotId: input.timeslotId,
        userId: Number(ctx.user.id),
      });
      if (!hold) return null;
      return {
        id: hold.id,
        quantity: hold.quantity,
        expiresAt: hold.expiresAt,
        status: hold.status,
      };
    }),
} satisfies TRPCRouterRecord;
