"use client";

import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { DeckTile } from "@/components/dashboard/DeckTile";
import { CreateDeckModal } from "@/components/dashboard/CreateDeckModal";
import type { SavedWordRow } from "@/lib/types";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export type DeckListRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deck_words: { count: number }[] | null;
};

type Props = {
  decks: DeckListRow[];
  savedWords: SavedWordRow[];
};

export function DecksPageClient({ decks, savedWords }: Props) {
  const [q, setQ] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "#new-deck") {
      setCreateOpen(true);
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return decks;
    return decks.filter((d) => d.name.toLowerCase().includes(s));
  }, [decks, q]);

  return (
    <>
      <CreateDeckModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        savedWords={savedWords}
      />
      <div className="space-y-10">
        <DashboardPageHeader eyebrow="Study" title="Decks">
          Bundle saved words into sets you can study anytime.
        </DashboardPageHeader>

        <div
          id="new-deck"
          className="flex scroll-mt-8 flex-row flex-wrap items-center gap-3 sm:gap-4"
        >
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 z-1 h-[18px] w-[18px] -translate-y-1/2 text-ink-soft"
              strokeWidth={2}
              aria-hidden
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search decks…"
              className="gm-input gm-input--leading-icon gm-input--pill w-full py-2.5 pr-4"
              aria-label="Search decks"
            />
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="gm-btn-primary shrink-0"
          >
            Create deck
          </button>
        </div>

        {!decks.length ? (
          <div className="gm-card border-dashed px-4 py-10 text-left">
            <p className="text-[14px] text-ink-soft">
              No decks yet. Create one with the button above, then add more words
              from the deck page.
            </p>
          </div>
        ) : !filtered.length ? (
          <p className="border border-dashed border-line bg-muted px-4 py-12 text-left text-[14px] text-ink-soft">
            No decks match your search.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {filtered.map((d) => {
              const n = d.deck_words?.[0]?.count ?? 0;
              return (
                <li key={d.id}>
                  <Link href={`/dashboard/decks/${d.id}`} className="group block h-full">
                    <DeckTile>
                      <span className="font-display text-[18px] font-extrabold text-ink">
                        {d.name}
                      </span>
                      <span className="mt-1 text-[14px] text-ink-soft">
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
    </>
  );
}
