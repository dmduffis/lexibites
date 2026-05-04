import { deleteDeckForm } from "@/app/dashboard/actions";
import { DeckDetailClient } from "@/components/dashboard/DeckDetailClient";
import { createClient } from "@/lib/supabase/server";
import { getTtsBackendFromEnv } from "@/lib/tts/backend";
import type { SavedWordRow } from "@/lib/types";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/dashboard/decks/${id}`);

  const { data: deck, error: deckErr } = await supabase
    .from("study_decks")
    .select("id, name, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (deckErr || !deck) {
    notFound();
  }

  const { data: dwRows, error: dwErr } = await supabase
    .from("deck_words")
    .select("id, sort_order, saved_word_id")
    .eq("deck_id", id)
    .order("sort_order", { ascending: true });

  if (dwErr) {
    return (
      <p className="border border-graphite-border bg-marketplace-gray px-4 py-3 text-[14px]">
        Could not load deck words: {dwErr.message}
      </p>
    );
  }

  const orderedIds =
    dwRows?.map((r) => r.saved_word_id).filter(Boolean) ?? [];
  let wordsById = new Map<string, SavedWordRow>();

  if (orderedIds.length) {
    const { data: sw } = await supabase
      .from("saved_words")
      .select(
        "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
      )
      .in("id", orderedIds);

    for (const row of (sw ?? []) as SavedWordRow[]) {
      wordsById.set(row.id, row);
    }
  }

  const members =
    dwRows
      ?.map((r) => {
        const word = wordsById.get(r.saved_word_id);
        if (!word) return null;
        return { deckWordId: r.id, word };
      })
      .filter(Boolean) as { deckWordId: string; word: SavedWordRow }[];

  const inDeckIds = new Set(members.map((m) => m.word.id));

  const { data: allSaved } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  const available =
    (allSaved as SavedWordRow[] | null)?.filter((w) => !inDeckIds.has(w.id)) ??
    [];
  const ttsBackend = getTtsBackendFromEnv();

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/dashboard/decks" className="gm-link text-[14px] font-medium">
            ← All decks
          </Link>
          <h1 className="gm-heading mt-2 text-[28px] leading-[1.2] sm:text-[36px]">
            {deck.name}
          </h1>
          <p className="mt-1 text-[14px] text-graphite-border">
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
            className="rounded-md border border-graphite-border bg-light-linen px-4 py-2 text-[14px] text-pitch-black hover:bg-marketplace-gray"
          >
            Delete deck
          </button>
        </form>
      </div>

      <DeckDetailClient
        deckId={id}
        members={members}
        available={available}
        ttsBackend={ttsBackend}
      />
    </div>
  );
}
