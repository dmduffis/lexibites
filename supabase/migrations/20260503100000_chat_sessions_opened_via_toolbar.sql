-- True when user opened Lexi from the player chat control (not a subtitle word tap).
ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS opened_via_toolbar boolean NOT NULL DEFAULT false;
