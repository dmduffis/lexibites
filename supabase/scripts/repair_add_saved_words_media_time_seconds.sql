-- Run on hosted Supabase SQL editor if migration was not applied and inserts fail on media_time_seconds.
ALTER TABLE public.saved_words
  ADD COLUMN IF NOT EXISTS media_time_seconds double precision NULL;

ALTER TABLE public.saved_words
  ADD COLUMN IF NOT EXISTS media_end_seconds double precision NULL;
