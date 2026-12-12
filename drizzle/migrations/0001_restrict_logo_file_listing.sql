DROP POLICY IF EXISTS "Public read logos" ON storage.objects;
DROP POLICY IF EXISTS "Public read logos by path" ON storage.objects;

CREATE POLICY "Owner-scoped logo reads"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'logos'
    AND owner_id IS NOT NULL
    AND owner_id = (select auth.uid()::text)
  );