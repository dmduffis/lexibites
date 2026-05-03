-- Allow reordering / updating deck membership rows (same ownership rules as insert)

CREATE POLICY "deck_words_update_own"
  ON public.deck_words FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.study_decks d
      WHERE d.id = deck_words.deck_id AND d.user_id = auth.uid()
    )
  )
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
