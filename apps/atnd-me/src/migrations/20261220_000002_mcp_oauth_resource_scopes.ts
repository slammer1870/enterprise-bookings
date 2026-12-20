import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Better Auth seeds string MCP resources with allowedScopes=null. Payload hasMany
 * reads that back as [], so resource-bound authorize fails with invalid_scope.
 * Backfill the MCP OAuth scopes on already-seeded rows.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    INSERT INTO "oauth_resource_texts" ("order", "parent_id", "path", "text")
    SELECT v.ord, r.id, 'allowedScopes', v.scope
    FROM "oauth_resource" r
    CROSS JOIN (
      VALUES
        (1, 'openid'),
        (2, 'profile'),
        (3, 'email'),
        (4, 'offline_access'),
        (5, 'mcp:read')
    ) AS v(ord, scope)
    WHERE r.identifier LIKE '%/mcp'
      AND NOT EXISTS (
        SELECT 1
        FROM "oauth_resource_texts" t
        WHERE t.parent_id = r.id
          AND t.path = 'allowedScopes'
      );
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DELETE FROM "oauth_resource_texts"
    WHERE "path" = 'allowedScopes'
      AND "parent_id" IN (
        SELECT "id" FROM "oauth_resource" WHERE "identifier" LIKE '%/mcp'
      );
  `)
}
