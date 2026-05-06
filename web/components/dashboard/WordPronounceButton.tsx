"use client";

import type { TtsBackend } from "@/lib/tts/backend";
import { speakBrowser } from "@/lib/tts/speakBrowser";
import { inferUtteranceLang } from "@/lib/tts/utteranceLang";
import { Loader2, Volume2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

export type { TtsBackend };

export function WordPronounceButton({
  word,
  langHint,
  ttsBackend,
  className,
  iconSize = 16,
}: {
  word: string;
  langHint: string | null | undefined;
  ttsBackend: TtsBackend;
  /** Extra classes for the button (e.g. size alignment). */
  className?: string;
  iconSize?: number;
}) {
  const [busy, setBusy] = useState(false);
  const objectUrlRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const play = useCallback(async () => {
    const text = word.trim();
    if (!text) return;

    const lang = inferUtteranceLang(text, langHint);

    if (ttsBackend !== "remote") {
      speakBrowser(text, lang);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          ...(lang ? { language: lang } : {}),
        }),
      });

      const ct = (res.headers.get("content-type") ?? "").toLowerCase();
      const blob = res.ok ? await res.blob() : null;
      const mime = (blob?.type ?? ct).toLowerCase();
      const jsonLike =
        mime.includes("application/json") ||
        mime.includes("text/plain") ||
        mime.includes("text/html");
      const playable =
        blob &&
        blob.size > 0 &&
        !jsonLike &&
        (mime.includes("audio") ||
          mime.includes("mpeg") ||
          mime.includes("octet-stream") ||
          mime === "");
      if (res.ok && playable && blob) {
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;

        if (audioRef.current) {
          audioRef.current.pause();
        }
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          if (objectUrlRef.current === url) {
            URL.revokeObjectURL(url);
            objectUrlRef.current = null;
          }
        };
        try {
          await audio.play();
          return;
        } catch {
          /* e.g. autoplay / OS audio blocked after async fetch — use speech fallback */
        }
      }
    } catch {
      /* fall back below */
    } finally {
      setBusy(false);
    }

    speakBrowser(text, lang);
  }, [word, langHint, ttsBackend]);

  const label = `Pronounce ${word}`;

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === " " || e.key === "Enter") {
      e.stopPropagation();
    }
  }

  const btnClass = [
    "inline-flex shrink-0 items-center justify-center rounded-full border border-graphite-border bg-light-linen p-1.5 text-graphite-border hover:bg-marketplace-gray hover:text-pitch-black disabled:pointer-events-none disabled:opacity-40",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        void play();
      }}
      onKeyDown={onKeyDown}
      disabled={busy}
      className={btnClass}
      aria-label={label}
      title="Listen to pronunciation"
    >
      {busy ? (
        <Loader2
          size={iconSize}
          strokeWidth={2}
          className="animate-spin"
          aria-hidden
        />
      ) : (
        <Volume2 size={iconSize} strokeWidth={2} aria-hidden />
      )}
    </button>
  );
}
