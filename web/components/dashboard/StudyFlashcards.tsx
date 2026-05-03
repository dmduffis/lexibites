"use client";

import { useCallback, useEffect, useState } from "react";

export type Card = {
  id: string;
  word: string;
  translation: string | null;
  context: string | null;
};

type Props = {
  deckName: string;
  cards: Card[];
};

export function StudyFlashcards({ deckName, cards }: Props) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const n = cards.length;
  const current = n ? cards[Math.min(i, n - 1)] : null;

  const progress = n ? ((i + 1) / n) * 100 : 0;

  const next = useCallback(() => {
    setFlipped(false);
    setI((v) => (v + 1 < n ? v + 1 : 0));
  }, [n]);

  const prev = useCallback(() => {
    setFlipped(false);
    setI((v) => (v > 0 ? v - 1 : n - 1));
  }, [n]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === "Space" && e.target === document.body) e.preventDefault();
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (n === 0) {
    return (
      <p className="text-center text-[var(--lb-muted)]">
        This deck has no terms yet. Add words from the deck page.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-[var(--lb-border)]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[var(--lb-indigo)] to-[var(--lb-teal)] transition-[width] duration-300"
          style={{ width: `${Math.min(100, progress)}%` }}
        />
      </div>
      <p className="text-center text-sm text-[var(--lb-muted)]">
        {i + 1} / {n} · {deckName}
      </p>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="lb-card mt-6 min-h-[200px] w-full cursor-pointer p-8 text-center transition hover:border-[var(--lb-indigo-ring)]"
      >
        {!flipped ? (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted2)]">Term</p>
            <p className="mt-4 text-2xl font-bold text-[var(--foreground)]">{current?.word}</p>
            <p className="mt-6 text-sm text-[var(--lb-indigo)]">Tap to show meaning</p>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted2)]">Meaning</p>
            <p className="mt-4 text-xl font-semibold text-[var(--foreground)]">
              {current?.translation ?? "—"}
            </p>
            {current?.context ? (
              <p className="mt-4 text-sm leading-relaxed text-[var(--lb-muted)] line-clamp-4">{current.context}</p>
            ) : null}
            <p className="mt-6 text-sm text-[var(--lb-indigo)]">Tap to see term</p>
          </>
        )}
      </button>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={prev} className="lb-btn-secondary py-2 text-sm">
          ← Previous
        </button>
        <button type="button" onClick={next} className="lb-btn-primary py-2 text-sm">
          Next →
        </button>
      </div>

      <p className="mt-8 text-center text-xs text-[var(--lb-muted2)]">
        Keyboard: <kbd className="rounded border border-[var(--lb-border)] bg-[#f9fafb] px-1.5 py-0.5">Space</kbd> to flip
      </p>
    </div>
  );
}
