-- Sentence-level gloss for Lexi chat (subtitle line as translated for the learner).
ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS sentence_translation text;
