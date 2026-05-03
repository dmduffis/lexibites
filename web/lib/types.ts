export type SavedWordRow = {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  language: string | null;
  created_at: string;
  video_title: string | null;
  source_url: string | null;
};
