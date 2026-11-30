// Row shapes for the existing Lexibites/Lexicat Supabase schema (see /supabase/migrations).

export type Profile = {
  id: string;
  display_name: string | null;
  target_language: string | null;
  native_language: string | null;
  learning_languages: string[] | null;
};

/** A "bite": a word saved with its subtitle line and video moment. */
export type SavedWord = {
  id: string;
  user_id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  source_url: string | null;
  video_title: string | null;
  /** Learner gloss / UI language (e.g. en). */
  language: string | null;
  /** Language of the subtitle / tapped word (e.g. ja, es). */
  source_language: string | null;
  media_time_seconds: number | null;
  media_end_seconds: number | null;
  created_at: string;
};

export type StudyDeck = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type ChatSession = {
  id: string;
  user_id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  sentence_translation: string | null;
  source_url: string | null;
  video_title: string | null;
  language: string | null;
  source_language: string | null;
  opened_via_toolbar: boolean;
  created_at: string;
};

export type ChatMessage = {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
};
