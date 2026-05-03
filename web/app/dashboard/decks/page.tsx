import { createDeckFromForm } from "@/app/dashboard/actions";
import { PlayCard } from "@/components/playful/PlayCard";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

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

  const { data: decks, error } = await supabase
    .from("study_decks")
    .select("id, name, created_at, updated_at, deck_words(count)")
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <p className="rounded-[10px] border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Could not load decks: {error.message}
      </p>
    );
  }

  const list = (decks ?? []) as DeckRow[];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="lexi-heading font-display">Decks</h1>
        <p className="mt-1 text-sm text-ash">
          Group saved words into study sets — like stacked lesson cards.
        </p>
      </div>

      <PlayCard className="max-w-lg p-5">
        <form
          action={createDeckFromForm}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <label className="flex flex-1 flex-col gap-1 text-sm">
            <span className="font-medium text-graphite">New deck</span>
            <input
              name="name"
              required
              placeholder="e.g. Netflix — January"
              className="rounded-[10px] border border-stone-surface bg-card px-3 py-2.5 text-charcoal-primary outline-none ring-midnight focus:ring-2"
            />
          </label>
          <button type="submit" className="lexi-btn-primary shrink-0">
            Create
          </button>
        </form>
      </PlayCard>

      {!list.length ? (
        <PlayCard className="px-4 py-10 text-center" tint="mint">
          <p className="text-sm text-ash">
            No decks yet. Create one above, then add words from a deck page.
          </p>
        </PlayCard>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((d) => {
            const n = d.deck_words?.[0]?.count ?? 0;
            return (
              <li key={d.id}>
                <Link href={`/dashboard/decks/${d.id}`} className="group block">
                  <PlayCard className="flex h-full flex-col p-5 transition-[box-shadow] group-hover:shadow-[var(--shadow-elevated)]">
                    <span className="text-lg font-semibold text-charcoal-primary">
                      {d.name}
                    </span>
                    <span className="mt-1 text-sm text-ash">
                      {n} {n === 1 ? "word" : "words"}
                    </span>
                    <span className="lexi-link mt-4 text-xs">Open deck →</span>
                  </PlayCard>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
