import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Female Fight Nutritionist custom page blocks.
 *
 * - Adds ffn* slugs to enum_tenants_allowed_blocks
 * - Creates pages_blocks_ffn_* (+ version tables) for hero, belief, system, about,
 *   testimonials, and contact
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE "public"."enum_tenants_allowed_blocks" ADD VALUE 'ffnHero';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE "public"."enum_tenants_allowed_blocks" ADD VALUE 'ffnBelief';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE "public"."enum_tenants_allowed_blocks" ADD VALUE 'ffnSystem';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE "public"."enum_tenants_allowed_blocks" ADD VALUE 'ffnAbout';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE "public"."enum_tenants_allowed_blocks" ADD VALUE 'ffnTestimonials';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE "public"."enum_tenants_allowed_blocks" ADD VALUE 'ffnContact';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "public"."enum_pages_blocks_ffn_belief_links_link_type" AS ENUM('reference', 'custom');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "public"."enum_pages_blocks_ffn_belief_links_link_appearance" AS ENUM('default', 'outline', 'secondary', 'ghost', 'link');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "public"."enum__pages_v_blocks_ffn_belief_links_link_type" AS ENUM('reference', 'custom');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;

    DO $$ BEGIN
      CREATE TYPE "public"."enum__pages_v_blocks_ffn_belief_links_link_appearance" AS ENUM('default', 'outline', 'secondary', 'ghost', 'link');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_hero" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "background_image_id" integer,
      "logo_id" integer,
      "title_line1" varchar DEFAULT 'Female',
      "title_line2" varchar DEFAULT 'Fight',
      "title_line3" varchar DEFAULT 'Nutritionist',
      "tagline" varchar DEFAULT 'Creating output optimised by input',
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_belief" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "headline" varchar DEFAULT 'We believe Women perform best through tailored nutritional coaching',
      "subheadline" varchar DEFAULT 'Schedule a free 15 minute call to see how we can help you',
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_belief_links" (
      "_order" integer NOT NULL,
      "_parent_id" varchar NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "link_type" "public"."enum_pages_blocks_ffn_belief_links_link_type" DEFAULT 'reference',
      "link_new_tab" boolean,
      "link_url" varchar,
      "link_label" varchar,
      "link_appearance" "public"."enum_pages_blocks_ffn_belief_links_link_appearance" DEFAULT 'default',
      "link_background_color" varchar,
      "link_foreground_color" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_system" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Building better Female Combat Athletes',
      "intro" varchar DEFAULT 'Our system gives you the knowledge and power to make weight easily, safely and then go on to win in three simple steps:',
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_system_steps" (
      "_order" integer NOT NULL,
      "_parent_id" varchar NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "icon_id" integer,
      "title" varchar NOT NULL,
      "body" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_about" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Expert Programming by Experienced Nutritionists',
      "body" varchar,
      "image_id" integer,
      "name" varchar DEFAULT 'Lindsey Doyle',
      "credentials" varchar,
      "quote" varchar,
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_testimonials" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Client Testimonials',
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_testimonials_testimonials" (
      "_order" integer NOT NULL,
      "_parent_id" varchar NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "image_id" integer,
      "name" varchar,
      "role" varchar,
      "quote" varchar
    );

    CREATE TABLE IF NOT EXISTS "pages_blocks_ffn_contact" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Contact Us',
      "description" varchar DEFAULT 'Let us help you with anything we can by filling in this form.',
      "form_id" integer,
      "block_name" varchar
    );
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_hero" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "background_image_id" integer,
      "logo_id" integer,
      "title_line1" varchar DEFAULT 'Female',
      "title_line2" varchar DEFAULT 'Fight',
      "title_line3" varchar DEFAULT 'Nutritionist',
      "tagline" varchar DEFAULT 'Creating output optimised by input',
      "_uuid" varchar,
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_belief" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "headline" varchar DEFAULT 'We believe Women perform best through tailored nutritional coaching',
      "subheadline" varchar DEFAULT 'Schedule a free 15 minute call to see how we can help you',
      "_uuid" varchar,
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_belief_links" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "link_type" "public"."enum__pages_v_blocks_ffn_belief_links_link_type" DEFAULT 'reference',
      "link_new_tab" boolean,
      "link_url" varchar,
      "link_label" varchar,
      "link_appearance" "public"."enum__pages_v_blocks_ffn_belief_links_link_appearance" DEFAULT 'default',
      "link_background_color" varchar,
      "link_foreground_color" varchar,
      "_uuid" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_system" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Building better Female Combat Athletes',
      "intro" varchar DEFAULT 'Our system gives you the knowledge and power to make weight easily, safely and then go on to win in three simple steps:',
      "_uuid" varchar,
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_system_steps" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "icon_id" integer,
      "title" varchar NOT NULL,
      "body" varchar,
      "_uuid" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_about" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Expert Programming by Experienced Nutritionists',
      "body" varchar,
      "image_id" integer,
      "name" varchar DEFAULT 'Lindsey Doyle',
      "credentials" varchar,
      "quote" varchar,
      "_uuid" varchar,
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_testimonials" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Client Testimonials',
      "_uuid" varchar,
      "block_name" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_testimonials" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "image_id" integer,
      "name" varchar,
      "role" varchar,
      "quote" varchar,
      "_uuid" varchar
    );

    CREATE TABLE IF NOT EXISTS "_pages_v_blocks_ffn_contact" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "_path" text NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar DEFAULT 'Contact Us',
      "description" varchar DEFAULT 'Let us help you with anything we can by filling in this form.',
      "form_id" integer,
      "_uuid" varchar,
      "block_name" varchar
    );
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_hero" ADD CONSTRAINT "pages_blocks_ffn_hero_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_hero" ADD CONSTRAINT "pages_blocks_ffn_hero_background_image_id_media_id_fk"
        FOREIGN KEY ("background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_hero" ADD CONSTRAINT "pages_blocks_ffn_hero_logo_id_media_id_fk"
        FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_belief" ADD CONSTRAINT "pages_blocks_ffn_belief_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_belief_links" ADD CONSTRAINT "pages_blocks_ffn_belief_links_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_ffn_belief"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_system" ADD CONSTRAINT "pages_blocks_ffn_system_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_system_steps" ADD CONSTRAINT "pages_blocks_ffn_system_steps_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_ffn_system"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_system_steps" ADD CONSTRAINT "pages_blocks_ffn_system_steps_icon_id_media_id_fk"
        FOREIGN KEY ("icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_about" ADD CONSTRAINT "pages_blocks_ffn_about_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_about" ADD CONSTRAINT "pages_blocks_ffn_about_image_id_media_id_fk"
        FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_testimonials" ADD CONSTRAINT "pages_blocks_ffn_testimonials_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_testimonials_testimonials" ADD CONSTRAINT "pages_blocks_ffn_testimonials_testimonials_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_ffn_testimonials"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_testimonials_testimonials" ADD CONSTRAINT "pages_blocks_ffn_testimonials_testimonials_image_id_media_id_fk"
        FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_contact" ADD CONSTRAINT "pages_blocks_ffn_contact_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "pages_blocks_ffn_contact" ADD CONSTRAINT "pages_blocks_ffn_contact_form_id_forms_id_fk"
        FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_hero" ADD CONSTRAINT "_pages_v_blocks_ffn_hero_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_hero" ADD CONSTRAINT "_pages_v_blocks_ffn_hero_background_image_id_media_id_fk"
        FOREIGN KEY ("background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_hero" ADD CONSTRAINT "_pages_v_blocks_ffn_hero_logo_id_media_id_fk"
        FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_belief" ADD CONSTRAINT "_pages_v_blocks_ffn_belief_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_belief_links" ADD CONSTRAINT "_pages_v_blocks_ffn_belief_links_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_ffn_belief"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_system" ADD CONSTRAINT "_pages_v_blocks_ffn_system_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_system_steps" ADD CONSTRAINT "_pages_v_blocks_ffn_system_steps_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_ffn_system"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_system_steps" ADD CONSTRAINT "_pages_v_blocks_ffn_system_steps_icon_id_media_id_fk"
        FOREIGN KEY ("icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_about" ADD CONSTRAINT "_pages_v_blocks_ffn_about_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_about" ADD CONSTRAINT "_pages_v_blocks_ffn_about_image_id_media_id_fk"
        FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_testimonials" ADD CONSTRAINT "_pages_v_blocks_ffn_testimonials_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_testimonials_testimonials" ADD CONSTRAINT "_pages_v_blocks_ffn_testimonials_testimonials_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_ffn_testimonials"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_testimonials_testimonials" ADD CONSTRAINT "_pages_v_blocks_ffn_testimonials_testimonials_image_id_media_id_fk"
        FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_contact" ADD CONSTRAINT "_pages_v_blocks_ffn_contact_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "_pages_v_blocks_ffn_contact" ADD CONSTRAINT "_pages_v_blocks_ffn_contact_form_id_forms_id_fk"
        FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_hero_order_idx" ON "pages_blocks_ffn_hero" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_hero_parent_id_idx" ON "pages_blocks_ffn_hero" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_hero_path_idx" ON "pages_blocks_ffn_hero" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_hero_background_image_idx" ON "pages_blocks_ffn_hero" USING btree ("background_image_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_hero_logo_idx" ON "pages_blocks_ffn_hero" USING btree ("logo_id");

    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_belief_order_idx" ON "pages_blocks_ffn_belief" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_belief_parent_id_idx" ON "pages_blocks_ffn_belief" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_belief_path_idx" ON "pages_blocks_ffn_belief" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_belief_links_order_idx" ON "pages_blocks_ffn_belief_links" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_belief_links_parent_id_idx" ON "pages_blocks_ffn_belief_links" USING btree ("_parent_id");

    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_system_order_idx" ON "pages_blocks_ffn_system" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_system_parent_id_idx" ON "pages_blocks_ffn_system" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_system_path_idx" ON "pages_blocks_ffn_system" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_system_steps_order_idx" ON "pages_blocks_ffn_system_steps" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_system_steps_parent_id_idx" ON "pages_blocks_ffn_system_steps" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_system_steps_icon_idx" ON "pages_blocks_ffn_system_steps" USING btree ("icon_id");

    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_about_order_idx" ON "pages_blocks_ffn_about" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_about_parent_id_idx" ON "pages_blocks_ffn_about" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_about_path_idx" ON "pages_blocks_ffn_about" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_about_image_idx" ON "pages_blocks_ffn_about" USING btree ("image_id");

    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_testimonials_order_idx" ON "pages_blocks_ffn_testimonials" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_testimonials_parent_id_idx" ON "pages_blocks_ffn_testimonials" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_testimonials_path_idx" ON "pages_blocks_ffn_testimonials" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_testimonials_testimonials_order_idx" ON "pages_blocks_ffn_testimonials_testimonials" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_testimonials_testimonials_parent_id_idx" ON "pages_blocks_ffn_testimonials_testimonials" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_testimonials_testimonials_image_idx" ON "pages_blocks_ffn_testimonials_testimonials" USING btree ("image_id");

    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_contact_order_idx" ON "pages_blocks_ffn_contact" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_contact_parent_id_idx" ON "pages_blocks_ffn_contact" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_contact_path_idx" ON "pages_blocks_ffn_contact" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "pages_blocks_ffn_contact_form_idx" ON "pages_blocks_ffn_contact" USING btree ("form_id");

    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_hero_order_idx" ON "_pages_v_blocks_ffn_hero" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_hero_parent_id_idx" ON "_pages_v_blocks_ffn_hero" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_hero_path_idx" ON "_pages_v_blocks_ffn_hero" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_hero_background_image_idx" ON "_pages_v_blocks_ffn_hero" USING btree ("background_image_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_hero_logo_idx" ON "_pages_v_blocks_ffn_hero" USING btree ("logo_id");

    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_belief_order_idx" ON "_pages_v_blocks_ffn_belief" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_belief_parent_id_idx" ON "_pages_v_blocks_ffn_belief" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_belief_path_idx" ON "_pages_v_blocks_ffn_belief" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_belief_links_order_idx" ON "_pages_v_blocks_ffn_belief_links" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_belief_links_parent_id_idx" ON "_pages_v_blocks_ffn_belief_links" USING btree ("_parent_id");

    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_system_order_idx" ON "_pages_v_blocks_ffn_system" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_system_parent_id_idx" ON "_pages_v_blocks_ffn_system" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_system_path_idx" ON "_pages_v_blocks_ffn_system" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_system_steps_order_idx" ON "_pages_v_blocks_ffn_system_steps" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_system_steps_parent_id_idx" ON "_pages_v_blocks_ffn_system_steps" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_system_steps_icon_idx" ON "_pages_v_blocks_ffn_system_steps" USING btree ("icon_id");

    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_about_order_idx" ON "_pages_v_blocks_ffn_about" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_about_parent_id_idx" ON "_pages_v_blocks_ffn_about" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_about_path_idx" ON "_pages_v_blocks_ffn_about" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_about_image_idx" ON "_pages_v_blocks_ffn_about" USING btree ("image_id");

    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_order_idx" ON "_pages_v_blocks_ffn_testimonials" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_parent_id_idx" ON "_pages_v_blocks_ffn_testimonials" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_path_idx" ON "_pages_v_blocks_ffn_testimonials" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_testimonials_order_idx" ON "_pages_v_blocks_ffn_testimonials_testimonials" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_testimonials_parent_id_idx" ON "_pages_v_blocks_ffn_testimonials_testimonials" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_testimonials_testimonials_image_idx" ON "_pages_v_blocks_ffn_testimonials_testimonials" USING btree ("image_id");

    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_contact_order_idx" ON "_pages_v_blocks_ffn_contact" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_contact_parent_id_idx" ON "_pages_v_blocks_ffn_contact" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_contact_path_idx" ON "_pages_v_blocks_ffn_contact" USING btree ("_path");
    CREATE INDEX IF NOT EXISTS "_pages_v_blocks_ffn_contact_form_idx" ON "_pages_v_blocks_ffn_contact" USING btree ("form_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_contact" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_testimonials_testimonials" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_testimonials" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_about" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_system_steps" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_system" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_belief_links" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_belief" CASCADE;
    DROP TABLE IF EXISTS "_pages_v_blocks_ffn_hero" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_contact" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_testimonials_testimonials" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_testimonials" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_about" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_system_steps" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_system" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_belief_links" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_belief" CASCADE;
    DROP TABLE IF EXISTS "pages_blocks_ffn_hero" CASCADE;
    DROP TYPE IF EXISTS "public"."enum_pages_blocks_ffn_belief_links_link_type";
    DROP TYPE IF EXISTS "public"."enum_pages_blocks_ffn_belief_links_link_appearance";
    DROP TYPE IF EXISTS "public"."enum__pages_v_blocks_ffn_belief_links_link_type";
    DROP TYPE IF EXISTS "public"."enum__pages_v_blocks_ffn_belief_links_link_appearance";
  `)
}
