import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StudyFlashcards, type Card } from "@/components/dashboard/StudyFlashcards";

type Props = { params: Promise<{ deckId: string }> };

export default async function StudyPage({ params }: Props) {
  const { deckId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: deck, error: dErr } = await supabase
    .from("study_decks")
    .select("id, name")
    .eq("id", deckId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (dErr || !deck) notFound();

  const { data: rows, error: wErr } = await supabase
    .from("deck_words")
    .select(
      `
      sort_order,
      saved_words (
        id,
        word,
        translation,
        context_sentence
      )
    `,
    )
    .eq("deck_id", deckId)
    .order("sort_order", { ascending: true });

  if (wErr) {
    return (
      <p className="text-red-600">
        Could not load cards: {wErr.message}
      </p>
    );
  }

  const cards: Card[] =
    rows?.flatMap((r) => {
      const sw = r.saved_words;
      if (!sw || typeof sw !== "object" || Array.isArray(sw)) return [];
      const w = sw as {
        id: string;
        word: string;
        translation: string | null;
        context_sentence: string | null;
      };
      return [
        {
          id: w.id,
          word: w.word,
          translation: w.translation,
          context: w.context_sentence,
        },
      ];
    }) ?? [];

  return (
    <div>
      <Link
        href={`/dashboard/decks/${deckId}`}
        className="text-sm font-semibold text-[var(--lb-indigo)] hover:underline"
      >
        ← Back to deck
      </Link>
      <h1 className="mt-4 text-xl font-bold text-[var(--foreground)]">Study</h1>
      <p className="text-sm text-[var(--lb-muted)]">Tap the card or press Space to flip.</p>
      <div className="mt-8">
        <StudyFlashcards deckName={deck.name} cards={cards} />
      </div>
    </div>
  );
}
