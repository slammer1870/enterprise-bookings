/**
 * Step 2.6 – E2E: Tenant-admin "Connect Stripe" + connection status.
 * - Tenant-admin sees "Connect Stripe" when not connected.
 * - Clicking initiates OAuth (redirect to Stripe).
 * - When connected, UI shows "Stripe connected" and hides connect CTA.
 * Uses class-option edit page (RequireStripeConnectField) so we don't depend on admin header slot.
 */
import { test, expect } from './helpers/fixtures'
import { loginAsTenantAdmin, resolveLoopbackTenantApiRequest } from './helpers/auth-helpers'
import { createTestEventType } from './helpers/data-helpers'
import { openEventTypePaymentMethods, setStripeConnectAccount } from './helpers/stripe-connect-helpers'

test.describe('Stripe Connect onboarding (tenant-admin)', () => {
  test('tenant-admin sees "Connect Stripe" when not connected', async ({ page, testData, request }) => {
    const tenant = testData.tenants[0]!
    await setStripeConnectAccount(tenant.id, null)

    const co = await createTestEventType(tenant.id, 'Onboarding Test Class', 5)
    await loginAsTenantAdmin(page, 1, testData.users.tenantAdmin1.email, { request })
    const gatedSection = await openEventTypePaymentMethods(page, co.id)
    await expect(gatedSection.getByRole('link', { name: /connect stripe/i })).toBeVisible({
      timeout: 10000,
    })
  })

  test('clicking "Connect Stripe" redirects to Stripe OAuth', async ({ page, testData, request }) => {
    const tenant = testData.tenants[0]!
    await setStripeConnectAccount(tenant.id, null)

    const co = await createTestEventType(tenant.id, 'OAuth Redirect Test Class', 5)
    await loginAsTenantAdmin(page, 1, testData.users.tenantAdmin1.email, { request })
    const gatedSection = await openEventTypePaymentMethods(page, co.id)
    const connectLink = gatedSection.getByRole('link', { name: /connect stripe/i })
    await expect(connectLink).toBeVisible({ timeout: 10000 })

    // Check the browser's destination before loopback routing can mask a wrong origin.
    const href = await connectLink.evaluate((link: HTMLAnchorElement) => link.href)
    const target = new URL(href)
    expect(target.origin).toBe(new URL(page.url()).origin)
    expect(target.pathname).toBe('/api/stripe/connect/authorize')
    expect(target.searchParams.get('tenantSlug')).toBe(tenant.slug)

    const { url, extraHeaders } = resolveLoopbackTenantApiRequest(
      target.origin,
      target.pathname + target.search,
    )
    const response = await page.request.get(url, { maxRedirects: 0, headers: extraHeaders })
    expect(response.status()).toBe(302)
    const location = new URL(response.headers()['location'] ?? '')
    expect(location.origin).toBe('https://connect.stripe.com')
    expect(location.pathname).toBe('/oauth/authorize')
  })

  test('when connected, UI shows "Stripe connected" and hides Connect CTA', async ({
    page,
    testData,
    request,
  }) => {
    const tenant1 = testData.tenants[0]!
    await setStripeConnectAccount(tenant1.id, `acct_e2e_connected_${tenant1.id}`)

    const co = await createTestEventType(tenant1.id, 'Connected Status Test Class', 5)
    await loginAsTenantAdmin(page, 1, testData.users.tenantAdmin1.email, { request })
    const gatedSection = await openEventTypePaymentMethods(page, co.id)
    await expect(gatedSection.getByText(/stripe connected/i)).toBeVisible({ timeout: 10000 })

    await expect(gatedSection.getByRole('link', { name: /connect stripe/i })).not.toBeVisible()
  })
})
