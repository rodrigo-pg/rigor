DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('meal-photos', 'meal-photos', false, 712500, ARRAY['image/jpeg'])
    ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 712500, allowed_mime_types = ARRAY['image/jpeg'];
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL THEN
    CREATE POLICY rigor_meal_photos_service_only ON storage.objects AS RESTRICTIVE
    FOR ALL TO anon, authenticated USING (bucket_id <> 'meal-photos') WITH CHECK (bucket_id <> 'meal-photos');
  END IF;
END $$;
