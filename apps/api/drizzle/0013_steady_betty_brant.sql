CREATE TABLE "progress_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"pose" text NOT NULL,
	"taken_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"consent_version" text NOT NULL,
	"ready" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "progress_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "progress_photos" ADD CONSTRAINT "progress_photos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "progress_photos_user_id_taken_on_index" ON "progress_photos" USING btree ("user_id","taken_on");
--> statement-breakpoint
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('progress-photos', 'progress-photos', false, 735000, ARRAY['image/jpeg'])
    ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 735000, allowed_mime_types = ARRAY['image/jpeg'];
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL THEN
    CREATE POLICY rigor_progress_photos_service_only ON storage.objects AS RESTRICTIVE
    FOR ALL TO anon, authenticated USING (bucket_id <> 'progress-photos') WITH CHECK (bucket_id <> 'progress-photos');
  END IF;
END $$;