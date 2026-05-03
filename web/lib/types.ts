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
  /** Segment start in seconds (fractional = sub-second / ms); null for older saves. */
  media_time_seconds: number | null;
  /** Segment end in seconds (fractional); null for older saves (web uses a short default window). */
  media_end_seconds: number | null;
};
