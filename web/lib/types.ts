export type SavedWordRow = {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  /** Learner gloss / UI language (e.g. en), not the word’s source language. */
  language: string | null;
  /** Subtitle / word language (e.g. ar, es). */
  source_language: string | null;
  created_at: string;
  video_title: string | null;
  source_url: string | null;
};
