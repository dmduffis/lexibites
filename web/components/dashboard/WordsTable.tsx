import { WordPronounceButton } from "@/components/dashboard/WordPronounceButton";
import type { TtsBackend } from "@/lib/tts/backend";
import { watchSessionGroupKeyForWord } from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { encodeWatchSessionKey } from "@/lib/watchSessionKey";
import { Pencil, Play, Trash2 } from "lucide-react";
import Link from "next/link";

export function WordsTable({
  words,
  onEdit,
  onDelete,
  deleteBusyId,
  ttsBackend,
}: {
  words: SavedWordRow[];
  onEdit: (w: SavedWordRow) => void;
  onDelete: (id: string) => void;
  deleteBusyId: string | null;
  ttsBackend: TtsBackend;
}) {
  return (
    <div className="gm-card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-graphite-border bg-marketplace-gray text-[11px] font-semibold uppercase tracking-[0.06em] text-graphite-border">
              <th className="px-4 py-3">Word</th>
              <th className="px-4 py-3">Translation</th>
              <th className="px-4 py-3">Subtitle lang</th>
              <th className="px-4 py-3">Gloss</th>
              <th className="px-4 py-3">Saved</th>
              <th className="w-16 px-2 py-3 text-center">Voice</th>
              <th className="w-16 px-2 py-3 text-center">Play</th>
              <th className="w-16 px-2 py-3 text-center">Edit</th>
              <th className="w-16 px-2 py-3 text-center">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-graphite-border">
            {words.map((w, i) => (
              <tr
                key={w.id}
                className={i % 2 === 0 ? "bg-light-linen" : "bg-marketplace-gray/60"}
              >
                <td className="px-4 py-3 font-semibold text-pitch-black">
                  <span className="inline-flex max-w-[220px] items-center sm:max-w-none">
                    <span className="min-w-0 truncate">{w.word}</span>
                  </span>
                </td>
                <td className="max-w-xs px-4 py-3 text-graphite-border">
                  {w.translation ?? "-"}
                </td>
                <td className="px-4 py-3 text-graphite-border">
                  {w.source_language?.trim() ? w.source_language : "-"}
                </td>
                <td className="px-4 py-3 text-[12px] text-graphite-border">
                  {w.language?.trim() ? w.language : "-"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-[12px] text-graphite-border">
                  {new Date(w.created_at).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
                <td className="px-2 py-3 text-center">
                  <WordPronounceButton
                    word={w.word}
                    langHint={w.source_language ?? w.language}
                    ttsBackend={ttsBackend}
                    iconSize={16}
                    className="p-2"
                  />
                </td>
                <td className="px-2 py-3 text-center">
                  <Link
                    href={`/dashboard/watch/${encodeWatchSessionKey(watchSessionGroupKeyForWord(w))}`}
                    className="inline-flex items-center justify-center rounded-full border border-graphite-border bg-light-linen p-2 text-graphite-border no-underline hover:bg-marketplace-gray hover:text-pitch-black"
                    aria-label={`Open watch session for ${w.word}`}
                    title="Open session to play clip"
                  >
                    <Play size={16} strokeWidth={2} aria-hidden />
                  </Link>
                </td>
                <td className="px-2 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => onEdit(w)}
                    className="inline-flex items-center justify-center rounded-full border border-graphite-border bg-light-linen p-2 text-graphite-border hover:bg-marketplace-gray hover:text-pitch-black"
                    aria-label={`Edit ${w.word}`}
                  >
                    <Pencil size={16} strokeWidth={2} aria-hidden />
                  </button>
                </td>
                <td className="px-2 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => onDelete(w.id)}
                    disabled={deleteBusyId === w.id}
                    className="inline-flex items-center justify-center rounded-full border border-graphite-border bg-light-linen p-2 text-pitch-black hover:bg-marketplace-gray disabled:opacity-45"
                    aria-label={`Delete ${w.word}`}
                  >
                    <Trash2 size={16} strokeWidth={2} aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
