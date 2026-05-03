import { createDeckFromForm } from "@/app/dashboard/actions";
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
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
        Could not load decks: {error.message}
      </p>
    );
  }

  const list = (decks ?? []) as DeckRow[];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Decks
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Group saved words into study sets.
        </p>
      </div>

      <form
        action={createDeckFromForm}
        className="flex max-w-md flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-400">New deck</span>
          <input
            name="name"
            required
            placeholder="e.g. Netflix — January"
            className="rounded-xl border border-white/10 bg-[#1a1a1d] px-3 py-2.5 text-zinc-100 outline-none ring-[#a78bfa] focus:ring-2"
          />
        </label>
        <button
          type="submit"
          className="rounded-xl bg-[#a78bfa] px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-[#9575f0]"
        >
          Create
        </button>
      </form>

      {!list.length ? (
        <p className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-zinc-500">
          No decks yet. Create one above, then add words from a deck page.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((d) => {
            const n = d.deck_words?.[0]?.count ?? 0;
            return (
              <li key={d.id}>
                <Link
                  href={`/dashboard/decks/${d.id}`}
                  className="flex flex-col rounded-2xl border border-white/[0.06] bg-[#1a1a1d] p-5 transition hover:border-[#a78bfa]/35"
                >
                  <span className="text-lg font-semibold text-white">
                    {d.name}
                  </span>
                  <span className="mt-1 text-sm text-zinc-500">
                    {n} {n === 1 ? "word" : "words"}
                  </span>
                  <span className="mt-4 text-xs font-medium text-[#a78bfa]">
                    Open deck →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
