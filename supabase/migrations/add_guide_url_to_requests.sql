-- Add guide_url column to requests table for practice guide file uploads
ALTER TABLE public.requests ADD COLUMN IF NOT EXISTS guide_url text;

-- Create practice-guides storage bucket (public)
INSERT INTO storage.buckets (id, name, public)
VALUES ('practice-guides', 'practice-guides', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to practice-guides bucket
CREATE POLICY "Authenticated users can upload practice guides"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'practice-guides');

-- Allow public read access to practice guides
CREATE POLICY "Public read access for practice guides"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'practice-guides');

-- Allow authenticated users to delete their own practice guides
CREATE POLICY "Authenticated users can delete practice guides"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'practice-guides');
