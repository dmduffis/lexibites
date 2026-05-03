import { DecksPageClient } from "@/components/dashboard/DecksPageClient";
import { createClient } from "@/lib/supabase/server";
import type { SavedWordRow } from "@/lib/types";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Decks · Lexi",
};

type DeckRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deck_words: { count: number }[] | null;
};

export default async function DecksPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/decks");

  const { data: decks, error } = await supabase
    .from("study_decks")
    .select("id, name, created_at, updated_at, deck_words(count)")
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <p className="border border-graphite-border bg-marketplace-gray px-4 py-3 text-[14px] text-pitch-black">
        Could not load decks: {error.message}
      </p>
    );
  }

  const { data: wordsRows } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
    )
    .order("created_at", { ascending: false })
    .limit(600);

  const list = (decks ?? []) as DeckRow[];
  const savedWords = (wordsRows ?? []) as SavedWordRow[];

  return (
    <DecksPageClient decks={list} savedWords={savedWords} />
  );
}
