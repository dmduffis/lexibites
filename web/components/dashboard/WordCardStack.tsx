import { watchSessionGroupKeyForWord } from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { encodeWatchSessionKey } from "@/lib/watchSessionKey";
import { Bookmark, Pencil, Play } from "lucide-react";
import Link from "next/link";

function languageBadge(w: SavedWordRow): string {
  const src = w.source_language?.trim();
  const gloss = w.language?.trim();
  if (src && gloss && src.toLowerCase() !== gloss.toLowerCase()) {
    return `${src.toUpperCase()} · ${gloss.toUpperCase()}`;
  }
  const one = src || gloss;
  return one ? one.toUpperCase() : "-";
}

/**
 * Vocabulary card: single surface with soft shadow (not a multi-card stack).
 */
export function WordCardStack({
  word,
  onEdit,
}: {
  word: SavedWordRow;
  onEdit?: () => void;
}) {
  return (
    <article
      className="gm-shadow-word flex min-h-[260px] w-full max-w-md flex-col overflow-hidden justify-self-start rounded-2xl border-2 border-pitch-black bg-light-linen"
    >
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-pitch-black">
            {languageBadge(word)}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href={`/dashboard/watch/${encodeWatchSessionKey(watchSessionGroupKeyForWord(word))}`}
              className="inline-flex items-center justify-center rounded-full border border-graphite-border bg-light-linen p-1.5 text-graphite-border no-underline hover:bg-marketplace-gray hover:text-pitch-black"
              aria-label={`Open watch session for ${word.word}`}
              title="Open session to play clip"
            >
              <Play size={16} strokeWidth={2} aria-hidden />
            </Link>
            {onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                className="rounded-full border border-graphite-border bg-light-linen p-1.5 text-graphite-border hover:bg-marketplace-gray hover:text-pitch-black"
                aria-label={`Edit ${word.word}`}
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            <Bookmark
              className="h-5 w-5 text-graphite-border"
              strokeWidth={1.75}
              aria-hidden
            />
          </div>
        </div>
        <h3 className="mt-3 text-[26px] font-bold tracking-[-0.02em] text-pitch-black">
          {word.word}
        </h3>
        <p className="mt-3 text-[14px] leading-[1.43] text-pitch-black">
          {word.translation?.trim()
            ? word.translation
            : word.context_sentence?.trim()
              ? word.context_sentence
              : "-"}
        </p>
        {word.context_sentence?.trim() && word.translation?.trim() ? (
          <p className="mt-2 line-clamp-4 text-[12px] leading-snug text-graphite-border">
            {word.context_sentence}
          </p>
        ) : null}
        {word.video_title ? (
          <p className="mt-4 truncate text-[11px] text-graphite-border">
            {word.video_title}
          </p>
        ) : null}
      </div>
    </article>
  );
}
