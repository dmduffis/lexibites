// src/App.tsx
import { useEffect, useRef, useState } from "react";

/** Legacy shapes (pre–LexiBites) */
type LegacySnip = {
  kind?: "sentence";
  text: string;
  translation?: string;
  url?: string;
  t?: number | null;
  tStart?: number | null;
  tEnd?: number | null;
  at?: string;
};

type LegacyWord = {
  kind?: "word";
  word: string;
  translation?: string;
  context?: string;
  url?: string;
  t?: number | null;
  at?: string;
};

export type Bite = {
  id: string;
  focusWord: string;
  sentenceContext: string;
  wordTranslation: string;
  contextTranslation?: string;
  timestamp: number | null;
  sourceUrl: string;
  sourceTitle?: string;
  createdAt: string;
};

/** Only what users control in the popup — translation credentials are build-time (publisher). */
type Settings = {
  sourceLang: string;
  targetLang: string;
  netflixOverlayEnabled: boolean;
};

type StorageData = {
  bites?: Bite[];
  snips?: LegacySnip[];
  words?: LegacyWord[];
  settings?: Settings;
  lexibitesMigratedAt?: string;
};

type RuntimeMessage = { type: "BITE_SAVED"; item?: Bite };

type Tab = "bites" | "settings";

const REPLAY_LEAD_IN = 1.0;
const MAX_BITES = 500;

function genId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function migrateLegacyToBites(data: StorageData): Bite[] {
  if (data.bites && data.bites.length > 0) return data.bites;

  const bites: Bite[] = [];

  for (const w of data.words || []) {
    if (!w?.word) continue;
    bites.push({
      id: genId(),
      focusWord: w.word,
      sentenceContext: w.context || "",
      wordTranslation: w.translation || "",
      contextTranslation: undefined,
      timestamp: typeof w.t === "number" ? w.t : null,
      sourceUrl: w.url || "",
      sourceTitle: undefined,
      createdAt: w.at || new Date().toISOString(),
    });
  }

  for (const s of data.snips || []) {
    if (!s?.text) continue;
    const text = s.text;
    const tokens = text.split(/\s+/).filter(Boolean);
    let focus = "—";
    for (const tok of tokens) {
      if (/[\p{L}\p{N}]/u.test(tok)) {
        focus = tok.replace(/^[^\p{L}\p{N}]+/u, "").replace(/[^\p{L}\p{N}]+$/u, "");
        if (focus) break;
      }
    }
    const ts =
      typeof s.t === "number"
        ? s.t
        : typeof s.tStart === "number"
          ? s.tStart
          : null;
    bites.push({
      id: genId(),
      focusWord: focus || "—",
      sentenceContext: text,
      wordTranslation: s.translation || "",
      contextTranslation: s.translation || undefined,
      timestamp: ts,
      sourceUrl: s.url || "",
      sourceTitle: undefined,
      createdAt: s.at || new Date().toISOString(),
    });
  }

  bites.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return bites;
}

function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${h}:${m}:${s.toString().padStart(2, "0")}`;
}

function formatPreciseTime(sec: number): string {
  const totalTenths = Math.max(0, Math.round((sec || 0) * 10));
  const h = Math.floor(totalTenths / 36000);
  const remAfterHours = totalTenths % 36000;
  const m = Math.floor(remAfterHours / 600);
  const remAfterMinutes = remAfterHours % 600;
  const s = Math.floor(remAfterMinutes / 10);
  const tenth = remAfterMinutes % 10;
  const base = `${h}:${m}:${s.toString().padStart(2, "0")}`;
  return tenth ? `${base}.${tenth}` : base;
}

function sourceLabel(b: Bite): string {
  const title = (b.sourceTitle || "").trim();
  if (title) return title.length > 48 ? `${title.slice(0, 45)}…` : title;
  const url = (b.sourceUrl || "").trim();
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.length > 40 ? `${url.slice(0, 37)}…` : url;
  }
}

/** Netflix cannot seek/replay from the extension (no reliable video API from popup). */
function isNetflixSource(sourceUrl: string | undefined): boolean {
  const url = (sourceUrl || "").trim();
  if (!url) return false;
  try {
    return new URL(url).hostname.toLowerCase().includes("netflix.");
  } catch {
    return /\bnetflix\.com\b/i.test(url);
  }
}

/** Extract YouTube video id from watch, shorts, live, or youtu.be URLs */
function youtubeVideoId(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return id || null;
    }
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host.endsWith(".youtube.com")
    ) {
      if (u.pathname === "/watch") {
        return u.searchParams.get("v");
      }
      if (u.pathname.startsWith("/shorts/")) {
        return u.pathname.split("/")[2] || null;
      }
      if (u.pathname.startsWith("/live/")) {
        return u.pathname.split("/")[2] || null;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Watch URL with `t=` (seconds) for opening the right moment in a new tab */
function withYouTubeTimeParam(urlStr: string, tSec: number): string {
  const t = String(Math.max(0, Math.floor(tSec)));
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      u.searchParams.set("t", t);
      return u.toString();
    }
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host.endsWith(".youtube.com")
    ) {
      if (u.pathname === "/watch") {
        u.searchParams.set("t", t);
        return u.toString();
      }
      if (u.pathname.startsWith("/shorts/")) {
        const id = u.pathname.split("/")[2];
        if (id) {
          const w = new URL(`https://www.youtube.com/watch?v=${id}`);
          w.searchParams.set("t", t);
          return w.toString();
        }
      }
    }
  } catch {
    /* ignore */
  }
  return urlStr;
}

async function findYouTubeTabByVideoId(
  videoId: string,
): Promise<number | undefined> {
  const patterns = [
    "https://www.youtube.com/*",
    "https://youtube.com/*",
    "https://m.youtube.com/*",
    "https://youtu.be/*",
  ];
  const tabs = await chrome.tabs.query({ url: patterns });
  for (const tab of tabs) {
    if (tab.id == null || !tab.url) continue;
    if (youtubeVideoId(tab.url) === videoId) {
      return tab.id;
    }
  }
  return undefined;
}

function seekVideoScript(time: number) {
  const v = document.querySelector("video") as HTMLVideoElement | null;
  if (!v) return;
  const onSeeked = () => {
    v.removeEventListener("seeked", onSeeked);
    v.play?.();
  };
  v.addEventListener("seeked", onSeeked, { once: true });
  v.currentTime = time;
}

function BiteContextLine({
  sentenceContext,
  focusWord,
  alignRight,
}: {
  sentenceContext: string;
  focusWord: string;
  alignRight: boolean;
}) {
  const ctx = sentenceContext || "";
  const w = (focusWord || "").trim();
  const lineStyle = alignRight
    ? ({
        textAlign: "start",
        direction: "rtl",
        whiteSpace: "normal",
        display: "block",
      } as const)
    : ({ whiteSpace: "normal", display: "block" } as const);
  if (!ctx) return null;
  if (!w) return <span className="lb-card-sentence" style={lineStyle}>{ctx}</span>;

  const re = new RegExp(`(${escapeRegExp(w)})`, "i");
  const parts = ctx.split(re);
  return (
    <span className="lb-card-sentence" style={lineStyle}>
      {parts.map((part, i) =>
        part.toLowerCase() === w.toLowerCase() ? (
          <mark key={i} className="lb-bite-highlight">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}

const LANGS: Array<{ code: string; label: string }> = [
  { code: "auto", label: "Auto" },
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "nl", label: "Dutch" },
  { code: "pl", label: "Polish" },
  { code: "tr", label: "Turkish" },
  { code: "ru", label: "Russian" },
  { code: "uk", label: "Ukrainian" },
  { code: "ar", label: "Arabic" },
  { code: "hi", label: "Hindi" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "zh", label: "Chinese" },
];

const RTL_LANGS = new Set(["ar", "fa", "he", "ur", "yi", "ps", "dv", "ku"]);

function isRtlLanguage(code: string): boolean {
  const normalized = (code || "").trim().toLowerCase();
  if (!normalized || normalized === "auto") return false;
  const base = normalized.split("-")[0];
  return RTL_LANGS.has(base);
}

function hasRtlText(text: string): boolean {
  return /[\u0590-\u08ff\ufb1d-\ufdfd\ufe70-\ufefc]/i.test(text || "");
}

function toCsvRow(fields: Array<string | number | null | undefined>) {
  return fields
    .map((v) => {
      const s = v === null || v === undefined ? "" : String(v);
      const needsQuotes = /[",\n]/.test(s);
      const escaped = s.replaceAll('"', '""');
      return needsQuotes ? `"${escaped}"` : escaped;
    })
    .join(",");
}

function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/plain",
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);

  if (chrome?.downloads?.download) {
    chrome.downloads.download({ url, filename, saveAs: true }, () => {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
    return;
  }

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export default function App() {
  const [bites, setBites] = useState<Bite[]>([]);
  const [settings, setSettings] = useState<Settings>({
    sourceLang: "auto",
    targetLang: "en",
    netflixOverlayEnabled: false,
  });
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState<Tab>("bites");
  const [adjustingBiteId, setAdjustingBiteId] = useState<string | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const bitesListRef = useRef<HTMLUListElement | null>(null);
  const sourceIsRtl =
    isRtlLanguage(settings.sourceLang) || settings.sourceLang === "auto";
  const targetIsRtl = isRtlLanguage(settings.targetLang);

  useEffect(() => {
    chrome.storage.local.get(
      ["bites", "words", "snips", "settings", "lexibitesMigratedAt"],
      (data: StorageData) => {
        const list = migrateLegacyToBites(data);
        setBites(list);

        const hadLegacy =
          (data.words && data.words.length > 0) ||
          (data.snips && data.snips.length > 0);
        if (hadLegacy && !data.lexibitesMigratedAt && list.length > 0) {
          chrome.storage.local.set({
            bites: list,
            lexibitesMigratedAt: new Date().toISOString(),
          });
        }

        if (data.settings) {
          const s = data.settings;
          setSettings({
            sourceLang:
              typeof s.sourceLang === "string" ? s.sourceLang : "auto",
            targetLang:
              typeof s.targetLang === "string" ? s.targetLang : "en",
            netflixOverlayEnabled: !!s.netflixOverlayEnabled,
          });
        }
      },
    );

    const handler = (msg: RuntimeMessage) => {
      if (msg?.type === "BITE_SAVED" && msg.item) {
        setBites((prev) => [msg.item as Bite, ...prev].slice(0, MAX_BITES));
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  useEffect(() => {
    requestAnimationFrame(() => {
      popupRef.current?.scrollTo({ top: 0 });
      bitesListRef.current?.scrollTo({ top: 0 });
    });
  }, [tab]);

  const saveSettings = (next: Settings) => {
    setSettings(next);
    chrome.storage.local.set(
      {
        settings: {
          sourceLang: next.sourceLang,
          targetLang: next.targetLang,
          netflixOverlayEnabled: next.netflixOverlayEnabled,
        },
      },
      () => {
        setStatus("Saved");
        setTimeout(() => setStatus(""), 900);
      },
    );
  };

  const clearBites = () => {
    chrome.storage.local.get(["lexibitesMeta"], (metaData) => {
      const m = metaData.lexibitesMeta as
        | {
            bitesSavedToday?: number;
            savesToday?: number;
            savesTodayKey?: string;
          }
        | undefined;
      const today = m?.bitesSavedToday ?? m?.savesToday;
      chrome.storage.local.set(
        {
          bites: [],
          lexibitesMeta: {
            saveCount: 0,
            milestonesSeen: {},
            lastGuidanceSaveCount: 0,
            bitesSavedToday: today,
            savesTodayKey: m?.savesTodayKey,
          },
        },
        () => {
          setBites([]);
          setStatus("Library cleared");
          setTimeout(() => setStatus(""), 900);
        },
      );
    });
  };

  const persistBites = (next: Bite[], message: string) => {
    setBites(next);
    chrome.storage.local.set({ bites: next }, () => {
      setStatus(message);
      setTimeout(() => setStatus(""), 1200);
    });
  };

  const roundToTenth = (value: number) => Math.round(value * 10) / 10;

  const adjustBiteTime = (id: string, delta: number) => {
    const idx = bites.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const item = bites[idx];
    if (!item || typeof item.timestamp !== "number") return;

    const next = [...bites];
    next[idx] = {
      ...item,
      timestamp: roundToTenth(Math.max(0, item.timestamp + delta)),
    };
    persistBites(next, "Timestamp saved");
  };

  const deleteBite = (id: string) => {
    const next = bites.filter((b) => b.id !== id);
    persistBites(next, "Removed");
    setAdjustingBiteId((prev) => (prev === id ? null : prev));
  };

  const jumpToTime = async (
    t: number | null | undefined,
    sourceUrl?: string,
  ) => {
    if (sourceUrl && isNetflixSource(sourceUrl)) {
      setStatus("Replay isn't available for Netflix.");
      setTimeout(() => setStatus(""), 2200);
      return;
    }
    if (typeof t !== "number") {
      setStatus("No timestamp for replay.");
      setTimeout(() => setStatus(""), 900);
      return;
    }

    const target = Math.max(0, t - REPLAY_LEAD_IN);
    const saved = (sourceUrl || "").trim();

    /** YouTube: seek the tab that has this video, or open it at `t=` */
    const vid = saved ? youtubeVideoId(saved) : null;
    if (vid) {
      const tabId = await findYouTubeTabByVideoId(vid);
      if (tabId != null) {
        await chrome.tabs.update(tabId, { active: true });
        await new Promise((r) => setTimeout(r, 120));
        await chrome.scripting.executeScript({
          target: { tabId },
          args: [target],
          func: seekVideoScript as (time: number) => void,
        });
        setStatus("Replay moment");
        setTimeout(() => setStatus(""), 1200);
        return;
      }
      const openUrl = withYouTubeTimeParam(saved, target);
      await chrome.tabs.create({ url: openUrl });
      setStatus("Opening that video…");
      setTimeout(() => setStatus(""), 1600);
      return;
    }

    /** Other URLs: try same-page tab, else open saved URL (best effort) */
    if (saved) {
      try {
        const origin = new URL(saved).origin;
        const loose = await chrome.tabs.query({ url: `${origin}/*` });
        for (const tab of loose) {
          if (tab.id == null || !tab.url) continue;
          if (tab.url.split(/[?#]/)[0] === saved.split(/[?#]/)[0]) {
            await chrome.tabs.update(tab.id, { active: true });
            await new Promise((r) => setTimeout(r, 120));
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              args: [target],
              func: seekVideoScript as (time: number) => void,
            });
            setStatus("Replay moment");
            setTimeout(() => setStatus(""), 1200);
            return;
          }
        }
      } catch {
        /* fall through */
      }
      await chrome.tabs.create({ url: saved });
      setStatus("Opening saved page…");
      setTimeout(() => setStatus(""), 1600);
      return;
    }

    /** Legacy bite with no URL — seek whatever video is in the active tab */
    const [activeTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!activeTab?.id) return;

    await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      args: [target],
      func: seekVideoScript as (time: number) => void,
    });

    setStatus("Replay moment");
    setTimeout(() => setStatus(""), 1200);
  };

  const exportBitesCsv = () => {
    const header = toCsvRow([
      "focus_word",
      "sentence",
      "word_translation",
      "context_translation",
      "timestamp_sec",
      "source_title",
      "source_url",
      "saved_at",
    ]);
    const rows = bites.map((b) =>
      toCsvRow([
        b.focusWord,
        b.sentenceContext,
        b.wordTranslation,
        b.contextTranslation ?? "",
        b.timestamp ?? "",
        b.sourceTitle ?? "",
        b.sourceUrl,
        b.createdAt,
      ]),
    );
    downloadTextFile(
      "lexibites_export.csv",
      [header, ...rows].join("\n"),
      "text/csv",
    );
  };

  const exportBitesJson = () => {
    downloadTextFile(
      "lexibites_export.json",
      JSON.stringify(bites, null, 2),
      "application/json",
    );
  };

  const exportBitesAnkiCsv = () => {
    const header = toCsvRow([
      "Front",
      "Back",
      "Sentence",
      "SentenceTranslation",
      "Source",
      "Timestamp",
      "SavedAt",
    ]);
    const rows = bites.map((b) =>
      toCsvRow([
        b.focusWord,
        b.wordTranslation || b.contextTranslation || "",
        b.sentenceContext,
        b.contextTranslation ?? "",
        sourceLabel(b) || b.sourceUrl || "",
        typeof b.timestamp === "number" ? formatPreciseTime(b.timestamp) : "",
        b.createdAt,
      ]),
    );
    downloadTextFile(
      "lexibites_anki_export.csv",
      [header, ...rows].join("\n"),
      "text/csv",
    );
  };

  const statusClassName = (s: string) => {
    if (!s) return "lb-status";
    if (s === "Replay moment") return "lb-status lb-status--accent";
    if (
      s === "Saved" ||
      s === "Bite saved" ||
      s === "Timestamp saved"
    ) {
      return "lb-status lb-status--success";
    }
    return "lb-status";
  };

  return (
    <div ref={popupRef} className="lb-app">
      <header className="lb-header">
        <span className="lb-wordmark" lang="en">
          <span className="lb-wordmark-main">Lexi</span>
          <span className="lb-wordmark-accent">Bites</span>
        </span>
        <div className="lb-header-actions">
          <button
            type="button"
            onClick={() => {
              setAdjustingBiteId(null);
              setTab("settings");
            }}
            className={
              tab === "settings" ? "lb-icon-btn lb-icon-btn--active" : "lb-icon-btn"
            }
            title="Settings"
            aria-label="Settings"
          >
            ⚙
          </button>
          <button
            type="button"
            onClick={() => window.close()}
            className="lb-icon-btn"
            title="Close"
            aria-label="Close"
          >
            ×
          </button>
        </div>
      </header>

      {status ? (
        <div className={statusClassName(status)}>{status}</div>
      ) : null}

      <div className="lb-tabs">
        <button
          type="button"
          onClick={() => {
            setAdjustingBiteId(null);
            setTab("bites");
          }}
          className={
            tab === "bites" ? "lb-tab lb-tab--active" : "lb-tab"
          }
        >
          <span className="lb-tab-icon" aria-hidden>
            <svg viewBox="0 0 24 24" focusable="false">
              <path
                d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8.5 8.5v.01"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M16 15.5v.01"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M12 12v.01"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M11 17v.01"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M7 14v.01"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>{" "}
          Bites ({bites.length})
        </button>
      </div>

      {tab === "bites" && (
        <>
          <div className="lb-toolbar">
            <span className="lb-toolbar-label">Library</span>
            <div className="lb-toolbar-actions">
              {bites.length > 0 && (
                <>
                  <details className="lb-export-menu">
                    <summary
                      className="lb-toolbar-icon-btn"
                      title="Export options"
                      aria-label="Export options"
                    >
                      <span aria-hidden>⤓</span>
                    </summary>
                    <div className="lb-export-menu-panel">
                      <button
                        type="button"
                        onClick={exportBitesCsv}
                        className="lb-export-option"
                      >
                        Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={exportBitesJson}
                        className="lb-export-option"
                      >
                        Export JSON
                      </button>
                      <button
                        type="button"
                        onClick={exportBitesAnkiCsv}
                        className="lb-export-option"
                      >
                        Export Anki CSV
                      </button>
                    </div>
                  </details>
                  <button
                    type="button"
                    onClick={clearBites}
                    className="lb-btn lb-btn--secondary lb-btn--toolbar"
                  >
                    Clear all
                  </button>
                </>
              )}
            </div>
          </div>

          {bites.length === 0 ? (
            <div className="lb-empty">
              <div className="lb-empty-title">No bites yet.</div>
              <div className="lb-empty-body">
                Tap a word you like in the subtitles—your first bite saves here.
              </div>
              <div className="lb-empty-lexi">Hungry for more?</div>
              <div className="lb-empty-hint">
                You&apos;ll start recognizing patterns fast.
              </div>
            </div>
          ) : (
            <ul ref={bitesListRef} className="lb-list">
              {bites.slice(0, 80).map((b) => {
                const src = sourceLabel(b);
                const netflix = isNetflixSource(b.sourceUrl);
                const biteSourceIsRtl =
                  sourceIsRtl &&
                  hasRtlText(`${b.sentenceContext || ""} ${b.focusWord || ""}`);
                return (
                  <li key={b.id}>
                    <div className="lb-card">
                      <div className="lb-card-stack">
                          <div
                            className={
                              netflix
                                ? "lb-card-body lb-card-body--static"
                                : "lb-card-body"
                            }
                            onClick={
                              netflix
                                ? undefined
                                : () => jumpToTime(b.timestamp, b.sourceUrl)
                            }
                            onKeyDown={
                              netflix
                                ? undefined
                                : (e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      jumpToTime(b.timestamp, b.sourceUrl);
                                    }
                                  }
                            }
                            role={netflix ? undefined : "button"}
                            tabIndex={netflix ? undefined : 0}
                          >
                            <BiteContextLine
                              sentenceContext={b.sentenceContext}
                              focusWord={b.focusWord}
                              alignRight={biteSourceIsRtl}
                            />
                            {b.contextTranslation ? (
                              <div
                                className="lb-card-translation"
                                style={
                                  targetIsRtl
                                    ? { textAlign: "start", direction: "rtl" }
                                    : undefined
                                }
                              >
                                {b.contextTranslation}
                              </div>
                            ) : null}
                            {b.wordTranslation ? (
                              <div className="lb-card-word-line">
                                <span>{b.focusWord}</span>
                                {" → "}
                                {b.wordTranslation}
                              </div>
                            ) : null}
                          </div>

                          <div className="lb-card-footer">
                            {netflix ? (
                              <span
                                className="lb-replay lb-replay--disabled"
                                title="Replay isn't available on Netflix — open the video and find this moment manually."
                              >
                                {typeof b.timestamp === "number"
                                  ? formatTime(b.timestamp)
                                  : "—"}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpToTime(b.timestamp, b.sourceUrl);
                                }}
                                className="lb-replay"
                                title="Replay moment"
                              >
                                {typeof b.timestamp === "number"
                                  ? `▶ ${formatTime(b.timestamp)}`
                                  : "▶ —"}
                              </button>
                            )}
                            <div className="lb-card-meta">
                              {src ? (
                                <span
                                  className="lb-source"
                                  title={b.sourceTitle || b.sourceUrl}
                                >
                                  {src}
                                </span>
                              ) : null}
                              {!netflix && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAdjustingBiteId((id) =>
                                      id === b.id ? null : b.id,
                                    );
                                  }}
                                  className="lb-btn lb-btn--ghost"
                                >
                                  {adjustingBiteId === b.id ? "Done" : "Adjust"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteBite(b.id);
                                }}
                                className="lb-btn lb-btn--danger-ghost"
                                title="Delete bite"
                              >
                                Delete
                              </button>
                            </div>
                          </div>

                          {!netflix &&
                            adjustingBiteId === b.id &&
                            typeof b.timestamp === "number" && (
                              <div
                                className="lb-adjust-panel"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="lb-adjust-row">
                                  <span className="lb-small">Timestamp</span>
                                  <div className="lb-adjust-controls">
                                    <button
                                      type="button"
                                      onClick={() => adjustBiteTime(b.id, -0.5)}
                                      className="lb-micro-btn"
                                    >
                                      −0.5s
                                    </button>
                                    <div className="lb-time-readout">
                                      {formatPreciseTime(b.timestamp)}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => adjustBiteTime(b.id, 0.5)}
                                      className="lb-micro-btn"
                                    >
                                      +0.5s
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {tab === "settings" && (
        <div className="lb-settings">
          <div className="lb-settings-section-title">Translation</div>

          <div className="lb-field-label">Languages</div>
          <div className="lb-field-row">
            <select
              value={settings.sourceLang}
              onChange={(e) =>
                saveSettings({ ...settings, sourceLang: e.target.value })
              }
              className="lb-select lb-grow"
              title="Subtitle language"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <span className="lb-arrow-muted" aria-hidden>
              →
            </span>
            <select
              value={settings.targetLang}
              onChange={(e) =>
                saveSettings({ ...settings, targetLang: e.target.value })
              }
              className="lb-select lb-grow"
              title="Translate into"
            >
              {LANGS.filter((l) => l.code !== "auto").map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <p className="lb-help" style={{ marginTop: "var(--space-3)" }}>
            Not sure of the subtitle language? Choose Auto in the first menu —
            detection runs automatically.
          </p>

          <div className="lb-divider">
            <div className="lb-settings-section-title">Netflix</div>
            <label className="lb-checkbox-row">
              <span>Clickable subtitle overlay</span>
              <input
                type="checkbox"
                checked={settings.netflixOverlayEnabled}
                onChange={(e) =>
                  saveSettings({
                    ...settings,
                    netflixOverlayEnabled: e.target.checked,
                  })
                }
              />
            </label>
            <p className="lb-help">
              Lets you tap words on Netflix captions. Refresh the Netflix tab
              after changing this.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
