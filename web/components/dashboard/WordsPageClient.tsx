"use client";

import { deleteSavedWord } from "@/app/dashboard/actions";
import { SavedWordEditorModal } from "@/components/dashboard/SavedWordEditorModal";
import { WordCardStack } from "@/components/dashboard/WordCardStack";
import { WordsTable } from "@/components/dashboard/WordsTable";
import type { TtsBackend } from "@/lib/tts/backend";
import type { SavedWordRow } from "@/lib/types";
import { LayoutGrid, List, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

type Props = {
  words: SavedWordRow[];
  initialQuery: string;
  ttsBackend: TtsBackend;
};

export function WordsPageClient({ words, initialQuery, ttsBackend }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get("view") === "list" ? "list" : "cards";
  const [q, setQ] = useState(initialQuery);
  const [editing, setEditing] = useState<SavedWordRow | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);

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

  async function onDeleteWord(id: string) {
    if (!window.confirm("Delete this saved word? This cannot be undone.")) {
      return;
    }
    setDeleteBusyId(id);
    const r = await deleteSavedWord(id);
    setDeleteBusyId(null);
    if ("error" in r) {
      window.alert(r.error);
      return;
    }
    setEditing((cur) => (cur?.id === id ? null : cur));
    router.refresh();
  }

  return (
    <>
      <SavedWordEditorModal
        word={editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
        ttsBackend={ttsBackend}
      />
      <div className="space-y-10">
        <div>
          <h1 className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]">
            Saved words
          </h1>
          <p className="mt-2 max-w-xl text-[14px] text-graphite-border">
            All the new vocabulary you&apos;ve picked up with Lexi, in one spot.
          </p>
        </div>

        <div className="flex flex-row flex-wrap items-center gap-3 sm:gap-4">
          <div className="relative min-w-0 flex-1 rounded-full">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 z-1 h-[18px] w-[18px] -translate-y-1/2 text-graphite-border rounded-full"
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
              className="gm-input gm-input--leading-icon gm-input--pill w-full py-2.5 pr-4"
              enterKeyHint="search"
              aria-label="Search words"
            />
          </div>
          <div className="flex shrink-0 gap-1 rounded-full border border-graphite-border bg-marketplace-gray p-1">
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

        {!filtered.length ? (
          <p className="border border-dashed border-graphite-border bg-marketplace-gray px-4 py-12 text-left text-[14px] text-graphite-border">
            {words.length === 0
              ? "No saved words yet."
              : "No matches. Try another search."}
          </p>
        ) : view === "list" ? (
          <WordsTable
            words={filtered}
            onEdit={(w) => setEditing(w)}
            onDelete={onDeleteWord}
            deleteBusyId={deleteBusyId}
            ttsBackend={ttsBackend}
          />
        ) : (
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((w) => (
              <WordCardStack
                key={w.id}
                word={w}
                onEdit={() => setEditing(w)}
                ttsBackend={ttsBackend}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
