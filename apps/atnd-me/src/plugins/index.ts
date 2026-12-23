import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { beforeFormEmail } from '@/lib/resend/beforeFormEmail'
import { withEmailFromValidationInFields } from '@/fields/withEmailFromValidation'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { searchPlugin } from '@payloadcms/plugin-search'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { sentryPlugin } from '@payloadcms/plugin-sentry'
import type { Config, Field, Payload } from 'payload'
import { Plugin } from 'payload'
import * as Sentry from '@sentry/nextjs'
import { revalidateRedirects } from '@/hooks/revalidateRedirects'
import { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { defaultLexical } from '@/fields/defaultLexical'
import { postBookingEmailsField } from '@/fields/postBookingEmailFields'
import { triggerPostBookingEmailAfterChange } from '@/lib/post-booking-email/maybe-trigger-post-booking-email'
import { searchFields } from '@/search/fieldOverrides'
import { beforeSyncWithSearch } from '@/search/beforeSync'
import { checkRole } from '@repo/shared-utils'
import type { User as SharedUser } from '@repo/shared-types'
import { filterSchedulerGlobal } from './filter-scheduler-global'
import { clearableTenantPlugin } from '@repo/plugin-clearable-tenant'
import { requireStripeConnectForPayments } from '@/hooks/requireStripeConnectForPayments'
import { validateEventTypeNameUniqueWithinTenant } from '@/hooks/validateEventTypeNameUniqueWithinTenant'
import { validateTimeslotBranchMatchesTenant } from '@/hooks/validateTimeslotBranchMatchesTenant'
import { withTimeslotBranchFields } from '@/fields/timeslotBranchFields'
import { withTimeslotTenantTimeFields } from '@/fields/timeslotTenantTimeFields'
import { formatTimeslotAdminTitle } from '@/utilities/formatTimeslotAdminTitle'
import { getTenantIdForCreateRequest } from '@/utilities/getTenantContext'
import { bookingsPlugin } from '@repo/bookings-plugin'
import { timeslotsRead } from '@/access/timeslotsRead'
import {
  timeslotsCreateAccess,
  timeslotsDeleteAccess,
  timeslotsUpdateAccess,
} from '@/access/timeslotsWriteAccess'
import {
  tenantScopedCreate,
  tenantScopedUpdate,
  tenantScopedDelete,
  tenantScopedReadFiltered,
  tenantScopedPublicReadStrict,
  getUserTenantIds,
  getTenantMembershipIdsFromUserDoc,
  loadUserDocForTenantMembership,
  resolveTenantIdFromRequest,
  type RequestLike,
} from '../access/tenant-scoped'
import { mergeRequestCookies } from '@/utilities/cookiesFromHeaders'
import {
  productsRequireStripeConnectRead,
  productsRequireStripeConnectCreate,
  productsRequireStripeConnectUpdate,
  productsRequireStripeConnectDelete,
  productsRequireStripeConnectAdmin,
  adminOnlyFieldAccess,
  adminOrTenantAdminFieldAccess,
} from '../access/productsRequireStripeConnect'
import { isAdmin } from '@/access/userTenantAccess'
import {
  classPassPurchasesAdminAccess,
  classPassPurchasesReadAccess,
  classPassPurchasesCreateAccess,
  classPassPurchasesUpdateAccess,
  classPassPurchasesDeleteAccess,
} from '../access/classPassPurchases'
import { plansReadWithSoftDelete } from '../access/plansWithSoftDelete'
import { classPassTypesReadWithSoftDelete } from '../access/classPassTypesWithSoftDelete'
import {
  planBeforeValidateStripeConnect,
  classPassTypeBeforeValidateStripeConnect,
} from '@/hooks/requireTenantStripeConnectForPricedProducts'
import { planAfterChangeSyncToStripe, planBeforeDeleteArchive } from '@/hooks/plansStripeSync'
import {
  classPassTypeAfterChangeSyncToStripe,
  classPassTypeBeforeDeleteArchive,
} from '@/hooks/classPassTypesStripeSync'
import { getStripeAccountIdForRequest } from '@/lib/stripe-connect/getStripeAccountIdForRequest'
import {
  bookingCreateAccessWithPaymentValidation,
  bookingUpdateAccessWithPaymentValidation,
} from '../access/bookingAccess'
import { bookingReadAccess } from '../access/bookingReadAccess'
import { privateBillingReadAccess } from '../access/privateBillingReadAccess'
import {
  isStaffOnlyUser,
  userTenantRead,
  userTenantUpdate,
  tenantOrgPayloadAdminAccess,
} from '../access/userTenantAccess'
import { calculateBookingFeeAmount } from '@/lib/stripe-connect/bookingFee'
import {
  bookingsPaymentsPlugin,
  createDecrementClassPassHook,
  getClassPassIdFromBookingTransaction,
  createBookingTransactionOnCreate,
  createApplyRefundPolicyOnCancelHook,
} from '@repo/bookings-payments'
import { refundCancelPaymentIntent } from '@/lib/stripe-connect/refundCancelPaymentIntent'
import { shouldApplyCancelRefundForActor } from '@/lib/refund-policy/should-apply-cancel-refund'
import { payloadAuth } from './better-auth'
import { addBetterAuthOAuthCollections } from './add-better-auth-oauth-collections'
import { fixBetterAuthTimestamps } from '@repo/better-auth-config/fix-better-auth-timestamps'
import { fixBetterAuthRoleField } from './fix-better-auth-role-field'
import { fixBetterAuthImageField } from './fix-better-auth-image-field'
import { fixBetterAuthAfterReadHooks } from './fix-better-auth-after-read-hooks'
import { hideBetterAuthCollectionsFromTenantAdmins } from './hide-better-auth-collections-from-tenant-admins'
import { hideStaffNavCollections } from './hide-staff-nav-collections'
import { hideWebsiteCollectionsFromTenantAdmins } from './hide-website-collections-from-tenant-admins'
import { staffRosterUsersFieldAccessPlugin } from './staff-roster-users-field-access'
import { classPassSearchPlaceholderPlugin } from './class-pass-search-placeholder'
import { simplifyUsersAdminForTenantAdminsPlugin } from './simplify-users-admin-for-tenant-admins'
import { tenantScopeFormSubmissions } from './tenant-scope-form-submissions'
import { s3Storage } from '@payloadcms/storage-s3'
import { getActiveR2Config } from '@/lib/storage/config'
import { syncStaffPublicMediaPlugin } from './sync-staff-public-media'
import { staffMemberUserFilterOptions } from '@/utilities/staffMemberUserFilterOptions'

import { Page, Post, Tenant } from '@/payload-types'
import { getAbsoluteURL, getServerSideURL, getTenantSiteURL } from '@/utilities/getURL'
import { ATND_ME_BOOKINGS_COLLECTION_SLUGS } from '@/constants/bookings-collection-slugs'
import { courseEmailsField } from '@/fields/courseEmailFields'
import { triggerCourseEmailAfterChange } from '@/lib/course-email/maybe-trigger-course-email'
import { sortAdminNavGroupsPlugin } from './sort-admin-nav-groups'
import { userDataImportExportPlugin } from './import-export'
import { tenantScopedExportJobsPlugin } from './tenant-scoped-export-jobs'
import { disableSensitiveUserExportFields } from './disable-sensitive-user-export-fields'

const generateTitle: GenerateTitle<Post | Page> = ({ doc }) => {
  return doc?.title ? `${doc.title} | ATND` : 'ATND'
}

const generateURL: GenerateURL<Post | Page> = ({ doc }) => {
  if (!doc || typeof doc !== 'object') return getServerSideURL()

  const page = doc as Partial<Page>
  const tenant = page?.tenant && typeof page.tenant === 'object' ? (page.tenant as Tenant) : null
  const baseURL = getTenantSiteURL(tenant)
  const isRootPage = page?.slug === 'root' && !tenant
  const isTenantHomePage = page?.slug === 'home' && Boolean(tenant)

  if (isRootPage || isTenantHomePage) {
    return baseURL
  }

  const slug = page.slug
  if (!slug) return getServerSideURL()

  const isPayloadPage = 'layout' in doc && Array.isArray((doc as Page).layout)
  const pathname = isPayloadPage ? `/${slug}` : `/posts/${slug}`
  return getAbsoluteURL(pathname, baseURL)
}

async function resolveTenantIdForAssignOnCreate(req: {
  context?: Record<string, unknown>
  cookies?: { get: (name: string) => { value?: string } | undefined }
  headers?: Headers
  payload: Payload
  user?: unknown
}): Promise<number | string | null> {
  const cookies = mergeRequestCookies(req.cookies, req.headers)
  const requestLike: RequestLike = {
    context: req.context,
    cookies,
    headers: req.headers,
    payload: req.payload,
    user: req.user,
  }

  const fromRequest = await resolveTenantIdFromRequest(requestLike)
  if (fromRequest != null) return fromRequest

  const fromContext = await getTenantIdForCreateRequest(req.payload, {
    context: req.context,
    cookies,
    headers: req.headers,
  })
  if (fromContext != null && fromContext !== '') return fromContext

  const user = req.user
  if (!user) return null

  let membershipIds = getTenantMembershipIdsFromUserDoc(user)
  if (membershipIds.length === 0) {
    const idRaw =
      typeof user === 'object' && user !== null && 'id' in user
        ? (user as { id: unknown }).id
        : null
    const uid =
      typeof idRaw === 'number' ? idRaw : typeof idRaw === 'string' ? parseInt(idRaw, 10) : NaN
    if (Number.isFinite(uid)) {
      const fullUser = await loadUserDocForTenantMembership(req.payload, uid)
      if (fullUser) membershipIds = getTenantMembershipIdsFromUserDoc(fullUser)
    }
  }

  if (membershipIds.length === 1) return membershipIds[0]!

  return null
}

async function assignTenantOnCreateFromRequest({
  data,
  operation,
  req,
}: {
  data: Record<string, unknown> | undefined
  operation: 'create' | 'update'
  req: {
    context?: Record<string, unknown>
    cookies?: { get: (name: string) => { value?: string } | undefined }
    headers?: Headers
    payload: Payload
    user?: unknown
  }
}) {
  if (operation !== 'create' || !data) return data

  const tenantId = await resolveTenantIdForAssignOnCreate(req)
  if (tenantId == null || tenantId === '') return data

  const existing = data.tenant
  if (existing != null && existing !== '' && String(existing) === String(tenantId)) {
    return data
  }

  // Prefer request-resolved tenant when the hidden form field is empty (common on www custom
  // domains where Payload REST does not populate req.cookies).
  if (existing == null || existing === '') {
    data.tenant = tenantId
    return data
  }

  return data
}

function createTenantSelectorSyncField(): Field {
  return {
    name: '_tenantSelectorSync',
    type: 'ui',
    admin: {
      position: 'sidebar',
      components: {
        Field: '@repo/plugin-clearable-tenant/client#SyncTenantSelectorToFormField',
      },
    },
  }
}

function createTenantRelationshipField(): Field {
  return {
    name: 'tenant',
    type: 'relationship',
    relationTo: 'tenants',
    required: true,
    label: 'Tenant',
    index: true,
    admin: {
      position: 'sidebar',
      hidden: true,
      description: 'Controlled by the tenant selector when creating tenant-scoped documents.',
    },
    filterOptions: ({ req }) => {
      const tenantIds = getUserTenantIds((req.user ?? null) as SharedUser | null)
      if (tenantIds === null) return true
      if (Array.isArray(tenantIds) && tenantIds.length > 0) {
        return { id: { in: tenantIds } }
      }
      return true
    },
  }
}

function withExplicitTenantSyncFields(defaultFields: Field[]): Field[] {
  const fields = [...defaultFields]

  if (!fields.some((field) => 'name' in field && field.name === 'tenant')) {
    fields.unshift(createTenantRelationshipField())
  }

  if (!fields.some((field) => 'name' in field && field.name === '_tenantSelectorSync')) {
    fields.push(createTenantSelectorSyncField())
  }

  return fields
}

type NestedFieldAccess = typeof adminOnlyFieldAccess

const stripeManagedSubscriptionFieldAccess = {
  update: ({ doc }: { doc?: Record<string, unknown> | null }) => !doc?.stripeSubscriptionId,
}

function withNestedFieldAccess(field: Field, access: NestedFieldAccess): Field {
  const next = { ...field, access } as Field

  if ('fields' in next && Array.isArray(next.fields)) {
    return {
      ...next,
      fields: next.fields.map((child) => withNestedFieldAccess(child, access)),
    } as Field
  }

  return next
}

/** Super-admin only: field access + admin UI condition (tenant org admins have derived global `admin`). */
function withSuperAdminOnlyField(field: Field): Field {
  const prev = field as Field & {
    admin?: { condition?: (data: unknown, siblingData: unknown, context: { user?: unknown }) => boolean }
  }
  const prevCond = prev.admin?.condition
  return {
    ...field,
    access: adminOnlyFieldAccess,
    admin: {
      ...prev.admin,
      condition: (data: unknown, siblingData: unknown, context: { user?: unknown }) => {
        if (!isAdmin(context?.user)) return false
        return typeof prevCond === 'function' ? prevCond(data, siblingData, context) : true
      },
    },
  } as Field
}

function lockStripeManagedSubscriptionFields(field: Field): Field {
  const name = 'name' in field ? field.name : undefined
  const next = { ...field } as Field

  if (name === 'skipSync') {
    return withSuperAdminOnlyField(next)
  }

  if (name === 'status' || name === 'cancelAt' || name === 'startDate' || name === 'endDate') {
    return {
      ...next,
      access: {
        ...('access' in next && typeof next.access === 'object' && next.access ? next.access : {}),
        ...stripeManagedSubscriptionFieldAccess,
      },
    } as Field
  }

  if ('fields' in next && Array.isArray(next.fields)) {
    return {
      ...next,
      fields: next.fields.map((child) => lockStripeManagedSubscriptionFields(child)),
    } as Field
  }

  return next
}

export const plugins: Plugin[] = [
  redirectsPlugin({
    collections: ['pages', 'posts'],
    overrides: {
      // @ts-expect-error - This is a valid override, mapped fields don't resolve to the same type
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'from') {
            return {
              ...field,
              admin: {
                description: 'You will need to rebuild the website when changing this field.',
              },
            }
          }
          return field
        })
      },
      hooks: {
        afterChange: [revalidateRedirects],
      },
    },
  }),
  nestedDocsPlugin({
    collections: ['categories'],
    generateURL: (docs) => docs.reduce((url, doc) => `${url}/${doc.slug}`, ''),
  }),
  seoPlugin({
    generateTitle,
    generateURL,
  }),
  formBuilderPlugin({
    beforeEmail: beforeFormEmail,
    fields: {
      payment: false,
    },
    formOverrides: {
      admin: { group: 'Website' },
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'confirmationMessage') {
            return {
              ...field,
              editor: defaultLexical,
            }
          }
          if ('name' in field && field.name === 'emails' && field.type === 'array') {
            return {
              ...field,
              fields: withEmailFromValidationInFields(field.fields),
            }
          }
          return field
        })
      },
      access: {
        admin: tenantOrgPayloadAdminAccess,
        read: tenantScopedReadFiltered,
        create: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedCreate(args)
        },
        update: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedUpdate(args)
        },
        delete: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedDelete(args)
        },
      },
    },
    formSubmissionOverrides: {
      admin: { group: 'Website' },
      access: {
        admin: tenantOrgPayloadAdminAccess,
        read: tenantScopedReadFiltered,
        create: () => true, // Allow public form submissions
        update: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedUpdate(args)
        },
        delete: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedDelete(args)
        },
      },
    },
  }),
  searchPlugin({
    collections: ['posts'],
    beforeSync: beforeSyncWithSearch,
    searchOverrides: {
      fields: ({ defaultFields }) => {
        return [...defaultFields, ...searchFields]
      },
    },
  }),
  // Payload Sentry plugin: captures Payload API/admin/hooks errors and sends to Sentry.
  // Requires Sentry Next.js setup (sentry.client/server.config) and SENTRY_DSN in production.
  sentryPlugin({
    Sentry,
  }),
  payloadAuth(),
  // Must run after `payloadAuth()` so the Better Auth collections exist.
  addBetterAuthOAuthCollections(),
  fixBetterAuthTimestamps(),
  // Restrict who can edit the Better Auth `role` field (RBAC lives on `role` only).
  fixBetterAuthRoleField(),
  // Convert Better Auth text `image` into a media upload (staff photos migrate here).
  fixBetterAuthImageField(),
  // Exclude credential/session secrets from import-export output.
  disableSensitiveUserExportFields(),
  // Must run after fixBetterAuthRoleField and all other plugins so the
  // afterRead hooks aren't dropped again by a later plugin pass.
  fixBetterAuthAfterReadHooks(),
  // Hide Better Auth collections (accounts, sessions, verifications) from tenant-admins; only full admins see them
  hideBetterAuthCollectionsFromTenantAdmins(),
  // Hide platform website management collections from tenant-admins.
  hideWebsiteCollectionsFromTenantAdmins(),
  // Hide ban/accounts/sessions/raw Stripe noise on Users for tenant admins.
  simplifyUsersAdminForTenantAdminsPlugin(),
  bookingsPlugin({
    enabled: true,
    slugs: ATND_ME_BOOKINGS_COLLECTION_SLUGS,
    reservedCapacityMode: 'checkout-holds',
    checkoutHoldCollection: 'booking-checkout-holds',
    timeslotOverrides: {
      versions: false,
      // Relationship pickers (e.g. Event page block) show a readable date/time title.
      // Must spread plugin defaults so we keep the custom TimeslotAdmin list view.
      admin: {
        group: 'Bookings',
        useAsTitle: 'adminTitle',
        // Keep timeslots out of Lexical internal-link / relationship pickers.
        enableRichTextLink: false,
        enableRichTextRelationship: false,
        components: {
          views: {
            list: {
              Component:
                '@repo/bookings-plugin/src/components/lessons/timeslot-admin#TimeslotAdmin',
            },
          },
        },
        pagination: {
          defaultLimit: 100,
        },
      },
      indexes: [{ fields: ['startTime', 'tenant'] }, { fields: ['tenant', 'branch', 'startTime'] }],
      fields: ({ defaultFields }) => [
        ...withTimeslotBranchFields(
          withTimeslotTenantTimeFields(withExplicitTenantSyncFields(defaultFields)).map((f): Field => {
            if ('name' in f && f.name === 'eventType') return { ...f, label: 'Event Type' } as Field
            if ('name' in f && f.name === 'staffMember') {
              return {
                ...f,
                relationTo: 'users',
                filterOptions: staffMemberUserFilterOptions as any,
              } as Field
            }
            if ('type' in f && f.type === 'row' && 'fields' in f && Array.isArray(f.fields)) {
              return {
                ...f,
                fields: f.fields.map((inner) => {
                  if ('name' in inner && inner.name === 'staffMember') {
                    return {
                      ...inner,
                      relationTo: 'users',
                      filterOptions: staffMemberUserFilterOptions as any,
                    }
                  }
                  return inner
                }),
              } as Field
            }
            return f as Field
          }),
        ),
        {
          name: 'adminTitle',
          type: 'text',
          admin: {
            hidden: true,
            disableListColumn: true,
            readOnly: true,
          },
          hooks: {
            beforeChange: [
              ({ siblingData }) => {
                const doc = (siblingData ?? {}) as Record<string, unknown>
                const tenantTz =
                  doc.tenant && typeof doc.tenant === 'object' && doc.tenant !== null
                    ? (doc.tenant as { timeZone?: string | null }).timeZone
                    : null
                const branchTz =
                  doc.branch && typeof doc.branch === 'object' && doc.branch !== null
                    ? (doc.branch as { timeZone?: string | null }).timeZone
                    : null
                return (
                  formatTimeslotAdminTitle({
                    startTime: doc.startTime as string | undefined,
                    endTime: doc.endTime as string | undefined,
                    timeZone: branchTz || tenantTz,
                  }) ?? undefined
                )
              },
            ],
            afterRead: [
              ({ value, siblingData, data }) => {
                if (typeof value === 'string' && value.trim()) return value
                const doc = (siblingData ?? data ?? {}) as Record<string, unknown>
                const tenantTz =
                  doc.tenant && typeof doc.tenant === 'object' && doc.tenant !== null
                    ? (doc.tenant as { timeZone?: string | null }).timeZone
                    : null
                const branchTz =
                  doc.branch && typeof doc.branch === 'object' && doc.branch !== null
                    ? (doc.branch as { timeZone?: string | null }).timeZone
                    : null
                return (
                  formatTimeslotAdminTitle({
                    startTime: doc.startTime as string | undefined,
                    endTime: doc.endTime as string | undefined,
                    timeZone: branchTz || tenantTz,
                  }) ?? (typeof doc.startTime === 'string' ? doc.startTime : value)
                )
              },
            ],
          },
        },
      ],
      hooks: ({ defaultHooks }) => {
        const d = defaultHooks as Record<string, unknown>
        return {
          ...defaultHooks,
          beforeValidate: [
            async ({
              data,
              operation,
              req,
            }: {
              data?: Record<string, unknown>
              operation: 'create' | 'update'
              req: {
                context?: Record<string, unknown>
                cookies?: { get: (name: string) => { value?: string } | undefined }
                headers?: Headers
                payload: Payload
              }
            }) =>
              await assignTenantOnCreateFromRequest({
                data: data as Record<string, unknown> | undefined,
                operation,
                req,
              }),
            validateTimeslotBranchMatchesTenant,
            ...(Array.isArray(d?.beforeValidate) ? d.beforeValidate : []),
          ],
          afterRead: [
            ...(Array.isArray(d?.afterRead) ? d.afterRead : []),
            ({ doc }: { doc: Record<string, unknown> }) => {
              if (!doc?.startTime) return doc
              const tenantTz =
                doc.tenant && typeof doc.tenant === 'object' && doc.tenant !== null
                  ? (doc.tenant as { timeZone?: string | null }).timeZone
                  : null
              const branchTz =
                doc.branch && typeof doc.branch === 'object' && doc.branch !== null
                  ? (doc.branch as { timeZone?: string | null }).timeZone
                  : null
              const title = formatTimeslotAdminTitle({
                startTime: doc.startTime as string,
                endTime: doc.endTime as string | undefined,
                timeZone: branchTz || tenantTz,
              })
              if (title) doc.adminTitle = title
              return doc
            },
          ],
        }
      },
      access: ({ defaultAccess }) => ({
        ...defaultAccess,
        read: timeslotsRead, // Preserve tenant scoping while hiding past/inactive timeslots from public schedule
        create: timeslotsCreateAccess,
        update: timeslotsUpdateAccess,
        delete: timeslotsDeleteAccess,
      }),
    },
    eventTypesOverrides: {
      labels: {
        singular: 'Event Type',
        plural: 'Event Types',
      },
      access: ({ defaultAccess }) => ({
        ...defaultAccess,
        // Staff operate timeslots; event-type config stays out of their sidebar.
        admin: tenantOrgPayloadAdminAccess,
        read: tenantScopedPublicReadStrict,
        create: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedCreate(args)
        },
        update: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedUpdate(args)
        },
        delete: async (args) => {
          if (isStaffOnlyUser(args.req.user)) return false
          return tenantScopedDelete(args)
        },
      }),
      fields: ({ defaultFields }) => [
        ...withExplicitTenantSyncFields(defaultFields).map((f) => {
          if ('name' in f && f.name === 'name') return { ...f, unique: false }
          if ('name' in f && f.name === 'places' && 'type' in f && f.type === 'number') {
            return {
              ...f,
              admin: {
                ...f.admin,
                description: 'How many people can book this event type?',
              },
            }
          }
          return f
        }),
        {
          name: 'paymentMethods',
          type: 'group',
          label: 'Payment Methods',
          admin: {
            description:
              'Configure how customers can pay for this event type. Add a drop-in price, allowed class pass types, or membership plans. Connect Stripe to enable payments.',
            components: {
              Field: '@/components/admin/RequireStripeConnectField',
            },
          },
          fields: [
            // allowedDropIn, allowedClassPasses, allowedPlans injected by @repo/bookings-payments
          ],
        },
        postBookingEmailsField,
      ],
      hooks: ({ defaultHooks }) => {
        const d = defaultHooks as Record<string, unknown>
        return {
          ...defaultHooks,
          beforeValidate: [
            async ({
              data,
              operation,
              req,
            }: {
              data?: Record<string, unknown>
              operation: 'create' | 'update'
              req: {
                context?: Record<string, unknown>
                cookies?: { get: (name: string) => { value?: string } | undefined }
                headers?: Headers
                payload: Payload
              }
            }) =>
              await assignTenantOnCreateFromRequest({
                data: data as Record<string, unknown> | undefined,
                operation,
                req,
              }),
            validateEventTypeNameUniqueWithinTenant,
            ...(Array.isArray(d?.beforeValidate) ? d.beforeValidate : []),
          ],
          beforeChange: [
            ...(Array.isArray(d?.beforeChange) ? d.beforeChange : []),
            requireStripeConnectForPayments,
          ],
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- plugin HooksConfig omits beforeChange
        } as any
      },
    },
    bookingOverrides: {
      // Admin analytics: confirmed + timeslot IN (...). Tenant-scoped dashboard: tenant + same filters.
      indexes: [
        { fields: ['timeslot', 'status'] },
        { fields: ['tenant', 'timeslot', 'status'] },
        { fields: ['status', 'tenant', 'timeslot'] },
        { fields: ['status', 'user', 'timeslot'] },
      ],
      fields: ({ defaultFields }) => [
        ...defaultFields,
        {
          name: 'paymentMethodUsed',
          type: 'select',
          label: 'Payment method (set at create)',
          options: [
            { label: 'Stripe', value: 'stripe' },
            { label: 'Class pass', value: 'class_pass' },
            { label: 'Subscription', value: 'subscription' },
            { label: 'Course enrollment', value: 'course_enrollment' },
          ],
          required: false,
          admin: {
            description:
              'Set by API when creating; used to create a booking-transaction. Hidden from normal create flow.',
          },
        },
        {
          name: 'classPassIdUsed',
          type: 'number',
          label: 'Class pass id (set at create)',
          required: false,
          admin: {
            description:
              'Set when paymentMethodUsed is class_pass; used to decrement the correct pass.',
            condition: (_: unknown, sibling: { paymentMethodUsed?: string }) =>
              sibling?.paymentMethodUsed === 'class_pass',
          },
        },
        {
          name: 'subscriptionIdUsed',
          type: 'number',
          label: 'Subscription id (set at create)',
          required: false,
          admin: {
            description:
              'Set when paymentMethodUsed is subscription; used to create a booking-transaction referencing the subscription.',
            condition: (_: unknown, sibling: { paymentMethodUsed?: string }) =>
              sibling?.paymentMethodUsed === 'subscription',
          },
        },
        {
          name: 'courseEnrollmentIdUsed',
          type: 'number',
          label: 'Course enrollment id (set at create)',
          required: false,
          admin: {
            description:
              'Set when paymentMethodUsed is course_enrollment; links the booking to the enrollment used.',
            condition: (_: unknown, sibling: { paymentMethodUsed?: string }) =>
              sibling?.paymentMethodUsed === 'course_enrollment',
          },
        },
      ],
      hooks: ({ defaultHooks }) => ({
        ...defaultHooks,
        beforeValidate: [
          ...(defaultHooks.beforeValidate || []),
          // Auto-set tenant from timeslot for multi-tenant support
          async ({ req, data, operation }) => {
            if (operation === 'create' && data?.timeslot && !data?.tenant) {
              const timeslotId =
                typeof data.timeslot === 'object' ? data.timeslot.id : data.timeslot
              const timeslot = await req.payload.findByID({
                collection: ATND_ME_BOOKINGS_COLLECTION_SLUGS.timeslots,
                id: timeslotId,
                depth: 0,
              })
              if (timeslot?.tenant) {
                const tenantId =
                  typeof timeslot.tenant === 'object' && timeslot.tenant !== null
                    ? timeslot.tenant.id
                    : timeslot.tenant
                if (tenantId) {
                  data.tenant = tenantId
                }
              }
            }
            return data
          },
        ],
        afterChange: [
          ...(defaultHooks.afterChange || []),
          createBookingTransactionOnCreate(),
          createDecrementClassPassHook({
            getClassPassIdToDecrement: getClassPassIdFromBookingTransaction(),
          }),
          createApplyRefundPolicyOnCancelHook({
            refundStripePaymentIntent: refundCancelPaymentIntent,
            shouldApplyRefundPolicy: ({ req }) =>
              shouldApplyCancelRefundForActor(req.user),
          }),
          triggerPostBookingEmailAfterChange,
        ],
      }),
      access: ({ defaultAccess }) => ({
        ...defaultAccess,
        // Bookings are private. The timeslot endpoint enforces this access when
        // returning booking records after authorizing the timeslot.
        read: bookingReadAccess,
        create: bookingCreateAccessWithPaymentValidation, // Step 3: payment validation (Connect required when payments enabled)
        update: bookingUpdateAccessWithPaymentValidation,
      }),
    },
  }),
  // Payments features from @repo/bookings-payments; tenant-scoped access for multi-tenant
  bookingsPaymentsPlugin({
    classPass: {
      enabled: true,
      eventTypesSlug: 'event-types',
      // Ensure admin product pickers (Stripe product dropdown) are tenant-scoped (no platform fallback)
      productsProxyScope: 'connect',
      bookingTransactionsOverrides: {
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: privateBillingReadAccess,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
      },
      classPassesOverrides: {
        access: {
          admin: classPassPurchasesAdminAccess,
          read: classPassPurchasesReadAccess,
          create: classPassPurchasesCreateAccess,
          update: classPassPurchasesUpdateAccess,
          delete: classPassPurchasesDeleteAccess,
        },
      },
      classPassTypesOverrides: {
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: classPassTypesReadWithSoftDelete,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
        fields: ({ defaultFields }) =>
          [
            ...defaultFields.map((field) => {
              const name = 'name' in field ? field.name : undefined
              if (name === 'priceInformation') {
                return withNestedFieldAccess(field, adminOrTenantAdminFieldAccess)
              }
              if (name === 'skipSync') {
                return withSuperAdminOnlyField(field)
              }
              if (name === 'stripeProductId' || name === 'priceJSON') {
                return { ...field, access: adminOnlyFieldAccess }
              }
              return field
            }),
            {
              name: 'stripeProductDashboardLink',
              type: 'ui',
              admin: {
                position: 'sidebar',
                components: {
                  Field: {
                    path: '@/components/admin/StripeDashboardLinkField#StripeDashboardLinkField',
                    clientProps: {
                      target: 'product',
                      label: 'View product in Stripe',
                    },
                  },
                },
              },
            },
            { name: 'deletedAt', type: 'date', admin: { hidden: true }, label: 'Deleted At' },
          ] as Field[],
        hooks: ({ defaultHooks }) => ({
          ...defaultHooks,
          beforeValidate: [
            ...(defaultHooks.beforeValidate ?? []),
            classPassTypeBeforeValidateStripeConnect,
          ],
          afterChange: [classPassTypeAfterChangeSyncToStripe],
          beforeDelete: [classPassTypeBeforeDeleteArchive],
        }),
      },
      getStripeAccountIdForRequest,
    },
    courses: {
      enabled: true,
      eventTypesSlug: 'event-types',
      coursesOverrides: {
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: productsRequireStripeConnectRead,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
        fields: ({ defaultFields }) =>
          [
            ...defaultFields.map((field) => {
              const name = 'name' in field ? field.name : undefined
              if (name === 'priceInformation' || name === 'stripeProductId') {
                return name === 'priceInformation'
                  ? withNestedFieldAccess(field, adminOrTenantAdminFieldAccess)
                  : { ...field, access: adminOnlyFieldAccess }
              }
              return field
            }),
            courseEmailsField,
          ] as Field[],
      },
      courseEnrollmentsOverrides: {
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: privateBillingReadAccess,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
        hooks: ({ defaultHooks }) => ({
          ...defaultHooks,
          afterChange: [...(defaultHooks.afterChange ?? []), triggerCourseEmailAfterChange],
        }),
      },
    },
    // Drop-ins: single-use payment options per class option
    dropIns: {
      enabled: true,
      paymentMethodSlugs: ['event-types'],
      dropInsOverrides: {
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: productsRequireStripeConnectRead,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
      },
    },
    // Membership (subscriptions): recurring plans that grant access; sync job disabled (subscription lifecycle via Connect webhook)
    membership: {
      enabled: true,
      paymentMethodSlugs: ['event-types'],
      getStripeAccountIdForRequest,
      // Ensure the tenant's connected account is the merchant of record (no platform fallback)
      scope: 'connect',
      // Ensure the admin Stripe subscription picker lists from the tenant's connected account
      subscriptionsProxyScope: 'connect',
      syncStripeSubscriptions: false,
      getSubscriptionBookingFeeCents: async ({ payload, tenantId, classPriceAmountCents }) => {
        return calculateBookingFeeAmount({
          payload,
          tenantId,
          productType: 'subscription',
          classPriceAmount: classPriceAmountCents,
        })
      },
      plansOverrides: {
        // Payload validates the sort on event-type joins against field read access.
        // Price is private to admins. Managers can read the plan name.
        defaultSort: 'name',
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: plansReadWithSoftDelete,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
        fields: ({ defaultFields }) =>
          [
            ...defaultFields.map((field) => {
              const name = 'name' in field ? field.name : undefined
              if (name === 'priceInformation') {
                return withNestedFieldAccess(field, adminOrTenantAdminFieldAccess)
              }
              if (name === 'skipSync') {
                return withSuperAdminOnlyField(field)
              }
              if (name === 'stripeProductId' || name === 'priceJSON') {
                return { ...field, access: adminOnlyFieldAccess }
              }
              return field
            }),
            {
              name: 'stripeProductDashboardLink',
              type: 'ui',
              admin: {
                position: 'sidebar',
                components: {
                  Field: {
                    path: '@/components/admin/StripeDashboardLinkField#StripeDashboardLinkField',
                    clientProps: {
                      target: 'product',
                      label: 'View product in Stripe',
                    },
                  },
                },
              },
            },
            { name: 'deletedAt', type: 'date', admin: { hidden: true }, label: 'Deleted At' },
          ] as Field[],
        hooks: ({ defaultHooks }) => ({
          ...defaultHooks,
          beforeValidate: [...(defaultHooks.beforeValidate ?? []), planBeforeValidateStripeConnect],
          afterChange: [planAfterChangeSyncToStripe],
          beforeDelete: [planBeforeDeleteArchive],
        }),
      },
      subscriptionOverrides: {
        access: {
          admin: productsRequireStripeConnectAdmin,
          read: privateBillingReadAccess,
          create: productsRequireStripeConnectCreate,
          update: productsRequireStripeConnectUpdate,
          delete: productsRequireStripeConnectDelete,
        },
        fields: ({ defaultFields }) =>
          [
            ...defaultFields.map((field) => lockStripeManagedSubscriptionFields(field)),
            {
              name: 'createStripeSubscriptionAction',
              type: 'ui',
              admin: {
                position: 'sidebar',
                components: {
                  Field:
                    '@/components/admin/CreateStripeSubscriptionButton#CreateStripeSubscriptionButton',
                },
              },
            },
            {
              name: 'stripeSubscriptionDashboardLink',
              type: 'ui',
              admin: {
                position: 'sidebar',
                components: {
                  Field: {
                    path: '@/components/admin/StripeDashboardLinkField#StripeDashboardLinkField',
                    clientProps: {
                      target: 'subscription',
                      label: 'View subscription in Stripe',
                    },
                  },
                },
              },
            },
            {
              name: 'stripeCustomerDashboardLink',
              type: 'ui',
              admin: {
                position: 'sidebar',
                components: {
                  Field: {
                    path: '@/components/admin/StripeDashboardLinkField#StripeDashboardLinkField',
                    clientProps: {
                      target: 'customer',
                      label: 'View customer in Stripe',
                    },
                  },
                },
              },
            },
          ] as Field[],
      },
    },
  }),
  // Must run after formBuilderPlugin to add tenant scoping hook to form-submissions
  tenantScopeFormSubmissions(),
  // Multi-tenant plugin must come AFTER bookingsPlugin so it can see the collections it creates
  multiTenantPlugin({
    tenantsSlug: 'tenants',
    cleanupAfterTenantDelete: false,
    // Opt out of baseListFilter on users so tenant selector doesn't filter the list.
    useUsersTenantFilter: false,
    // Use Tenants collection access from collections/Tenants (not the plugin wrapper).
    // Collection `read` is scoped to orgs the viewer administers (Users membership picker).
    // Cross-tenant user edits keep foreign membership rows via Users beforeValidate strip +
    // beforeChange merge (not by opening Tenants.read).
    useTenantsCollectionAccess: false,
    // Do not auto-add the tenants array to users — we place it manually in the Users collection
    // with a `roles` rowField so the consolidated tenants[n].roles structure is authoritative.
    tenantsArrayField: { includeDefaultField: false },
    // Bypass the plugin's default users constraint (tenants.tenant in [...]) so tenant-admins
    // can see users who registered at their domain or have a booking there, not only themselves.
    usersAccessResultOverride: async ({ accessKey, accessResult, ...args }) => {
      if (accessKey === 'read') return await userTenantRead(args)
      if (accessKey === 'update') return await userTenantUpdate(args)
      return accessResult
    },
    // Configure admin users to have access to all tenants
    userHasAccessToAllTenants: (user) => {
      if (!user) return false
      return checkRole(['super-admin'], user as unknown as SharedUser)
    },
    // Type assertion: multi-tenant plugin's types omit collections from @repo/bookings-payments
    collections: {
      // Standard collections
      pages: {
        // Plugin's built-in tenant field is always required (it uses validate() to enforce it).
        // We want "global" pages (no tenant) for the root domain landing page, so we provide
        // our own optional `tenant` field in the Pages collection instead.
        customTenantField: true,
      },
      timeslots: {
        customTenantField: true,
        tenantFieldOverrides: { admin: { disableBulkEdit: true } },
        // Disable the plugin's withTenantAccess wrapper for timeslots (timeslots).
        // Our custom `timeslotsRead` access function already handles all tenant scoping
        // (super-admin, tenant portal users with DB fallback, public/regular users via request context).
        // The plugin's wrapper causes a bug for authenticated better-auth users: their session
        // object has collection='users' but no `tenants` array (not saved to JWT), so
        // withTenantAccess generates { tenant: { in: [] } } which matches no documents.
        useTenantAccess: false,
      },
      'event-types': { customTenantField: true },
      bookings: {}, // Tenant-scoped for tracking which tenant bookings belong to
      // From @repo/bookings-payments
      'class-pass-types': {}, // Pass types (e.g. Fitness Only, Sauna Only); tenant-scoped
      'class-passes': {}, // Class passes; tenant-scoped
      courses: {}, // Course products; tenant-scoped
      'course-enrollments': {}, // Purchased course enrollments; tenant-scoped
      transactions: {}, // Payment records per booking (Stripe, class pass, subscription); tenant-scoped via plugin overrides
      'booking-checkout-holds': {}, // Ephemeral checkout capacity holds; tenant-scoped
      'drop-ins': {}, // Drop-in payment options; tenant-scoped
      plans: {}, // Membership plans (collection slug: plans); tenant-scoped
      'discount-codes': {}, // Phase 4.5: Stripe coupons + promotion codes; tenant-scoped
      'post-booking-email-deliveries': {}, // Post-booking email idempotency tracking
      'course-email-deliveries': {}, // Course email idempotency tracking
      'emergency-contacts': {}, // Family emergency contacts per account holder
      locations: {}, // Phase 7: branches/sites per tenant; tenant-scoped
      subscriptions: {}, // User subscriptions; tenant-scoped
      media: {}, // Tenant-scoped media uploads
      forms: {}, // Tenant-scoped for forms
      'form-submissions': {}, // Tenant-scoped for form submissions
      posts: { customTenantField: true },
      // Globals converted to collections (one per tenant). customTenantField so we can allow
      // optional tenant (null = root site navbar/footer) and clear it in the admin form.
      navbar: { isGlobal: true, customTenantField: true },
      footer: { isGlobal: true, customTenantField: true },
      // scheduler is NOT isGlobal — tenants may have one scheduler per branch (location).
      // The unique index on scheduler.tenant_id was dropped in migration 20260614_scheduler_multi_location.
      scheduler: {},
      // NOTE: users collection is NOT included here to avoid automatic tenant scoping
      // The plugin will still add a 'tenants' field (array) to users automatically
      // We use:
      // - registrationTenant (custom, singular): where user originally registered
      // - tenants (plugin-managed, plural): tenants user has access to
    } as Parameters<typeof multiTenantPlugin>[0]['collections'],
  }),
  // Clearable tenant selector: clear on dashboard/navbar/footer, modal when tenant required on create
  clearableTenantPlugin({
    rootDocCollections: ['navbar', 'footer'],
    collectionsRequireTenantOnCreate: [
      'timeslots',
      'event-types',
      'bookings',
      'class-pass-types',
      'class-passes',
      'courses',
      'course-enrollments',
      'transactions',
      'booking-checkout-holds',
      'drop-ins',
      'plans',
      'discount-codes',
      'locations',
      'subscriptions',
      'media',
      'forms',
      'form-submissions',
      'scheduler',
      'emergency-contacts',
    ],
    collectionsCreateRequireTenantForTenantAdmin: ['pages', 'posts', 'navbar', 'footer'],
    collectionsWithTenantField: [
      'pages',
      'posts',
      'navbar',
      'footer',
      'timeslots',
      'event-types',
      'bookings',
      'class-pass-types',
      'class-passes',
      'courses',
      'course-enrollments',
      'transactions',
      'booking-checkout-holds',
      'drop-ins',
      'plans',
      'discount-codes',
      'locations',
      'subscriptions',
      'media',
      'forms',
      'form-submissions',
      'scheduler',
      'emergency-contacts',
    ],
    documentTenantFieldName: 'tenant',
    // Used by the selector→document sync hook. We want tenant-admin autosave drafts
    // (Pages create flow) to pick up the selected tenant automatically, while still
    // keeping "no tenant" (base pages) effectively admin-only via the UI.
    // With per-tenant roles, admin/staff users no longer have global access — they are
    // scoped to their assigned tenants via tenants[n].roles. Only super-admin is truly global.
    userHasAccessToAllTenants: (user) => checkRole(['super-admin'], user as SharedUser),
  }),
  // Filter out the scheduler global that bookingsPlugin adds (we use a collection instead)
  filterSchedulerGlobal,
  // Phase 5.5: R2 storage for Media — via Worker (R2_WORKER_*) or direct S3 API when env is set
  ...((): Plugin[] => {
    const r2 = getActiveR2Config()
    if (!r2) return []
    return [
      s3Storage({
        bucket: r2.bucket,
        config: r2.config,
        collections: r2.collections,
      }),
    ]
  })(),
  syncStaffPublicMediaPlugin(),
  staffRosterUsersFieldAccessPlugin(),
  classPassSearchPlaceholderPlugin(),
  // Append the branch/site selector AFTER the tenant selector in beforeNavLinks.
  // The multi-tenant plugin appends TenantSelector to beforeNavLinks, so anything already in
  // the base config ends up above it. Running this plugin last guarantees the correct order:
  // NavHomeLink → TenantSelector → AdminBranchSiteSelector → (nav links).
  (config: Config): Config => {
    const admin = config.admin ?? {}
    const components = admin.components ?? {}
    const existing = Array.isArray(components.beforeNavLinks) ? components.beforeNavLinks : []
    return {
      ...config,
      admin: {
        ...admin,
        components: {
          ...components,
          beforeNavLinks: [...existing, '@/components/admin/AdminBranchSiteSelector'],
        },
      },
    }
  },
  // User data export — after multi-tenant access rules are applied.
  userDataImportExportPlugin(),
  tenantScopedExportJobsPlugin(),
  // Staff-only sidebar: Timeslots / Users / Emergency contacts (Payload nav uses admin.hidden).
  hideStaffNavCollections(),
  // Must run last so all plugin-added collections/globals get explicit groups and sort order.
  sortAdminNavGroupsPlugin(),
]
