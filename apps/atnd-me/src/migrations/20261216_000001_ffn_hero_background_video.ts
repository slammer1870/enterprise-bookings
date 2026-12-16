import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * FFN hero: add `backgroundVideo` upload (stored as `background_video_id`).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'pages_blocks_ffn_hero'
          AND column_name = 'background_video_id'
      ) THEN
        ALTER TABLE "pages_blocks_ffn_hero"
          ADD COLUMN "background_video_id" integer;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = '_pages_v_blocks_ffn_hero'
          AND column_name = 'background_video_id'
      ) THEN
        ALTER TABLE "_pages_v_blocks_ffn_hero"
          ADD COLUMN "background_video_id" integer;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = 'pages_blocks_ffn_hero'
          AND indexname = 'pages_blocks_ffn_hero_background_video_idx'
      ) THEN
        CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_hero_background_video_idx"
          ON "pages_blocks_ffn_hero" USING btree ("background_video_id");
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = '_pages_v_blocks_ffn_hero'
          AND indexname = '_pages_v_blocks_ffn_hero_background_video_idx'
      ) THEN
        CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_hero_background_video_idx"
          ON "_pages_v_blocks_ffn_hero" USING btree ("background_video_id");
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
          AND table_name = 'pages_blocks_ffn_hero'
          AND constraint_name = 'pages_blocks_ffn_hero_background_video_id_media_id_fk'
      ) THEN
        ALTER TABLE "pages_blocks_ffn_hero"
          ADD CONSTRAINT "pages_blocks_ffn_hero_background_video_id_media_id_fk"
          FOREIGN KEY ("background_video_id") REFERENCES "public"."media"("id")
          ON DELETE set null ON UPDATE no action;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
          AND table_name = '_pages_v_blocks_ffn_hero'
          AND constraint_name = '_pages_v_blocks_ffn_hero_background_video_id_media_id_fk'
      ) THEN
        ALTER TABLE "_pages_v_blocks_ffn_hero"
          ADD CONSTRAINT "_pages_v_blocks_ffn_hero_background_video_id_media_id_fk"
          FOREIGN KEY ("background_video_id") REFERENCES "public"."media"("id")
          ON DELETE set null ON UPDATE no action;
      END IF;
    END $$;
  `)
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Forward-only.
}
