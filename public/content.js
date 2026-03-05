// public/content.js
console.log("Sniplex content script loaded");

// YouTube caption DOM varies; try multiple selectors.
const SELECTORS = [
  ".ytp-caption-segment", // common
  ".captions-text .caption-visual-line", // variant
  ".ytp-caption-window-container span", // fallback
  ".ytp-caption-window-container", // last resort container
];

function getVideoTimeSeconds() {
  const v = document.querySelector("video");
  return v && typeof v.currentTime === "number" ? v.currentTime : null;
}

function findCaptionText() {
  for (const sel of SELECTORS) {
    const nodes = document.querySelectorAll(sel);
    if (!nodes || nodes.length === 0) continue;

    const text = Array.from(nodes)
      .map((n) => (n.textContent || "").trim())
      .filter(Boolean)
      .join(" ");

    if (text) return { text, selector: sel, count: nodes.length };
  }

  return { text: "", selector: null, count: 0 };
}

function safeSendMessage(payload) {
  try {
    chrome.runtime.sendMessage(payload, () => {
      // Prevent noisy error when popup/background isn't listening
      void chrome.runtime.lastError;
    });
  } catch (e) {
    // Ignore if runtime messaging isn't available for some reason
  }
}

let lastCaption = "";
let lastProbeAt = 0;

setInterval(() => {
  const { text, selector, count } = findCaptionText();

  // Debug probe every ~5 seconds
  const now = Date.now();
  if (now - lastProbeAt > 5000) {
    lastProbeAt = now;
    console.log("[Sniplex] probe:", {
      selector,
      count,
      sample: text ? text.slice(0, 100) : "(empty)",
    });
  }

  // Only act on changes
  if (text && text !== lastCaption) {
    lastCaption = text;

    const meta = {
      url: location.href,
      t: getVideoTimeSeconds(),
      selector,
      count,
      at: new Date().toISOString(),
    };

    console.log("[Sniplex] Caption:", text, meta);

    // Persist latest caption so popup can read it even when closed
    chrome.storage.local.set({
      latestCaption: text,
      latestCaptionMeta: meta,
    });

    // Push live update (works when popup is open)
    safeSendMessage({
      type: "CAPTION_UPDATE",
      text,
      meta,
    });
  }
}, 250);
