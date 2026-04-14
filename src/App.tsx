// src/App.tsx
import { useEffect, useRef, useState } from "react";

type Snip = {
  kind?: "sentence";
  text: string;
  translation?: string;
  url?: string;
  t?: number | null;
  tStart?: number | null;
  tEnd?: number | null;
  at?: string;
};

type WordItem = {
  kind?: "word";
  word: string;
  translation?: string;
  context?: string;
  url?: string;
  t?: number | null;
  at?: string;
};

type Settings = {
  sourceLang: string; // "auto" | "en" | ...
  targetLang: string; // "en" | ...
  deeplPlan: "free" | "pro";
  deeplKey: string;
  netflixOverlayEnabled: boolean;
};

type StorageData = {
  snips?: Snip[];
  words?: WordItem[];
  settings?: Settings;
};

type RuntimeMessage =
  | { type: "WORD_SAVED"; item?: WordItem }
  | { type: "SENTENCE_SAVED"; item?: Snip };

type Tab = "words" | "snips" | "settings";

const WORD_LEAD_IN = 1.5;
const SENTENCE_LEAD_IN = 2.0;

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

  // Prefer Chrome downloads API for extensions
  if (chrome?.downloads?.download) {
    chrome.downloads.download({ url, filename, saveAs: true }, () => {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
    return;
  }

  // Fallback
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export default function App() {
  const [snips, setSnips] = useState<Snip[]>([]);
  const [words, setWords] = useState<WordItem[]>([]);
  const [settings, setSettings] = useState<Settings>({
    sourceLang: "auto",
    targetLang: "en",
    deeplPlan: "free",
    deeplKey: "",
    netflixOverlayEnabled: false,
  });
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState<Tab>("words");
  const [editingWordIdx, setEditingWordIdx] = useState<number | null>(null);
  const [editingSnipIdx, setEditingSnipIdx] = useState<number | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const wordsListRef = useRef<HTMLUListElement | null>(null);
  const snipsListRef = useRef<HTMLUListElement | null>(null);

  // Load persisted data + listen for live saves
  useEffect(() => {
    chrome.storage.local.get(
      ["snips", "words", "settings"],
      (data: StorageData) => {
        setSnips(data.snips || []);
        setWords(data.words || []);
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
      if (msg?.type === "WORD_SAVED" && msg.item) {
        const item = msg.item as WordItem;
        setWords((prev) => [item, ...prev].slice(0, 500));
      }
      if (msg?.type === "SENTENCE_SAVED" && msg.item) {
        const item = msg.item as Snip;
        setSnips((prev) => [item, ...prev].slice(0, 500));
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  useEffect(() => {
    requestAnimationFrame(() => {
      popupRef.current?.scrollTo({ top: 0 });
      wordsListRef.current?.scrollTo({ top: 0 });
      snipsListRef.current?.scrollTo({ top: 0 });
    });
  }, [tab]);

  const saveSettings = (next: Settings) => {
    setSettings(next);
    chrome.storage.local.set({ settings: next }, () => {
      setStatus("Saved ✅");
      setTimeout(() => setStatus(""), 900);
    });
  };

  const clearWords = () => {
    chrome.storage.local.set({ words: [] }, () => {
      setWords([]);
      setStatus("Cleared words");
      setTimeout(() => setStatus(""), 900);
    });
  };

  const clearSnips = () => {
    chrome.storage.local.set({ snips: [] }, () => {
      setSnips([]);
      setStatus("Cleared snips");
      setTimeout(() => setStatus(""), 900);
    });
  };

  const persistWords = (next: WordItem[], message: string) => {
    setWords(next);
    chrome.storage.local.set({ words: next }, () => {
      setStatus(message);
      setTimeout(() => setStatus(""), 900);
    });
  };

  const persistSnips = (next: Snip[], message: string) => {
    setSnips(next);
    chrome.storage.local.set({ snips: next }, () => {
      setStatus(message);
      setTimeout(() => setStatus(""), 900);
    });
  };

  const roundToTenth = (value: number) => Math.round(value * 10) / 10;

  const adjustWordTime = (index: number, delta: number) => {
    const item = words[index];
    if (!item || typeof item.t !== "number") return;

    const next = [...words];
    next[index] = {
      ...item,
      t: roundToTenth(Math.max(0, item.t + delta)),
    };
    persistWords(next, "Updated word time");
  };

  const adjustSnipTime = (index: number, field: "start" | "end", delta: number) => {
    const item = snips[index];
    if (!item) return;

    const currentStart =
      typeof item.tStart === "number"
        ? item.tStart
        : typeof item.t === "number"
          ? item.t
          : 0;
    const currentEnd =
      typeof item.tEnd === "number"
        ? item.tEnd
        : typeof item.t === "number"
          ? item.t
          : currentStart;

    let nextStart = currentStart;
    let nextEnd = currentEnd;

    if (field === "start") {
      nextStart = roundToTenth(Math.max(0, currentStart + delta));
      if (nextStart > nextEnd) nextEnd = nextStart;
    } else {
      nextEnd = roundToTenth(Math.max(0, currentEnd + delta));
      if (nextEnd < nextStart) nextStart = nextEnd;
    }

    const next = [...snips];
    next[index] = {
      ...item,
      tStart: nextStart,
      tEnd: nextEnd,
      t: nextEnd,
    };
    persistSnips(next, "Updated snip time");
  };

  const jumpToTime = async (t: number | null | undefined, leadIn: number) => {
    if (typeof t !== "number") {
      setStatus("No timestamp.");
      setTimeout(() => setStatus(""), 900);
      return;
    }

    const target = Math.max(0, t - leadIn);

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

    setStatus(`Jumped → ${target.toFixed(1)}s`);
    setTimeout(() => setStatus(""), 1200);
  };

  const exportWordsCsv = () => {
    const header = toCsvRow(["word", "time", "url", "context", "saved_at"]);
    const rows = words.map((w) =>
      toCsvRow([w.word, w.t ?? "", w.url ?? "", w.context ?? "", w.at ?? ""]),
    );
    downloadTextFile(
      "sniplex_words.csv",
      [header, ...rows].join("\n"),
      "text/csv",
    );
  };

  const exportSnipsCsv = () => {
    const header = toCsvRow(["sentence", "tStart", "tEnd", "url", "saved_at"]);
    const rows = snips.map((s) =>
      toCsvRow([
        s.text,
        s.tStart ?? "",
        s.tEnd ?? s.t ?? "",
        s.url ?? "",
        s.at ?? "",
      ]),
    );
    downloadTextFile(
      "sniplex_snips.csv",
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

  const cardBtnStyle: React.CSSProperties = {
    width: "100%",
    textAlign: "left",
    fontSize: 12,
    padding: 0,
    borderRadius: 0,
    border: "none",
    background: "transparent",
    color: "#1a1a1a",
    cursor: "pointer",
    transition: "opacity 0.15s",
  };
  const cardStyle: React.CSSProperties = {
    border: "1px solid #e0e0e0",
    background: "#f8f8f8",
    borderRadius: 12,
    padding: "10px 12px",
    cursor: "pointer",
  };
  const cardActionRowStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  };
  const secondaryBtnStyle: React.CSSProperties = {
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
  const headerPillBtnStyle: React.CSSProperties = {
    fontSize: 12,
    padding: "6px 10px",
    borderRadius: 10,
    border: "1px solid #ddd",
    background: "#fff",
    color: "#555",
    cursor: "pointer",
    outline: "none",
    boxShadow: "none",
    appearance: "none",
    WebkitTapHighlightColor: "transparent",
  };
  const closeBtnStyle: React.CSSProperties = {
    width: 30,
    height: 30,
    borderRadius: 10,
    border: "1px solid #ddd",
    background: "#fff",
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
  };
  const iconBtnStyle = (active: boolean): React.CSSProperties => ({
    ...closeBtnStyle,
    border: "1px solid #ddd",
    background: active ? "#f0f0f0" : "#fff",
  });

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
            fontSize: 11,
            fontWeight: 600,
            color: "#444",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
          }}
        >
          Sniplex
        </h3>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <select
            value={settings.sourceLang}
            onChange={(e) =>
              saveSettings({ ...settings, sourceLang: e.target.value })
            }
            style={{
              ...headerPillBtnStyle,
              padding: "6px 8px",
              maxWidth: 100,
            }}
            title="Subtitle language"
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          <div style={{ fontSize: 12, color: "#666", userSelect: "none" }}>→</div>
          <select
            value={settings.targetLang}
            onChange={(e) =>
              saveSettings({ ...settings, targetLang: e.target.value })
            }
            style={{
              ...headerPillBtnStyle,
              padding: "6px 8px",
              maxWidth: 110,
            }}
            title="Translate to"
          >
            {LANGS.filter((l) => l.code !== "auto").map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              setEditingWordIdx(null);
              setEditingSnipIdx(null);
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
            title="Close popup"
            aria-label="Close popup"
          >
            ×
          </button>
        </div>
      </div>

      {status && (
        <div style={{ marginTop: 6, fontSize: 12, color: "#555" }}>
          {status}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          onClick={() => {
            setEditingWordIdx(null);
            setEditingSnipIdx(null);
            setTab("words");
          }}
          style={tabBtnStyle(tab === "words")}
        >
          Words ({words.length})
        </button>
        <button
          onClick={() => {
            setEditingWordIdx(null);
            setEditingSnipIdx(null);
            setTab("snips");
          }}
          style={tabBtnStyle(tab === "snips")}
        >
          Snips ({snips.length})
        </button>
      </div>

      {/* Words tab */}
      {tab === "words" && (
        <>
          <div
            style={{
              marginTop: 10,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ fontSize: 12, color: "#555" }}>Saved words</div>
            <div style={{ display: "flex", gap: 8 }}>
              {words.length > 0 && (
                <>
                  <button
                    onClick={exportWordsCsv}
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
                    onClick={clearWords}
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
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          {words.length === 0 ? (
            <div style={{ marginTop: 10, fontSize: 12, color: "#666" }}>
              (no words yet)
            </div>
          ) : (
            <ul
              ref={wordsListRef}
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
              {words.slice(0, 80).map((w, i) => (
                <li key={i} style={{ listStyle: "none" }}>
                  <div
                    style={cardStyle}
                    title={w.context || ""}
                    onClick={() => jumpToTime(w.t, WORD_LEAD_IN)}
                  >
                    <div style={cardBtnStyle}>
                      <div style={{ fontWeight: 700, color: "#1a1a1a" }}>{w.word}</div>
                      {w.translation && (
                        <div style={{ fontSize: 11, color: "#666", marginTop: 4 }}>
                          {w.translation}
                        </div>
                      )}
                    </div>
                    <div style={cardActionRowStyle}>
                      {typeof w.t === "number" ? (
                        <div style={{ fontSize: 11, color: "#888" }}>{formatTime(w.t)}</div>
                      ) : (
                        <div style={{ fontSize: 11, color: "#888" }}>No time</div>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingWordIdx((prev) => (prev === i ? null : i));
                        }}
                        style={secondaryBtnStyle}
                      >
                        {editingWordIdx === i ? "Done" : "Adjust time"}
                      </button>
                    </div>
                    {editingWordIdx === i && typeof w.t === "number" && (
                      <div style={editPanelStyle} onClick={(e) => e.stopPropagation()}>
                        <div style={adjustRowStyle}>
                          <div style={{ fontSize: 11, color: "#555" }}>Word time</div>
                          <div style={adjustControlsStyle}>
                            <button
                              onClick={() => adjustWordTime(i, -0.5)}
                              style={secondaryBtnStyle}
                            >
                              -0.5
                            </button>
                            <div style={timeValueStyle}>{formatPreciseTime(w.t)}</div>
                            <button
                              onClick={() => adjustWordTime(i, 0.5)}
                              style={secondaryBtnStyle}
                            >
                              +0.5
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* Snips tab */}
      {tab === "snips" && (
        <>
          <div
            style={{
              marginTop: 10,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ fontSize: 12, color: "#555" }}>Saved snips</div>
            <div style={{ display: "flex", gap: 8 }}>
              {snips.length > 0 && (
                <>
                  <button
                    onClick={exportSnipsCsv}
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
                    onClick={clearSnips}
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
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          {snips.length === 0 ? (
            <div style={{ marginTop: 10, fontSize: 12, color: "#666" }}>
              (no snips yet)
            </div>
          ) : (
            <ul
              ref={snipsListRef}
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
              {snips.slice(0, 80).map((s, i) => {
                const jumpTime = typeof s.tStart === "number" ? s.tStart : s.t;
                const timeLabel =
                  typeof s.tStart === "number" && typeof s.tEnd === "number"
                    ? `${formatTime(s.tStart)} – ${formatTime(s.tEnd)}`
                    : typeof s.t === "number"
                      ? formatTime(s.t)
                      : "";

                return (
                  <li key={i} style={{ listStyle: "none" }}>
                    <div
                      style={cardStyle}
                      onClick={() => jumpToTime(jumpTime, SENTENCE_LEAD_IN)}
                    >
                      <div style={cardBtnStyle}>
                        <div style={{ whiteSpace: "normal", color: "#1a1a1a" }}>{s.text}</div>
                        {s.translation && (
                          <div style={{ fontSize: 11, color: "#666", marginTop: 4 }}>
                            {s.translation}
                          </div>
                        )}
                      </div>
                      <div style={cardActionRowStyle}>
                        <div style={{ fontSize: 11, color: "#888" }}>
                          {timeLabel || "No time"}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSnipIdx((prev) => (prev === i ? null : i));
                          }}
                          style={secondaryBtnStyle}
                        >
                          {editingSnipIdx === i ? "Done" : "Adjust time"}
                        </button>
                      </div>
                      {editingSnipIdx === i && (
                        <div style={editPanelStyle} onClick={(e) => e.stopPropagation()}>
                          <div style={adjustRowStyle}>
                            <div style={{ fontSize: 11, color: "#555" }}>Sentence start</div>
                            <div style={adjustControlsStyle}>
                              <button
                                onClick={() => adjustSnipTime(i, "start", -0.5)}
                                style={secondaryBtnStyle}
                              >
                                -0.5
                              </button>
                              <div style={timeValueStyle}>
                                {formatPreciseTime(
                                  typeof s.tStart === "number"
                                    ? s.tStart
                                    : typeof s.t === "number"
                                      ? s.t
                                      : 0,
                                )}
                              </div>
                              <button
                                onClick={() => adjustSnipTime(i, "start", 0.5)}
                                style={secondaryBtnStyle}
                              >
                                +0.5
                              </button>
                            </div>
                          </div>
                          <div style={adjustRowStyle}>
                            <div style={{ fontSize: 11, color: "#555" }}>Sentence end</div>
                            <div style={adjustControlsStyle}>
                              <button
                                onClick={() => adjustSnipTime(i, "end", -0.5)}
                                style={secondaryBtnStyle}
                              >
                                -0.5
                              </button>
                              <div style={timeValueStyle}>
                                {formatPreciseTime(
                                  typeof s.tEnd === "number"
                                    ? s.tEnd
                                    : typeof s.t === "number"
                                      ? s.t
                                      : 0,
                                )}
                              </div>
                              <button
                                onClick={() => adjustSnipTime(i, "end", 0.5)}
                                style={secondaryBtnStyle}
                              >
                                +0.5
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

      {/* Settings tab */}
      {tab === "settings" && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>
            DeepL
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ width: 120 }}>
              <div style={{ fontSize: 12, marginBottom: 6, color: "#1a1a1a" }}>Plan</div>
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
              <div style={{ fontSize: 12, marginBottom: 6, color: "#1a1a1a" }}>API key</div>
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
            Tip: set languages at the top of the popup. If you leave Subtitle
            language on Auto, DeepL will detect it.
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
              Render a clickable Sniplex subtitle layer on Netflix instead of
              relying on the native subtitle text.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
