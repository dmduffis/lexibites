-- Subtitle / word language (e.g. ar, es). The existing `language` column stores the
-- learner’s translation / gloss target (e.g. en) — do not use it as “word language” in the UI.

ALTER TABLE public.saved_words
  ADD COLUMN IF NOT EXISTS source_language text;

COMMENT ON COLUMN public.saved_words.source_language IS
  'ISO-ish code for the language of the subtitles / tapped word (e.g. ar, es).';

COMMENT ON COLUMN public.saved_words.language IS
  'Learner UI / translation target language for glosses (e.g. en), not the word’s source language.';
