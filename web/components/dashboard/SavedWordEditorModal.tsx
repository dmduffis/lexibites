"use client";

import { updateSavedWord } from "@/app/dashboard/actions";
import {
  formatSecondsAsTimecode,
  parseTimecodeToSeconds,
  roundClipSeconds,
} from "@/lib/timecode";
import { playbackSegmentForWord } from "@/lib/watchSegment";
import { LanguageAutocompleteField } from "@/components/dashboard/LanguageAutocompleteField";
import { WordPronounceButton } from "@/components/dashboard/WordPronounceButton";
import type { TtsBackend } from "@/lib/tts/backend";
import type { SavedWordRow } from "@/lib/types";
import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Props = {
  word: SavedWordRow | null;
  open: boolean;
  onClose: () => void;
  ttsBackend: TtsBackend;
};

const CLIP_STEP_SEC = 1;

export function SavedWordEditorModal({
  word,
  open,
  onClose,
  ttsBackend,
}: Props) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    word: "",
    translation: "",
    context_sentence: "",
    source_language: "",
    language: "",
    video_title: "",
    source_url: "",
    clip_start: "",
    clip_end: "",
  });

  useEffect(() => {
    if (!word) return;
    const seg = playbackSegmentForWord(word);
    setForm({
      word: word.word,
      translation: word.translation ?? "",
      context_sentence: word.context_sentence ?? "",
      source_language: word.source_language ?? "",
      language: word.language ?? "",
      video_title: word.video_title ?? "",
      source_url: word.source_url ?? "",
      clip_start: formatSecondsAsTimecode(seg.start),
      clip_end: formatSecondsAsTimecode(seg.end),
    });
    setErr(null);
  }, [word]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function bumpClip(field: "clip_start" | "clip_end", sign: 1 | -1) {
    setErr(null);
    const delta = sign * CLIP_STEP_SEC;
    setForm((f) => {
      const parse = (s: string) => parseTimecodeToSeconds(s);
      if (field === "clip_start") {
        const start = parse(f.clip_start) ?? 0;
        const end = parse(f.clip_end);
        let next = roundClipSeconds(start + delta);
        next = Math.max(0, next);
        if (end != null && next >= end) {
          return {
            ...f,
            clip_start: formatSecondsAsTimecode(next),
            clip_end: formatSecondsAsTimecode(
              roundClipSeconds(next + CLIP_STEP_SEC),
            ),
          };
        }
        return { ...f, clip_start: formatSecondsAsTimecode(next) };
      }
      const start = parse(f.clip_start) ?? 0;
      const end = parse(f.clip_end) ?? start + CLIP_STEP_SEC;
      let next = roundClipSeconds(end + delta);
      const minEnd = roundClipSeconds(start + 0.001);
      next = Math.max(minEnd, next);
      return { ...f, clip_end: formatSecondsAsTimecode(next) };
    });
  }

  function normalizeClipField(key: "clip_start" | "clip_end") {
    setForm((f) => {
      const p = parseTimecodeToSeconds(f[key]);
      if (p == null) return f;
      return { ...f, [key]: formatSecondsAsTimecode(p) };
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!word) return;
    const clipStart = parseTimecodeToSeconds(form.clip_start);
    const clipEnd = parseTimecodeToSeconds(form.clip_end);
    if (clipStart == null || clipStart < 0) {
      setErr(
        "Could not read clip start. Try minutes:seconds (e.g. 1:03.5), hours:minutes:seconds (1:00:03), or seconds (63.5).",
      );
      return;
    }
    if (clipEnd == null || clipEnd <= clipStart) {
      setErr(
        "Clip end must be after start. Use the same time formats (e.g. end 1:10 for start 1:03).",
      );
      return;
    }

    setPending(true);
    setErr(null);
    const r = await updateSavedWord({
      id: word.id,
      word: form.word,
      translation: form.translation,
      context_sentence: form.context_sentence,
      source_language: form.source_language,
      language: form.language,
      video_title: form.video_title,
      source_url: form.source_url,
      media_time_seconds: roundClipSeconds(clipStart),
      media_end_seconds: roundClipSeconds(clipEnd),
    });
    setPending(false);
    if ("error" in r) {
      setErr(r.error);
      return;
    }
    router.refresh();
    onClose();
  }

  if (!open || !word) return null;

  return (
    <div
      className="gm-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="gm-modal-panel w-[min(36rem,calc(100vw-2rem))] max-w-none p-6 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-word-edit-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2
            id="saved-word-edit-title"
            className="text-[20px] font-bold leading-tight tracking-[-0.34px] text-pitch-black"
          >
            Edit saved word
          </h2>
          <button
            type="button"
            className="gm-btn-ghost-pill shrink-0 !px-3 !py-1 text-[14px]"
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <form
          onSubmit={onSubmit}
          className="flex min-w-0 flex-col gap-4"
        >
          <div>
            <div className="mb-1 flex items-center justify-between gap-3">
              <label className="gm-label mb-0" htmlFor="sw-word">
                Word
              </label>
              <WordPronounceButton
                word={form.word}
                langHint={form.source_language || form.language}
                ttsBackend={ttsBackend}
              />
            </div>
            <input
              id="sw-word"
              required
              className="gm-input"
              value={form.word}
              onChange={(e) =>
                setForm((f) => ({ ...f, word: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-translation">
              Translation
            </label>
            <input
              id="sw-translation"
              className="gm-input"
              value={form.translation}
              onChange={(e) =>
                setForm((f) => ({ ...f, translation: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-context">
              Context sentence
            </label>
            <textarea
              id="sw-context"
              className="gm-textarea"
              rows={3}
              value={form.context_sentence}
              onChange={(e) =>
                setForm((f) => ({ ...f, context_sentence: e.target.value }))
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <LanguageAutocompleteField
              id="sw-src-lang"
              label="Subtitle language"
              placeholder="Search or type code (ar, es, zh-Hans…)"
              value={form.source_language}
              onChange={(v) =>
                setForm((f) => ({ ...f, source_language: v }))
              }
            />
            <LanguageAutocompleteField
              id="sw-gloss-lang"
              label="Gloss / UI language"
              placeholder="Search or type code (e.g. en)"
              value={form.language}
              onChange={(v) => setForm((f) => ({ ...f, language: v }))}
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-video">
              Video title
            </label>
            <input
              id="sw-video"
              className="gm-input"
              value={form.video_title}
              onChange={(e) =>
                setForm((f) => ({ ...f, video_title: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-url">
              Source URL
            </label>
            <input
              id="sw-url"
              type="url"
              className="gm-input"
              value={form.source_url}
              onChange={(e) =>
                setForm((f) => ({ ...f, source_url: e.target.value }))
              }
            />
          </div>

          <div className="min-w-0 rounded-xl border border-graphite-border bg-marketplace-gray/50 px-4 py-3">
            <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-graphite-border">
              Watch clip
            </p>
            <p className="mb-3 text-[12px] leading-snug text-graphite-border">
              Times show as <span className="font-mono">00:04.5</span> (zero-padded{" "}
              <span className="font-mono">MM:SS</span>) or{" "}
              <span className="font-mono">1:03:05</span> when over an hour. You can
              still type seconds (<span className="font-mono">4.5</span>),{" "}
              <span className="font-mono">m:ss</span>, or{" "}
              <span className="font-mono">h:m:s</span>.{" "}
              <span className="font-mono">04:05</span> means 4 min 5 s, not 4.5 s.
              Tab out to tidy. ± adjusts by 1 second.
            </p>
            <div className="grid min-w-0 grid-cols-1 gap-4">
              <div className="min-w-0">
                <label className="gm-label" htmlFor="sw-clip-start">
                  Start
                </label>
                <div className="mt-1 flex w-full min-w-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease start by one second"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-pitch-black/6"
                    onClick={() => bumpClip("clip_start", -1)}
                  >
                    <Minus className="h-4 w-4" aria-hidden />
                  </button>
                  <input
                    id="sw-clip-start"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="00:04.5 or 4.5"
                    className="gm-input !w-full min-w-0 max-w-full flex-1 py-2.5! px-3! font-mono text-[15px] leading-normal tabular-nums sm:text-base"
                    value={form.clip_start}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, clip_start: e.target.value }))
                    }
                    onBlur={() => normalizeClipField("clip_start")}
                  />
                  <button
                    type="button"
                    aria-label="Increase start by one second"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-pitch-black/6"
                    onClick={() => bumpClip("clip_start", 1)}
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
              <div className="min-w-0">
                <label className="gm-label" htmlFor="sw-clip-end">
                  End
                </label>
                <div className="mt-1 flex w-full min-w-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease end by one second"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-pitch-black/6"
                    onClick={() => bumpClip("clip_end", -1)}
                  >
                    <Minus className="h-4 w-4" aria-hidden />
                  </button>
                  <input
                    id="sw-clip-end"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="00:10 or 10"
                    className="gm-input !w-full min-w-0 max-w-full flex-1 py-2.5! px-3! font-mono text-[15px] leading-normal tabular-nums sm:text-base"
                    value={form.clip_end}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, clip_end: e.target.value }))
                    }
                    onBlur={() => normalizeClipField("clip_end")}
                  />
                  <button
                    type="button"
                    aria-label="Increase end by one second"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-pitch-black/6"
                    onClick={() => bumpClip("clip_end", 1)}
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {err ? (
            <p className="text-[14px] text-red-700" role="alert">
              {err}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="submit"
              disabled={pending}
              className="gm-btn-primary disabled:opacity-45"
            >
              {pending ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              className="gm-btn-outline-pill"
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
