import type { User } from "@repo/shared-types/";

/** Coerce one role entry (string or `{ value: string }`) to a role name. */
function coerceRoleName(entry: unknown): string | null {
  if (typeof entry === "string" && entry.length > 0) return entry;
  if (entry && typeof entry === "object" && "value" in entry) {
    const v = (entry as { value: unknown }).value;
    if (typeof v === "string" && v.length > 0) return v;
  }
  return null;
}

function rolesFromUnknownList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const entry of raw) {
    const name = coerceRoleName(entry);
    if (name) out.push(name);
  }
  return out;
}

function rolesFromUnknownScalar(raw: unknown): string[] {
  if (raw == null || raw === "") return [];
  if (typeof raw === "string") {
    return raw.includes(",")
      ? raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [raw];
  }
  const asObject = coerceRoleName(raw);
  return asObject ? [asObject] : [];
}

/**
 * Normalize Better Auth / Payload `role` (string, hasMany string[], or `{ value }`
 * objects) into a string list for access checks.
 */
export function getEffectiveUserRoles(user: User | null | undefined): string[] {
  if (!user) return [];
  const fromRoles = rolesFromUnknownList(user.roles);
  const raw = user.role;
  const fromRole = Array.isArray(raw)
    ? rolesFromUnknownList(raw)
    : rolesFromUnknownScalar(raw);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of [...fromRole, ...fromRoles]) {
    if (!seen.has(r)) {
      seen.add(r);
      out.push(r);
    }
  }
  return out;
}
