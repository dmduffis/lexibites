"use client";

import { useMemo, useState } from "react";

export type WordRow = {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  language: string | null;
  created_at: string;
  video_title: string | null;
};

type Props = {
  words: WordRow[];
};

export function WordsLibrary({ words }: Props) {
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return words;
    return words.filter((w) => {
      const hay = `${w.word} ${w.translation ?? ""} ${w.context_sentence ?? ""} ${w.video_title ?? ""}`.toLowerCase();
      return hay.includes(s);
    });
  }, [words, q]);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block max-w-md flex-1">
          <span className="sr-only">Search words</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lb-muted2)]" aria-hidden>
            ⌕
          </span>
          <input
            type="search"
            className="lb-input pl-9"
            placeholder="Search words, translations, or titles…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
          />
        </label>
        <p className="text-sm text-[var(--lb-muted)]">
          {filtered.length} of {words.length} words
        </p>
      </div>

      <div className="lb-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--lb-border)] bg-[#f9fafb] text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted)]">
                <th className="px-4 py-3">Word</th>
                <th className="px-4 py-3">Translation</th>
                <th className="px-4 py-3">Context</th>
                <th className="px-4 py-3">Saved</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-[var(--lb-muted)]">
                    {words.length === 0
                      ? "No saved words yet."
                      : "No matches — try a different search."}
                  </td>
                </tr>
              ) : (
                filtered.map((w) => (
                  <tr key={w.id} className="border-b border-[var(--lb-border)] last:border-0">
                    <td className="px-4 py-3 font-semibold text-[var(--foreground)]">{w.word}</td>
                    <td className="max-w-[200px] px-4 py-3 text-[var(--lb-muted)]">
                      {w.translation ?? "—"}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-[var(--lb-muted)]">
                      <span className="line-clamp-2" title={w.context_sentence ?? undefined}>
                        {w.context_sentence ?? "—"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[var(--lb-muted2)]">
                      {new Date(w.created_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {w.language ? (
                        <span className="ml-2 rounded bg-[var(--lb-indigo-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--lb-indigo-text)]">
                          {w.language}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
