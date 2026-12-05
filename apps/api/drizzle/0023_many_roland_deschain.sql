ALTER TABLE "posts" ADD COLUMN "image" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('social-media', 'social-media', false, 735000, ARRAY['image/jpeg'])
    ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 735000, allowed_mime_types = ARRAY['image/jpeg'];
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL THEN
    CREATE POLICY rigor_social_media_service_only ON storage.objects AS RESTRICTIVE
    FOR ALL TO anon, authenticated USING (bucket_id <> 'social-media') WITH CHECK (bucket_id <> 'social-media');
  END IF;
END $$;
