"use client";

import { addWordToDeck, removeWordFromDeck } from "@/app/dashboard/actions";
import { PlayCard } from "@/components/playful/PlayCard";
import type { SavedWordRow } from "@/lib/types";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Member = {
  deckWordId: string;
  word: SavedWordRow;
};

export function DeckDetailClient({
  deckId,
  members,
  available,
}: {
  deckId: string;
  members: Member[];
  available: SavedWordRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onAdd(savedWordId: string) {
    startTransition(async () => {
      const r = await addWordToDeck(deckId, savedWordId);
      if ("error" in r && r.error) {
        alert(r.error);
        return;
      }
      router.refresh();
    });
  }

  function onRemove(deckWordId: string) {
    startTransition(async () => {
      await removeWordFromDeck(deckId, deckWordId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ash">
          Words in deck ({members.length})
        </h2>
        {!members.length ? (
          <PlayCard className="mt-3 px-4 py-8 text-center" tint="lavender">
            <p className="text-sm text-ash">
              Add words below — your saved vocabulary from the extension.
            </p>
          </PlayCard>
        ) : (
          <PlayCard className="mt-4 divide-y divide-stone-surface overflow-hidden p-0">
            {members.map(({ deckWordId, word }) => (
              <div
                key={deckWordId}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-charcoal-primary">
                    {word.word}
                  </p>
                  <p className="truncate text-sm text-ash">
                    {word.translation ?? "—"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onRemove(deckWordId)}
                  className="shrink-0 rounded-full border border-stone-surface bg-card p-2 text-ash shadow-[var(--shadow-inset-stone)] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  aria-label={`Remove ${word.word}`}
                >
                  <Trash2 size={18} aria-hidden />
                </button>
              </div>
            ))}
          </PlayCard>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ash">
          Add from saved words
        </h2>
        {!available.length ? (
          <p className="mt-3 text-sm text-ash">
            All saved words are in this deck, or you haven&apos;t saved any yet.
          </p>
        ) : (
          <PlayCard className="mt-4 max-h-80 overflow-y-auto p-2">
            <ul className="flex flex-col gap-1">
              {available.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onAdd(w.id)}
                    className="flex w-full items-center justify-between rounded-[10px] px-3 py-2.5 text-left text-sm transition hover:bg-stone-surface"
                  >
                    <span className="font-medium text-charcoal-primary">
                      {w.word}
                    </span>
                    <span className="lexi-link text-xs font-semibold">Add</span>
                  </button>
                </li>
              ))}
            </ul>
          </PlayCard>
        )}
      </section>
    </div>
  );
}
