import { useEffect, useState } from "react";

type Snip = {
  text: string;
  url?: string;
  // sentence-based timing
  tStart?: number | null;
  tEnd?: number | null;
  // backward compat (your existing snips)
  t?: number | null;
  at?: string;
};

type StorageData = {
  // caption mode
  latestCaption?: string;
  latestCaptionMeta?: { url?: string; t?: number | null; at?: string };

  // sentence mode
  latestSentence?: string;
  latestSentenceMeta?: {
    url?: string;
    tStart?: number | null;
    tEnd?: number | null;
    at?: string;
  };

  snips?: Snip[];
};

export default function App() {
  const [displayText, setDisplayText] = useState("(no subtitles yet)");
  const [snips, setSnips] = useState<Snip[]>([]);
  const [status, setStatus] = useState("");

  // Load latest sentence/caption + saved snips when popup opens
  useEffect(() => {
    chrome.storage.local.get(
      ["latestSentence", "latestCaption", "snips"],
      (data: StorageData) => {
        // Prefer sentence; fallback to caption
        if (data.latestSentence) setDisplayText(data.latestSentence);
        else if (data.latestCaption) setDisplayText(data.latestCaption);

        setSnips(data.snips || []);
      },
    );

    // Live updates while popup is open
    const handler = (msg: any) => {
      if (msg?.type === "SENTENCE_UPDATE" && msg.sentence) {
        setDisplayText(msg.sentence);
        return;
      }

      if (msg?.type === "CAPTION_UPDATE" && msg.text) {
        // Only update with caption if we don't currently have a sentence displayed.
        // Sentence updates will override when punctuation completes a sentence.
        setDisplayText((prev) =>
          prev === "(no subtitles yet)" ? msg.text : prev,
        );
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  const snipCurrent = () => {
    chrome.storage.local.get(
      [
        "latestSentence",
        "latestSentenceMeta",
        "latestCaption",
        "latestCaptionMeta",
        "snips",
      ],
      (data: StorageData) => {
        const sentenceText = (data.latestSentence || "").trim();
        const captionText = (data.latestCaption || "").trim();

        const textToSave = sentenceText || captionText;
        if (!textToSave) {
          setStatus("No text to snip yet.");
          setTimeout(() => setStatus(""), 1200);
          return;
        }

        const existing: Snip[] = data.snips || [];

        let newSnip: Snip;

        if (sentenceText) {
          const meta = data.latestSentenceMeta || {};
          newSnip = {
            text: sentenceText,
            url: meta.url,
            tStart: meta.tStart ?? null,
            tEnd: meta.tEnd ?? null,
            at: new Date().toISOString(),
          };
        } else {
          const meta = data.latestCaptionMeta || {};
          newSnip = {
            text: captionText,
            url: meta.url,
            t: meta.t ?? null,
            at: new Date().toISOString(),
          };
        }

        const updated = [newSnip, ...existing].slice(0, 300);

        chrome.storage.local.set({ snips: updated }, () => {
          setSnips(updated);
          setStatus(
            sentenceText ? "Snipped sentence ✅" : "Snipped caption ✅",
          );
          setTimeout(() => setStatus(""), 1200);
        });
      },
    );
  };

  const clearSnips = () => {
    chrome.storage.local.set({ snips: [] }, () => {
      setSnips([]);
      setStatus("Cleared");
      setTimeout(() => setStatus(""), 900);
    });
  };

  const jumpToSnip = async (snip: Snip) => {
    const jumpTime =
      typeof snip.tStart === "number"
        ? snip.tStart
        : typeof snip.t === "number"
          ? snip.t
          : null;

    if (typeof jumpTime !== "number") {
      setStatus("No timestamp for this snip.");
      setTimeout(() => setStatus(""), 1200);
      return;
    }

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.id) return;

    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [jumpTime],
      func: (t: number) => {
        const v = document.querySelector("video");
        if (!v) return;
        v.currentTime = Math.max(0, t - 0.25);
        if (typeof v.play === "function") v.play();
      },
    });

    setStatus(`Jumped → ${jumpTime.toFixed(1)}s`);
    setTimeout(() => setStatus(""), 1200);
  };

  return (
    <div style={{ padding: 12, width: 360, fontFamily: "system-ui, Arial" }}>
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
          borderRadius: 10,
          fontSize: 14,
          lineHeight: 1.4,
          maxHeight: 110,
          overflow: "auto",
        }}
      >
        {displayText}
      </div>

      <button
        onClick={snipCurrent}
        style={{
          marginTop: 10,
          width: "100%",
          padding: 10,
          borderRadius: 10,
          border: "1px solid rgba(0,0,0,0.15)",
          cursor: "pointer",
          background: "white",
        }}
      >
        Snip (sentence if available)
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
              padding: "6px 10px",
              borderRadius: 10,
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
            paddingLeft: 0,
            maxHeight: 220,
            overflow: "auto",
          }}
        >
          {snips.slice(0, 30).map((s, i) => {
            const timeLabel =
              typeof s.tStart === "number"
                ? `${s.tStart.toFixed(1)}s${typeof s.tEnd === "number" ? ` → ${s.tEnd.toFixed(1)}s` : ""}`
                : typeof s.t === "number"
                  ? `${s.t.toFixed(1)}s`
                  : "";

            return (
              <li key={i} style={{ marginBottom: 8, listStyle: "none" }}>
                <button
                  onClick={() => jumpToSnip(s)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    fontSize: 12,
                    padding: "8px 10px",
                    borderRadius: 10,
                    border: "1px solid rgba(0,0,0,0.12)",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                  title="Jump to this moment"
                >
                  <div style={{ whiteSpace: "normal" }}>{s.text}</div>
                  {timeLabel && (
                    <div style={{ opacity: 0.6, marginTop: 4 }}>
                      {timeLabel}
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
