"use client";

import { addWordToDeck } from "@/app/dashboard/actions";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

type Candidate = { id: string; word: string; translation: string | null };

type Props = {
  deckId: string;
  candidates: Candidate[];
};

export function AddWordsPanel({ deckId, candidates }: Props) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return candidates;
    return candidates.filter(
      (c) =>
        c.word.toLowerCase().includes(s) ||
        (c.translation && c.translation.toLowerCase().includes(s)),
    );
  }, [candidates, q]);

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-[var(--lb-muted)]">
        Every saved word is already in this deck, or your library is empty. Save more words from the extension.
      </p>
    );
  }

  return (
    <div>
      <input
        type="search"
        className="lb-input mb-4 max-w-md"
        placeholder="Filter library…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {filtered.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--lb-border)] bg-[#f9fafb] px-3 py-2"
          >
            <div className="min-w-0">
              <span className="font-medium text-[var(--foreground)]">{c.word}</span>
              {c.translation ? (
                <span className="ml-2 text-sm text-[var(--lb-muted)]">{c.translation}</span>
              ) : null}
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await addWordToDeck(deckId, c.id);
                  if (r.ok) router.refresh();
                })
              }
              className="shrink-0 rounded-full bg-[var(--lb-indigo-soft)] px-3 py-1 text-xs font-semibold text-[var(--lb-indigo-text)] hover:bg-[#e0e7ff] disabled:opacity-50"
            >
              Add
            </button>
          </li>
        ))}
      </ul>
      {filtered.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--lb-muted)]">No matches.</p>
      ) : null}
    </div>
  );
}
