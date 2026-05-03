import { deleteDeckForm } from "@/app/dashboard/actions";
import { DeckDetailClient } from "@/components/dashboard/DeckDetailClient";
import { createClient } from "@/lib/supabase/server";
import type { SavedWordRow } from "@/lib/types";
import Link from "next/link";
import { notFound } from "next/navigation";

type Params = { id: string };

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  return { title: "Deck · Lexi", description: `Deck ${id.slice(0, 8)}…` };
}

export default async function DeckDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: deck, error: deckErr } = await supabase
    .from("study_decks")
    .select("id, name, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (deckErr || !deck) {
    notFound();
  }

  const { data: rows, error: rowErr } = await supabase
    .from("deck_words")
    .select(
      `
      id,
      sort_order,
      saved_words (
        id,
        word,
        translation,
        context_sentence,
        language,
        created_at,
        video_title
      )
    `,
    )
    .eq("deck_id", id)
    .order("sort_order", { ascending: true });

  if (rowErr) {
    return (
      <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        Could not load deck words: {rowErr.message}
      </p>
    );
  }

  const members =
    rows
      ?.map((r) => {
        const raw = r.saved_words as unknown;
        const sw = Array.isArray(raw)
          ? (raw[0] as SavedWordRow | undefined)
          : (raw as SavedWordRow | null);
        if (!sw) return null;
        return { deckWordId: r.id, word: sw };
      })
      .filter(Boolean) as { deckWordId: string; word: SavedWordRow }[];

  const inDeckIds = new Set(members.map((m) => m.word.id));

  const { data: allSaved } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, created_at, video_title, source_url",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  const available =
    (allSaved as SavedWordRow[] | null)?.filter((w) => !inDeckIds.has(w.id)) ??
    [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/dashboard/decks"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
          >
            ← All decks
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--play-text)]">
            {deck.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--play-muted)]">
            Updated{" "}
            {new Date(deck.updated_at).toLocaleString(undefined, {
              dateStyle: "medium",
            })}
          </p>
        </div>
        <form action={deleteDeckForm}>
          <input type="hidden" name="deckId" value={id} />
          <button
            type="submit"
            className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 shadow-sm hover:bg-red-50"
          >
            Delete deck
          </button>
        </form>
      </div>

      <DeckDetailClient
        deckId={id}
        members={members}
        available={available}
      />
    </div>
  );
}
