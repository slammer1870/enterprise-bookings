import { headers } from "next/headers";
import type { BasePayload, ServerProps } from "payload";
import { cache } from "react";

// Payload applies field read access to list and nav props. Staff cannot read
// their membership rows, but server-side access checks need those assignments.
// Share the session lookup within this render only. Never pass it to the client.
const authenticatedUser = cache(async (payload: BasePayload) => {
  const { user } = await payload.auth({ headers: await headers() });
  return user;
});

export async function resolveAdminViewUser(
  payload: BasePayload,
  user: ServerProps["user"],
) {
  if (!user) return null;
  if (
    ("tenants" in user && Array.isArray(user.tenants) && user.tenants.length) ||
    !payload.collections.tenants
  ) {
    return user;
  }

  const viewer = await authenticatedUser(payload);
  return viewer && viewer.id === user.id && viewer.collection === user.collection
    ? viewer
    : null;
}
