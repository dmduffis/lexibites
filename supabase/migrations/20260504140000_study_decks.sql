-- Study decks + word membership (matches schema already applied on hosted project)

CREATE TABLE public.study_decks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX study_decks_user_created_idx
  ON public.study_decks (user_id, created_at DESC);

CREATE TRIGGER study_decks_updated_at
  BEFORE UPDATE ON public.study_decks
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

CREATE TABLE public.deck_words (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id uuid NOT NULL REFERENCES public.study_decks (id) ON DELETE CASCADE,
  saved_word_id uuid NOT NULL REFERENCES public.saved_words (id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (deck_id, saved_word_id)
);

CREATE INDEX deck_words_deck_sort_idx ON public.deck_words (deck_id, sort_order);

ALTER TABLE public.study_decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deck_words ENABLE ROW LEVEL SECURITY;

CREATE POLICY "study_decks_select_own"
  ON public.study_decks FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "study_decks_insert_own"
  ON public.study_decks FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "study_decks_update_own"
  ON public.study_decks FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "study_decks_delete_own"
  ON public.study_decks FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "deck_words_select_own"
  ON public.deck_words FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.study_decks d
      WHERE d.id = deck_words.deck_id AND d.user_id = auth.uid()
    )
  );

CREATE POLICY "deck_words_insert_own"
  ON public.deck_words FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.study_decks d
      WHERE d.id = deck_words.deck_id AND d.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.saved_words sw
      WHERE sw.id = deck_words.saved_word_id AND sw.user_id = auth.uid()
    )
  );

CREATE POLICY "deck_words_delete_own"
  ON public.deck_words FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.study_decks d
      WHERE d.id = deck_words.deck_id AND d.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_decks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deck_words TO authenticated;
