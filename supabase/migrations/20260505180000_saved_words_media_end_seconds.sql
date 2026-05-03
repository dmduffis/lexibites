-- Segment end for bounded YouTube replay (paired with media_time_seconds = start).
ALTER TABLE public.saved_words
  ADD COLUMN IF NOT EXISTS media_end_seconds double precision NULL;

COMMENT ON COLUMN public.saved_words.media_end_seconds IS
  'End of playback segment in seconds (extension). With media_time_seconds enables embed start/end.';
