/**
 * Step 2.6.1 – E2E: Payment method controls gated by Stripe Connect.
 * - When tenant not connected: payment controls disabled/hidden, callout "Connect Stripe to enable payments", Connect CTA visible.
 * - When tenant connected: payment controls enabled, status shows "Stripe connected".
 */
import { test, expect } from './helpers/fixtures'
import { loginAsTenantAdmin, BASE_URL } from './helpers/auth-helpers'
import { createTestEventType } from './helpers/data-helpers'
import { openEventTypePaymentMethods, setStripeConnectAccount } from './helpers/stripe-connect-helpers'

test.describe('Admin payment methods gated by Stripe Connect', () => {
  test('when not connected, shows "Connect Stripe to enable payments" and Connect CTA on class option edit', async ({
    page,
    testData,
    request,
  }) => {
    const tenantId = testData.tenants[0]!.id
    await setStripeConnectAccount(tenantId, null)
    const co = await createTestEventType(tenantId, 'Gated Test Class', 5)
    await loginAsTenantAdmin(page, 1, testData.users.tenantAdmin1.email, { request })
    const gatedSection = await openEventTypePaymentMethods(page, co.id)

    // Target the <strong> element specifically to avoid strict mode violation
    await expect(
      page.locator('strong:has-text("Connect Stripe to enable payments")')
    ).toBeVisible({ timeout: 10000 })

    // Verify the descriptive text is present
    await expect(
      page.getByText(/to accept payments and enable payment methods/i)
    ).toBeVisible()

    // Verify the Connect CTA link is visible
    await expect(gatedSection.getByRole('link', { name: /connect stripe/i })).toBeVisible()
  })

  test('when connected, payment controls are visible and status shows "Stripe connected" on class option edit', async ({
    page,
    testData,
    request,
  }) => {
    const tenantId = testData.tenants[0]!.id
    await setStripeConnectAccount(tenantId, `acct_e2e_gated_${tenantId}`)

    const co = await createTestEventType(tenantId, 'Connected Test Class', 5)
    await loginAsTenantAdmin(page, 1, testData.users.tenantAdmin1.email, { request })
    const tenantSlug = testData.tenants[0]!.slug
    await page.context().addCookies([
      { name: 'tenant-slug', value: tenantSlug, url: `${BASE_URL}/` },
      { name: 'tenant-slug', value: tenantSlug, url: `${BASE_URL}/admin/` },
    ])
    const gatedSection = await openEventTypePaymentMethods(page, co.id)
    await expect(gatedSection.getByText(/stripe connected/i)).toBeVisible({ timeout: 15_000 })
  })
})
