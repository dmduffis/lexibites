import { useEffect, useState } from "react";

type Snip = {
  text: string;
  url?: string;
  t?: number | null;
  at?: string;
};

type StorageData = {
  latestCaption?: string;
  latestCaptionMeta?: { url?: string; t?: number };
  snips?: Snip[];
};

export default function App() {
  const [caption, setCaption] = useState("(no caption yet)");
  const [snips, setSnips] = useState<Snip[]>([]);
  const [status, setStatus] = useState<string>("");

  // Load latest caption + saved snips when popup opens
  useEffect(() => {
    chrome.storage.local.get(
      ["latestCaption", "snips"],
      (data: StorageData) => {
        if (data.latestCaption) setCaption(data.latestCaption);
        setSnips(data.snips || []);
      },
    );

    // Live updates while popup is open
    const handler = (msg: any) => {
      if (msg?.type === "CAPTION_UPDATE" && msg.text) {
        setCaption(msg.text);
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  const snipCurrentCaption = () => {
    chrome.storage.local.get(
      ["latestCaption", "latestCaptionMeta", "snips"],
      (data: StorageData) => {
        const text = (data.latestCaption || "").trim();
        if (!text) {
          setStatus("No caption to snip yet.");
          return;
        }

        const meta = data.latestCaptionMeta || {};
        const existing: Snip[] = data.snips || [];

        const newSnip: Snip = {
          text,
          url: meta.url,
          t: meta.t ?? null,
          at: new Date().toISOString(),
        };

        const updated = [newSnip, ...existing].slice(0, 200); // keep it sane

        chrome.storage.local.set({ snips: updated }, () => {
          setSnips(updated);
          setStatus("Snipped ✅");
          setTimeout(() => setStatus(""), 1200);
        });
      },
    );
  };

  const clearSnips = () => {
    chrome.storage.local.set({ snips: [] }, () => setSnips([]));
  };

  return (
    <div style={{ padding: 12, width: 340, fontFamily: "system-ui, Arial" }}>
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
          borderRadius: 8,
          fontSize: 14,
          lineHeight: 1.4,
          maxHeight: 110,
          overflow: "auto",
        }}
      >
        {caption}
      </div>

      <button
        onClick={snipCurrentCaption}
        style={{
          marginTop: 10,
          width: "100%",
          padding: 10,
          borderRadius: 8,
          border: "1px solid rgba(0,0,0,0.15)",
          cursor: "pointer",
        }}
      >
        Snip caption
      </button>

      <div
        style={{
          marginTop: 12,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ fontSize: 12, opacity: 0.7 }}>
          Saved snips ({snips.length})
        </div>
        {snips.length > 0 && (
          <button
            onClick={clearSnips}
            style={{
              fontSize: 12,
              padding: "6px 8px",
              borderRadius: 8,
              border: "1px solid rgba(0,0,0,0.15)",
              cursor: "pointer",
              background: "transparent",
            }}
          >
            Clear
          </button>
        )}
      </div>

      {snips.length === 0 ? (
        <div style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>
          (no snips yet)
        </div>
      ) : (
        <ul
          style={{
            marginTop: 8,
            marginBottom: 0,
            paddingLeft: 18,
            maxHeight: 170,
            overflow: "auto",
          }}
        >
          {snips.slice(0, 20).map((s, i) => (
            <li key={i} style={{ fontSize: 12, marginBottom: 8 }}>
              {s.text}
              {typeof s.t === "number" && (
                <span style={{ opacity: 0.6 }}> · {s.t.toFixed(1)}s</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
