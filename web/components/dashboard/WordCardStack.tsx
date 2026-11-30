import { WordPronounceButton } from "@/components/dashboard/WordPronounceButton";
import type { TtsBackend } from "@/lib/tts/backend";
import { watchSessionGroupKeyForWord } from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { encodeWatchSessionKey } from "@/lib/watchSessionKey";
import { Pencil, Play } from "lucide-react";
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
 * Vocabulary card: flat surface, thin border (not a multi-card stack).
 */
export function WordCardStack({
  word,
  onEdit,
  ttsBackend,
}: {
  word: SavedWordRow;
  onEdit?: () => void;
  ttsBackend: TtsBackend;
}) {
  return (
    <article
      className="flex min-h-[220px] w-full max-w-md flex-col overflow-hidden justify-self-start rounded-[16px] border border-line bg-surface"
    >
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-[8px] bg-cobalt-tint px-2 py-0.5 text-[11px] font-semibold tracking-wide text-cobalt-deep">
            {languageBadge(word)}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <WordPronounceButton
              word={word.word}
              langHint={word.source_language ?? word.language}
              ttsBackend={ttsBackend}
              iconSize={16}
            />
            <Link
              href={`/dashboard/watch/${encodeWatchSessionKey(watchSessionGroupKeyForWord(word))}`}
              className="inline-flex items-center justify-center rounded-[10px] border border-line bg-surface p-1.5 text-ink-soft no-underline hover:bg-cobalt-tint hover:text-cobalt-deep"
              aria-label={`Open watch session for ${word.word}`}
              title="Open session to play clip"
            >
              <Play size={16} strokeWidth={2} aria-hidden />
            </Link>
            {onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                className="rounded-[10px] border border-line bg-surface p-1.5 text-ink-soft hover:bg-cobalt-tint hover:text-cobalt-deep"
                aria-label={`Edit ${word.word}`}
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex items-start gap-2">
          <h3 className="min-w-0 flex-1 font-display text-[28px] font-extrabold leading-tight text-ink">
            {word.word}
          </h3>
        </div>
        <p className="mt-3 text-[14px] leading-[1.43] text-ink">
          {word.translation?.trim()
            ? word.translation
            : word.context_sentence?.trim()
              ? word.context_sentence
              : "-"}
        </p>
        {word.context_sentence?.trim() && word.translation?.trim() ? (
          <p className="mt-2 line-clamp-4 text-[12px] leading-snug text-ink-soft">
            {word.context_sentence}
          </p>
        ) : null}
        {word.video_title ? (
          <p className="mt-4 truncate text-[11px] text-ink-soft">
            {word.video_title}
          </p>
        ) : null}
      </div>
    </article>
  );
}
