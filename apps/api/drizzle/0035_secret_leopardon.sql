CREATE TABLE "data_exports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text NOT NULL,
	"path" text,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "data_exports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "data_exports" ADD CONSTRAINT "data_exports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('exports', 'exports', false, 524288000, ARRAY['application/zip'])
    ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 524288000, allowed_mime_types = ARRAY['application/zip'];
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL THEN
    CREATE POLICY rigor_exports_service_only ON storage.objects AS RESTRICTIVE
    FOR ALL TO anon, authenticated USING (bucket_id <> 'exports') WITH CHECK (bucket_id <> 'exports');
  END IF;
END $$;
