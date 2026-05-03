import { createClient } from "@/lib/supabase/server";
import { WordsLibrary } from "@/components/dashboard/WordsLibrary";

export const metadata = {
  title: "Words · Lexi",
};

export default async function WordsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: words, error } = await supabase
    .from("saved_words")
    .select("id, word, translation, context_sentence, language, created_at, video_title")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Word library</h1>
      <p className="mt-1 text-sm text-[var(--lb-muted)]">
        Every word you save from subtitles. Add them to a deck to study with flashcards.
      </p>

      {error ? (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Could not load words: {error.message}
        </p>
      ) : (
        <div className="mt-8">
          <WordsLibrary words={words ?? []} />
        </div>
      )}
    </div>
  );
}
