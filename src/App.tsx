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

type Settings = {
  sourceLang: string;
  targetLang: string;
  deeplPlan: "free" | "pro";
  deeplKey: string;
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

function BiteContextLine({
  sentenceContext,
  focusWord,
}: {
  sentenceContext: string;
  focusWord: string;
}) {
  const ctx = sentenceContext || "";
  const w = (focusWord || "").trim();
  if (!ctx) return null;
  if (!w) return <span>{ctx}</span>;

  const re = new RegExp(`(${escapeRegExp(w)})`, "i");
  const parts = ctx.split(re);
  return (
    <span style={{ whiteSpace: "normal", color: "#1a1a1a" }}>
      {parts.map((part, i) =>
        part.toLowerCase() === w.toLowerCase() ? (
          <mark
            key={i}
            style={{
              background: "rgba(255, 220, 0, 0.45)",
              fontWeight: 700,
              padding: "0 2px",
              borderRadius: 2,
            }}
          >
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
    deeplPlan: "free",
    deeplKey: "",
    netflixOverlayEnabled: false,
  });
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState<Tab>("bites");
  const [adjustingBiteId, setAdjustingBiteId] = useState<string | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const bitesListRef = useRef<HTMLUListElement | null>(null);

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
          const loadedSettings = data.settings;
          setSettings((prev) => ({
            ...prev,
            ...loadedSettings,
            netflixOverlayEnabled: !!loadedSettings.netflixOverlayEnabled,
          }));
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
    chrome.storage.local.set({ settings: next }, () => {
      setStatus("Saved");
      setTimeout(() => setStatus(""), 900);
    });
  };

  const clearBites = () => {
    chrome.storage.local.set({ bites: [] }, () => {
      setBites([]);
      setStatus("Library cleared");
      setTimeout(() => setStatus(""), 900);
    });
  };

  const persistBites = (next: Bite[], message: string) => {
    setBites(next);
    chrome.storage.local.set({ bites: next }, () => {
      setStatus(message);
      setTimeout(() => setStatus(""), 900);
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
    persistBites(next, "Time updated");
  };

  const deleteBite = (id: string) => {
    const next = bites.filter((b) => b.id !== id);
    persistBites(next, "Removed");
    setAdjustingBiteId((prev) => (prev === id ? null : prev));
  };

  const jumpToTime = async (t: number | null | undefined) => {
    if (typeof t !== "number") {
      setStatus("No timestamp for replay.");
      setTimeout(() => setStatus(""), 900);
      return;
    }

    const target = Math.max(0, t - REPLAY_LEAD_IN);

    const [activeTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!activeTab?.id) return;

    chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      args: [target],
      func: (time: number) => {
        const v = document.querySelector("video") as HTMLVideoElement | null;
        if (!v) return;

        const onSeeked = () => {
          v.removeEventListener("seeked", onSeeked);
          v.play?.();
        };

        v.addEventListener("seeked", onSeeked, { once: true });
        v.currentTime = time;
      },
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

  const tabBtnStyle = (active: boolean): React.CSSProperties => ({
    flex: 1,
    padding: 9,
    borderRadius: 12,
    border: "1px solid #ddd",
    cursor: "pointer",
    background: active ? "#f0f0f0" : "#fff",
    color: "#1a1a1a",
    fontWeight: 600,
  });

  const cardStyle: React.CSSProperties = {
    border: "1px solid #e0e0e0",
    background: "#f8f8f8",
    borderRadius: 12,
    padding: "10px 12px",
    cursor: "pointer",
  };
  const cardFooterStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    flexWrap: "wrap",
  };
  const secondaryLinkStyle: React.CSSProperties = {
    fontSize: 11,
    padding: 0,
    border: "none",
    background: "none",
    color: "#666",
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: 2,
  };
  const iconBtnStyle = (active: boolean): React.CSSProperties => ({
    width: 30,
    height: 30,
    borderRadius: 10,
    border: "1px solid #ddd",
    background: active ? "#f0f0f0" : "#fff",
    color: "#444",
    cursor: "pointer",
    fontSize: 16,
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    outline: "none",
    boxShadow: "none",
    appearance: "none",
    WebkitTapHighlightColor: "transparent",
  });
  const closeBtnStyle: React.CSSProperties = {
    ...iconBtnStyle(false),
  };
  const editPanelStyle: React.CSSProperties = {
    marginTop: 8,
    paddingTop: 8,
    borderTop: "1px solid #e0e0e0",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  };
  const adjustRowStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  };
  const adjustControlsStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
  };
  const timeValueStyle: React.CSSProperties = {
    minWidth: 72,
    textAlign: "center",
    fontSize: 11,
    color: "#555",
    fontVariantNumeric: "tabular-nums",
  };
  const microBtnStyle: React.CSSProperties = {
    fontSize: 11,
    padding: "5px 8px",
    borderRadius: 8,
    border: "1px solid #d6d6d6",
    cursor: "pointer",
    background: "#fff",
    color: "#1a1a1a",
    outline: "none",
    boxShadow: "none",
    appearance: "none",
    WebkitTapHighlightColor: "transparent",
  };

  return (
    <div
      ref={popupRef}
      style={{
        padding: 12,
        width: "100%",
        boxSizing: "border-box",
        fontFamily: "system-ui, Arial",
        background: "transparent",
        color: "#1a1a1a",
        minHeight: "100%",
        borderRadius: "inherit",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: 13,
            fontWeight: 700,
            color: "#1a1a1a",
            letterSpacing: "-0.02em",
          }}
        >
          LexiBites
        </h3>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            onClick={() => {
              setAdjustingBiteId(null);
              setTab("settings");
            }}
            style={iconBtnStyle(tab === "settings")}
            title="Settings"
            aria-label="Settings"
          >
            ⚙
          </button>
          <button
            onClick={() => window.close()}
            style={closeBtnStyle}
            title="Close"
            aria-label="Close"
          >
            ×
          </button>
        </div>
      </div>

      {status && (
        <div style={{ marginTop: 6, fontSize: 12, color: "#555" }}>{status}</div>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          onClick={() => {
            setAdjustingBiteId(null);
            setTab("bites");
          }}
          style={tabBtnStyle(tab === "bites")}
        >
          Bites ({bites.length})
        </button>
        <button
          onClick={() => {
            setAdjustingBiteId(null);
            setTab("settings");
          }}
          style={tabBtnStyle(tab === "settings")}
        >
          Settings
        </button>
      </div>

      {tab === "bites" && (
        <>
          <div
            style={{
              marginTop: 10,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ fontSize: 12, color: "#555" }}>Your library</div>
            <div style={{ display: "flex", gap: 8 }}>
              {bites.length > 0 && (
                <>
                  <button
                    onClick={exportBitesCsv}
                    style={{
                      fontSize: 12,
                      padding: "6px 12px",
                      borderRadius: 10,
                      border: "1px solid #ddd",
                      cursor: "pointer",
                      background: "#fff",
                      color: "#1a1a1a",
                    }}
                  >
                    Export CSV
                  </button>
                  <button
                    onClick={clearBites}
                    style={{
                      fontSize: 12,
                      padding: "6px 12px",
                      borderRadius: 10,
                      border: "1px solid #ddd",
                      cursor: "pointer",
                      background: "#fff",
                      color: "#1a1a1a",
                    }}
                  >
                    Clear all
                  </button>
                </>
              )}
            </div>
          </div>

          {bites.length === 0 ? (
            <div
              style={{
                marginTop: 16,
                padding: "12px 0",
                fontSize: 13,
                color: "#444",
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 6 }}>No bites yet.</div>
              <div style={{ color: "#666", marginBottom: 8 }}>
                Find a phrase you like on YouTube or Netflix and save your first bite.
              </div>
              <div style={{ fontSize: 12, color: "#888" }}>
                Your saved bites will show up here. Hungry for more?
              </div>
            </div>
          ) : (
            <ul
              ref={bitesListRef}
              style={{
                marginTop: 10,
                marginBottom: 0,
                paddingLeft: 0,
                maxHeight: 320,
                overflow: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {bites.slice(0, 80).map((b) => {
                const src = sourceLabel(b);
                return (
                  <li key={b.id} style={{ listStyle: "none" }}>
                    <div style={cardStyle}>
                      <div
                        onClick={() => jumpToTime(b.timestamp)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            jumpToTime(b.timestamp);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        style={{ cursor: "pointer" }}
                      >
                        <BiteContextLine
                          sentenceContext={b.sentenceContext}
                          focusWord={b.focusWord}
                        />
                        {b.contextTranslation ? (
                          <div
                            style={{
                              fontSize: 11,
                              color: "#666",
                              marginTop: 6,
                              lineHeight: 1.35,
                            }}
                          >
                            {b.contextTranslation}
                          </div>
                        ) : null}
                        {b.wordTranslation ? (
                          <div
                            style={{
                              fontSize: 11,
                              color: "#777",
                              marginTop: b.contextTranslation ? 4 : 6,
                              lineHeight: 1.35,
                            }}
                          >
                            <span style={{ opacity: 0.75 }}>{b.focusWord}</span>
                            {" → "}
                            {b.wordTranslation}
                          </div>
                        ) : null}
                      </div>

                      <div style={cardFooterStyle}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpToTime(b.timestamp);
                          }}
                          style={{
                            fontSize: 12,
                            border: "none",
                            background: "none",
                            padding: 0,
                            cursor: "pointer",
                            color: "#1a6bff",
                            fontWeight: 600,
                            fontVariantNumeric: "tabular-nums",
                          }}
                          title="Replay moment"
                        >
                          {typeof b.timestamp === "number"
                            ? `▶ ${formatTime(b.timestamp)}`
                            : "▶ —"}
                        </button>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {src && (
                            <span
                              style={{
                                fontSize: 11,
                                color: "#999",
                                maxWidth: 120,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                              title={b.sourceTitle || b.sourceUrl}
                            >
                              {src}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAdjustingBiteId((id) =>
                                id === b.id ? null : b.id,
                              );
                            }}
                            style={secondaryLinkStyle}
                          >
                            {adjustingBiteId === b.id ? "Done" : "Adjust"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteBite(b.id);
                            }}
                            style={secondaryLinkStyle}
                            title="Delete bite"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {adjustingBiteId === b.id && typeof b.timestamp === "number" && (
                        <div
                          style={editPanelStyle}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div style={adjustRowStyle}>
                            <div style={{ fontSize: 11, color: "#555" }}>
                              Timestamp
                            </div>
                            <div style={adjustControlsStyle}>
                              <button
                                type="button"
                                onClick={() => adjustBiteTime(b.id, -0.5)}
                                style={microBtnStyle}
                              >
                                −0.5s
                              </button>
                              <div style={timeValueStyle}>
                                {formatPreciseTime(b.timestamp)}
                              </div>
                              <button
                                type="button"
                                onClick={() => adjustBiteTime(b.id, 0.5)}
                                style={microBtnStyle}
                              >
                                +0.5s
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {tab === "settings" && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, color: "#555", marginBottom: 8 }}>
            Translation languages
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
            <select
              value={settings.sourceLang}
              onChange={(e) =>
                saveSettings({ ...settings, sourceLang: e.target.value })
              }
              style={{
                flex: 1,
                padding: 8,
                borderRadius: 10,
                border: "1px solid #ddd",
                background: "#fff",
                color: "#1a1a1a",
                fontSize: 13,
              }}
              title="Subtitle / source language"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <span style={{ color: "#666", fontSize: 12 }}>→</span>
            <select
              value={settings.targetLang}
              onChange={(e) =>
                saveSettings({ ...settings, targetLang: e.target.value })
              }
              style={{
                flex: 1,
                padding: 8,
                borderRadius: 10,
                border: "1px solid #ddd",
                background: "#fff",
                color: "#1a1a1a",
                fontSize: 13,
              }}
              title="Translate to"
            >
              {LANGS.filter((l) => l.code !== "auto").map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>DeepL</div>

          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ width: 120 }}>
              <div style={{ fontSize: 12, marginBottom: 6, color: "#1a1a1a" }}>
                Plan
              </div>
              <select
                value={settings.deeplPlan}
                onChange={(e) =>
                  saveSettings({
                    ...settings,
                    deeplPlan: e.target.value as "free" | "pro",
                  })
                }
                style={{
                  width: "100%",
                  padding: 8,
                  borderRadius: 10,
                  border: "1px solid #ddd",
                  background: "#fff",
                  color: "#1a1a1a",
                }}
              >
                <option value="free">Free</option>
                <option value="pro">Pro</option>
              </select>
            </div>

            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, marginBottom: 6, color: "#1a1a1a" }}>
                API key
              </div>
              <input
                value={settings.deeplKey}
                onChange={(e) =>
                  saveSettings({ ...settings, deeplKey: e.target.value })
                }
                placeholder="Paste DeepL API key"
                style={{
                  width: "100%",
                  padding: 8,
                  borderRadius: 10,
                  border: "1px solid #ddd",
                  background: "#fff",
                  color: "#1a1a1a",
                }}
              />
            </div>
          </div>

          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              color: "#666",
              lineHeight: 1.4,
            }}
          >
            If Subtitle language is Auto, DeepL detects the source.
          </div>

          <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: "1px solid #eee",
            }}
          >
            <div style={{ fontSize: 12, color: "#555", marginBottom: 8 }}>
              Netflix
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                fontSize: 13,
                color: "#1a1a1a",
              }}
            >
              <span>Layered subtitles</span>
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
            <div
              style={{
                marginTop: 6,
                fontSize: 12,
                color: "#666",
                lineHeight: 1.4,
              }}
            >
              Clickable overlay subtitles on Netflix (refresh the tab after
              toggling).
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
