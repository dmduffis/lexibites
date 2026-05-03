"use client";

import { createDeckWithWords } from "@/app/dashboard/actions";
import type { SavedWordRow } from "@/lib/types";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  savedWords: SavedWordRow[];
};

export function CreateDeckModal({ open, onClose, savedWords }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [wordFilter, setWordFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setWordFilter("");
    setSelected(new Set());
    setErr(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filteredWords = useMemo(() => {
    const s = wordFilter.trim().toLowerCase();
    if (!s) return savedWords;
    return savedWords.filter(
      (w) =>
        w.word.toLowerCase().includes(s) ||
        (w.translation?.toLowerCase().includes(s) ?? false) ||
        (w.context_sentence?.toLowerCase().includes(s) ?? false),
    );
  }, [savedWords, wordFilter]);

  function toggleId(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setErr("Give your deck a name.");
      return;
    }
    setErr(null);
    const ids = [...selected];
    startTransition(async () => {
      const r = await createDeckWithWords({ name: trimmed, savedWordIds: ids });
      if ("error" in r) {
        setErr(r.error);
        return;
      }
      router.refresh();
      onClose();
      router.push(`/dashboard/decks/${r.deckId}`);
    });
  }

  if (!open) return null;

  return (
    <div
      className="gm-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="gm-modal-panel flex max-h-[min(90vh,calc(100vh-2rem))] w-[min(32rem,calc(100vw-2rem))] max-w-none flex-col p-6 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-deck-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex shrink-0 items-start justify-between gap-4">
          <h2
            id="create-deck-title"
            className="text-[20px] font-bold leading-tight tracking-[-0.34px] text-pitch-black"
          >
            New deck
          </h2>
          <button
            type="button"
            className="gm-btn-ghost-pill shrink-0 !px-3 !py-1 text-[14px]"
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <div className="min-h-0 flex flex-1 flex-col gap-4 overflow-hidden">
          <div>
            <label className="gm-label" htmlFor="create-deck-name">
              Name
            </label>
            <input
              id="create-deck-name"
              className="gm-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Netflix, January"
              autoFocus
              disabled={pending}
            />
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <span className="gm-label">Words (optional)</span>
            <div className="relative shrink-0">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 z-1 h-[18px] w-[18px] -translate-y-1/2 text-graphite-border"
                strokeWidth={2}
                aria-hidden
              />
              <input
                type="search"
                className="gm-input gm-input--leading-icon gm-input--pill w-full py-2.5 pr-4 text-[14px]"
                value={wordFilter}
                onChange={(e) => setWordFilter(e.target.value)}
                placeholder="Filter saved words…"
                disabled={pending}
                aria-label="Filter words to add"
              />
            </div>
            {!savedWords.length ? (
              <p className="text-[14px] text-graphite-border">
                No saved words yet. You can add some after creating the deck.
              </p>
            ) : (
              <ul className="gm-card mt-1 max-h-52 min-h-0 list-none space-y-0 divide-y divide-graphite-border overflow-y-auto p-0">
                {filteredWords.map((w) => {
                  const checked = selected.has(w.id);
                  return (
                    <li key={w.id}>
                      <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-left hover:bg-marketplace-gray/60">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(w.id)}
                          disabled={pending}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-graphite-border"
                        />
                        <span className="min-w-0">
                          <span className="block font-medium text-pitch-black">
                            {w.word}
                          </span>
                          <span className="block truncate text-[13px] text-graphite-border">
                            {w.translation ?? "—"}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {savedWords.length > 0 && filteredWords.length === 0 ? (
              <p className="text-[13px] text-graphite-border">No matches.</p>
            ) : null}
          </div>

          {err ? (
            <p className="text-[14px] text-pitch-black" role="alert">
              {err}
            </p>
          ) : null}

          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-graphite-border pt-4">
            <button
              type="button"
              className="gm-btn-outline-pill"
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </button>
            <button
              type="button"
              className="gm-btn-primary"
              onClick={submit}
              disabled={pending}
            >
              {pending ? "Creating…" : "Create deck"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
