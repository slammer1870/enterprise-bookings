import type { BasePayload, ServerProps } from "payload";
import { describe, expect, it, vi } from "vitest";
import { resolveAdminViewUser } from "../src/utils/admin-view-user";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

describe("admin view user", () => {
  const displayUser = { id: 7, collection: "users" } as ServerProps["user"];
  const staff = {
    ...displayUser,
    tenants: [{ tenant: 9, roles: ["staff"], locations: [12] }],
  } as ServerProps["user"];

  function makePayload(user: unknown) {
    const auth = vi.fn().mockResolvedValue({ user });
    const payload = { collections: { tenants: {} }, auth } as unknown as BasePayload;
    return { payload, auth };
  }

  it("uses the matching session when staff assignments were hidden", async () => {
    const { payload } = makePayload(staff);
    expect(await resolveAdminViewUser(payload, displayUser)).toBe(staff);
  });

  it("does not reauthenticate a viewer with visible memberships", async () => {
    const { payload, auth } = makePayload(null);
    expect(await resolveAdminViewUser(payload, staff)).toBe(staff);
    expect(auth).not.toHaveBeenCalled();
  });

  it.each([null, { ...staff, id: 8 }, { ...staff, collection: "other" }])(
    "rejects a missing or mismatched session (%o)",
    async (viewer) => {
      const { payload } = makePayload(viewer);
      expect(await resolveAdminViewUser(payload, displayUser)).toBeNull();
    },
  );
});
