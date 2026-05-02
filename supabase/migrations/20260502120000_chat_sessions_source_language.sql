-- Language of subtitles / tapped word (for Lexi example sentences). Distinct from `language` (UI translation target).
ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS source_language text;
