// src/App.tsx
import { useEffect, useMemo, useState } from "react";

type Snip = {
  kind?: "sentence";
  text: string;
  url?: string;
  t?: number | null;
  tStart?: number | null;
  tEnd?: number | null;
  at?: string;
};

type WordItem = {
  kind?: "word";
  word: string;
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
};

type StorageData = {
  snips?: Snip[];
  words?: WordItem[];
  settings?: Settings;
};

type Tab = "words" | "snips" | "settings";

const WORD_LEAD_IN = 1.5;
const SENTENCE_LEAD_IN = 2.0;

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
  });
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState<Tab>("words");

  // Load persisted data + listen for live saves
  useEffect(() => {
    chrome.storage.local.get(
      ["snips", "words", "settings"],
      (data: StorageData) => {
        setSnips(data.snips || []);
        setWords(data.words || []);
        if (data.settings) setSettings(data.settings);
      },
    );

    const handler = (msg: any) => {
      if (msg?.type === "WORD_SAVED" && msg.item) {
        setWords((prev) => [msg.item, ...prev].slice(0, 500));
      }
      if (msg?.type === "SENTENCE_SAVED" && msg.item) {
        setSnips((prev) => [msg.item, ...prev].slice(0, 500));
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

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

  const langLabel = useMemo(() => {
    const src =
      LANGS.find((l) => l.code === settings.sourceLang)?.label ??
      settings.sourceLang;
    const dst =
      LANGS.find((l) => l.code === settings.targetLang)?.label ??
      settings.targetLang;
    return `${src} → ${dst}`;
  }, [settings.sourceLang, settings.targetLang]);

  const tabBtnStyle = (active: boolean): React.CSSProperties => ({
    flex: 1,
    padding: 9,
    borderRadius: 12,
    border: active
      ? "1px solid rgba(0,0,0,0.28)"
      : "1px solid rgba(0,0,0,0.12)",
    cursor: "pointer",
    background: active ? "rgba(0,0,0,0.04)" : "transparent",
    fontWeight: active ? 700 : 500,
  });

  const cardBtnStyle: React.CSSProperties = {
    width: "100%",
    textAlign: "left",
    fontSize: 12,
    padding: "8px 10px",
    borderRadius: 12,
    border: "1px solid rgba(0,0,0,0.12)",
    background: "transparent",
    cursor: "pointer",
  };

  return (
    <div
      style={{
        padding: 12,
        width: 380,
        fontFamily: "system-ui, Arial",
        background: "rgba(255, 255, 255, 0.72)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        minHeight: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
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
        <span style={{ fontSize: 12, opacity: 0.7 }}>
          {status || langLabel}
        </span>
      </div>

      {/* Language selector row (top) */}
      <div
        style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}
      >
        <select
          value={settings.sourceLang}
          onChange={(e) =>
            saveSettings({ ...settings, sourceLang: e.target.value })
          }
          style={{ flex: 1, padding: 8, borderRadius: 10 }}
          title="Subtitle language"
        >
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>

        <div style={{ fontSize: 14, opacity: 0.7, userSelect: "none" }}>→</div>

        <select
          value={settings.targetLang}
          onChange={(e) =>
            saveSettings({ ...settings, targetLang: e.target.value })
          }
          style={{ flex: 1, padding: 8, borderRadius: 10 }}
          title="Translate to"
        >
          {LANGS.filter((l) => l.code !== "auto").map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          onClick={() => setTab("words")}
          style={tabBtnStyle(tab === "words")}
        >
          Words ({words.length})
        </button>
        <button
          onClick={() => setTab("snips")}
          style={tabBtnStyle(tab === "snips")}
        >
          Snips ({snips.length})
        </button>
        <button
          onClick={() => setTab("settings")}
          style={tabBtnStyle(tab === "settings")}
        >
          Settings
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
            <div style={{ fontSize: 12, opacity: 0.7 }}>Saved words</div>
            <div style={{ display: "flex", gap: 8 }}>
              {words.length > 0 && (
                <button
                  onClick={exportWordsCsv}
                  style={{
                    fontSize: 12,
                    padding: "6px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.15)",
                    cursor: "pointer",
                    background: "transparent",
                  }}
                >
                  Export CSV
                </button>
              )}
              {words.length > 0 && (
                <button
                  onClick={clearWords}
                  style={{
                    fontSize: 12,
                    padding: "6px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.15)",
                    cursor: "pointer",
                    background: "transparent",
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {words.length === 0 ? (
            <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
              (no words yet)
            </div>
          ) : (
            <ul
              style={{
                marginTop: 10,
                marginBottom: 0,
                paddingLeft: 0,
                maxHeight: 320,
                overflow: "auto",
              }}
            >
              {words.slice(0, 80).map((w, i) => (
                <li key={i} style={{ marginBottom: 8, listStyle: "none" }}>
                  <button
                    onClick={() => jumpToTime(w.t, WORD_LEAD_IN)}
                    style={cardBtnStyle}
                    title={w.context || ""}
                  >
                    <div style={{ fontWeight: 800 }}>{w.word}</div>
                    {typeof w.t === "number" && (
                      <div style={{ opacity: 0.6, marginTop: 4 }}>
                        {w.t.toFixed(1)}s (rewind {WORD_LEAD_IN.toFixed(1)}s)
                      </div>
                    )}
                  </button>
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
            <div style={{ fontSize: 12, opacity: 0.7 }}>Saved snips</div>
            <div style={{ display: "flex", gap: 8 }}>
              {snips.length > 0 && (
                <button
                  onClick={exportSnipsCsv}
                  style={{
                    fontSize: 12,
                    padding: "6px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.15)",
                    cursor: "pointer",
                    background: "transparent",
                  }}
                >
                  Export CSV
                </button>
              )}
              {snips.length > 0 && (
                <button
                  onClick={clearSnips}
                  style={{
                    fontSize: 12,
                    padding: "6px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.15)",
                    cursor: "pointer",
                    background: "transparent",
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {snips.length === 0 ? (
            <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
              (no snips yet)
            </div>
          ) : (
            <ul
              style={{
                marginTop: 10,
                marginBottom: 0,
                paddingLeft: 0,
                maxHeight: 320,
                overflow: "auto",
              }}
            >
              {snips.slice(0, 80).map((s, i) => {
                const jumpTime = typeof s.tStart === "number" ? s.tStart : s.t;
                const label =
                  typeof s.tStart === "number" && typeof s.tEnd === "number"
                    ? `${s.tStart.toFixed(1)}s → ${s.tEnd.toFixed(1)}s`
                    : typeof s.t === "number"
                      ? `${s.t.toFixed(1)}s`
                      : "";

                return (
                  <li key={i} style={{ marginBottom: 8, listStyle: "none" }}>
                    <button
                      onClick={() => jumpToTime(jumpTime, SENTENCE_LEAD_IN)}
                      style={cardBtnStyle}
                    >
                      <div style={{ whiteSpace: "normal" }}>{s.text}</div>
                      {label && (
                        <div style={{ opacity: 0.6, marginTop: 4 }}>
                          {label} (rewind {SENTENCE_LEAD_IN.toFixed(1)}s)
                        </div>
                      )}
                    </button>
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
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>
            DeepL
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ width: 120 }}>
              <div style={{ fontSize: 12, marginBottom: 6 }}>Plan</div>
              <select
                value={settings.deeplPlan}
                onChange={(e) =>
                  saveSettings({
                    ...settings,
                    deeplPlan: e.target.value as "free" | "pro",
                  })
                }
                style={{ width: "100%", padding: 8, borderRadius: 10 }}
              >
                <option value="free">Free</option>
                <option value="pro">Pro</option>
              </select>
            </div>

            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, marginBottom: 6 }}>API key</div>
              <input
                value={settings.deeplKey}
                onChange={(e) =>
                  saveSettings({ ...settings, deeplKey: e.target.value })
                }
                placeholder="Paste DeepL API key"
                style={{ width: "100%", padding: 8, borderRadius: 10 }}
              />
            </div>
          </div>

          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              opacity: 0.65,
              lineHeight: 1.4,
            }}
          >
            Tip: set languages at the top of the popup. If you leave Subtitle
            language on Auto, DeepL will detect it.
          </div>
        </div>
      )}
    </div>
  );
}
