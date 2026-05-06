import { useCallback, useEffect, useRef, useState } from "react";

import {
  openUrlInNewExtensionTab,
  signInWithGoogleExtension,
} from "../lib/extensionGoogleSignIn";
import {
  getSupabaseClient,
  getWebAppLoginPageUrlWithReturn,
  isSupabaseConfigured,
} from "../lib/supabase";
import {
  createChatSession,
  insertSavedWord,
  sendLexiChatMessage,
  type ChatMessageRow,
} from "../lib/lexiApi";
import { LexiChatDrawer } from "./components/LexiChatDrawer";

/** Must match save-intent wording (chip + edge detectSaveWordRequest). */
const LEXI_PROMPT_SAVE_THIS_WORD = "Add this word to my saved words";

const STARTER_PROMPTS_WORD = [
  "What does this word mean in this line?",
  "Synonyms and another example sentence",
  LEXI_PROMPT_SAVE_THIS_WORD,
] as const;

const STARTER_PROMPTS_TOOLBAR = [
  "What can I ask Lexi while I watch?",
  "How do I save a word from the subtitles?",
  "How does this chat work with the video?",
] as const;

function wordTapWelcomeMessage(word: string) {
  const w = (word || "this word").trim();
  return `How can I help with «${w}»?

Ask in your own words—or tap a suggestion below.`;
}

export type OpenChatDetail = {
  word: string;
  translation: string;
  contextSentence: string;
  /** Full subtitle line translated (same as overlay) — anchor for Lexi. */
  sentenceTranslation?: string;
  sourceUrl: string;
  videoTitle: string;
  /** UI translation target (DeepL target lang). */
  language: string;
  /** Subtitle / word language — examples should match this. Omitted in older builds → treat as `auto`. */
  sourceLanguage?: string;
  /** Playback time in seconds when saving (YouTube / video). */
  videoTimestampSeconds?: number | null;
  /** Segment start (seconds) for bounded replay; falls back to videoTimestampSeconds. */
  videoTimestampStartSeconds?: number | null;
  /** Segment end (seconds). */
  videoTimestampEndSeconds?: number | null;
  /** Opened from the in-player floating control (not a word tap). */
  fromFloatingButton?: boolean;
};

export default function LexiApp() {
  const pendingAuthRetryRef = useRef<OpenChatDetail | null>(null);
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [wordLabel, setWordLabel] = useState("");
  const [subtitle, setSubtitle] = useState<string | undefined>();
  const [messages, setMessages] = useState<Pick<ChatMessageRow, "role" | "content">[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptVariant, setPromptVariant] = useState<"word" | "toolbar" | null>(
    null,
  );
  /** Hide “save word” chip after this session’s word was saved (chat or popup). */
  const [sessionWordSaved, setSessionWordSaved] = useState(false);
  const wordLabelRef = useRef("");

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    wordLabelRef.current = wordLabel;
  }, [wordLabel]);

  useEffect(() => {
    if (!open) return;
    document.dispatchEvent(
      new CustomEvent("lexi:chat-opened", { bubbles: true, composed: true }),
    );
  }, [open]);

  const runBootstrap = useCallback(async (detail: OpenChatDetail) => {
    if (!isSupabaseConfigured()) {
      setError("Add Supabase URL and anon key in the build, then sign in from the extension popup.");
      setOpen(true);
      return;
    }
    setError(null);
    setThinking(true);
    setMessages([]);
    setInput("");
    setSessionWordSaved(false);
    setPromptVariant(detail.fromFloatingButton ? "toolbar" : "word");
    const titleWord = detail.fromFloatingButton ? "Chat" : detail.word;
    setWordLabel(titleWord);
    const sub = detail.contextSentence || "";
    setSubtitle(sub.slice(0, 120) + (sub.length > 120 ? "…" : ""));

    try {
      const created = await createChatSession({
        word: detail.fromFloatingButton ? "Chat" : detail.word,
        translation: detail.translation,
        context_sentence: detail.contextSentence,
        sentence_translation: detail.sentenceTranslation?.trim() || undefined,
        source_url: detail.sourceUrl,
        video_title: detail.videoTitle,
        language: detail.language,
        source_language: (detail.sourceLanguage ?? "auto").trim() || "auto",
        opened_via_toolbar: detail.fromFloatingButton === true,
      });

      if (!created.ok) {
        if (created.error && /\bsign\s*in\b/i.test(created.error)) {
          pendingAuthRetryRef.current = detail;
        }
        setError(created.error);
        setOpen(true);
        return;
      }

      setSessionId(created.session.id);
      pendingAuthRetryRef.current = null;
      setOpen(true);

      if (detail.fromFloatingButton) {
        const first = await sendLexiChatMessage({
          sessionId: created.session.id,
          message: "",
        });
        if (!first.ok) {
          setError(first.error);
          return;
        }
        setMessages([{ role: "assistant", content: first.text }]);
      } else {
        setMessages([
          {
            role: "assistant",
            content: wordTapWelcomeMessage(detail.word),
          },
        ]);
      }
    } finally {
      setThinking(false);
    }
  }, []);

  const sendChatMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!sessionId || !trimmed || thinking) return;
      setError(null);
      setInput("");
      setMessages((m) => [...m, { role: "user", content: trimmed }]);
      setThinking(true);
      try {
        const res = await sendLexiChatMessage({ sessionId, message: trimmed });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        if (res.savedWord) setSessionWordSaved(true);
        setMessages((m) => [...m, { role: "assistant", content: res.text }]);
      } finally {
        setThinking(false);
      }
    },
    [sessionId, thinking],
  );

  const sessionIdRef = useRef<string | null>(null);
  const thinkingRef = useRef(false);
  const sendChatMessageRef = useRef(sendChatMessage);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    thinkingRef.current = thinking;
  }, [thinking]);

  useEffect(() => {
    sendChatMessageRef.current = sendChatMessage;
  }, [sendChatMessage]);

  /** Enter-to-send from `lexi-keyboard-isolation.js` (shadow DOM focus vs e.target). */
  useEffect(() => {
    function onLexiChatSend(e: Event) {
      const ce = e as CustomEvent<{ text?: string }>;
      const text = (ce.detail?.text ?? "").trim();
      if (!text) return;
      if (thinkingRef.current || !sessionIdRef.current) return;
      void sendChatMessageRef.current(text);
    }
    document.addEventListener("lexi:chat-send", onLexiChatSend);
    return () => document.removeEventListener("lexi:chat-send", onLexiChatSend);
  }, []);

  useEffect(() => {
    function onOpenChat(e: Event) {
      const ce = e as CustomEvent<OpenChatDetail>;
      const d = ce.detail;
      if (!d?.word) return;
      if (d.fromFloatingButton === true && openRef.current) {
        setOpen(false);
        document.dispatchEvent(
          new CustomEvent("lexi:chat-closed", { bubbles: true, composed: true }),
        );
        return;
      }
      void runBootstrap(d);
    }

    async function onSaveWord(e: Event) {
      const ce = e as CustomEvent<OpenChatDetail>;
      const d = ce.detail;
      if (!d?.word) return;
      const startRaw =
        typeof d.videoTimestampStartSeconds === "number" &&
        Number.isFinite(d.videoTimestampStartSeconds)
          ? d.videoTimestampStartSeconds
          : typeof d.videoTimestampSeconds === "number" &&
              Number.isFinite(d.videoTimestampSeconds)
            ? d.videoTimestampSeconds
            : null;
      let endRaw =
        typeof d.videoTimestampEndSeconds === "number" &&
        Number.isFinite(d.videoTimestampEndSeconds)
          ? d.videoTimestampEndSeconds
          : null;
      if (startRaw != null && endRaw == null) endRaw = startRaw + 4;
      if (startRaw != null && endRaw != null && endRaw <= startRaw) {
        endRaw = startRaw + 2;
      }

      const r = await insertSavedWord({
        word: d.word,
        translation: d.translation,
        context_sentence: d.contextSentence,
        source_url: d.sourceUrl,
        video_title: d.videoTitle,
        language: d.language,
        source_language: (d.sourceLanguage ?? "").trim() || null,
        media_time_seconds: startRaw,
        media_end_seconds: endRaw,
      });
      if (!r.ok) {
        console.warn("[Lexi] saved_words:", r.error);
        return;
      }
      const saved = (d.word || "").trim().toLowerCase();
      const openWord = (wordLabelRef.current || "").trim().toLowerCase();
      if (
        saved &&
        openWord &&
        saved === openWord &&
        wordLabelRef.current !== "Chat"
      ) {
        setSessionWordSaved(true);
      }
    }

    document.addEventListener("lexi:open-chat", onOpenChat);
    document.addEventListener("lexi:save-word", onSaveWord);
    return () => {
      document.removeEventListener("lexi:open-chat", onOpenChat);
      document.removeEventListener("lexi:save-word", onSaveWord);
    };
  }, [runBootstrap]);

  function handleSend() {
    void sendChatMessage(input);
  }

  const starterPrompts =
    promptVariant === "word"
      ? STARTER_PROMPTS_WORD.filter(
          (p) =>
            !(sessionWordSaved && p === LEXI_PROMPT_SAVE_THIS_WORD),
        )
      : promptVariant === "toolbar"
        ? [...STARTER_PROMPTS_TOOLBAR]
        : [];

  const handleCloseDrawer = useCallback(() => {
    setOpen(false);
    setPromptVariant(null);
    setSessionWordSaved(false);
    pendingAuthRetryRef.current = null;
    document.dispatchEvent(
      new CustomEvent("lexi:chat-closed", { bubbles: true, composed: true }),
    );
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setGoogleAuthBusy(true);
    setError(null);
    const r = await signInWithGoogleExtension(window.location.href);
    if (!r.ok) {
      setGoogleAuthBusy(false);
      setError(r.error ?? "Google sign-in failed.");
      return;
    }
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.refreshSession().catch(() => {});
    }
    setGoogleAuthBusy(false);
    const pending = pendingAuthRetryRef.current;
    if (pending) {
      void runBootstrap(pending);
    }
  }, [runBootstrap]);

  const handleOpenWebSignIn = useCallback(() => {
    const href =
      typeof window !== "undefined" && window.location?.href
        ? window.location.href
        : "";
    openUrlInNewExtensionTab(getWebAppLoginPageUrlWithReturn(href || null));
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeydown(e: KeyboardEvent) {
      if (e.key === "Escape") handleCloseDrawer();
    }
    window.addEventListener("keydown", onKeydown);
    return () => window.removeEventListener("keydown", onKeydown);
  }, [open, handleCloseDrawer]);

  return (
    <LexiChatDrawer
      open={open}
      onClose={handleCloseDrawer}
      title={wordLabel ? `Lexi · ${wordLabel}` : "Lexi"}
      headerPill={
        wordLabel.trim() && wordLabel !== "Chat" ? wordLabel : null
      }
      messages={messages}
      thinking={thinking}
      input={input}
      onInput={setInput}
      onSend={handleSend}
      sendBusy={thinking}
      inputLocked={!sessionId}
      error={error}
      starterPrompts={starterPrompts}
      onStarterPrompt={(t) => void sendChatMessage(t)}
      inputPlaceholder={
        promptVariant === "word"
          ? "Ask about this word…"
          : promptVariant === "toolbar"
            ? "Ask Lexi anything…"
            : undefined
      }
      composerContext={
        promptVariant === "word" && subtitle?.trim() ? subtitle : null
      }
      onClearComposerContext={() => setSubtitle(undefined)}
      onGoogleSignIn={
        isSupabaseConfigured() ? () => void handleGoogleSignIn() : undefined
      }
      googleSignInBusy={googleAuthBusy}
      onOpenWebSignIn={
        isSupabaseConfigured() ? () => handleOpenWebSignIn() : undefined
      }
    />
  );
}
