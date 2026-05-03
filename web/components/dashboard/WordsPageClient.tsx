"use client";

import { SavedWordEditorModal } from "@/components/dashboard/SavedWordEditorModal";
import { WordCardStack } from "@/components/dashboard/WordCardStack";
import { WordsTable } from "@/components/dashboard/WordsTable";
import type { SavedWordRow } from "@/lib/types";
import { LayoutGrid, List, Search } from "lucide-react";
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
  const [editing, setEditing] = useState<SavedWordRow | null>(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return words;
    return words.filter(
      (w) =>
        w.word.toLowerCase().includes(s) ||
        (w.translation?.toLowerCase().includes(s) ?? false) ||
        (w.context_sentence?.toLowerCase().includes(s) ?? false) ||
        (w.language?.toLowerCase().includes(s) ?? false) ||
        (w.source_language?.toLowerCase().includes(s) ?? false) ||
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
    <>
      <SavedWordEditorModal
        word={editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]">
            Words
          </h1>
          <p className="mt-2 text-[14px] leading-[1.43] text-graphite-border">
            Cards or list — same vocabulary from the extension.
          </p>
        </div>
        <div className="flex gap-1 rounded-full border border-graphite-border bg-marketplace-gray p-1">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            data-active={view === "cards" ? "true" : "false"}
            className="gm-nav-link inline-flex items-center gap-2"
          >
            <LayoutGrid size={18} aria-hidden />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            data-active={view === "list" ? "true" : "false"}
            className="gm-nav-link inline-flex items-center gap-2"
          >
            <List size={18} aria-hidden />
            List
          </button>
        </div>
      </div>

      <div className="relative max-w-xl">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 z-[1] h-[18px] w-[18px] -translate-y-1/2 text-graphite-border"
          strokeWidth={2}
          aria-hidden
        />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submitSearch();
          }}
          placeholder="Search words, translations, or context…"
          className="gm-input gm-input--leading-icon py-2.5 pr-4"
          enterKeyHint="search"
          aria-label="Search words"
        />
      </div>

      {!filtered.length ? (
        <p className="border border-dashed border-graphite-border bg-marketplace-gray px-4 py-12 text-center text-[14px] text-graphite-border">
          {words.length === 0
            ? "No saved words yet."
            : "No matches — try another search."}
        </p>
      ) : view === "list" ? (
        <WordsTable words={filtered} onEdit={(w) => setEditing(w)} />
      ) : (
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((w, i) => (
            <WordCardStack
              key={w.id}
              word={w}
              index={i}
              onEdit={() => setEditing(w)}
            />
          ))}
        </div>
      )}
    </div>
    </>
  );
}
