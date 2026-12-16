# Female Fight Nutritionist public-host cutover

Use after the FFN block pack is deployed and content looks right on the platform subdomain.

## 0. Seed / content (dev or staging first)

From `apps/atnd-me` (non-production `NODE_ENV`):

```bash
pnpm exec tsx scripts/seed-ffn-tenant.ts --dry-run
pnpm exec tsx scripts/seed-ffn-tenant.ts
```

Import full blog bodies from the legacy Heroku site (9 posts, original slugs, inline images → `media`):

```bash
pnpm exec tsx scripts/import-ffn-blog-from-heroku.ts --dry-run
pnpm exec tsx scripts/import-ffn-blog-from-heroku.ts \
  --with-redirects --cleanup-stubs
```

- `--with-redirects` adds `/blog` → `/posts` and `/blog/:slug` → `/posts/:slug`
- `--cleanup-stubs` deletes leftover seed stub slugs after titles are remapped to Heroku slugs
- Production: add `NODE_ENV=production … --allow-production`

Confirm:

- `https://ffn.atnd.me/` — homepage FFN blocks + archive of posts
- `https://ffn.atnd.me/pricing` — Dark Horse pricing block with FFN packages
- `https://ffn.atnd.me/posts/<slug>` — imported posts open (Heroku slugs, e.g. `/posts/weightlosstrap`)
- `https://ffn.atnd.me/blog/<slug>` redirects to `/posts/<slug>` when redirects were created

The hero loads the live-site background video by default (`femalefightnutritionist.com` mp4). Optionally upload a poster still on `ffnHero`, and set the navbar logo to the FFN SVG (`/ffn/logo.svg` / seeded `ffn-logo.svg`).

Members / Django dashboard is **out of scope**; do not add a Members nav item.

Newsletter signup and cookie banner from the Django site remain out of scope.

## 1. Deploy migration

Ensure `20261215_000001_ffn_blocks` has run on the target database so `ffn*` blocks and `allowedBlocks` enum values exist.

## 2. Publish DNS / Cloudflare custom hostname

In the zone for `femalefightnutritionist.com`:

1. Point the apex (and www if used) at the SaaS CNAME target (`cname.atnd.me`, or the current platform target).
2. Wait until the Cloudflare custom hostname for the tenant is **Active**.
3. Prefer **redirect to non-www** (tenant `direction`) so `www` → apex matches the seed default.

## 3. Spot-check after DNS

- `https://femalefightnutritionist.com/` returns 200 with the FFN homepage.
- `https://www.femalefightnutritionist.com/` redirects to the apex (if direction is redirect-to-non-www).
- `https://ffn.atnd.me/` redirects to the canonical public host (platform alias behaviour).
- `/pricing` and `/posts/...` work on the custom domain.
- Contact form submits into Payload form submissions for the FFN form.

## 4. Cutover notes

- Leave the old Django Members URLs alone; they are not served by atnd-me.
- Blog: run `import-ffn-blog-from-heroku.ts` before public DNS cutover (or right after on staging).
- Newsletter / cookie banner from the Django site are not recreated.
