import type { SavedWordRow } from "@/lib/types";
import { Bookmark } from "lucide-react";

const ACCENT_STRIP = [
  "bg-midnight",
  "bg-sky-blue",
  "bg-meadow-green",
] as const;

function stripClass(i: number) {
  return ACCENT_STRIP[i % ACCENT_STRIP.length];
}

export function WordCardStack({
  word,
  index,
}: {
  word: SavedWordRow;
  index: number;
}) {
  return (
    <article className="relative h-[min(320px,70vw)] w-full max-w-md justify-self-center">
      <div
        className="absolute inset-0 translate-x-2 translate-y-2 rounded-[10px] bg-stone-surface shadow-[var(--shadow-inset-stone)]"
        aria-hidden
      />
      <div className="relative flex h-full flex-col overflow-hidden rounded-[10px] border border-stone-surface bg-card shadow-[var(--shadow-inset-stone)]">
        <div className={`h-1 w-full ${stripClass(index)}`} aria-hidden />
        <div className="flex flex-1 flex-col p-6">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-ash">
              {word.language?.trim() ? word.language : "Word"}
            </span>
            <Bookmark
              className="h-5 w-5 shrink-0 text-ash"
              strokeWidth={1.75}
              aria-hidden
            />
          </div>
          <h3 className="mt-4 font-display text-3xl font-semibold tracking-tight text-charcoal-primary">
            {word.word}
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-graphite">
            {word.translation?.trim()
              ? word.translation
              : word.context_sentence?.trim()
                ? word.context_sentence
                : "—"}
          </p>
          {word.context_sentence?.trim() && word.translation?.trim() ? (
            <p className="mt-2 line-clamp-3 text-xs italic text-ash">
              “{word.context_sentence}”
            </p>
          ) : null}
          <div className="mt-auto flex items-center gap-2 rounded-full bg-secondary-pill px-3 py-2.5 text-xs text-charcoal-primary">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-card shadow-[var(--shadow-inset-stone)]">
              ▶
            </span>
            <span className="h-1 flex-1 rounded-full bg-fog/80" />
            <span className="tabular-nums text-ash">0:00</span>
          </div>
          {word.video_title ? (
            <p className="mt-2 truncate text-[11px] text-ash">
              {word.video_title}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
