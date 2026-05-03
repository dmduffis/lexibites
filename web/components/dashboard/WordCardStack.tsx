import type { SavedWordRow } from "@/lib/types";
import { Bookmark, Pencil } from "lucide-react";

/** Accent strip — illustrative only (Gumroad palette) */
const STRIPS = [
  "bg-creator-pink",
  "bg-sunshine-yellow",
  "bg-lime-glow",
] as const;

function stripClass(i: number) {
  return STRIPS[i % STRIPS.length];
}

function languageBadge(w: SavedWordRow): string {
  const src = w.source_language?.trim();
  const gloss = w.language?.trim();
  if (src && gloss && src.toLowerCase() !== gloss.toLowerCase()) {
    return `${src.toUpperCase()} · ${gloss.toUpperCase()}`;
  }
  const one = src || gloss;
  return one ? one.toUpperCase() : "—";
}

/**
 * Vocabulary card — single surface with soft shadow (not a multi-card stack).
 */
export function WordCardStack({
  word,
  index,
  onEdit,
}: {
  word: SavedWordRow;
  index: number;
  onEdit?: () => void;
}) {
  return (
    <article
      className="gm-shadow-word flex min-h-[260px] w-full max-w-md flex-col overflow-hidden justify-self-center rounded-2xl border-2 border-pitch-black bg-light-linen"
    >
      <div className={`h-1.5 w-full shrink-0 ${stripClass(index)}`} aria-hidden />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-pitch-black">
            {languageBadge(word)}
          </span>
          <div className="flex shrink-0 items-center gap-1">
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
              : "—"}
        </p>
        {word.context_sentence?.trim() && word.translation?.trim() ? (
          <p className="mt-2 line-clamp-4 text-[12px] leading-snug text-graphite-border">
            {word.context_sentence}
          </p>
        ) : null}
        <div className="mt-auto flex items-center gap-2 border border-graphite-border bg-marketplace-gray px-3 py-2 text-[12px] text-pitch-black">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-graphite-border bg-light-linen">
            ▶
          </span>
          <span className="h-1 min-w-0 flex-1 bg-graphite-border/25" />
          <span className="shrink-0 tabular-nums text-graphite-border">0:00</span>
        </div>
        {word.video_title ? (
          <p className="mt-2 truncate text-[11px] text-graphite-border">
            {word.video_title}
          </p>
        ) : null}
      </div>
    </article>
  );
}
