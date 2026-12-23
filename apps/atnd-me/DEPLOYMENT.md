# atnd-me deployment (Coolify / Docker)

## Build

Build the image from the **monorepo root** (context must be repo root so workspace packages and `scripts/` resolve). **Migrations run before the build**; pass `DATABASE_URI` so the migration step can connect. If migrations fail, the build fails.

```bash
# From repo root (DATABASE_URI required so migrations can run)
docker build -f apps/atnd-me/Dockerfile -t atnd-me \
  --build-arg DATABASE_URI="$DATABASE_URI" \
  --build-arg NEXT_PUBLIC_SERVER_URL="$NEXT_PUBLIC_SERVER_URL" \
  --build-arg R2_PUBLIC_URL="$R2_PUBLIC_URL" \
  --build-arg NEXT_PUBLIC_R2_PUBLIC_URL="$NEXT_PUBLIC_R2_PUBLIC_URL" \
  --build-arg NEXT_PUBLIC_APP_RELEASE="$(git rev-parse --short=12 HEAD)" \
  --build-arg NEXT_PUBLIC_APP_ENVIRONMENT="production" \
  .
```

Or with docker compose from this directory (set `DATABASE_URI` in the environment or in a `.env`):

```bash
docker compose -f apps/atnd-me/docker-compose.yml build
```

## Environment

### Required

| Variable | Description |
|---------|-------------|
| `DATABASE_URI` | Postgres connection string (e.g. from Coolify Postgres or external). |
| `PAYLOAD_SECRET` | Secret for Payload sessions/JWT. |
| `NEXT_PUBLIC_SERVER_URL` | Root URL of the app with no subdomain (e.g. `https://atnd-me.com`). Required for subdomain multi-tenancy (cookie domain and auth). |

### Analytics release metadata

Every custom analytics event includes non-personal deployment metadata for debugging:

| Variable | Description |
|---------|-------------|
| `NEXT_PUBLIC_APP_RELEASE` | Immutable short Git SHA or image tag. Pass this as a Docker build argument in production. |
| `NEXT_PUBLIC_APP_BUILT_AT` | ISO UTC build time. Optional; the Next.js build start time is used when omitted. |
| `NEXT_PUBLIC_APP_ENVIRONMENT` | Deployment label such as `production`, `staging`, or `local-test`. |

These values are intentionally public and must not contain branch names, usernames, local paths, or customer information.

### Production analytics

Set the production Umami configuration on the Coolify application. These values are public
runtime configuration, not secrets:

```dotenv
UMAMI_SCRIPT_URL=https://bru.donal.me/u.js
UMAMI_WEBSITE_ID=a673dec8-4a91-4ea6-b054-15ca0ddbe649
UMAMI_DOMAINS=brugrappling.ie,www.brugrappling.ie
```

Use a separate non-production website ID for staging and local verification; never reuse the
production ID outside the production deployment.

### Media (R2)

**Default (recommended): keep the bucket private.**  
`R2_WORKER_*` (or direct S3 creds) upload/fetch via the Worker. Browsers load `/api/media/file/...`, and Payload enforces `tenantScopedMediaRead` / `isPublic`. Do **not** enable public access on the bucket.

| Variable | Description |
|---------|-------------|
| `R2_WORKER_URL` + `R2_WORKER_SECRET` + `R2_BUCKET_NAME` | Preferred upload/fetch path (Worker proxy). Bucket stays private. |
| or `R2_ACCOUNT_ID` + `R2_ACCESS_KEY_ID` + `R2_SECRET_ACCESS_KEY` + `R2_BUCKET_NAME` | Direct S3 API to R2. |

**Optional: public CDN (makes objects with known URLs world-readable)**  
Only if you intentionally want direct CDN URLs and a public bucket/prefix:

| Variable | Description |
|---------|-------------|
| `R2_PUBLIC_DIRECT=true` | Opt in to rewrite Media URLs to `R2_PUBLIC_URL` and skip Payload file ACL. |
| `R2_PUBLIC_URL` | Public CDN / custom domain / `https://pub-….r2.dev` (no trailing slash). |
| `NEXT_PUBLIC_R2_PUBLIC_URL` | Mirror for Docker build-time `next/image` `remotePatterns`. |

Pass `NEXT_PUBLIC_SERVER_URL` (and CDN vars only if using public direct) as Coolify **build args** as well as runtime env.

### Optional

| Variable | Description |
|---------|-------------|
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_CONNECT_CLIENT_ID`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_SECRET` (platform payments), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |
| Auth | Better Auth URL and related vars as used in the app. |
| `PREVIEW_SECRET`, `SEED_SECRET`, `CRON_SECRET` | For preview, seed, and cron endpoints. |
| Sentry | As configured in the app. |

Use `.env` or Coolify env UI; do not commit secrets.

## Stripe webhooks

atnd-me uses **one URL** for all webhooks (`/api/stripe/webhook`) but **two webhook endpoints** in Stripe. **`payment_intent.succeeded` can arrive on either endpoint** depending on how the PaymentIntent was created: (1) **Destination charge on the platform** (no saved customer on the tenant — `on_behalf_of` + `transfer_data`) → Stripe delivers the event to the **platform** webhook. (2) **Direct charge on the connected account** (`stripeAccount` when creating the PI, including Checkout Sessions, which always use the connected account) → Stripe delivers the event to the **Connect** webhook (`event.account` set). Subscribe to **`payment_intent.succeeded` on both** endpoint types so every path is covered; the route verifies with `STRIPE_CONNECT_WEBHOOK_SECRET` or `STRIPE_WEBHOOK_SECRET`. Subscription events: some flows use platform metadata (`metadata.tenantId`); Connect still receives `customer.subscription.*` for connected-account checkouts. The route resolves tenant from `event.account` or metadata as appropriate. Connect account events (`account.updated`, `account.application.deauthorized`) use the Connect webhook. The sync job (`syncStripeSubscriptions`) is **disabled** for atnd-me; other apps that want it set `membership.syncStripeSubscriptions: true` in the plugin config.

### Webhook URL

- **URL** (both endpoints): `{NEXT_PUBLIC_SERVER_URL}/api/stripe/webhook` (e.g. `https://atnd-me.com/api/stripe/webhook`). Must be HTTPS in production; no trailing slash.

### Environment

- **`STRIPE_CONNECT_WEBHOOK_SECRET`** – Signing secret from the **Connect** webhook. Required for connected-account payments (Checkout / PI on the tenant account), catalog sync, coupons, and account events.
- **`STRIPE_WEBHOOK_SECRET`** – Signing secret from the **platform** webhook. Required for **destination-charge** `payment_intent.succeeded` and for platform-scoped subscription events.

### Stripe Dashboard

1. Go to **Developers → Webhooks** (or **Connect → Webhooks**).
2. For **Connect**, use “Listen to events on Connected accounts” and add the endpoint URL above.
3. Select events: `payment_intent.succeeded`, `checkout.session.completed`, `invoice.created`, `invoice.paid`, `account.updated`, `account.application.deauthorized`, `customer.subscription.*`, `product.updated`, `product.deleted`, `price.created`, `price.updated`, `price.deleted`, `coupon.updated`, `coupon.deleted`, `promotion_code.created`, `promotion_code.updated`. Copy the **Signing secret** → `STRIPE_CONNECT_WEBHOOK_SECRET`.
   - `checkout.session.completed` is required for **€0 / 100% discount** Checkout: Stripe marks the session paid with no PaymentIntent, so class-pass assignment cannot rely on `payment_intent.succeeded` alone.
   - `invoice.created` and `invoice.paid` copy the subscription branch onto the renewal invoice and its charge. A missing branch still returns 200 so Stripe can finalize the invoice. Subscribe to both in the same deploy as the handler.
4. Add a **second** endpoint (same URL). Do **not** enable "Listen to events on Connected accounts". Select `payment_intent.succeeded` and `customer.subscription.*`. Copy its **Signing secret** → `STRIPE_WEBHOOK_SECRET`.

### Subscription management

- **Sync job**: Opt-in and **disabled** for atnd-me. Subscription create/update/cancel/pause are handled in this route (platform subscription events use `metadata.tenantId`; Connect account events use `event.account`).
- **Idempotency**: The app uses an in-memory store for webhook event idempotency. With multiple app instances, consider a DB-backed store; for single-instance deployments the current behaviour is sufficient.

### Local testing

- Use Stripe CLI: `stripe listen --forward-to https://your-ngrok-or-public-url/api/stripe/webhook` and use the printed `whsec_...` as `STRIPE_CONNECT_WEBHOOK_SECRET` for that environment.

## Fresh database: Tenants and admin collections

With a **fresh database**, the first user is automatically given the **admin** role (so the **Tenants** collection and other admin-only items appear in the Payload sidebar). If you create the first user (e.g. via sign-up or Payload) and **Tenants** still doesn’t appear:

1. **Log out and log back in** so your session picks up the admin role.
2. If it still doesn’t appear, create the first user from the Payload admin “Create first user” flow (if shown when there are no users) so the roles plugin can assign admin on create.

## Seed and production

The **seed** flow (dashboard “Seed your database” button and `pnpm seed`) is **disabled in production** for security (`NODE_ENV=production`). The “Seed your database” button will return an error when used on the production URL.

To **seed the production database** from your machine (with DB access):

```bash
NODE_ENV=development DATABASE_URI="postgresql://..." pnpm --filter atnd-me seed
```

Use your production Postgres URL and ensure you can reach the DB (VPN, IP allowlist, etc.). Do not set `NODE_ENV=production` when running the seed script.

## Coolify

1. **Build**
   - Build context: repo root (e.g. root of the git clone).
   - Dockerfile path: `apps/atnd-me/Dockerfile`.
   - The Dockerfile runs migrations first, then sets `SKIP_PAYLOAD_MIGRATIONS=1` for the Next.js build step.

2. **Database**
   - Add a Postgres service in Coolify or use an external Postgres.
   - Set `DATABASE_URI` on the atnd-me service (build + runtime; see below).

3. **Migrations**
   - Migrations run **during the Docker build** (before `next build`). If they fail, the build fails. At runtime the app still runs any pending migrations on first DB connection as a fallback.

4. **Public URL**
   - Set `NEXT_PUBLIC_SERVER_URL` to the public URL Coolify assigns (e.g. `https://your-app.coolify.io`).

### Build-time vs runtime env (stops secret ARG leak)

Coolify can inject **every** env var marked for buildtime as a Dockerfile `ARG` (and `--build-arg`), which prints secrets into deploy logs and image history. Only allow buildtime for what the Dockerfile actually needs:

| Availability | Variables |
|--------------|-----------|
| **Build + runtime** | `DATABASE_URI` (migrations), `NEXT_PUBLIC_SERVER_URL` (`next/image` remotePatterns), and the non-secret `NEXT_PUBLIC_APP_*` analytics metadata. If using public CDN: also `R2_PUBLIC_URL` / `NEXT_PUBLIC_R2_PUBLIC_URL`. |
| **Runtime only** | `UMAMI_WEBSITE_ID`, `UMAMI_SCRIPT_URL`, `UMAMI_DOMAINS`, and everything else: `PAYLOAD_SECRET`, `R2_WORKER_*`, `R2_*` keys, Stripe, Better Auth, `CRON_SECRET`, Cloudflare tokens, Sentry auth, etc. |

In the Coolify **Environment Variables** UI for the app:

1. Open each secret and turn **off** “Available at Buildtime” (or equivalent — leave **Runtime** on).
2. Leave buildtime **on** only for the build+runtime rows above.
3. If your Coolify version has **Use Docker Build Secrets**, enable it so build values are mounted as BuildKit secrets instead of plain `--build-arg` where possible.
4. Redeploy. The “Final Dockerfile” in the log should show `ARG` only for the few build vars, not Stripe/R2/Cloudflare secrets.

If a previous deploy already logged secrets, **rotate** them (especially Cloudflare API tokens and any R2/Stripe keys that appeared in the log).

## Multi-tenancy via subdomains (Coolify)

atnd-me resolves tenants by **subdomain**: each tenant has a slug (e.g. `acme`), and users reach it at `https://acme.yourdomain.com`. The root domain (e.g. `https://yourdomain.com`) shows the marketing/tenant list page.

### 1. Set the root URL

Set **`NEXT_PUBLIC_SERVER_URL`** to the **root** URL of the app (no subdomain):

- Custom domain: `https://atnd-me.com` (so tenants are `https://tenant1.atnd-me.com`)
- Coolify default: `https://your-app.coolify.io` (so tenants are `https://tenant1.your-app.coolify.io`)

The app uses this for:

- Cookie domain (so `tenant-slug` works across `*.yourdomain.com`)
- Better Auth trusted origins (`*.yourdomain.com`)
- Links on the tenant list page (`/tenants`)

### 2. Wildcard DNS / Coolify domain

Traffic for **all** subdomains must reach the same app:

- **Custom domain**: Create a **wildcard** DNS A or CNAME record, e.g. `*.atnd-me.com` → your Coolify server (or proxy). In Coolify, add the domain `atnd-me.com` to the application and enable wildcard so `*.atnd-me.com` is accepted.
- **Coolify subdomain**: If Coolify gives you `yourapp.89.167.25.252.sslip.io`, check whether it supports wildcards (e.g. `*.yourapp.89.167.25.252.sslip.io`). If not, use a custom domain with a wildcard for production.

### 3. Coolify configuration

- **Domain**: Use your root domain (e.g. `atnd-me.com`) or the Coolify-generated domain. If your provider supports it, enable **wildcard** so `*.atnd-me.com` is routed to this service.
- **Port**: Expose `3000` as usual.
- **Env**: `NEXT_PUBLIC_SERVER_URL` must be exactly the root URL (e.g. `https://atnd-me.com`), with no trailing slash.

### 4. Tenants in Payload

Each tenant is a document in the **Tenants** collection with a **slug** that matches the subdomain:

- Slug `acme` → users visit `https://acme.atnd-me.com`
- Slug `studio-one` → users visit `https://studio-one.atnd-me.com`

Create tenants in the Payload admin at `https://yourdomain.com/admin` (or your root URL). The **slug** must be valid as a subdomain (lowercase, no spaces; use hyphens if needed, e.g. `studio-one`).

### 5. Flow summary

| URL | Behaviour |
|-----|-----------|
| `https://atnd-me.com` | Root: tenant list / marketing. |
| `https://acme.atnd-me.com` | Tenant “acme”: schedule, bookings, etc. |
| `https://atnd-me.com/admin` | Payload admin (shared). |

Middleware reads the `Host` header, derives the subdomain, and sets the `tenant-slug` cookie so the rest of the app knows the current tenant.

## Production logs (expected / harmless)

- **No email adapter provided** – Payload logs this when no email transport is configured. Emails (e.g. password reset) are written to the console. To send real email, configure an adapter in Payload and set the required env vars.
- **Failed to find Server Action "…"** – Usually means a user had a page open from a previous deployment; the client still has the old action ID. A full refresh fixes it. Harmless after deploys.
- **util._extend deprecation** – Comes from a dependency (e.g. Payload/Node). Safe to ignore until the dependency is updated; you can run with `NODE_OPTIONS=--no-deprecation` to hide it.

## Local dev with Docker (optional)

For a full stack with Postgres, use an override or a separate compose file that adds a Postgres service and sets `DATABASE_URI` for the app. Example (not in repo): add a `postgres` service and point the app’s `DATABASE_URI` at it.
