"use client";

import { addWordToDeck, removeWordFromDeck } from "@/app/dashboard/actions";
import { SavedWordEditorModal } from "@/components/dashboard/SavedWordEditorModal";
import type { TtsBackend } from "@/lib/tts/backend";
import type { SavedWordRow } from "@/lib/types";
import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Member = {
  deckWordId: string;
  word: SavedWordRow;
};

export function DeckDetailClient({
  deckId,
  members,
  available,
  ttsBackend,
}: {
  deckId: string;
  members: Member[];
  available: SavedWordRow[];
  ttsBackend: TtsBackend;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<SavedWordRow | null>(null);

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
    <>
      <SavedWordEditorModal
        word={editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
        ttsBackend={ttsBackend}
      />
    <div className="space-y-12">
      <section>
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-graphite-border">
          Words in deck ({members.length})
        </h2>
        {!members.length ? (
          <div className="gm-card mt-3 border-dashed px-4 py-8 text-left">
            <p className="text-[14px] text-graphite-border">
              Add words from your saves below.
            </p>
          </div>
        ) : (
          <ul className="gm-card mt-4 divide-y divide-graphite-border p-0">
            {members.map(({ deckWordId, word }) => (
              <li
                key={deckWordId}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-pitch-black">{word.word}</p>
                  <p className="truncate text-[14px] text-graphite-border">
                    {word.translation ?? "-"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setEditing(word)}
                    className="rounded-full border border-graphite-border bg-light-linen p-2 text-graphite-border hover:bg-marketplace-gray hover:text-pitch-black"
                    aria-label={`Edit ${word.word}`}
                  >
                    <Pencil size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onRemove(deckWordId)}
                    className="rounded-full border border-graphite-border bg-light-linen p-2 text-graphite-border hover:bg-marketplace-gray hover:text-pitch-black"
                    aria-label={`Remove ${word.word}`}
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-graphite-border">
          Add from saved words
        </h2>
        {!available.length ? (
          <p className="mt-3 text-[14px] text-graphite-border">
            All saved words are in this deck, or you haven&apos;t saved any yet.
          </p>
        ) : (
          <div className="gm-card mt-4 max-h-80 overflow-y-auto p-2">
            <ul className="flex flex-col gap-0.5">
              {available.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onAdd(w.id)}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-[14px] transition hover:bg-marketplace-gray"
                  >
                    <span className="font-medium text-pitch-black">{w.word}</span>
                    <span className="text-[12px] font-semibold underline decoration-graphite-border underline-offset-4">
                      Add
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
    </>
  );
}
