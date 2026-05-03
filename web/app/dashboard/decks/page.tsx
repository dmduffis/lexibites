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
      <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Could not load decks: {error.message}
      </p>
    );
  }

  const list = (decks ?? []) as DeckRow[];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--play-text)]">
          Decks
        </h1>
        <p className="mt-1 text-sm text-[var(--play-muted)]">
          Group saved words into study sets — like stacked lesson cards.
        </p>
      </div>

      <PlayCard className="max-w-lg p-5">
        <form
          action={createDeckFromForm}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <label className="flex flex-1 flex-col gap-1 text-sm">
            <span className="font-medium text-zinc-600">New deck</span>
            <input
              name="name"
              required
              placeholder="e.g. Netflix — January"
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-zinc-900 outline-none ring-indigo-400 focus:ring-2"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-500"
          >
            Create
          </button>
        </form>
      </PlayCard>

      {!list.length ? (
        <PlayCard className="px-4 py-10 text-center" tint="mint">
          <p className="text-sm text-[var(--play-muted)]">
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
                  <PlayCard className="flex h-full flex-col p-5 transition group-hover:shadow-lg">
                    <span className="text-lg font-semibold text-[var(--play-text)]">
                      {d.name}
                    </span>
                    <span className="mt-1 text-sm text-[var(--play-muted)]">
                      {n} {n === 1 ? "word" : "words"}
                    </span>
                    <span className="mt-4 text-xs font-semibold text-indigo-600">
                      Open deck →
                    </span>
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
