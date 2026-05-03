-- Run this in Supabase Dashboard → SQL Editor if you see:
--   "column saved_words.source_language does not exist"
--
-- Safe to run more than once (IF NOT EXISTS).

ALTER TABLE public.saved_words
  ADD COLUMN IF NOT EXISTS source_language text;

COMMENT ON COLUMN public.saved_words.source_language IS
  'ISO-ish code for the language of the subtitles / tapped word (e.g. ar, es).';

COMMENT ON COLUMN public.saved_words.language IS
  'Learner UI / translation target language for glosses (e.g. en), not the word’s source language.';
