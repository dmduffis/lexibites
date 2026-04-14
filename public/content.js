// public/content.js
console.log(
  "Sniplex content script loaded (click menu + auto-translate + compact lang header)",
);

const CAPTION_TIMESTAMP_OFFSET = 0.5;
const SEGMENT_HISTORY_MAX = 300;

function hasDirectVisibleText(el) {
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;

  for (const node of el.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    if (normalizeSpaces(node.textContent || "")) return true;
  }

  return false;
}

function getVisibleTextLeaves(container) {
  if (!(container instanceof HTMLElement)) return [];

  const leaves = [];
  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_ELEMENT,
    {
      acceptNode(node) {
        if (!(node instanceof HTMLElement)) {
          return NodeFilter.FILTER_SKIP;
        }
        return hasDirectVisibleText(node)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP;
      },
    },
  );

  let current = walker.nextNode();
  while (current) {
    if (current instanceof HTMLElement) leaves.push(current);
    current = walker.nextNode();
  }

  return leaves;
}

const SITE_ADAPTERS = [
  {
    name: "youtube",
    matches: () => location.hostname.includes("youtube.com"),
    getCaptionContainer: () =>
      document.querySelector(".ytp-caption-window-container"),
    getCaptionSegments: (container) =>
      Array.from(container.querySelectorAll(".ytp-caption-segment")),
    getSegmentTextForAnchor: (anchorEl) =>
      normalizeSpaces(anchorEl.closest(".ytp-caption-segment")?.textContent || ""),
  },
  {
    name: "netflix",
    matches: () => location.hostname.includes("netflix.com"),
    getCaptionContainer: () =>
      document.querySelector(".player-timedtext") ||
      document.querySelector(".player-timed-text-container") ||
      document.querySelector("[data-uia=\"player-timed-text\"]"),
    getCaptionSegments: (container) => {
      const visibleSpans = Array.from(
        container.querySelectorAll(
          ".player-timedtext-text-container span, [data-uia=\"player-timed-text\"] span, [data-uia=\"player-timed-text\"]",
        ),
      ).filter((el) => {
        const text = normalizeSpaces(el.textContent || "");
        const rect = el.getBoundingClientRect();
        return text && rect.width > 0 && rect.height > 0;
      });

      if (visibleSpans.length) return visibleSpans;

      const segments = Array.from(
        container.querySelectorAll(
          ".player-timedtext-text-container, [data-uia=\"player-timed-text\"]",
        ),
      ).filter((el) => normalizeSpaces(el.textContent || ""));

      if (segments.length) return segments;

      const leaves = getVisibleTextLeaves(container).filter((el) =>
        normalizeSpaces(el.textContent || ""),
      );
      if (leaves.length) return leaves;

      const directText = normalizeSpaces(container.textContent || "");
      return directText ? [container] : [];
    },
    getSegmentTextForAnchor: (anchorEl) =>
      normalizeSpaces(
        anchorEl.closest(".sniplex-netflix-line")?.dataset?.sniplexSegmentText ||
        anchorEl.closest(
          ".player-timedtext-text-container, [data-uia=\"player-timed-text\"]",
        )?.textContent || "",
      ),
  },
];

const activeSiteAdapter =
  SITE_ADAPTERS.find((adapter) => adapter.matches()) || null;

console.log(
  "[Sniplex] active site adapter:",
  activeSiteAdapter?.name || "none",
);

let sitePlaybackTimeSeconds = null;
let sitePlaybackTimeAt = 0;
let netflixBridgeReady = false;
let netflixBridgeSubtitle = {
  text: "",
  lines: [],
  t: null,
  tStart: null,
  tEnd: null,
  at: 0,
  audioLanguage: "",
  subtitleLanguage: "",
};
let currentSettings = {
  sourceLang: "auto",
  targetLang: "en",
  netflixOverlayEnabled: false,
};
const NETFLIX_OVERLAY_HOST_ID = "sniplex-netflix-overlay";

function updateSitePlaybackTime(seconds) {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) return;
  sitePlaybackTimeSeconds = seconds;
  sitePlaybackTimeAt = Date.now();
}

function updateNetflixBridgeSubtitle(detail) {
  const text = normalizeSpaces(detail?.text || "");
  const rawLines = Array.isArray(detail?.lines) ? detail.lines : [];
  const lines = rawLines
    .map((line) => normalizeSpaces(line || ""))
    .filter(Boolean);
  const resolvedLines = lines.length
    ? lines
    : text
      ? text.split(/\n+/).map((line) => normalizeSpaces(line)).filter(Boolean)
      : [];

  netflixBridgeSubtitle = {
    text,
    lines: resolvedLines,
    t:
      typeof detail?.t === "number" && !Number.isNaN(detail.t)
        ? detail.t
        : getVideoTimeSeconds(),
    tStart:
      typeof detail?.tStart === "number" && !Number.isNaN(detail.tStart)
        ? detail.tStart
        : null,
    tEnd:
      typeof detail?.tEnd === "number" && !Number.isNaN(detail.tEnd)
        ? detail.tEnd
        : null,
    at: Date.now(),
    audioLanguage: normalizeSpaces(detail?.audioLanguage || "").toLowerCase(),
    subtitleLanguage: normalizeSpaces(detail?.subtitleLanguage || "").toLowerCase(),
  };
}

function getNetflixBridgeSubtitleText() {
  const ageMs = Date.now() - (netflixBridgeSubtitle.at || 0);
  if (!netflixBridgeSubtitle.text || ageMs > 4000) return "";
  return netflixBridgeSubtitle.text;
}

function syncNetflixBridgeSettings() {
  if (activeSiteAdapter?.name !== "netflix") return;
  window.dispatchEvent(
    new CustomEvent("sniplex:netflix-overlay-settings", {
      detail: {
        enabled: !!currentSettings.netflixOverlayEnabled,
      },
    }),
  );
}

function injectNetflixTimeBridge() {
  if (netflixBridgeReady || activeSiteAdapter?.name !== "netflix") return;
  netflixBridgeReady = true;

  window.addEventListener("sniplex:netflix-time", (event) => {
    updateSitePlaybackTime(event.detail?.seconds);
  });
  window.addEventListener("sniplex:netflix-subtitles", (event) => {
    updateNetflixBridgeSubtitle(event.detail);
    if (currentSettings.netflixOverlayEnabled) {
      renderNetflixOverlayFromCurrentState();
    }
  });

  if (!hasChromeRuntime() || typeof chrome.runtime.getURL !== "function") {
    return;
  }

  const bridgeUrl = chrome.runtime.getURL("netflix-time-bridge.js");
  if (document.querySelector(`script[src="${bridgeUrl}"]`)) return;

  const script = document.createElement("script");
  script.dataset.sniplexNetflixBridge = "1";
  script.src = bridgeUrl;
  script.addEventListener("load", () => {
    syncNetflixBridgeSettings();
  });
  (document.documentElement || document.head || document.body).appendChild(script);
  script.remove();
}

function getCaptionContainer() {
  return activeSiteAdapter?.getCaptionContainer() || null;
}

injectNetflixTimeBridge();

function readSettings(data) {
  const s = data?.settings || {};
  currentSettings = {
    sourceLang: (s.sourceLang || "auto").toLowerCase(),
    targetLang: (s.targetLang || "en").toLowerCase(),
    netflixOverlayEnabled: !!s.netflixOverlayEnabled,
  };
  syncNetflixBridgeSettings();
  return currentSettings;
}

storageGet(["settings"], (data) => {
  readSettings(data);
});

if (hasChromeStorage()) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.settings) return;
    readSettings({ settings: changes.settings.newValue });
    if (activeSiteAdapter?.name === "netflix") {
      const container = getCaptionContainer();
      if (container) processCaptions(container);
      else clearNetflixOverlay();
    }
  });
}

function getCaptionSegments(container) {
  return activeSiteAdapter?.getCaptionSegments(container) || [];
}

function getSegmentTextForAnchor(anchorEl) {
  return activeSiteAdapter?.getSegmentTextForAnchor(anchorEl) || "";
}

// -------------------- Extension API guards --------------------
function hasChromeStorage() {
  try {
    return (
      typeof chrome !== "undefined" &&
      !!chrome.storage &&
      !!chrome.storage.local
    );
  } catch {
    return false;
  }
}

function hasChromeRuntime() {
  try {
    return (
      typeof chrome !== "undefined" &&
      !!chrome.runtime &&
      typeof chrome.runtime.sendMessage === "function"
    );
  } catch {
    return false;
  }
}

function storageGet(keys, cb) {
  if (!hasChromeStorage()) {
    console.warn(
      "[Sniplex] chrome.storage.local unavailable (not running as extension content script?)",
    );
    cb({});
    return;
  }
  chrome.storage.local.get(keys, cb);
}

function storageSet(obj, cb) {
  if (!hasChromeStorage()) {
    console.warn(
      "[Sniplex] chrome.storage.local unavailable. Skipping save:",
      obj,
    );
    cb?.();
    return;
  }
  chrome.storage.local.set(obj, () => {
    void chrome.runtime?.lastError;
    cb?.();
  });
}

function safeSendMessage(payload, cb) {
  if (!hasChromeRuntime()) return;
  try {
    chrome.runtime.sendMessage(payload, (resp) => {
      void chrome.runtime.lastError;
      cb?.(resp);
    });
  } catch {}
}

// -------------------- Helpers --------------------
function getVideoTimeSeconds() {
  if (
    typeof sitePlaybackTimeSeconds === "number" &&
    Date.now() - sitePlaybackTimeAt < 3000
  ) {
    return sitePlaybackTimeSeconds;
  }
  const v = document.querySelector("video");
  return v && typeof v.currentTime === "number" ? v.currentTime : null;
}

function normalizeSpaces(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function formatTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${h}:${m}:${s.toString().padStart(2, "0")}`;
}

function stripCaptionMeta(text) {
  return (text || "")
    .replace(/\s*\([^)]*auto[-\s]?generated[^)]*\)/gi, "")
    .replace(/\s*\([^)]*translated[^)]*\)/gi, "")
    .replace(/\s*\([^)]*automatic[^)]*\)/gi, "")
    .replace(/\s*click\s+for\s+settings/gi, "")
    .replace(/\s*\([^)]*\)\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// -------------------- Languages --------------------
const LANGS = [
  { code: "auto", label: "Auto" },
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "fr", label: "FR" },
  { code: "de", label: "DE" },
  { code: "it", label: "IT" },
  { code: "pt", label: "PT" },
  { code: "nl", label: "NL" },
  { code: "pl", label: "PL" },
  { code: "tr", label: "TR" },
  { code: "ru", label: "RU" },
  { code: "uk", label: "UK" },
  { code: "ar", label: "AR" },
  { code: "hi", label: "HI" },
  { code: "ja", label: "JA" },
  { code: "ko", label: "KO" },
  { code: "zh", label: "ZH" },
];

function loadSettings(cb) {
  storageGet(["settings"], (data) => {
    cb(readSettings(data));
  });
}

function saveSettings(partial, cb) {
  storageGet(["settings"], (data) => {
    const current = data.settings || {};
    const next = { ...current, ...partial };
    storageSet({ settings: next }, cb);
  });
}

// -------------------- Styles + UI --------------------
function ensureStyles() {
  if (document.getElementById("sniplex-style")) return;

  const style = document.createElement("style");
  style.id = "sniplex-style";
  style.textContent = `
      .sniplex-word { cursor: pointer; border-radius: 4px; padding: 0 2px; user-select: text; }
      .sniplex-word:hover { background: rgba(255, 255, 0, 0.35); }
  
      .sniplex-menu {
        position: fixed;
        z-index: 999999;
        background: linear-gradient(165deg, rgba(25,32,55,0.92) 0%, rgba(15,20,40,0.94) 50%, rgba(8,12,28,0.96) 100%);
        backdrop-filter: blur(20px) saturate(1.2);
        -webkit-backdrop-filter: blur(20px) saturate(1.2);
        color: white;
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 12px;
        padding: 10px;
        min-width: 280px;
        max-width: 460px;
        font: 12px/1.25 system-ui, Arial;
        box-shadow: 0 12px 30px rgba(0,0,0,0.4);
      }
  
      /* Header layout */
      .sniplex-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 8px;
      }
  
      .sniplex-brand {
        font-size: 10px;
        font-weight: 600;
        margin: 0;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(255,255,255,0.85);
      }
  
      .sniplex-topbar-right {
        display: flex;
        align-items: center;
        gap: 6px;
      }
  
      .sniplex-lang-mini {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
  
      .sniplex-lang-mini select {
        background: rgba(255,255,255,0.06);
        color: white;
        border: 1px solid rgba(255,255,255,0.14);
        border-radius: 9px;
        padding: 4px 6px;
        outline: none;
        font-size: 11px;
        line-height: 1;
        height: 24px;
        min-width: 56px;
      }
  
      .sniplex-lang-mini option { color: black; }
      .sniplex-arrow { opacity: 0.7; user-select: none; font-size: 12px; color: white; }
  
      .sniplex-close {
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.06);
        color: white;
        width: 24px;
        height: 24px;
        border-radius: 9px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        font-size: 14px;
        padding: 0;
        opacity: 0.9;
        flex: 0 0 auto;
      }
      .sniplex-close:hover { background: rgba(255,255,255,0.10); opacity: 1; }
  
      .sniplex-wordtitle {
        font-size: 14px;
        font-weight: 900;
        margin: 0 0 6px 0;
        word-break: break-word;
        color: white;
      }
  
      .sniplex-menu-sub {
        opacity: 0.88;
        margin-bottom: 10px;
        max-height: 90px;
        overflow: hidden;
        text-overflow: ellipsis;
        color: rgba(255,255,255,0.9);
      }
  
      .sniplex-translation {
        margin-top: 8px;
        margin-bottom: 12px;
        padding-top: 8px;
        border-top: 1px solid rgba(255,255,255,0.12);
      }
      .sniplex-translation .label {
        opacity: 0.7;
        font-size: 11px;
        margin-bottom: 4px;
        color: rgba(255,255,255,0.85);
      }
      .sniplex-translation .text {
        white-space: pre-wrap;
        line-height: 1.35;
        color: white;
      }
      .sniplex-word-translation {
        font-size: 12px;
        opacity: 0.9;
        margin-bottom: 6px;
      }
      .sniplex-word-highlight {
        background: rgba(255,220,0,0.45);
        font-weight: 700;
        padding: 0 2px;
        border-radius: 2px;
      }
      .sniplex-netflix-overlay {
        position: fixed;
        inset: 0;
        z-index: 999998;
        pointer-events: none;
      }
      .sniplex-netflix-line {
        position: fixed;
        display: block;
        white-space: pre-wrap;
        pointer-events: none;
      }
      .sniplex-netflix-line--bridge {
        position: relative;
        width: min(78vw, 900px);
        min-height: 1.2em;
        text-align: center;
        font: 600 28px/1.35 system-ui, Arial, sans-serif;
        color: #fff;
        text-shadow: 0 0 2px rgba(0,0,0,0.95), 0 2px 6px rgba(0,0,0,0.95);
      }
      .sniplex-netflix-word {
        pointer-events: auto;
      }
  
      .sniplex-row { display: flex; gap: 8px; flex-wrap: wrap; }
      .sniplex-btn {
        flex: 1;
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.06);
        color: white;
        padding: 8px 10px;
        border-radius: 10px;
        cursor: pointer;
        user-select: none;
        min-width: 118px;
      }
      .sniplex-btn:hover { background: rgba(255,255,255,0.10); }
  
      .sniplex-toast {
        position: fixed;
        left: 50%;
        bottom: 24px;
        transform: translateX(-50%);
        background: rgba(0,0,0,0.85);
        color: white;
        padding: 8px 10px;
        border-radius: 10px;
        font: 12px/1.2 system-ui, Arial;
        z-index: 999999;
        pointer-events: none;
        max-width: 80vw;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: opacity 0.15s ease;
      }
    `;
  document.documentElement.appendChild(style);
}

let toastEl = null;
let toastTimer = null;

function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "sniplex-toast";
    document.documentElement.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.style.opacity = "1";
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toastEl) toastEl.style.opacity = "0";
  }, 1000);
}

let menuEl = null;
let menuResizeObserver = null;
let menuAnchorEl = null;

function closeMenu() {
  if (menuResizeObserver) {
    menuResizeObserver.disconnect();
    menuResizeObserver = null;
  }
  menuAnchorEl = null;
  if (menuEl) {
    menuEl.remove();
    menuEl = null;
  }
}

function positionMenuNearElement(el, menu) {
  const r = el.getBoundingClientRect();
  const padding = 10;

  let top = r.top - menu.offsetHeight - 10;
  if (top < padding) top = r.bottom + 10;

  let left = r.left + r.width / 2 - menu.offsetWidth / 2;
  left = Math.max(
    padding,
    Math.min(left, window.innerWidth - menu.offsetWidth - padding),
  );

  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function getNetflixOverlayHost() {
  let host = document.getElementById(NETFLIX_OVERLAY_HOST_ID);
  if (host) return host;

  host = document.createElement("div");
  host.id = NETFLIX_OVERLAY_HOST_ID;
  host.className = "sniplex-netflix-overlay";
  host.style.display = "none";
  host.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;

    const wordEl = target.closest(".sniplex-word");
    if (!wordEl) return;

    const word = wordEl.dataset.word || wordEl.textContent || "";
    if (!word) return;

    const captionText = getCaptionTextForAnchor(wordEl);
    if (!captionText) return;
    openMenu(wordEl, word, captionText);
  });
  (document.body || document.documentElement).appendChild(host);
  return host;
}

function setNetflixNativeSubtitleVisibility(container, hidden) {
  if (!container) return;

  if (hidden) {
    if (!container.dataset.sniplexPrevOpacity) {
      container.dataset.sniplexPrevOpacity = container.style.opacity || "";
    }
    if (!container.dataset.sniplexPrevVisibility) {
      container.dataset.sniplexPrevVisibility = container.style.visibility || "";
    }
    container.style.opacity = "0";
    container.style.visibility = "hidden";
  } else {
    container.style.opacity = container.dataset.sniplexPrevOpacity || "";
    container.style.visibility = container.dataset.sniplexPrevVisibility || "";
    delete container.dataset.sniplexPrevOpacity;
    delete container.dataset.sniplexPrevVisibility;
  }

  const segs = getCaptionSegments(container);
  segs.forEach((seg) => {
    if (hidden) {
      if (!seg.dataset.sniplexPrevOpacity) {
        seg.dataset.sniplexPrevOpacity = seg.style.opacity || "";
      }
      if (!seg.dataset.sniplexPrevVisibility) {
        seg.dataset.sniplexPrevVisibility = seg.style.visibility || "";
      }
    }
    seg.style.opacity = hidden ? "0" : "";
    seg.style.visibility = hidden ? "hidden" : seg.dataset.sniplexPrevVisibility || "";
    if (!hidden) {
      if ("sniplexPrevOpacity" in seg.dataset) {
        seg.style.opacity = seg.dataset.sniplexPrevOpacity || "";
        delete seg.dataset.sniplexPrevOpacity;
      }
      delete seg.dataset.sniplexPrevVisibility;
    }
  });
}

function clearNetflixOverlay() {
  const host = document.getElementById(NETFLIX_OVERLAY_HOST_ID);
  if (host) {
    host.innerHTML = "";
    host.style.display = "none";
    host.style.alignItems = "";
    host.style.justifyContent = "";
    host.style.flexDirection = "";
    host.style.paddingBottom = "";
    host.style.gap = "";
  }

  if (activeSiteAdapter?.name === "netflix") {
    const container = getCaptionContainer();
    if (container) setNetflixNativeSubtitleVisibility(container, false);
  }
}

function appendWordTokens(line, raw) {
  const tokens = tokenize(raw);
  for (const tok of tokens) {
    if (!isWordToken(tok)) {
      line.appendChild(document.createTextNode(tok));
      continue;
    }

    const span = document.createElement("span");
    span.className = "sniplex-word sniplex-netflix-word";
    span.textContent = tok;
    span.dataset.word = tok;
    line.appendChild(span);
  }
}

function getCurrentCaptionText() {
  const bridgeText = getNetflixBridgeSubtitleText();
  if (bridgeText) return bridgeText;

  const container = getCaptionContainer();
  if (!container) return "";
  return getCaptionText(container);
}

function getCaptionTextForAnchor(anchorEl, container = getCaptionContainer()) {
  if (anchorEl?.closest(".sniplex-netflix-line--bridge")) {
    return getNetflixBridgeSubtitleText() || (container ? getCaptionText(container) : "");
  }

  if (container) return getCaptionText(container);
  return getNetflixBridgeSubtitleText();
}

function renderNetflixBridgeOverlay() {
  const host = getNetflixOverlayHost();
  host.innerHTML = "";

  const cueText = getNetflixBridgeSubtitleText();
  const cueLines = (netflixBridgeSubtitle.lines || []).filter(Boolean);
  const lines = cueLines.length
    ? cueLines
    : cueText
      ? cueText.split(/\n+/).map((line) => normalizeSpaces(line)).filter(Boolean)
      : [];

  if (!lines.length) {
    host.style.display = "none";
    return false;
  }

  const container = getCaptionContainer();
  if (container) setNetflixNativeSubtitleVisibility(container, true);

  host.style.display = "flex";
  host.style.alignItems = "center";
  host.style.justifyContent = "flex-end";
  host.style.flexDirection = "column";
  host.style.paddingBottom = "12vh";
  host.style.gap = "0.15em";

  lines.forEach((rawLine) => {
    const clean = normalizeSpaces(rawLine);
    if (!clean) return;

    const line = document.createElement("div");
    line.className = "sniplex-netflix-line sniplex-netflix-line--bridge";
    line.dataset.sniplexSegmentText = clean;
    appendWordTokens(line, rawLine);
    host.appendChild(line);
  });

  if (!host.childElementCount) {
    host.style.display = "none";
    return false;
  }

  const t =
    typeof netflixBridgeSubtitle.tStart === "number"
      ? netflixBridgeSubtitle.tStart
      : netflixBridgeSubtitle.t;
  if (typeof t === "number") {
    pushCaptionHistory(cueText, t);
    lines.forEach((line) => pushSegmentHistory(line, t));
    storageSet({
      latestCaption: cueText,
      latestCaptionMeta: {
        url: location.href,
        t,
        at: new Date().toISOString(),
      },
    });
  }

  return true;
}

function renderNetflixOverlay(container, segs) {
  const host = getNetflixOverlayHost();
  host.innerHTML = "";

  const segments = segs.filter((seg) => normalizeSpaces(seg.textContent || ""));
  if (!segments.length) {
    host.style.display = "none";
    setNetflixNativeSubtitleVisibility(container, false);
    return;
  }

  setNetflixNativeSubtitleVisibility(container, true);
  host.style.display = "block";

  segments.forEach((seg) => {
    const raw = seg.textContent || "";
    const clean = normalizeSpaces(raw);
    if (!clean) return;

    pushSegmentHistory(raw, getVideoTimeSeconds());

    const rect = seg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const line = document.createElement("div");
    line.className = "sniplex-netflix-line";
    line.dataset.sniplexSegmentText = clean;
    line.style.left = `${rect.left}px`;
    line.style.top = `${rect.top}px`;
    line.style.width = `${rect.width}px`;
    line.style.minHeight = `${rect.height}px`;
    line.style.zIndex = "999999";

    const computed = window.getComputedStyle(seg);
    line.style.color = computed.color;
    line.style.fontFamily = computed.fontFamily;
    line.style.fontSize = computed.fontSize;
    line.style.fontWeight = computed.fontWeight;
    line.style.lineHeight = computed.lineHeight;
    line.style.letterSpacing = computed.letterSpacing;
    line.style.textAlign = computed.textAlign;
    line.style.textShadow = computed.textShadow;
    line.style.direction = computed.direction;
    line.style.unicodeBidi = computed.unicodeBidi;
    line.style.webkitTextStroke = computed.webkitTextStroke;
    line.style.webkitTextFillColor = computed.webkitTextFillColor;
    if (!line.style.color || line.style.color === "transparent") {
      line.style.color = "#fff";
    }
    if (!line.style.textShadow || line.style.textShadow === "none") {
      line.style.textShadow =
        "0 0 2px rgba(0,0,0,0.9), 0 1px 3px rgba(0,0,0,0.9)";
    }
    appendWordTokens(line, raw);

    host.appendChild(line);
  });

  if (!host.childElementCount) {
    host.style.display = "none";
    setNetflixNativeSubtitleVisibility(container, false);
  }
}

function renderNetflixOverlayFromCurrentState(container = getCaptionContainer()) {
  if (!currentSettings.netflixOverlayEnabled || activeSiteAdapter?.name !== "netflix") {
    clearNetflixOverlay();
    return;
  }

  if (renderNetflixBridgeOverlay()) return;

  if (container) {
    renderNetflixOverlay(container, getCaptionSegments(container));
    return;
  }

  clearNetflixOverlay();
}

// -------------------- Caption wrapping --------------------
function tokenize(text) {
  const tokens = [];
  const re = /(\s+|[^\s]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) tokens.push(m[0]);
  return tokens;
}

function isWordToken(tok) {
  return /[\p{L}\p{N}]/u.test(tok) && !/^\s+$/u.test(tok);
}

function wrapSegmentWords(seg) {
  const raw = seg.textContent || "";
  if (seg.dataset.sniplexLastText === raw) return;
  seg.dataset.sniplexLastText = raw;
  pushSegmentHistory(raw, getVideoTimeSeconds());

  const tokens = tokenize(raw);
  seg.textContent = "";
  const frag = document.createDocumentFragment();

  for (const tok of tokens) {
    if (!isWordToken(tok)) {
      frag.appendChild(document.createTextNode(tok));
      continue;
    }
    const span = document.createElement("span");
    span.className = "sniplex-word";
    span.textContent = tok;
    span.dataset.word = tok;
    frag.appendChild(span);
  }

  seg.appendChild(frag);
}

function getCaptionText(container) {
  const segs = getCaptionSegments(container);
  let raw = "";
  if (segs.length)
    raw = normalizeSpaces(
      segs.map((s) => s.textContent || "").join(" "),
    );
  else raw = normalizeSpaces(container.textContent || "");
  return stripCaptionMeta(raw);
}

// -------------------- Sentence extraction --------------------
function splitIntoSentences(text) {
  const cleaned = normalizeSpaces(text);
  if (!cleaned) return [];
  const parts = cleaned
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length ? parts : [cleaned];
}

function sentenceForWord(captionText, word) {
  const sentences = splitIntoSentences(captionText);
  if (sentences.length <= 1) return sentences[0] || captionText;

  const w = normalizeSpaces(word);
  const boundaryRe = new RegExp(
    `(^|[^\\p{L}\\p{N}])${escapeRegExp(w)}([^\\p{L}\\p{N}]|$)`,
    "iu",
  );

  for (const s of sentences) if (boundaryRe.test(s)) return s;

  const wl = w.toLowerCase();
  for (const s of sentences) if (s.toLowerCase().includes(wl)) return s;

  return sentences[0] || captionText;
}

// -------------------- Caption history --------------------
const HISTORY_MAX = 160;
const HISTORY_WINDOW = 18;

let captionHistory = [];
let segmentHistory = [];
let lastCaptionHistory = null;
let lastSegmentHistory = null;

function shouldSkipDuplicateHistory(lastEntry, text, t) {
  return !!(
    lastEntry &&
    lastEntry.text === text &&
    typeof lastEntry.t === "number" &&
    Math.abs(lastEntry.t - t) < 0.15
  );
}

function pushCaptionHistory(text, t) {
  const clean = normalizeSpaces(text);
  if (!clean) return;
  if (typeof t !== "number") return;
  if (shouldSkipDuplicateHistory(lastCaptionHistory, clean, t)) return;

  lastCaptionHistory = { t, text: clean };
  captionHistory.push({ t, text: clean, at: new Date().toISOString() });

  if (captionHistory.length > HISTORY_MAX) {
    captionHistory = captionHistory.slice(captionHistory.length - HISTORY_MAX);
  }
}

function pushSegmentHistory(text, t) {
  const clean = normalizeSpaces(text);
  if (!clean) return;
  if (typeof t !== "number") return;
  if (shouldSkipDuplicateHistory(lastSegmentHistory, clean, t)) return;

  lastSegmentHistory = { t, text: clean };
  segmentHistory.push({ t, text: clean, at: new Date().toISOString() });

  if (segmentHistory.length > SEGMENT_HISTORY_MAX) {
    segmentHistory = segmentHistory.slice(
      segmentHistory.length - SEGMENT_HISTORY_MAX,
    );
  }
}

function estimateSentenceStart(sentence, nowT) {
  if (typeof nowT !== "number") return null;

  const s = normalizeSpaces(sentence);
  if (!s) return null;

  const words = s
    .split(/\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const anchor = words.slice(0, 4).join(" ").toLowerCase();
  if (!anchor) return null;

  const lowerSentence = s.toLowerCase();
  const minT = nowT - HISTORY_WINDOW;
  const maxT = nowT + 1.0;

  const candidates = captionHistory.filter(
    (h) => typeof h.t === "number" && h.t >= minT && h.t <= maxT,
  );

  let best = null;
  for (const h of candidates) {
    const ht = (h.text || "").toLowerCase();
    if (!ht) continue;

    if (ht.includes(lowerSentence) || ht.includes(anchor)) {
      if (best === null || h.t < best) best = h.t;
    }
  }
  return best;
}

function findCaptionTimeFromHistory(searchText) {
  const s = normalizeSpaces(searchText || "").toLowerCase();
  if (!s) return null;
  for (let i = captionHistory.length - 1; i >= 0; i--) {
    const h = captionHistory[i];
    const ht = (h.text || "").toLowerCase();
    if (typeof h.t === "number" && (ht.includes(s) || s.includes(ht))) {
      return h.t;
    }
  }
  return null;
}

function findSegmentTimeFromHistory(searchText) {
  const s = normalizeSpaces(searchText || "").toLowerCase();
  if (!s) return null;

  for (let i = segmentHistory.length - 1; i >= 0; i--) {
    const h = segmentHistory[i];
    if ((h.text || "").toLowerCase() === s) return h.t;
  }

  for (let i = segmentHistory.length - 1; i >= 0; i--) {
    const h = segmentHistory[i];
    const ht = (h.text || "").toLowerCase();
    if (ht.includes(s) || s.includes(ht)) return h.t;
  }

  return null;
}

// -------------------- Translation --------------------
function requestTranslation(text, cb) {
  const clean = normalizeSpaces(text);
  if (!clean) return cb?.({ ok: false, error: "No text" });

  safeSendMessage({ type: "TRANSLATE_REQUEST", text: clean }, (resp) =>
    cb?.(resp),
  );
}

function requestContextWordTranslation(word, sentence, cb) {
  const cleanWord = normalizeSpaces(word);
  const cleanSentence = normalizeSpaces(sentence);
  if (!cleanWord || !cleanSentence) {
    return cb?.({ ok: false, error: "Need word and sentence context." });
  }

  safeSendMessage(
    {
      type: "CONTEXT_WORD_TRANSLATE_REQUEST",
      word: cleanWord,
      sentence: cleanSentence,
    },
    (resp) => cb?.(resp),
  );
}

// -------------------- Storage actions --------------------
function saveWord(word, captionText, translation, t) {
  const ts = typeof t === "number" ? t : getVideoTimeSeconds();
  const payload = {
    kind: "word",
    word: normalizeSpaces(word),
    context: captionText,
    translation: translation || "",
    url: location.href,
    t: ts,
    at: new Date().toISOString(),
  };

  storageGet(["words"], (data) => {
    const words = data.words || [];
    words.unshift(payload);
    storageSet({ words: words.slice(0, 500) });
  });

  toast(`Saved word: ${payload.word}`);
  safeSendMessage({ type: "WORD_SAVED", item: payload });
}

function saveSentenceTimed(sentenceText, tStart, tEnd, translation) {
  const payload = {
    kind: "sentence",
    text: normalizeSpaces(sentenceText),
    translation: translation || "",
    url: location.href,
    t: typeof tEnd === "number" ? tEnd : getVideoTimeSeconds(),
    tStart: typeof tStart === "number" ? tStart : null,
    tEnd: typeof tEnd === "number" ? tEnd : null,
    at: new Date().toISOString(),
  };

  storageGet(["snips"], (data) => {
    const snips = data.snips || [];
    snips.unshift(payload);
    storageSet({ snips: snips.slice(0, 500) });
  });

  toast("Saved sentence ✅");
  safeSendMessage({ type: "SENTENCE_SAVED", item: payload });
}

// -------------------- Click menu (compact header dropdowns) --------------------
function openMenu(anchorEl, word, captionText) {
  ensureStyles();
  closeMenu();

  const segmentText = getSegmentTextForAnchor(anchorEl);
  const sentence = sentenceForWord(captionText, word);
  const cleanSentence = normalizeSpaces(sentence);
  const cleanCaption = normalizeSpaces(captionText);
  const bridgeMatchesCaption =
    activeSiteAdapter?.name === "netflix" &&
    !!getNetflixBridgeSubtitleText() &&
    (!cleanCaption || getNetflixBridgeSubtitleText() === cleanCaption);

  const rawTime =
    (bridgeMatchesCaption
      ? netflixBridgeSubtitle.tStart ?? netflixBridgeSubtitle.t
      : null) ??
    findSegmentTimeFromHistory(segmentText) ??
    findCaptionTimeFromHistory(cleanSentence) ??
    findCaptionTimeFromHistory(cleanCaption) ??
    findCaptionTimeFromHistory(word) ??
    getVideoTimeSeconds();
  const captionTime =
    typeof rawTime === "number"
      ? Math.max(0, rawTime - CAPTION_TIMESTAMP_OFFSET)
      : null;
  const nowT = typeof captionTime === "number" ? captionTime : getVideoTimeSeconds();
  const tEnd = typeof nowT === "number" ? nowT : null;
  const tStart = estimateSentenceStart(sentence, nowT);

  const timingHint =
    typeof tStart === "number" && typeof tEnd === "number"
      ? `${formatTime(tStart)} – ${formatTime(tEnd)}`
      : "";

  loadSettings((settings) => {
    let { sourceLang, targetLang } = settings;

    const langOptionsSrc = LANGS.map(
      (l) => `<option value="${l.code}">${l.label}</option>`,
    ).join("");
    const langOptionsTgt = LANGS.filter((l) => l.code !== "auto")
      .map((l) => `<option value="${l.code}">${l.label}</option>`)
      .join("");

    const menu = document.createElement("div");
    menu.className = "sniplex-menu";
    menu.innerHTML = `
        <div class="sniplex-topbar">
          <div class="sniplex-brand">Sniplex</div>
          <div class="sniplex-topbar-right">
            <div class="sniplex-lang-mini">
              <select id="sniplex-src" title="Subtitle language">${langOptionsSrc}</select>
              <div class="sniplex-arrow">→</div>
              <select id="sniplex-tgt" title="Translate to">${langOptionsTgt}</select>
            </div>
            <button class="sniplex-close" data-action="close" aria-label="Close">×</button>
          </div>
        </div>
  
        <div class="sniplex-wordtitle">${escapeHtml(word)}</div>
  
        <div class="sniplex-menu-sub">
          ${escapeHtml(sentence)}
          ${timingHint ? `<div style="margin-top:6px; opacity:.7">${escapeHtml(timingHint)}</div>` : ""}
        </div>
  
        <div class="sniplex-translation" style="display:block;">
          <div class="sniplex-word-translation" id="sniplex-word-translation"></div>
          <div class="label">Translation</div>
          <div class="text" id="sniplex-translation-text"></div>
        </div>
  
        <div class="sniplex-row">
          <button class="sniplex-btn" data-action="save-word">Save word</button>
          <button class="sniplex-btn" data-action="save-sentence">Save sentence</button>
        </div>
      `;

    document.documentElement.appendChild(menu);
    menuEl = menu;
    menuAnchorEl = anchorEl;
    positionMenuNearElement(anchorEl, menu);

    const video = document.querySelector("video");
    if (video instanceof HTMLVideoElement && !video.paused) {
      video.pause();
    }
    if (menuResizeObserver) menuResizeObserver.disconnect();
    menuResizeObserver = new ResizeObserver(() => {
      if (menuEl && menuAnchorEl?.isConnected) {
        positionMenuNearElement(menuAnchorEl, menuEl);
      }
    });
    menuResizeObserver.observe(menu);
    if (video) menuResizeObserver.observe(video);

    const srcSel = menu.querySelector("#sniplex-src");
    const tgtSel = menu.querySelector("#sniplex-tgt");
    const translationTextEl = menu.querySelector("#sniplex-translation-text");
    const wordTranslationEl = menu.querySelector("#sniplex-word-translation");

    if (srcSel) srcSel.value = sourceLang;
    if (tgtSel) tgtSel.value = targetLang;

    let latestTranslation = "";
    let latestWordTranslation = "";
    let translatingFor = cleanSentence;

    function setTranslation(text, wordTranslated) {
      latestTranslation = text || "";
      if (!translationTextEl) return;
      const toShow = text || "(empty)";
      if (wordTranslated && text) {
        try {
          const escaped = escapeHtml(text);
          const wordEscaped = escapeHtml(wordTranslated).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const re = new RegExp("(" + wordEscaped + ")", "gi");
          const highlighted = escaped.replace(re, "<span class=\"sniplex-word-highlight\">$1</span>");
          if (highlighted !== escaped) translationTextEl.innerHTML = highlighted;
          else translationTextEl.textContent = toShow;
        } catch {
          translationTextEl.textContent = toShow;
        }
      } else {
        translationTextEl.textContent = toShow;
      }
    }

    function setWordLine(wordTranslated) {
      latestWordTranslation = wordTranslated || "";
      if (wordTranslationEl) {
        wordTranslationEl.textContent = wordTranslated
          ? `${escapeHtml(word)} → ${escapeHtml(wordTranslated)}`
          : "";
      }
    }

    function doTranslate(text) {
      const clean = normalizeSpaces(text);
      translatingFor = clean;
      setWordLine("");
      setTranslation("Translating…", null);
      if (!clean) {
        setTranslation("No text to translate.", null);
        return;
      }
      requestContextWordTranslation(normalizeSpaces(word), clean, (wordResp) => {
        if (wordResp?.ok && wordResp.translated) {
          setWordLine(wordResp.translated);
        } else {
          requestTranslation(normalizeSpaces(word), (fallbackResp) => {
            if (fallbackResp?.ok && fallbackResp.translated) {
              setWordLine(fallbackResp.translated);
            }
          });
        }

        requestTranslation(clean, (resp) => {
          if (!resp?.ok) {
            setTranslation(resp?.error || "Translation failed.", null);
            return;
          }
          setTranslation(
            stripCaptionMeta(resp.translated) || "(empty)",
            latestWordTranslation,
          );
        });
      });
    }

    doTranslate(cleanSentence);

    function onLangChange() {
      sourceLang = srcSel ? srcSel.value : sourceLang;
      targetLang = tgtSel ? tgtSel.value : targetLang;

      saveSettings({ sourceLang, targetLang }, () => {
        doTranslate(cleanSentence);
      });
    }

    if (srcSel) srcSel.addEventListener("change", onLangChange);
    if (tgtSel) tgtSel.addEventListener("change", onLangChange);

    menu.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("button");
      if (!btn) return;

      const action = btn.getAttribute("data-action");

      if (action === "close") {
        closeMenu();
        return;
      }

      if (action === "save-word") {
        saveWord(
          word,
          cleanCaption,
          latestWordTranslation || latestTranslation,
          tEnd,
        );
        closeMenu();
        return;
      }

      if (action === "save-sentence") {
        if (cleanSentence !== translatingFor) {
          setTranslation("Translating…", null);
          requestTranslation(cleanSentence, (resp) => {
            const tr = resp?.ok ? resp.translated : "";
            saveSentenceTimed(cleanSentence, tStart, tEnd, tr);
            closeMenu();
          });
        } else {
          saveSentenceTimed(cleanSentence, tStart, tEnd, latestTranslation);
          closeMenu();
        }
        return;
      }
    });
  });
}

// Close menu when clicking elsewhere or pressing Escape
document.addEventListener("click", (e) => {
  if (!menuEl) return;
  const t = e.target;
  if (!(t instanceof HTMLElement)) return;

  if (t.closest(".sniplex-menu")) return;
  if (t.classList.contains("sniplex-word")) return;
  closeMenu();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
});

// -------------------- Observe captions --------------------
function processCaptions(container) {
  ensureStyles();

  const segs = getCaptionSegments(container);
  if (activeSiteAdapter?.name === "netflix" && currentSettings.netflixOverlayEnabled) {
    renderNetflixOverlayFromCurrentState(container);
  } else {
    if (activeSiteAdapter?.name === "netflix") clearNetflixOverlay();
    segs.forEach(wrapSegmentWords);
  }

  const latest =
    activeSiteAdapter?.name === "netflix" && currentSettings.netflixOverlayEnabled
      ? getCurrentCaptionText()
      : getCaptionText(container);
  const t = getVideoTimeSeconds();

  if (latest && typeof t === "number") {
    pushCaptionHistory(latest, t);
    storageSet({
      latestCaption: latest,
      latestCaptionMeta: {
        url: location.href,
        t,
        at: new Date().toISOString(),
      },
    });
  }
}

function start() {
  const container = getCaptionContainer();
  if (!container) {
    if (activeSiteAdapter?.name === "netflix" && currentSettings.netflixOverlayEnabled) {
      ensureStyles();
      renderNetflixOverlayFromCurrentState();
    }
    return false;
  }

  processCaptions(container);

  if (container.dataset.sniplexClick !== "1") {
    container.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;

      const wordEl = target.closest(".sniplex-word");
      if (!wordEl) return;

      const word = wordEl.dataset.word || wordEl.textContent || "";
      if (!word) return;

      const captionText = getCaptionTextForAnchor(wordEl, container);
      openMenu(wordEl, word, captionText);
    });

    container.dataset.sniplexClick = "1";
  }

  const obs = new MutationObserver(() => processCaptions(container));
  obs.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
  });

  console.log("[Sniplex] Interactive captions ready ✅");
  return true;
}

// Site retry loop
let tries = 0;
const timer = setInterval(() => {
  tries += 1;
  if (start() || tries > 60) clearInterval(timer);
}, 500);
