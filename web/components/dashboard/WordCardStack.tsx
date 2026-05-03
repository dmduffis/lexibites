import type { SavedWordRow } from "@/lib/types";
import { Bookmark } from "lucide-react";

const ACCENTS = [
  "from-[#e9d5ff] to-[#d8b4fe]",
  "from-[#ffedd5] to-[#fdba74]",
  "from-[#d1fae5] to-[#6ee7b7]",
];

function accentClass(i: number) {
  return ACCENTS[i % ACCENTS.length];
}

export function WordCardStack({
  word,
  index,
}: {
  word: SavedWordRow;
  index: number;
}) {
  const gradient = accentClass(index);

  return (
    <article className="relative h-[min(320px,70vw)] w-full max-w-md justify-self-center">
      <div
        className={`absolute inset-0 translate-x-4 translate-y-3 rounded-[28px] bg-gradient-to-br opacity-40 ${gradient}`}
        aria-hidden
      />
      <div
        className={`absolute inset-0 translate-x-2 translate-y-1.5 rounded-[28px] bg-gradient-to-br opacity-70 ${gradient}`}
        aria-hidden
      />
      <div
        className={`relative flex h-full flex-col rounded-[28px] border border-white/60 bg-gradient-to-br p-6 shadow-[0_10px_40px_rgba(15,23,42,0.12),0_2px_0_rgba(255,255,255,0.8)_inset] ${gradient}`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-700/80">
            {word.language?.trim() ? word.language : "Word"}
          </span>
          <Bookmark
            className="h-5 w-5 shrink-0 text-zinc-700/70"
            strokeWidth={1.75}
            aria-hidden
          />
        </div>
        <h3 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">
          {word.word}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-zinc-800/90">
          {word.translation?.trim()
            ? word.translation
            : word.context_sentence?.trim()
              ? word.context_sentence
              : "—"}
        </p>
        {word.context_sentence?.trim() && word.translation?.trim() ? (
          <p className="mt-2 line-clamp-3 text-xs italic text-zinc-700/85">
            “{word.context_sentence}”
          </p>
        ) : null}
        <div className="mt-auto flex items-center gap-2 rounded-full bg-black/10 px-3 py-2.5 text-xs text-zinc-800">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/40">
            ▶
          </span>
          <span className="h-1 flex-1 rounded-full bg-zinc-700/20" />
          <span className="tabular-nums text-zinc-700">0:00</span>
        </div>
        {word.video_title ? (
          <p className="mt-2 truncate text-[11px] text-zinc-700/80">
            {word.video_title}
          </p>
        ) : null}
      </div>
    </article>
  );
}
