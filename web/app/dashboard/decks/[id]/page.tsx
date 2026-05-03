import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AddWordsPanel } from "@/components/dashboard/AddWordsPanel";
import { DeckDangerZone } from "@/components/dashboard/DeckDangerZone";
import { RemoveWordButton } from "@/components/dashboard/RemoveWordButton";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: deck } = await supabase.from("study_decks").select("name").eq("id", id).maybeSingle();
  return { title: deck?.name ? `${deck.name} · Deck · Lexi` : "Deck · Lexi" };
}

export default async function DeckDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: deck, error: deckErr } = await supabase
    .from("study_decks")
    .select("id, name, created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (deckErr || !deck) notFound();

  const { data: rows, error: wordsErr } = await supabase
    .from("deck_words")
    .select(
      `
      sort_order,
      saved_word_id,
      saved_words (
        id,
        word,
        translation,
        context_sentence
      )
    `,
    )
    .eq("deck_id", id)
    .order("sort_order", { ascending: true });

  if (wordsErr) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Could not load terms: {wordsErr.message}
      </p>
    );
  }

  const { data: allWords } = await supabase
    .from("saved_words")
    .select("id, word, translation, context_sentence, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(400);

  const inDeck = new Set((rows ?? []).map((r) => r.saved_word_id));
  const libraryCandidates =
    allWords?.filter((w) => !inDeck.has(w.id)).map((w) => ({
      id: w.id,
      word: w.word,
      translation: w.translation,
    })) ?? [];

  const terms =
    rows?.flatMap((r) => {
      const sw = r.saved_words;
      if (!sw || typeof sw !== "object" || Array.isArray(sw)) return [];
      const row = sw as {
        id: string;
        word: string;
        translation: string | null;
        context_sentence: string | null;
      };
      return [{ ...row, sort_order: r.sort_order }];
    }) ?? [];

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/dashboard/decks" className="text-sm font-semibold text-[var(--lb-indigo)] hover:underline">
            ← All decks
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--foreground)]">{deck.name}</h1>
          <p className="mt-1 text-sm text-[var(--lb-muted)]">
            {terms.length} {terms.length === 1 ? "term" : "terms"} · Created{" "}
            {new Date(deck.created_at).toLocaleDateString()}
          </p>
        </div>
        {terms.length > 0 ? (
          <Link
            href={`/dashboard/study/${deck.id}`}
            className="lb-btn-primary shrink-0 self-start py-3"
          >
            Study flashcards
          </Link>
        ) : (
          <span className="lb-btn-secondary shrink-0 cursor-not-allowed py-3 opacity-60" aria-disabled>
            Add words to study
          </span>
        )}
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--foreground)]">Terms in this deck</h2>
        <div className="lb-card mt-4 overflow-hidden">
          {terms.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-[var(--lb-muted)]">
              No cards yet — add words from your library below.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--lb-border)]">
              {terms.map((t) => (
                <li
                  key={t.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--foreground)]">{t.word}</p>
                    {t.translation ? <p className="text-sm text-[var(--lb-muted)]">{t.translation}</p> : null}
                    {t.context_sentence ? (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--lb-muted2)]">{t.context_sentence}</p>
                    ) : null}
                  </div>
                  <RemoveWordButton deckId={deck.id} savedWordId={t.id} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--foreground)]">Add from library</h2>
        <p className="mt-1 text-sm text-[var(--lb-muted)]">
          Pull saved words into this deck. Already in the deck are hidden.
        </p>
        <div className="lb-card mt-4 p-5">
          <AddWordsPanel deckId={deck.id} candidates={libraryCandidates} />
        </div>
      </section>

      <DeckDangerZone deckId={deck.id} deckName={deck.name} />
    </div>
  );
}
