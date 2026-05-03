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
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Words in deck ({members.length})
        </h2>
        {!members.length ? (
          <PlayCard className="mt-3 px-4 py-8 text-center" tint="lavender">
            <p className="text-sm text-[var(--play-muted)]">
              Add words below — your saved vocabulary from the extension.
            </p>
          </PlayCard>
        ) : (
          <PlayCard className="mt-4 divide-y divide-zinc-100 overflow-hidden p-0">
            {members.map(({ deckWordId, word }) => (
              <div
                key={deckWordId}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-zinc-900">{word.word}</p>
                  <p className="truncate text-sm text-zinc-500">
                    {word.translation ?? "—"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onRemove(deckWordId)}
                  className="shrink-0 rounded-xl border border-zinc-200 bg-white p-2 text-zinc-400 shadow-sm hover:border-red-200 hover:bg-red-50 hover:text-red-600"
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
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Add from saved words
        </h2>
        {!available.length ? (
          <p className="mt-3 text-sm text-[var(--play-muted)]">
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
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-indigo-50"
                  >
                    <span className="font-medium text-zinc-900">{w.word}</span>
                    <span className="text-xs font-semibold text-indigo-600">
                      Add
                    </span>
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
