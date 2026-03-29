-- Enable storage access for doubt/answer image uploads.
-- This keeps access scoped to the doubt-images bucket.

INSERT INTO storage.buckets (id, name, public)
VALUES ('doubt-images', 'doubt-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can read doubt images" ON storage.objects;
CREATE POLICY "Public can read doubt images"
ON storage.objects
FOR SELECT
USING (bucket_id = 'doubt-images');

DROP POLICY IF EXISTS "Authenticated can upload doubt images" ON storage.objects;
CREATE POLICY "Authenticated can upload doubt images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'doubt-images'
  AND owner = auth.uid()
);

DROP POLICY IF EXISTS "Users can update own doubt images" ON storage.objects;
CREATE POLICY "Users can update own doubt images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'doubt-images'
  AND owner = auth.uid()
)
WITH CHECK (
  bucket_id = 'doubt-images'
  AND owner = auth.uid()
);

DROP POLICY IF EXISTS "Users can delete own doubt images" ON storage.objects;
CREATE POLICY "Users can delete own doubt images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'doubt-images'
  AND owner = auth.uid()
);
