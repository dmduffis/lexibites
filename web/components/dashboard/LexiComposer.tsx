"use client";

import { ArrowUp, Mic } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
  /** Compact row for toolbars; default is stacked Lexi card */
  variant?: "card" | "inline";
};

function getSpeechRecognitionCtor(): (new () => LexiSpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

function subscribeSpeech() {
  return () => {};
}

function getSpeechSnapshot() {
  return !!getSpeechRecognitionCtor();
}

function getSpeechServerSnapshot() {
  return false;
}

/**
 * Lexi chat composer — matches extension pattern (rounded card, textarea, mic + send).
 * Dark dashboard styling.
 */
export function LexiComposer({
  value,
  onChange,
  onSubmit,
  placeholder = "Search words or ask Lexi…",
  disabled = false,
  variant = "card",
}: Props) {
  const [listening, setListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    subscribeSpeech,
    getSpeechSnapshot,
    getSpeechServerSnapshot,
  );
  const recRef = useRef<LexiSpeechRecognition | null>(null);
  const baseRef = useRef("");

  const stopRecognition = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      /* noop */
    }
    recRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => () => stopRecognition(), [stopRecognition]);

  const toggleSpeech = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || disabled) return;
    if (listening) {
      stopRecognition();
      return;
    }
    const rec = new Ctor() as LexiSpeechRecognition;
    rec.lang = navigator.language || "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    baseRef.current = value;
    rec.onresult = (event: SpeechRecognitionEvent) => {
      let append = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) append += r[0]?.transcript ?? "";
      }
      const t = append.trim();
      if (!t) return;
      const cur = baseRef.current.trim();
      const next = cur ? `${cur} ${t}` : t;
      baseRef.current = next;
      onChange(next);
    };
    rec.onerror = () => stopRecognition();
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
    };
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      stopRecognition();
    }
  }, [disabled, listening, onChange, stopRecognition, value]);

  function onKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    e.stopPropagation();
    if (e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      const el = e.currentTarget;
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      const next = value.slice(0, start) + " " + value.slice(end);
      onChange(next);
      const caret = start + 1;
      queueMicrotask(() => {
        el.selectionStart = el.selectionEnd = caret;
      });
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit?.();
    }
  }

  const sendDisabled = disabled || !value.trim();

  const shell =
    variant === "inline"
      ? "flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1e22] shadow-lg shadow-black/20 focus-within:border-[#a78bfa]/50 focus-within:ring-2 focus-within:ring-[#a78bfa]/25"
      : "flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1e22] shadow-lg shadow-black/20 transition-[border-color,box-shadow] focus-within:border-[#a78bfa]/50 focus-within:shadow-[0_0_0_3px_rgba(167,139,250,0.2)]";

  return (
    <div className="lexi-input-row w-full">
      <div className={shell}>
        <textarea
          className="block min-h-[72px] max-h-40 w-full resize-none border-0 bg-transparent px-4 py-3 text-sm leading-relaxed text-zinc-100 outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-50"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={3}
          aria-label="Search or message"
          enterKeyHint="search"
        />
        <div className="flex items-center justify-between border-t border-white/5 bg-[#18181b] px-2.5 py-2">
          {speechSupported ? (
            <button
              type="button"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#252529] text-[#a78bfa] shadow-md transition hover:border-white/15 hover:bg-[#2a2a30] disabled:opacity-45 ${listening ? "ring-2 ring-[#a78bfa]/40" : ""}`}
              disabled={disabled}
              onClick={() => void toggleSpeech()}
              aria-label={listening ? "Stop dictation" : "Speak to type"}
              aria-pressed={listening}
            >
              <Mic size={20} strokeWidth={2} aria-hidden />
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#a78bfa] text-zinc-950 shadow-md transition hover:bg-[#9575f0] disabled:cursor-not-allowed disabled:opacity-40"
            disabled={sendDisabled}
            onClick={() => onSubmit?.()}
            aria-label="Submit"
          >
            <ArrowUp size={19} strokeWidth={2.25} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
