// public/content.js
console.log("[LexiBites] content script loaded");

/** Applied when resolving cue time; extra nudge so replay lands closer to the spoken line */
const CAPTION_TIMESTAMP_OFFSET = 0.5;
const BITE_TIMESTAMP_EXTRA_OFFSET = 0.25;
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
      const lineContainers = Array.from(
        container.querySelectorAll(
          ".player-timedtext-text-container, [data-uia=\"player-timed-text\"]",
        ),
      ).filter((el) => {
        const text = normalizeSpaces(el.textContent || "");
        const rect = el.getBoundingClientRect();
        return text && rect.width > 0 && rect.height > 0;
      });

      const segments = lineContainers.filter(
        (el, _index, all) =>
          !all.some((other) => other !== el && el.contains(other)),
      );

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
  "[LexiBites] site:",
  activeSiteAdapter?.name || "none",
);

let sitePlaybackTimeSeconds = null;
let sitePlaybackTimeAt = 0;
let netflixBridgeReady = false;
let currentSettings = {
  sourceLang: "auto",
  targetLang: "en",
  netflixOverlayEnabled: false,
};
const NETFLIX_OVERLAY_HOST_ID = "lexibites-netflix-overlay";

function updateSitePlaybackTime(seconds) {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) return;
  sitePlaybackTimeSeconds = seconds;
  sitePlaybackTimeAt = Date.now();
}

function injectNetflixTimeBridge() {
  if (netflixBridgeReady || activeSiteAdapter?.name !== "netflix") return;
  netflixBridgeReady = true;

  window.addEventListener("sniplex:netflix-time", (event) => {
    updateSitePlaybackTime(event.detail?.seconds);
  });

  if (!hasChromeRuntime() || typeof chrome.runtime.getURL !== "function") {
    return;
  }

  const bridgeUrl = chrome.runtime.getURL("netflix-time-bridge.js");
  if (document.querySelector(`script[src="${bridgeUrl}"]`)) return;

  const script = document.createElement("script");
  script.dataset.sniplexNetflixBridge = "1";
  script.src = bridgeUrl;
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
  return currentSettings;
}

storageGet(["settings"], (data) => {
  readSettings(data);
  if (activeSiteAdapter?.name === "netflix") {
    const container = getCaptionContainer();
    if (container) processCaptions(container);
    else clearNetflixOverlay();
  }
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
      "[LexiBites] chrome.storage.local unavailable (not running as extension content script?)",
    );
    cb({});
    return;
  }
  chrome.storage.local.get(keys, cb);
}

function storageSet(obj, cb) {
  if (!hasChromeStorage()) {
    console.warn(
      "[LexiBites] chrome.storage.local unavailable. Skipping save:",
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
function ensureLexiBitesFonts() {
  if (document.getElementById("lexibites-fonts")) return;
  const link = document.createElement("link");
  link.id = "lexibites-fonts";
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@400;500;600;700&display=swap";
  (document.head || document.documentElement).appendChild(link);
}

function ensureStyles() {
  ensureLexiBitesFonts();
  if (document.getElementById("sniplex-style")) return;

  const style = document.createElement("style");
  style.id = "sniplex-style";
  style.textContent = `
      .sniplex-word {
        cursor: pointer;
        border-radius: 4px;
        padding: 0 2px;
        user-select: text;
        transition: background 0.1s ease;
      }
      .sniplex-word:hover {
        background: #fed7aa;
      }
  
      .sniplex-menu {
        position: fixed;
        z-index: 999999;
        font-family: 'Inter', ui-sans-serif, system-ui, sans-serif;
        background: rgba(255, 255, 255, 0.78);
        color: #111111;
        border: 1px solid rgba(229, 231, 235, 0.85);
        border-radius: 12px;
        padding: 12px;
        min-width: 220px;
        max-width: min(340px, calc(100vw - 24px));
        font-size: 13px;
        line-height: 20px;
        box-shadow: 0 4px 24px rgba(17, 17, 17, 0.08);
        backdrop-filter: blur(14px) saturate(1.15);
        -webkit-backdrop-filter: blur(14px) saturate(1.15);
      }
  
      .sniplex-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
  
      .sniplex-brand {
        font-family: 'DM Serif Display', Georgia, serif;
        font-size: 17px;
        font-weight: 400;
        margin: 0;
        letter-spacing: -0.02em;
        color: #111111;
      }
  
      .sniplex-topbar-right {
        display: flex;
        align-items: center;
        gap: 6px;
      }
  
      .sniplex-close {
        border: 1px solid #e5e7eb;
        background: #fafaf9;
        color: #6b7280;
        width: 28px;
        height: 28px;
        border-radius: 999px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        font-size: 16px;
        padding: 0;
        flex: 0 0 auto;
        transition: background 0.1s ease, border-color 0.1s ease;
      }
      .sniplex-close:hover {
        background: #ffffff;
        border-color: #d1d5db;
        color: #111111;
      }
  
      .sniplex-wordtitle {
        font-size: 15px;
        font-weight: 600;
        margin: 0 0 6px 0;
        word-break: break-word;
        color: #111111;
      }
  
      .sniplex-menu-sub {
        margin-bottom: 8px;
        max-height: 72px;
        overflow: hidden;
        text-overflow: ellipsis;
        color: #374151;
        font-size: 13px;
        line-height: 20px;
      }
  
      .sniplex-translation {
        margin-top: 8px;
        margin-bottom: 10px;
        padding-top: 8px;
        border-top: 1px solid #e5e7eb;
      }
      .sniplex-translation .label {
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        margin-bottom: 4px;
        color: #6b7280;
      }
      .sniplex-translation .text {
        white-space: pre-wrap;
        line-height: 1.45;
        color: #374151;
        font-size: 13px;
      }
      .sniplex-word-translation {
        font-size: 12px;
        line-height: 18px;
        color: #6b7280;
        margin-bottom: 6px;
      }
      .sniplex-word-highlight {
        background: #fef3c7;
        font-weight: 600;
        padding: 0 2px;
        border-radius: 3px;
      }
      .sniplex-netflix-overlay {
        position: fixed;
        inset: 0;
        z-index: 999998;
        pointer-events: none;
      }
      html.sniplex-hide-netflix-native .player-timedtext,
      html.sniplex-hide-netflix-native .player-timed-text-container,
      html.sniplex-hide-netflix-native [data-uia="player-timed-text"] {
        opacity: 0 !important;
        visibility: hidden !important;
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
      .sniplex-row-single { flex-wrap: nowrap; }
      .sniplex-row-single .sniplex-btn { flex: 1; min-width: 0; }
      .sniplex-btn {
        flex: 1;
        font-family: 'Inter', ui-sans-serif, system-ui, sans-serif;
        font-size: 13px;
        font-weight: 600;
        border: none;
        background: #f97316;
        color: #ffffff;
        padding: 9px 14px;
        border-radius: 999px;
        cursor: pointer;
        user-select: none;
        min-width: 0;
        transition: background 0.1s ease;
      }
      .sniplex-btn:hover {
        background: #ea580c;
      }
      .sniplex-btn:active {
        background: #c2410c;
      }
  
      .sniplex-toast {
        position: fixed;
        left: 50%;
        bottom: 24px;
        transform: translateX(-50%);
        background: #ffffff;
        color: #374151;
        border: 1px solid #e5e7eb;
        padding: 10px 14px;
        border-radius: 999px;
        font: 500 12px/18px 'Inter', ui-sans-serif, system-ui, sans-serif;
        z-index: 999999;
        pointer-events: none;
        max-width: min(90vw, 360px);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-shadow: 0 4px 20px rgba(17, 17, 17, 0.08);
        transition: opacity 0.12s ease;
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
let activeCaptionContainer = null;
let captionObserver = null;
let startScheduled = false;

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

function disconnectCaptionObserver() {
  if (captionObserver) {
    captionObserver.disconnect();
    captionObserver = null;
  }
  activeCaptionContainer = null;
}

function scheduleStart() {
  if (startScheduled) return;
  startScheduled = true;
  requestAnimationFrame(() => {
    startScheduled = false;
    start();
  });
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

    const container = getCaptionContainer();
    if (!container) return;

    const captionText = getCaptionText(container);
    if (!captionText) return;
    openMenu(wordEl, word, captionText);
  });
  (document.body || document.documentElement).appendChild(host);
  return host;
}

function setNetflixNativeSubtitleVisibility(container, hidden) {
  ensureStyles();
  document.documentElement.classList.toggle("sniplex-hide-netflix-native", !!hidden);
  if (!container) return;
  container.dataset.sniplexNativeHidden = hidden ? "1" : "0";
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

function renderNetflixOverlay(container, segs) {
  const host = getNetflixOverlayHost();
  host.innerHTML = "";
  const verticalOffset = Math.max(16, Math.round(window.innerHeight * 0.025));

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
    line.style.top = `${Math.max(8, rect.top - verticalOffset)}px`;
    line.style.width = `${rect.width}px`;
    line.style.minHeight = `${rect.height}px`;
    line.style.zIndex = "999999";

    const computed = window.getComputedStyle(seg);
    const parsedFontSize = Number.parseFloat(computed.fontSize);
    const parsedLineHeight = Number.parseFloat(computed.lineHeight);
    const resolvedFontSize =
      Number.isFinite(parsedFontSize) && parsedFontSize > 0
        ? Math.max(25, parsedFontSize * 1.24)
        : null;
    const scaledFontSize =
      resolvedFontSize !== null
        ? `${resolvedFontSize}px`
        : computed.fontSize;
    const scaledLineHeight =
      resolvedFontSize !== null
        ? `${
            Math.max(
              resolvedFontSize * 1.32,
              Number.isFinite(parsedLineHeight) && parsedLineHeight > 0
                ? parsedLineHeight * 1.16
                : 0,
            )
          }px`
        : computed.lineHeight;

    line.style.color = computed.color;
    line.style.fontFamily = computed.fontFamily;
    line.style.fontSize = scaledFontSize;
    line.style.fontWeight = computed.fontWeight;
    line.style.lineHeight = scaledLineHeight;
    line.style.letterSpacing = computed.letterSpacing;
    line.style.textAlign = computed.textAlign;
    line.style.textShadow = computed.textShadow;
    line.style.paddingTop = "0.04em";
    line.style.paddingBottom = "0.04em";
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
function newBiteId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function saveBite({
  focusWord,
  sentenceContext,
  wordTranslation,
  contextTranslation,
  timestamp,
  sourceUrl,
  sourceTitle,
}) {
  const ctx = contextTranslation
    ? normalizeSpaces(contextTranslation)
    : "";
  const payload = {
    id: newBiteId(),
    focusWord: normalizeSpaces(focusWord),
    sentenceContext: normalizeSpaces(sentenceContext),
    wordTranslation: wordTranslation || "",
    contextTranslation: ctx || undefined,
    timestamp: typeof timestamp === "number" ? timestamp : null,
    sourceUrl: sourceUrl || location.href,
    sourceTitle: (sourceTitle || document.title || "").trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  storageGet(["bites"], (data) => {
    const bites = data.bites || [];
    storageSet({ bites: [payload, ...bites].slice(0, 500) });
  });

  toast("Bite saved");
  safeSendMessage({ type: "BITE_SAVED", item: payload });
}

// -------------------- Click menu (compact header dropdowns) --------------------
function openMenu(anchorEl, word, captionText) {
  ensureStyles();
  closeMenu();

  const segmentText = getSegmentTextForAnchor(anchorEl);
  const sentence = sentenceForWord(captionText, word);
  const cleanSentence = normalizeSpaces(sentence);
  const cleanCaption = normalizeSpaces(captionText);
  const lineContext =
    normalizeSpaces(segmentText) || cleanCaption || cleanSentence;

  const rawTime =
    findSegmentTimeFromHistory(segmentText) ??
    findCaptionTimeFromHistory(cleanSentence) ??
    findCaptionTimeFromHistory(cleanCaption) ??
    findCaptionTimeFromHistory(word) ??
    getVideoTimeSeconds();
  const captionTime =
    typeof rawTime === "number"
      ? Math.max(
          0,
          rawTime -
            CAPTION_TIMESTAMP_OFFSET -
            BITE_TIMESTAMP_EXTRA_OFFSET,
        )
      : null;
  const nowT = typeof captionTime === "number" ? captionTime : getVideoTimeSeconds();
  const tEnd = typeof nowT === "number" ? nowT : null;

  loadSettings(() => {
    const menu = document.createElement("div");
    menu.className = "sniplex-menu";
    menu.innerHTML = `
        <div class="sniplex-topbar">
          <div class="sniplex-brand">LexiBites</div>
          <div class="sniplex-topbar-right">
            <button class="sniplex-close" data-action="close" aria-label="Close">×</button>
          </div>
        </div>
  
        <div class="sniplex-wordtitle">${escapeHtml(word)}</div>
  
        <div class="sniplex-menu-sub">
          ${escapeHtml(lineContext)}
        </div>
  
        <div class="sniplex-translation" style="display:block;">
          <div class="sniplex-word-translation" id="sniplex-word-translation"></div>
          <div class="label">Meaning</div>
          <div class="text" id="sniplex-translation-text"></div>
        </div>
  
        <div class="sniplex-row sniplex-row-single">
          <button class="sniplex-btn" data-action="save-bite" type="button">Save Bite</button>
        </div>
      `;

    document.documentElement.appendChild(menu);
    menuEl = menu;
    menuAnchorEl = anchorEl;
    positionMenuNearElement(anchorEl, menu);

    const video = document.querySelector("video");
    if (menuResizeObserver) menuResizeObserver.disconnect();
    menuResizeObserver = new ResizeObserver(() => {
      if (menuEl && menuAnchorEl?.isConnected) {
        positionMenuNearElement(menuAnchorEl, menuEl);
      }
    });
    menuResizeObserver.observe(menu);
    if (video) menuResizeObserver.observe(video);

    const translationTextEl = menu.querySelector("#sniplex-translation-text");
    const wordTranslationEl = menu.querySelector("#sniplex-word-translation");

    const translateBase = lineContext || cleanSentence;

    let latestTranslation = "";
    let latestWordTranslation = "";
    let translatingFor = translateBase;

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

    doTranslate(translateBase);

    menu.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("button");
      if (!btn) return;

      const action = btn.getAttribute("data-action");

      if (action === "close") {
        closeMenu();
        return;
      }

      if (action === "save-bite") {
        saveBite({
          focusWord: word,
          sentenceContext: lineContext || cleanCaption,
          wordTranslation: latestWordTranslation || "",
          contextTranslation: latestTranslation
            ? stripCaptionMeta(latestTranslation)
            : undefined,
          timestamp: tEnd,
          sourceUrl: location.href,
          sourceTitle: document.title,
        });
        closeMenu();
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
    renderNetflixOverlay(container, segs);
  } else {
    if (activeSiteAdapter?.name === "netflix") clearNetflixOverlay();
    segs.forEach(wrapSegmentWords);
  }

  const latest = getCaptionText(container);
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
    if (activeCaptionContainer && !activeCaptionContainer.isConnected) {
      disconnectCaptionObserver();
    }
    return false;
  }

  if (container === activeCaptionContainer && captionObserver) {
    processCaptions(container);
    return true;
  }

  disconnectCaptionObserver();
  activeCaptionContainer = container;

  processCaptions(container);

  if (container.dataset.sniplexClick !== "1") {
    container.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;

      const wordEl = target.closest(".sniplex-word");
      if (!wordEl) return;

      const word = wordEl.dataset.word || wordEl.textContent || "";
      if (!word) return;

      const captionText = getCaptionText(container);
      openMenu(wordEl, word, captionText);
    });

    container.dataset.sniplexClick = "1";
  }

  captionObserver = new MutationObserver(() => {
    if (!container.isConnected || getCaptionContainer() !== container) {
      disconnectCaptionObserver();
      scheduleStart();
      return;
    }
    processCaptions(container);
  });
  captionObserver.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
  });

  console.log("[LexiBites] Interactive captions ready");
  return true;
}

start();

const bootstrapObserver = new MutationObserver(() => {
  const container = getCaptionContainer();
  if (container !== activeCaptionContainer) {
    scheduleStart();
  }
});

if (document.documentElement) {
  bootstrapObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
  });
}

window.addEventListener("pageshow", scheduleStart);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) scheduleStart();
});
