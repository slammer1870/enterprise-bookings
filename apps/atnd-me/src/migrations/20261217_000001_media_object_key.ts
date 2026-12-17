import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * @payloadcms/storage-s3 3.90+ (via plugin-cloud-storage) injects hidden text
 * fields `prefix` and `_objectKey` onto upload collections. Without these
 * columns, `/api/media/file/*` fails with:
 *   error: column "_objectkey" does not exist
 *
 * Existing objects keep working with NULL `_objectkey` (legacy flat keys).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "media"
      ADD COLUMN IF NOT EXISTS "prefix" varchar,
      ADD COLUMN IF NOT EXISTS "_objectkey" varchar;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "media"
      DROP COLUMN IF EXISTS "_objectkey",
      DROP COLUMN IF EXISTS "prefix";
  `)
}
