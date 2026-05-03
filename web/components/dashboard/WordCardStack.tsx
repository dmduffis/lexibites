import type { SavedWordRow } from "@/lib/types";
import { Bookmark } from "lucide-react";

/** Decorative strip only — Gumroad accent hues, not interactive */
const STRIPS = [
  "bg-creator-pink",
  "bg-sunshine-yellow",
  "bg-lime-glow",
] as const;

function stripClass(i: number) {
  return STRIPS[i % STRIPS.length];
}

export function WordCardStack({
  word,
  index,
}: {
  word: SavedWordRow;
  index: number;
}) {
  return (
    <article className="relative flex min-h-[280px] w-full max-w-md justify-self-center">
      <div
        className="absolute inset-0 translate-x-2 translate-y-2 border border-graphite-border bg-marketplace-gray"
        style={{ borderRadius: "16px" }}
        aria-hidden
      />
      <div
        className="relative flex w-full flex-col overflow-hidden border border-graphite-border bg-light-linen"
        style={{ borderRadius: "16px" }}
      >
        <div className={`h-1.5 w-full ${stripClass(index)}`} aria-hidden />
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-graphite-border">
              {word.language?.trim() ? word.language : "Word"}
            </span>
            <Bookmark
              className="h-5 w-5 shrink-0 text-graphite-border"
              strokeWidth={1.75}
              aria-hidden
            />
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
            <p className="mt-2 line-clamp-3 text-[12px] italic text-graphite-border">
              “{word.context_sentence}”
            </p>
          ) : null}
          <div className="mt-auto flex items-center gap-2 border border-graphite-border bg-marketplace-gray px-3 py-2 text-[12px] text-pitch-black">
            <span className="flex h-8 w-8 items-center justify-center border border-graphite-border bg-light-linen">
              ▶
            </span>
            <span className="h-1 flex-1 bg-graphite-border/25" />
            <span className="tabular-nums text-graphite-border">0:00</span>
          </div>
          {word.video_title ? (
            <p className="mt-2 truncate text-[11px] text-graphite-border">
              {word.video_title}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
