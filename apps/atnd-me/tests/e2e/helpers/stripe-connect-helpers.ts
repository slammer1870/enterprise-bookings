import type { Page } from '@playwright/test'
import { BASE_URL } from './auth-helpers'
import { updateTenantStripeConnect } from './data-helpers'
import { expect } from './fixtures'

export async function setStripeConnectAccount(tenantId: number, accountId: string | null) {
  await updateTenantStripeConnect(tenantId, {
    stripeConnectOnboardingStatus: accountId ? 'active' : 'not_connected',
    stripeConnectAccountId: accountId,
  })
}

export async function openEventTypePaymentMethods(page: Page, eventTypeId: number) {
  const path = `/admin/collections/event-types/${eventTypeId}`
  await page.goto(`${BASE_URL}${path}`, { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveURL((url) => url.pathname === path)

  // Payload can defer mounting fields below the fold.
  await page.evaluate(() => {
    const main = document.querySelector('main')
    main?.scrollTo(0, main.scrollHeight)
    window.scrollTo(0, document.body.scrollHeight)
  })

  // The status request can finish during navigation. Wait for the rendered result.
  const section = page.getByTestId('require-stripe-connect')
  await expect(section).toBeVisible({ timeout: 15_000 })
  return section
}
