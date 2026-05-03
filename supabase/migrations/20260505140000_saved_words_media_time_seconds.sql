-- Playback position when the word was saved (YouTube / video pages). Nullable for legacy rows.
ALTER TABLE public.saved_words
  ADD COLUMN IF NOT EXISTS media_time_seconds double precision NULL;

COMMENT ON COLUMN public.saved_words.media_time_seconds IS
  'Video playback time in seconds when the word was saved (extension). Used for session replay on the web dashboard.';
