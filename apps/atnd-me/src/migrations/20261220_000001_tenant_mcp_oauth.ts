import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Better Auth 1.7 JWT/OAuth tables plus tenant MCP pin, audit, and enablement columns.
 * Production uses migrations rather than schema push.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "tenants"
      ADD COLUMN IF NOT EXISTS "mcp_enabled" boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS "mcp_kill_switch" boolean DEFAULT false;

    CREATE TABLE IF NOT EXISTS "jwks" (
      "id" serial PRIMARY KEY NOT NULL,
      "public_key" varchar NOT NULL,
      "private_key" varchar NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "expires_at" timestamp(3) with time zone,
      "alg" varchar,
      "crv" varchar,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "oauth_client" (
      "id" serial PRIMARY KEY NOT NULL,
      "client_id" varchar NOT NULL,
      "client_secret" varchar,
      "client_discovery_id" varchar,
      "disabled" boolean DEFAULT false,
      "skip_consent" boolean,
      "enable_end_session" boolean,
      "subject_type" varchar,
      "user_id" varchar,
      "name" varchar,
      "uri" varchar,
      "icon" varchar,
      "tos" varchar,
      "policy" varchar,
      "software_id" varchar,
      "software_version" varchar,
      "software_statement" varchar,
      "backchannel_logout_uri" varchar,
      "backchannel_logout_session_required" boolean,
      "token_endpoint_auth_method" varchar,
      "application_type" varchar,
      "jwks" varchar,
      "jwks_uri" varchar,
      "require_p_k_c_e" boolean,
      "dpop_bound_access_tokens" boolean DEFAULT false,
      "reference_id" varchar,
      "metadata" jsonb,
      "created_at" timestamp(3) with time zone,
      "updated_at" timestamp(3) with time zone
    );

    CREATE TABLE IF NOT EXISTS "oauth_client_texts" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "text" varchar
    );

    CREATE TABLE IF NOT EXISTS "oauth_resource" (
      "id" serial PRIMARY KEY NOT NULL,
      "identifier" varchar NOT NULL,
      "name" varchar NOT NULL,
      "access_token_ttl" numeric,
      "refresh_token_ttl" numeric,
      "signing_algorithm" varchar,
      "signing_key_id" varchar,
      "custom_claims" jsonb,
      "dpop_bound_access_tokens_required" boolean DEFAULT false,
      "disabled" boolean DEFAULT false,
      "policy_version" numeric DEFAULT 1,
      "metadata" jsonb,
      "created_at" timestamp(3) with time zone,
      "updated_at" timestamp(3) with time zone
    );

    CREATE TABLE IF NOT EXISTS "oauth_resource_texts" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "text" varchar
    );

    CREATE TABLE IF NOT EXISTS "oauth_client_resource" (
      "id" serial PRIMARY KEY NOT NULL,
      "client_id" varchar NOT NULL,
      "resource_id" varchar NOT NULL,
      "metadata" jsonb,
      "created_at" timestamp(3) with time zone
    );

    CREATE TABLE IF NOT EXISTS "oauth_refresh_token" (
      "id" serial PRIMARY KEY NOT NULL,
      "token" varchar NOT NULL,
      "client_id" varchar NOT NULL,
      "session_id" varchar,
      "user_id" varchar NOT NULL,
      "reference_id" varchar,
      "authorization_code_id" varchar,
      "expires_at" timestamp(3) with time zone,
      "revoked" timestamp(3) with time zone,
      "rotated_at" timestamp(3) with time zone,
      "rotation_replay_response" varchar,
      "rotation_replay_expires_at" timestamp(3) with time zone,
      "auth_time" timestamp(3) with time zone,
      "confirmation" jsonb,
      "created_at" timestamp(3) with time zone
    );

    CREATE TABLE IF NOT EXISTS "oauth_refresh_token_texts" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "text" varchar
    );

    CREATE TABLE IF NOT EXISTS "oauth_access_token" (
      "id" serial PRIMARY KEY NOT NULL,
      "token" varchar,
      "client_id" varchar NOT NULL,
      "session_id" varchar,
      "user_id" varchar,
      "reference_id" varchar,
      "authorization_code_id" varchar,
      "refresh_id" varchar,
      "expires_at" timestamp(3) with time zone,
      "revoked" timestamp(3) with time zone,
      "confirmation" jsonb,
      "created_at" timestamp(3) with time zone
    );

    CREATE TABLE IF NOT EXISTS "oauth_access_token_texts" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "text" varchar
    );

    CREATE TABLE IF NOT EXISTS "oauth_consent" (
      "id" serial PRIMARY KEY NOT NULL,
      "client_id" varchar NOT NULL,
      "user_id" varchar,
      "reference_id" varchar,
      "created_at" timestamp(3) with time zone,
      "updated_at" timestamp(3) with time zone
    );

    CREATE TABLE IF NOT EXISTS "oauth_consent_texts" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "text" varchar
    );

    CREATE TABLE IF NOT EXISTS "oauth_client_assertion" (
      "id" varchar PRIMARY KEY NOT NULL,
      "expires_at" timestamp(3) with time zone NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "mcp_oauth_pins" (
      "id" serial PRIMARY KEY NOT NULL,
      "session_id" varchar NOT NULL,
      "user_id" numeric NOT NULL,
      "tenant_id" numeric NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "mcp_audit_logs" (
      "id" serial PRIMARY KEY NOT NULL,
      "tool" varchar NOT NULL,
      "user_id" numeric NOT NULL,
      "tenant_id" numeric NOT NULL,
      "result_size" numeric,
      "ok" boolean DEFAULT true,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE "oauth_client_texts"
        ADD CONSTRAINT "oauth_client_texts_parent_fk"
        FOREIGN KEY ("parent_id") REFERENCES "public"."oauth_client"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "oauth_resource_texts"
        ADD CONSTRAINT "oauth_resource_texts_parent_fk"
        FOREIGN KEY ("parent_id") REFERENCES "public"."oauth_resource"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "oauth_refresh_token_texts"
        ADD CONSTRAINT "oauth_refresh_token_texts_parent_fk"
        FOREIGN KEY ("parent_id") REFERENCES "public"."oauth_refresh_token"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "oauth_access_token_texts"
        ADD CONSTRAINT "oauth_access_token_texts_parent_fk"
        FOREIGN KEY ("parent_id") REFERENCES "public"."oauth_access_token"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE "oauth_consent_texts"
        ADD CONSTRAINT "oauth_consent_texts_parent_fk"
        FOREIGN KEY ("parent_id") REFERENCES "public"."oauth_consent"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `)

  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "oauth_client_client_id_idx" ON "oauth_client" USING btree ("client_id");
    CREATE INDEX IF NOT EXISTS "oauth_client_user_id_idx" ON "oauth_client" USING btree ("user_id");
    CREATE UNIQUE INDEX IF NOT EXISTS "oauth_resource_identifier_idx" ON "oauth_resource" USING btree ("identifier");
    CREATE INDEX IF NOT EXISTS "oauth_client_resource_client_id_idx" ON "oauth_client_resource" USING btree ("client_id");
    CREATE INDEX IF NOT EXISTS "oauth_client_resource_resource_id_idx" ON "oauth_client_resource" USING btree ("resource_id");
    CREATE UNIQUE INDEX IF NOT EXISTS "oauth_client_resource_client_id_resource_id_idx"
      ON "oauth_client_resource" USING btree ("client_id", "resource_id");
    CREATE UNIQUE INDEX IF NOT EXISTS "oauth_refresh_token_token_idx" ON "oauth_refresh_token" USING btree ("token");
    CREATE INDEX IF NOT EXISTS "oauth_refresh_token_client_id_idx" ON "oauth_refresh_token" USING btree ("client_id");
    CREATE INDEX IF NOT EXISTS "oauth_refresh_token_session_id_idx" ON "oauth_refresh_token" USING btree ("session_id");
    CREATE INDEX IF NOT EXISTS "oauth_refresh_token_user_id_idx" ON "oauth_refresh_token" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "oauth_refresh_token_reference_id_idx" ON "oauth_refresh_token" USING btree ("reference_id");
    CREATE INDEX IF NOT EXISTS "oauth_refresh_token_authorization_code_id_idx" ON "oauth_refresh_token" USING btree ("authorization_code_id");
    CREATE UNIQUE INDEX IF NOT EXISTS "oauth_access_token_token_idx" ON "oauth_access_token" USING btree ("token");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_client_id_idx" ON "oauth_access_token" USING btree ("client_id");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_session_id_idx" ON "oauth_access_token" USING btree ("session_id");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_user_id_idx" ON "oauth_access_token" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_reference_id_idx" ON "oauth_access_token" USING btree ("reference_id");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_authorization_code_id_idx" ON "oauth_access_token" USING btree ("authorization_code_id");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_refresh_id_idx" ON "oauth_access_token" USING btree ("refresh_id");
    CREATE INDEX IF NOT EXISTS "oauth_consent_client_id_idx" ON "oauth_consent" USING btree ("client_id");
    CREATE INDEX IF NOT EXISTS "oauth_consent_user_id_idx" ON "oauth_consent" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "oauth_consent_reference_id_idx" ON "oauth_consent" USING btree ("reference_id");
    CREATE UNIQUE INDEX IF NOT EXISTS "mcp_oauth_pins_session_id_idx" ON "mcp_oauth_pins" USING btree ("session_id");
    CREATE INDEX IF NOT EXISTS "mcp_oauth_pins_user_id_idx" ON "mcp_oauth_pins" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "mcp_oauth_pins_tenant_id_idx" ON "mcp_oauth_pins" USING btree ("tenant_id");
    CREATE INDEX IF NOT EXISTS "mcp_audit_logs_tool_idx" ON "mcp_audit_logs" USING btree ("tool");
    CREATE INDEX IF NOT EXISTS "mcp_audit_logs_user_id_idx" ON "mcp_audit_logs" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "mcp_audit_logs_tenant_id_idx" ON "mcp_audit_logs" USING btree ("tenant_id");
    CREATE INDEX IF NOT EXISTS "oauth_client_texts_order_parent" ON "oauth_client_texts" USING btree ("order", "parent_id");
    CREATE INDEX IF NOT EXISTS "oauth_resource_texts_order_parent" ON "oauth_resource_texts" USING btree ("order", "parent_id");
    CREATE INDEX IF NOT EXISTS "oauth_refresh_token_texts_order_parent" ON "oauth_refresh_token_texts" USING btree ("order", "parent_id");
    CREATE INDEX IF NOT EXISTS "oauth_access_token_texts_order_parent" ON "oauth_access_token_texts" USING btree ("order", "parent_id");
    CREATE INDEX IF NOT EXISTS "oauth_consent_texts_order_parent" ON "oauth_consent_texts" USING btree ("order", "parent_id");
  `)

  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "jwks_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_client_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_resource_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_client_resource_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_refresh_token_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_access_token_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_consent_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "oauth_client_assertion_id" varchar;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "mcp_oauth_pins_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "mcp_audit_logs_id" integer;

    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_jwks_fk"
        FOREIGN KEY ("jwks_id") REFERENCES "public"."jwks"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_client_fk"
        FOREIGN KEY ("oauth_client_id") REFERENCES "public"."oauth_client"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_resource_fk"
        FOREIGN KEY ("oauth_resource_id") REFERENCES "public"."oauth_resource"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_client_resource_fk"
        FOREIGN KEY ("oauth_client_resource_id") REFERENCES "public"."oauth_client_resource"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_refresh_token_fk"
        FOREIGN KEY ("oauth_refresh_token_id") REFERENCES "public"."oauth_refresh_token"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_access_token_fk"
        FOREIGN KEY ("oauth_access_token_id") REFERENCES "public"."oauth_access_token"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_consent_fk"
        FOREIGN KEY ("oauth_consent_id") REFERENCES "public"."oauth_consent"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_oauth_client_assertion_fk"
        FOREIGN KEY ("oauth_client_assertion_id") REFERENCES "public"."oauth_client_assertion"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_mcp_oauth_pins_fk"
        FOREIGN KEY ("mcp_oauth_pins_id") REFERENCES "public"."mcp_oauth_pins"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_mcp_audit_logs_fk"
        FOREIGN KEY ("mcp_audit_logs_id") REFERENCES "public"."mcp_audit_logs"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_jwks_id_idx"
      ON "payload_locked_documents_rels" USING btree ("jwks_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_client_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_client_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_resource_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_resource_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_client_resource_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_client_resource_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_refresh_token_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_refresh_token_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_access_token_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_access_token_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_consent_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_consent_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_oauth_client_assertion_id_idx"
      ON "payload_locked_documents_rels" USING btree ("oauth_client_assertion_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_mcp_oauth_pins_id_idx"
      ON "payload_locked_documents_rels" USING btree ("mcp_oauth_pins_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_mcp_audit_logs_id_idx"
      ON "payload_locked_documents_rels" USING btree ("mcp_audit_logs_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_mcp_audit_logs_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_mcp_oauth_pins_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_client_assertion_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_consent_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_access_token_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_refresh_token_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_client_resource_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_resource_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_oauth_client_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_jwks_fk";

    DROP INDEX IF EXISTS "payload_locked_documents_rels_mcp_audit_logs_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_mcp_oauth_pins_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_client_assertion_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_consent_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_access_token_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_refresh_token_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_client_resource_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_resource_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_oauth_client_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_jwks_id_idx";

    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "mcp_audit_logs_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "mcp_oauth_pins_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_client_assertion_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_consent_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_access_token_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_refresh_token_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_client_resource_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_resource_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "oauth_client_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "jwks_id";

    DROP TABLE IF EXISTS "mcp_audit_logs" CASCADE;
    DROP TABLE IF EXISTS "mcp_oauth_pins" CASCADE;
    DROP TABLE IF EXISTS "oauth_client_assertion" CASCADE;
    DROP TABLE IF EXISTS "oauth_consent_texts" CASCADE;
    DROP TABLE IF EXISTS "oauth_consent" CASCADE;
    DROP TABLE IF EXISTS "oauth_access_token_texts" CASCADE;
    DROP TABLE IF EXISTS "oauth_access_token" CASCADE;
    DROP TABLE IF EXISTS "oauth_refresh_token_texts" CASCADE;
    DROP TABLE IF EXISTS "oauth_refresh_token" CASCADE;
    DROP TABLE IF EXISTS "oauth_client_resource" CASCADE;
    DROP TABLE IF EXISTS "oauth_resource_texts" CASCADE;
    DROP TABLE IF EXISTS "oauth_resource" CASCADE;
    DROP TABLE IF EXISTS "oauth_client_texts" CASCADE;
    DROP TABLE IF EXISTS "oauth_client" CASCADE;
    DROP TABLE IF EXISTS "jwks" CASCADE;

    ALTER TABLE "tenants" DROP COLUMN IF EXISTS "mcp_kill_switch";
    ALTER TABLE "tenants" DROP COLUMN IF EXISTS "mcp_enabled";
  `)
}
