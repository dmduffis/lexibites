import { createDeckFromForm } from "@/app/dashboard/actions";
import { DeckTile } from "@/components/dashboard/DeckTile";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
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

  const list = (decks ?? []) as DeckRow[];

  return (
    <div className="space-y-10">
      <div>
        <h1 className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]">
          Decks
        </h1>
        <p className="mt-2 max-w-xl text-[14px] text-graphite-border">
          Bundle saved words into sets you can study anytime.
        </p>
      </div>

      <div id="new-deck" className="gm-card max-w-lg scroll-mt-8 p-5">
        <form
          action={createDeckFromForm}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <input type="hidden" name="returnTo" value="/dashboard/decks" />
          <label className="flex flex-1 flex-col gap-1 text-[14px]">
            <span className="font-medium text-pitch-black">New deck</span>
            <input
              name="name"
              required
              placeholder="e.g. Netflix — January"
              className="gm-input"
            />
          </label>
          <button type="submit" className="gm-btn-primary shrink-0">
            Create
          </button>
        </form>
      </div>

      {!list.length ? (
        <div className="gm-card border-dashed px-4 py-10 text-left">
          <p className="text-[14px] text-graphite-border">
            No decks yet. Create one above, then add words from a deck page.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((d) => {
            const n = d.deck_words?.[0]?.count ?? 0;
            return (
              <li key={d.id}>
                <Link href={`/dashboard/decks/${d.id}`} className="group block h-full">
                  <DeckTile>
                    <span className="text-[17px] font-semibold text-pitch-black">
                      {d.name}
                    </span>
                    <span className="mt-1 text-[14px] text-deck-muted">
                      {n} {n === 1 ? "word" : "words"}
                    </span>
                    <span className="gm-link mt-auto inline-block pt-4 text-[12px] font-semibold">
                      Open deck →
                    </span>
                  </DeckTile>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
