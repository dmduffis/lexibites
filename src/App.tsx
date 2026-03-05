import { useEffect, useState } from "react";

type Snip = {
  kind?: "sentence";
  text: string;
  url?: string;
  // backward compat
  t?: number | null;
  // new (better)
  tStart?: number | null;
  tEnd?: number | null;
  at?: string;
};

type WordItem = {
  kind: "word";
  word: string;
  context?: string;
  url?: string;
  t?: number | null;
  at?: string;
};

type StorageData = {
  latestCaption?: string;
  latestCaptionMeta?: { url?: string; t?: number | null };
  snips?: Snip[];
  words?: WordItem[];
};

type Tab = "words" | "snips";

const WORD_LEAD_IN = 1.4;
const SENTENCE_LEAD_IN = 2.0;

export default function App() {
  const [caption, setCaption] = useState("(no caption yet)");
  const [snips, setSnips] = useState<Snip[]>([]);
  const [words, setWords] = useState<WordItem[]>([]);
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState<Tab>("words");

  useEffect(() => {
    chrome.storage.local.get(
      ["latestCaption", "snips", "words"],
      (data: StorageData) => {
        if (data.latestCaption) setCaption(data.latestCaption);
        setSnips(data.snips || []);
        setWords(data.words || []);
      },
    );

    const handler = (msg: any) => {
      if (msg?.type === "CAPTION_UPDATE" && msg.text) setCaption(msg.text);

      if (msg?.type === "WORD_SAVED" && msg.item) {
        setWords((prev) => [msg.item, ...prev].slice(0, 500));
        setStatus("Saved word ✅");
        setTimeout(() => setStatus(""), 900);
      }

      if (msg?.type === "SENTENCE_SAVED" && msg.item) {
        const s: Snip = {
          kind: "sentence",
          text: msg.item.text,
          url: msg.item.url,
          t: msg.item.t ?? null,
          tStart: msg.item.tStart ?? null,
          tEnd: msg.item.tEnd ?? null,
          at: msg.item.at,
        };
        setSnips((prev) => [s, ...prev].slice(0, 500));
        setStatus("Saved sentence ✅");
        setTimeout(() => setStatus(""), 900);
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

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
        const v = document.querySelector("video");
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

  return (
    <div style={{ padding: 12, width: 380, fontFamily: "system-ui, Arial" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
        }}
      >
        <h3 style={{ margin: 0 }}>Sniplex</h3>
        <span style={{ fontSize: 12, opacity: 0.7 }}>{status}</span>
      </div>

      <div
        style={{
          marginTop: 10,
          padding: 10,
          border: "1px solid rgba(0,0,0,0.12)",
          borderRadius: 12,
          fontSize: 14,
          lineHeight: 1.4,
          maxHeight: 90,
          overflow: "auto",
        }}
      >
        {caption}
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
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
      </div>

      {/* List header actions */}
      <div
        style={{
          marginTop: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ fontSize: 12, opacity: 0.7 }}>
          {tab === "words" ? "Saved words" : "Saved snips"}
        </div>

        {tab === "words"
          ? words.length > 0 && (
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
            )
          : snips.length > 0 && (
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

      {/* Lists */}
      {tab === "words" ? (
        words.length === 0 ? (
          <div style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>
            (no words yet)
          </div>
        ) : (
          <ul
            style={{
              marginTop: 8,
              marginBottom: 0,
              paddingLeft: 0,
              maxHeight: 240,
              overflow: "auto",
            }}
          >
            {words.slice(0, 40).map((w, i) => (
              <li key={i} style={{ marginBottom: 8, listStyle: "none" }}>
                <button
                  onClick={() => jumpToTime(w.t, WORD_LEAD_IN)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    fontSize: 12,
                    padding: "8px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.12)",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                  title={w.context || "Jump to moment"}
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
        )
      ) : snips.length === 0 ? (
        <div style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>
          (no snips yet)
        </div>
      ) : (
        <ul
          style={{
            marginTop: 8,
            marginBottom: 0,
            paddingLeft: 0,
            maxHeight: 240,
            overflow: "auto",
          }}
        >
          {snips.slice(0, 40).map((s, i) => {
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
                  style={{
                    width: "100%",
                    textAlign: "left",
                    fontSize: 12,
                    padding: "8px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.12)",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                  title="Jump to sentence start"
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
    </div>
  );
}
