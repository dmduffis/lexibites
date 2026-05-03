"use client";

import { LexiComposer } from "@/components/dashboard/LexiComposer";
import { WordCardStack } from "@/components/dashboard/WordCardStack";
import { WordsTable } from "@/components/dashboard/WordsTable";
import type { SavedWordRow } from "@/lib/types";
import { LayoutGrid, List } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

type Props = {
  words: SavedWordRow[];
  initialQuery: string;
};

export function WordsPageClient({ words, initialQuery }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get("view") === "list" ? "list" : "cards";
  const [q, setQ] = useState(initialQuery);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return words;
    return words.filter(
      (w) =>
        w.word.toLowerCase().includes(s) ||
        (w.translation?.toLowerCase().includes(s) ?? false) ||
        (w.context_sentence?.toLowerCase().includes(s) ?? false) ||
        (w.language?.toLowerCase().includes(s) ?? false) ||
        (w.video_title?.toLowerCase().includes(s) ?? false) ||
        (w.source_url?.toLowerCase().includes(s) ?? false),
    );
  }, [words, q]);

  function buildWordsUrl(next: { q?: string; view?: "cards" | "list" }) {
    const p = new URLSearchParams();
    const qt = (next.q ?? q).trim();
    if (qt) p.set("q", qt);
    const v = next.view ?? view;
    if (v === "list") p.set("view", "list");
    const qs = p.toString();
    return qs ? `/dashboard/words?${qs}` : "/dashboard/words";
  }

  function submitSearch() {
    router.replace(buildWordsUrl({ q, view }));
  }

  function setViewMode(next: "cards" | "list") {
    router.replace(buildWordsUrl({ view: next }));
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="lexi-heading font-display">Words</h1>
          <p className="mt-1 text-sm text-ash">
            Card stack or sheet view — same vocabulary from the extension.
          </p>
        </div>
        <div className="flex rounded-[32px] border border-stone-surface bg-card p-1 shadow-[var(--shadow-inset-stone)]">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors duration-200 ${
              view === "cards"
                ? "bg-midnight text-white"
                : "text-ash hover:bg-stone-surface hover:text-charcoal-primary"
            }`}
          >
            <LayoutGrid size={18} aria-hidden />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors duration-200 ${
              view === "list"
                ? "bg-midnight text-white"
                : "text-ash hover:bg-stone-surface hover:text-charcoal-primary"
            }`}
          >
            <List size={18} aria-hidden />
            List
          </button>
        </div>
      </div>

      <LexiComposer
        value={q}
        onChange={setQ}
        onSubmit={submitSearch}
        placeholder="Search words, translations, or context…"
      />

      {!filtered.length ? (
        <p className="rounded-[10px] border-2 border-dashed border-stone-surface bg-parchment-card/60 px-4 py-12 text-center text-sm text-ash">
          {words.length === 0
            ? "No saved words yet."
            : "No matches — try another search."}
        </p>
      ) : view === "list" ? (
        <WordsTable words={filtered} />
      ) : (
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((w, i) => (
            <WordCardStack key={w.id} word={w} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
