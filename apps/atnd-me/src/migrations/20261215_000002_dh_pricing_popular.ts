import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * DhPricing: add `popular` checkbox on each pricing option
 * so one plan can show the Popular tag + accent border.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'pages_blocks_dh_pricing_pricing_options'
          AND column_name = 'popular'
      ) THEN
        ALTER TABLE "pages_blocks_dh_pricing_pricing_options"
          ADD COLUMN "popular" boolean DEFAULT false;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = '_pages_v_blocks_dh_pricing_pricing_options'
          AND column_name = 'popular'
      ) THEN
        ALTER TABLE "_pages_v_blocks_dh_pricing_pricing_options"
          ADD COLUMN "popular" boolean DEFAULT false;
      END IF;
    END $$;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "pages_blocks_dh_pricing_pricing_options" DROP COLUMN IF EXISTS "popular";
    ALTER TABLE "_pages_v_blocks_dh_pricing_pricing_options" DROP COLUMN IF EXISTS "popular";
  `)
}
