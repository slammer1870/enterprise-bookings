# Connect Claude or ChatGPT to ATND ME

The remote MCP server lives at `{NEXT_PUBLIC_SERVER_URL}/mcp`. One URL serves every studio. After sign-in, the user pins one studio. Tools never accept a tenant id from the model.

## Prerequisites

- `MCP_ENABLED=1`
- Public HTTPS on port 443
- A studio admin has enabled MCP for the studio (`/mcp/settings?tenantId=…`)
- Optional staging allowlist: `MCP_TENANT_ALLOWLIST=12,34`

## Claude custom connector

1. In Claude, add a custom connector.
2. Set the server URL to `https://<platform-host>/mcp`.
3. Complete OAuth: sign in, pick a studio, and consent.
4. Ask a read-only question such as “what classes are on today?”

## ChatGPT Business / Enterprise

1. Add a custom MCP plugin with the same `/mcp` URL.
2. Confirm PKCE, the `resource` parameter, and refresh tokens (`offline_access`).
3. Use a ChatGPT Business workspace for connector testing.

## What the connection can read

Read-only tools: `get_studio`, `list_classes`, `get_class`, `list_bookings`, `find_member`, `get_member`, `list_memberships`, `list_class_passes`, `get_analytics`.

These tools return composable studio facts rather than named reports. An agent can combine them to answer occupancy, cancellation, waitlist, drop-in to membership conversion, payment mix, expiring passes, membership status, and session revenue. Session cost is not stored; an owner can supply a cost in chat and subtract it from `revenueCents`.

List tools accept `limit` (max 50) and `page`. Location managers see assigned branches only, cannot call `get_analytics`, `list_memberships`, or `list_class_passes`. Staff do not receive revenue fields. Emergency contacts, Stripe secrets, and writes are not exposed. No-show rate is unavailable because attendance is not recorded.

## Privacy

Consent copy states that connecting Claude or ChatGPT sends studio data, including member names and bookings, to Anthropic or OpenAI. Studio admins should update the studio privacy policy before enabling MCP, and they can revoke connections or turn on the tenant kill switch.
