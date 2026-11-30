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
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
          Words in deck ({members.length})
        </h2>
        {!members.length ? (
          <div className="gm-card mt-3 border-dashed px-4 py-8 text-left">
            <p className="text-[14px] text-ink-soft">
              Add words from your saves below.
            </p>
          </div>
        ) : (
          <ul className="gm-card mt-4 divide-y divide-line p-0">
            {members.map(({ deckWordId, word }) => (
              <li
                key={deckWordId}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{word.word}</p>
                  <p className="truncate text-[14px] text-ink-soft">
                    {word.translation ?? "-"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setEditing(word)}
                    className="rounded-[10px] border border-line bg-surface p-2 text-ink-soft hover:bg-cobalt-tint hover:text-cobalt-deep"
                    aria-label={`Edit ${word.word}`}
                  >
                    <Pencil size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onRemove(deckWordId)}
                    className="rounded-[10px] border border-line bg-surface p-2 text-ink-soft hover:bg-cobalt-tint hover:text-cobalt-deep"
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
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
          Add from saved words
        </h2>
        {!available.length ? (
          <p className="mt-3 text-[14px] text-ink-soft">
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
                    className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-[14px] transition hover:bg-muted"
                  >
                    <span className="font-medium text-ink">{w.word}</span>
                    <span className="text-[12px] font-semibold underline decoration-line-strong underline-offset-4">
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
