import { ArrowUp, Mic } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  sendBusy?: boolean;
  inputLocked?: boolean;
  placeholder?: string;
  /** Optional line above the field (e.g. subtitle context). */
  contextLine?: string | null;
  onClearContext?: () => void;
};

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function ChatInput({
  value,
  onChange,
  onSend,
  sendBusy = false,
  inputLocked = false,
  placeholder = "Ask a follow-up…",
  contextLine,
  onClearContext,
}: Props) {
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recRef = useRef<SpeechRecognition | null>(null);
  const baseRef = useRef("");

  useEffect(() => {
    setSpeechSupported(!!getSpeechRecognitionCtor());
  }, []);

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
    if (!Ctor || inputLocked || sendBusy) return;
    if (listening) {
      stopRecognition();
      return;
    }

    const rec = new Ctor();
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
  }, [inputLocked, sendBusy, listening, onChange, stopRecognition]);

  function onKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    e.stopPropagation();
    if (e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      if (inputLocked) return;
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
  }

  const sendDisabled = sendBusy || !value.trim();

  return (
    <div className="lexi-input-row">
      <div className="lexi-composer-card">
        {contextLine?.trim() ? (
          <div className="lexi-composer-context">
            <span className="lexi-composer-context-icon" aria-hidden>
              ↩
            </span>
            <span className="lexi-composer-context-text" title={contextLine}>
              {contextLine.trim()}
            </span>
            {onClearContext ? (
              <button
                type="button"
                className="lexi-composer-context-clear"
                onClick={onClearContext}
                aria-label="Clear context line"
              >
                ×
              </button>
            ) : null}
          </div>
        ) : null}

        <textarea
          className="lexi-composer-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          disabled={inputLocked}
          rows={3}
          aria-label="Chat message"
          enterKeyHint="send"
        />

        <div className="lexi-composer-actions">
          {speechSupported ? (
            <button
              type="button"
              className={`lexi-composer-mic ${listening ? "lexi-composer-mic--active" : ""}`}
              disabled={inputLocked || sendBusy}
              onClick={() => void toggleSpeech()}
              aria-label={listening ? "Stop dictation" : "Speak to type"}
              aria-pressed={listening}
              title={
                listening ? "Stop dictation" : "Speak to type (microphone)"
              }
            >
              <span className="lexi-composer-mic-icon" aria-hidden>
                <Mic size={20} strokeWidth={2} />
              </span>
            </button>
          ) : null}
          <button
            type="button"
            className="lexi-composer-send"
            disabled={sendDisabled}
            onClick={onSend}
            aria-label="Send message"
            title="Send"
          >
            <ArrowUp size={19} strokeWidth={2.25} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
