"use client";

import { SavedWordEditorModal } from "@/components/dashboard/SavedWordEditorModal";
import { WordPronounceButton } from "@/components/dashboard/WordPronounceButton";
import type { TtsBackend } from "@/lib/tts/backend";
import type { SavedWordRow } from "@/lib/types";
import { Pencil } from "lucide-react";
import { useState } from "react";

export function OverviewRecentWords({
  words,
  ttsBackend,
}: {
  words: SavedWordRow[];
  ttsBackend: TtsBackend;
}) {
  const [editing, setEditing] = useState<SavedWordRow | null>(null);

  return (
    <>
      <SavedWordEditorModal
        word={editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
        ttsBackend={ttsBackend}
      />
      <ul className="gm-card divide-y divide-graphite-border p-0">
        {words.map((w) => (
          <li
            key={w.id}
            className="flex items-center justify-between gap-4 px-5 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="min-w-0 font-semibold text-pitch-black">{w.word}</p>
              <p className="truncate text-[14px] text-graphite-border">
                {w.translation ?? "-"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-5">
              <time className="min-w-20 text-right text-[12px] tabular-nums text-graphite-border">
                {new Date(w.created_at).toLocaleDateString()}
              </time>
              <div className="flex items-center gap-2">
                <WordPronounceButton
                  word={w.word}
                  langHint={w.source_language ?? w.language}
                  ttsBackend={ttsBackend}
                  className="p-2"
                />
                <button
                  type="button"
                  onClick={() => setEditing(w)}
                  className="inline-flex items-center justify-center rounded-full border border-graphite-border bg-light-linen p-2 text-graphite-border hover:bg-marketplace-gray hover:text-pitch-black"
                  aria-label={`Edit ${w.word}`}
                >
                  <Pencil size={16} strokeWidth={2} aria-hidden />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
