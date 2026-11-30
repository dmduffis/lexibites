// public/content.js
console.log("[LexiBites] content script loaded");

/** Applied when resolving cue time; extra nudge so replay lands closer to the spoken line */
const CAPTION_TIMESTAMP_OFFSET = 0.5;
const BITE_TIMESTAMP_EXTRA_OFFSET = 0.25;
/** Saved-word segment: pad before / after anchor time `nowT` (seconds). */
const WORD_SEGMENT_PAD_BEFORE = 2.5;
const WORD_SEGMENT_PAD_AFTER = 3.5;
const WORD_SEGMENT_MIN_DURATION = 2;
const WORD_SEGMENT_MAX_DURATION = 45;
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
const RTL_LANGS = new Set(["ar", "fa", "he", "ur", "yi", "ps", "dv", "ku"]);
const NETFLIX_OVERLAY_HOST_ID = "lexibites-netflix-overlay";
const YOUTUBE_TOGGLE_KEY = "lexibitesYoutubeOverlayEnabled";
let youtubeOverlayEnabled = true;

function isRtlLanguage(code) {
  const normalized = String(code || "").trim().toLowerCase();
  if (!normalized || normalized === "auto") return false;
  const base = normalized.split("-")[0];
  return RTL_LANGS.has(base);
}

function hasRtlText(text) {
  return /[\u0590-\u08ff\ufb1d-\ufdfd\ufe70-\ufefc]/i.test(String(text || ""));
}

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
  if (typeof data?.[YOUTUBE_TOGGLE_KEY] === "boolean") {
    youtubeOverlayEnabled = data[YOUTUBE_TOGGLE_KEY];
  }
  return currentSettings;
}

storageGet(["settings", YOUTUBE_TOGGLE_KEY], (data) => {
  readSettings(data);
  ensureYouTubeToggle();
  if (activeSiteAdapter?.name === "netflix") {
    const container = getCaptionContainer();
    if (container) processCaptions(container);
    else clearNetflixOverlay();
  }
});

if (hasChromeStorage()) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.settings) {
      readSettings({ settings: changes.settings.newValue });
    }
    if (changes[YOUTUBE_TOGGLE_KEY]) {
      youtubeOverlayEnabled = !!changes[YOUTUBE_TOGGLE_KEY].newValue;
    }
    refreshYouTubeToggleUi();
    if (activeSiteAdapter?.name === "netflix") {
      const container = getCaptionContainer();
      if (container) processCaptions(container);
      else clearNetflixOverlay();
    } else if (activeSiteAdapter?.name === "youtube") {
      const container = getCaptionContainer();
      if (container) processCaptions(container);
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

/** Max chars stored with a saved word — keep one subtitle cue, not rolling multi-second merges. */
const LEXI_SAVE_CONTEXT_MAX_CHARS = 260;

/**
 * Bilingual / merged captions sometimes inject English language names between script runs
 * (e.g. "...Arabic...Portuguese..."); drop those tokens on clearly mixed-script lines only.
 */
function stripInterleavedEnglishLanguageLabels(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  if (!/[^\x00-\x7F]/.test(s)) return normalizeSpaces(s);
  const LANG_TOKEN =
    /\b(?:Arabic|Arabi|Portuguese|Brazilian|Spanish|Castilian|French|German|Italian|Japanese|Korean|Chinese|Mandarin|Cantonese|Hindi|Russian|Turkish|Polish|Dutch|Vietnamese|Thai|Indonesian|Malay|English|Hebrew|Urdu|Persian|Farsi)\b/gi;
  return normalizeSpaces(s.replace(LANG_TOKEN, " "));
}

/** Context persisted on Save — single line/cue around the word, never expandCaption rollups. */
function savedWordContextForSave(word, lineContext, cleanSentence, cleanCaption) {
  const rawLine =
    normalizeSpaces(lineContext) ||
    normalizeSpaces(cleanSentence) ||
    normalizeSpaces(cleanCaption);
  const oneSentence =
    normalizeSpaces(sentenceForWord(rawLine, word)) || rawLine;
  let cleaned = stripCaptionMeta(oneSentence);
  cleaned = stripInterleavedEnglishLanguageLabels(cleaned);
  return normalizeSpaces(
    excerptAroundFocusWord(cleaned, word, LEXI_SAVE_CONTEXT_MAX_CHARS),
  );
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

/** Wrap focus word in context sentence with .sniplex-word-highlight (safe HTML). */
function highlightFocusWordInContext(sentence, focusWord) {
  const s = sentence || "";
  const w = normalizeSpaces(focusWord || "").trim();
  if (!s) return "";
  if (!w) return escapeHtml(s);

  function applyHighlight(str, token) {
    if (!token) return null;
    try {
      const re = new RegExp("(" + escapeRegExp(token) + ")", "gi");
      const parts = str.split(re);
      if (parts.length === 1) return null;
      return parts
        .map((part, i) => {
          const e = escapeHtml(part);
          return i % 2 === 1
            ? `<span class="sniplex-word-highlight">${e}</span>`
            : e;
        })
        .join("");
    } catch {
      return null;
    }
  }

  let html = applyHighlight(s, w);
  if (html !== null) return html;

  const stripped = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  if (stripped && stripped !== w) {
    html = applyHighlight(s, stripped);
    if (html !== null) return html;
  }

  return escapeHtml(s);
}

function stripWordForMatch(w) {
  return (w || "")
    .normalize("NFKC")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
    .trim();
}

/** Start index of `focusWord` in `haystack`, or -1 (Unicode-safe, tolerant of punctuation). */
function findFocusWordIndex(haystack, focusWord) {
  const h = normalizeSpaces(haystack || "");
  const w = normalizeSpaces(focusWord || "");
  if (!h || !w) return -1;
  const hl = h.toLowerCase();
  const wl = w.toLowerCase();
  let idx = hl.indexOf(wl);
  if (idx >= 0) return idx;
  const ws = stripWordForMatch(w);
  if (ws) {
    idx = hl.indexOf(ws.toLowerCase());
    if (idx >= 0) return idx;
  }
  const re = /[\p{L}\p{N}]+/gu;
  let m;
  while ((m = re.exec(h)) !== null) {
    const tok = m[0];
    const tkl = tok.toLowerCase();
    if (tkl === wl || (ws && tkl === ws.toLowerCase())) return m.index;
    if (tkl.startsWith(wl) || wl.startsWith(tkl)) return m.index;
  }
  return -1;
}

/** When the target language string does not contain the gloss, align roughly to the word position in the source. */
function excerptAroundProportional(target, source, focusWord, maxChars = 120) {
  const s = normalizeSpaces(source || "");
  const t = normalizeSpaces(target || "");
  if (!t) return "";
  if (t.length <= maxChars) return t;
  const idx = findFocusWordIndex(s, focusWord);
  if (idx < 0 || !s.length) {
    return `${t.slice(0, maxChars - 1).trimEnd()}…`;
  }
  const centerChar = idx + Math.floor(Math.max(1, focusWord.length) / 2);
  const ratio = Math.min(1, Math.max(0, centerChar / s.length));
  const center = Math.floor(ratio * t.length);
  let start = Math.max(0, center - Math.floor(maxChars / 2));
  let end = Math.min(t.length, start + maxChars);
  if (end - start < maxChars) start = Math.max(0, end - maxChars);
  const chunk = t.slice(start, end).trim();
  return `${start > 0 ? "…" : ""}${chunk}${end < t.length ? "…" : ""}`;
}

/** Keep the visible excerpt centered around the focus word. */
function excerptAroundFocusWord(sentence, focusWord, maxChars = 120) {
  const s = normalizeSpaces(sentence || "");
  const w = normalizeSpaces(focusWord || "");
  if (!s) return "";
  if (!w || s.length <= maxChars) return s;
  const idx = findFocusWordIndex(s, w);
  if (idx < 0)
    return s.length <= maxChars ? s : `${s.slice(0, maxChars - 1).trimEnd()}…`;

  const center = idx + Math.floor(Math.max(1, w.length) / 2);
  let start = Math.max(0, center - Math.floor(maxChars / 2));
  let end = Math.min(s.length, start + maxChars);
  if (end - start < maxChars) start = Math.max(0, end - maxChars);

  const chunk = s.slice(start, end).trim();
  return `${start > 0 ? "…" : ""}${chunk}${end < s.length ? "…" : ""}`;
}

/** Word-token spans in `str` (Unicode letters/numbers). */
function tokenSpansInString(str) {
  const s = normalizeSpaces(str || "");
  const re = /[\p{L}\p{N}]+/gu;
  const out = [];
  let m;
  while ((m = re.exec(s)) !== null) {
    out.push({ w: m[0], start: m.index, end: m.index + m[0].length });
  }
  return { text: s, tokens: out };
}

const LEXI_PHRASAL_PARTICLES = new Set([
  "in",
  "on",
  "up",
  "at",
  "to",
  "of",
  "off",
  "out",
  "away",
  "back",
  "down",
  "over",
  "about",
  "into",
  "onto",
]);

/**
 * Roughly where the source-word maps in the target sentence (for non–1:1 translations).
 * Picks the nearest target token to a proportional position, then may include a short particle ("mixed in").
 */
function highlightSpanForSourceWordInTarget(source, target, sourceWord) {
  const s = normalizeSpaces(source || "");
  const t = normalizeSpaces(target || "");
  const w = normalizeSpaces(sourceWord || "");
  if (!s || !t || !w) return null;
  const srcIdx = findFocusWordIndex(s, w);
  if (srcIdx < 0) return null;

  const wCore = stripWordForMatch(w) || w;
  const centerSrc = srcIdx + Math.max(1, wCore.length) / 2;
  const ratio = Math.min(1, Math.max(0, centerSrc / s.length));
  const centerTgt = ratio * t.length;

  const { tokens } = tokenSpansInString(t);
  if (!tokens.length) return null;

  let nearest = 0;
  let best = Infinity;
  for (let i = 0; i < tokens.length; i++) {
    const mid = (tokens[i].start + tokens[i].end) / 2;
    const d = Math.abs(mid - centerTgt);
    if (d < best) {
      best = d;
      nearest = i;
    }
  }

  let startTok = nearest;
  let endTok = nearest;
  if (endTok + 1 < tokens.length) {
    const next = tokens[endTok + 1].w.toLowerCase();
    if (LEXI_PHRASAL_PARTICLES.has(next)) endTok++;
  }
  if (
    startTok > 0 &&
    tokens[startTok - 1].w.toLowerCase() === "to" &&
    /ed$/iu.test(tokens[startTok].w)
  ) {
    startTok--;
  }

  return {
    start: tokens[startTok].start,
    end: tokens[endTok].end,
  };
}

/** Map a [start,end) range in `full` onto `snippet` (excerpt may add …). Returns local offsets or null. */
function mapGlobalSpanOntoSnippet(snippet, full, span) {
  if (!span || span.start >= span.end) return null;
  const sn = normalizeSpaces(snippet || "");
  const f = normalizeSpaces(full || "");
  if (!sn || !f) return null;

  const leadEl = sn.startsWith("…") ? 1 : 0;
  const trailEl = sn.endsWith("…") ? 1 : 0;
  const rest = sn.slice(leadEl, trailEl ? -1 : undefined);
  const core = rest.trim();
  if (!core) return null;
  const coreStartInSnippet = sn.indexOf(core);
  if (coreStartInSnippet < 0) return null;

  let coreStartInFull = f.indexOf(core);
  if (coreStartInFull < 0) {
    const tryLen = Math.min(core.length, 72);
    for (let len = tryLen; len >= 10; len -= 3) {
      const prefix = core.slice(0, len);
      coreStartInFull = f.indexOf(prefix);
      if (coreStartInFull >= 0) break;
    }
  }
  if (coreStartInFull < 0) return null;

  const coreEndInFull = Math.min(f.length, coreStartInFull + core.length);
  const hs = Math.max(span.start, coreStartInFull);
  const he = Math.min(span.end, coreEndInFull);
  if (he <= hs) return null;

  const localStart = coreStartInSnippet + (hs - coreStartInFull);
  const localEnd = coreStartInSnippet + (he - coreStartInFull);
  if (localStart < 0 || localEnd > sn.length || localEnd <= localStart) return null;
  return { start: localStart, end: localEnd };
}

function htmlWithHighlightRange(text, start, end) {
  const t = text || "";
  if (start < 0 || end > t.length || start >= end) return escapeHtml(t);
  return (
    escapeHtml(t.slice(0, start)) +
    `<span class="sniplex-word-highlight">${escapeHtml(t.slice(start, end))}</span>` +
    escapeHtml(t.slice(end))
  );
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
  const head = document.head || document.documentElement;
  if (!document.getElementById("lexibites-fonts-ui")) {
    const link = document.createElement("link");
    link.id = "lexibites-fonts-ui";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap";
    head.appendChild(link);
  }
  if (!document.getElementById("lexibites-fonts-heading")) {
    const link = document.createElement("link");
    link.id = "lexibites-fonts-heading";
    link.rel = "stylesheet";
    link.href =
      "https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,800&display=swap";
    head.appendChild(link);
  }
  if (!document.getElementById("lexibites-fonts-logo")) {
    const link = document.createElement("link");
    link.id = "lexibites-fonts-logo";
    link.rel = "stylesheet";
    link.href =
      "https://api.fontshare.com/v2/css?f[]=excon@700&display=swap";
    head.appendChild(link);
  }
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
        transition:
          background 0.18s ease,
          color 0.18s ease,
          box-shadow 0.18s ease;
      }
      /* Captions are often white on dark video; pale yellow + inherited white = unreadable */
      .sniplex-word:hover {
        background: #fcd34d;
        color: #111111 !important;
        text-shadow: none !important;
        -webkit-text-fill-color: #111111 !important;
      }
      .sniplex-word:focus-visible {
        background: #fcd34d;
        color: #111111 !important;
        text-shadow: none !important;
        -webkit-text-fill-color: #111111 !important;
        outline: 2px solid #4f46e5;
        outline-offset: 1px;
      }

      /*
       * YouTube-like dark backing per caption segment (readable over bright scenes).
       * Word spans stay transparent so one pill wraps the whole line; hover uses yellow.
       */
      .html5-video-player .ytp-caption-window-container .ytp-caption-window,
      .html5-video-player .ytp-caption-window-container .caption-window {
        background: transparent !important;
        box-shadow: none !important;
      }
      .html5-video-player .ytp-caption-window-container .ytp-caption-segment {
        background-color: rgba(8, 8, 8, 0.75) !important;
        border-radius: 4px;
        box-shadow: none !important;
      }
      .html5-video-player .ytp-caption-window-container .sniplex-word {
        background: transparent !important;
        border-radius: 0;
        box-shadow: none !important;
      }
      .html5-video-player .ytp-caption-window-container .sniplex-word:hover {
        background: #fcd34d !important;
        border-radius: 4px;
        color: #111111 !important;
        text-shadow: none !important;
        -webkit-text-fill-color: #111111 !important;
      }
      .html5-video-player .ytp-caption-window-container .sniplex-word:focus-visible {
        background: #fcd34d !important;
        border-radius: 4px;
        color: #111111 !important;
        text-shadow: none !important;
        -webkit-text-fill-color: #111111 !important;
        outline: 2px solid #4f46e5;
        outline-offset: 1px;
      }

      .sniplex-menu {
        position: fixed;
        z-index: 999999;
        font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif;
        background: #ffffff;
        color: #111111;
        border: 1px solid #ebebeb;
        border-radius: 16px;
        padding: 14px;
        min-width: 240px;
        max-width: min(300px, calc(100vw - 24px));
        font-size: 13px;
        line-height: 20px;
        box-shadow: 0 2px 16px rgba(17, 17, 17, 0.06);
        overflow: hidden;
      }
      .sniplex-menu::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 2px;
        background: #242423;
        border-radius: 16px 16px 0 0;
      }
  
      .sniplex-menu-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }

      .sniplex-brand-lockup {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
      }

      .sniplex-brand-icon {
        width: 22px;
        height: 22px;
        border-radius: 999px;
        object-fit: contain;
        display: block;
        flex: 0 0 auto;
      }
  
      .sniplex-brand {
        font-family: 'Excon', 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
        font-size: 14px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #111111;
      }
      .sniplex-brand-a { color: #111111; }
      .sniplex-brand-b { color: #111111; }
  
      .sniplex-close {
        border: 1px solid #242423;
        background: #f4f4f0;
        color: #111111;
        width: 32px;
        height: 32px;
        border-radius: 999px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        font-size: 18px;
        font-weight: 600;
        padding: 0;
        flex: 0 0 auto;
        box-shadow: none;
        transition:
          background 0.15s ease,
          border-color 0.15s ease,
          color 0.15s ease,
          box-shadow 0.15s ease,
          transform 0.12s ease;
      }
      .sniplex-close:hover {
        background: #ecece8;
        border-color: #242423;
        transform: none;
      }
      .sniplex-close:active {
        transform: none;
        background: #e6e6e1;
      }
  
      .sniplex-wordtitle {
        font-family: 'Satoshi', 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
        font-size: 17px;
        font-weight: 600;
        margin: 0 0 8px 0;
        word-break: break-word;
        color: #111111;
        letter-spacing: -0.02em;
      }
  
      .sniplex-menu-context {
        margin: 0 0 10px 0;
        max-height: 40px;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        color: #6b7280;
        font-size: 12px;
        line-height: 18px;
        font-weight: 400;
      }
  
      .sniplex-translation {
        margin-bottom: 12px;
        padding-top: 10px;
        border-top: 1px solid #e5e7eb;
      }
      .sniplex-line-translation {
        max-height: 40px;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        line-height: 18px;
        color: #6b7280;
        font-size: 12px;
        font-weight: 400;
      }
      .sniplex-word-translation {
        font-size: 12px;
        line-height: 18px;
        color: #6b7280;
        margin-bottom: 8px;
        font-weight: 400;
      }
      .sniplex-context-note {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        font-size: 12px;
        line-height: 17px;
        color: #6b7280;
        margin: -4px 0 8px 0;
        font-weight: 500;
      }
      .sniplex-context-note-icon {
        width: 14px;
        height: 14px;
        color: #6b7280;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .sniplex-word-highlight {
        background: #fef3c7;
        color: #111111;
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
      .sniplex-row-save { justify-content: center; }
      .sniplex-row-single .sniplex-btn { flex: 1; min-width: 0; }
      .sniplex-btn {
        flex: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.01em;
        border: 1px solid #000000;
        background: #000000;
        color: #ffffff;
        padding: 14px 20px;
        min-height: 48px;
        border-radius: 26px;
        cursor: pointer;
        user-select: none;
        min-width: 0;
        box-shadow: none;
        transition:
          background 0.15s ease,
          border-color 0.15s ease,
          box-shadow 0.15s ease,
          transform 0.12s ease;
      }
      .sniplex-btn:hover {
        background: #1f1f1f;
        border-color: #000000;
        transform: none;
      }
      .sniplex-btn:active {
        transform: none;
        background: #111111;
      }
      .sniplex-btn .lexi-toast-icon {
        color: #ffffff;
      }
  
      .lexi-flaticon-ai-icon {
        display: block;
        flex-shrink: 0;
        object-fit: contain;
      }
      .sniplex-ask-lexi-link {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin: 0;
        padding: 0;
        border: none;
        background: none;
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        color: #111111;
        cursor: pointer;
        user-select: none;
        -webkit-appearance: none;
        appearance: none;
        text-decoration: none;
        line-height: inherit;
        transition: color 0.12s ease;
      }
      .sniplex-ask-lexi-link .lexi-flaticon-ai-icon {
        width: 14px;
        height: 14px;
        flex-shrink: 0;
      }
      .sniplex-ask-lexi-label {
        text-decoration: underline;
        text-decoration-style: dotted;
        text-underline-offset: 3px;
      }
      .sniplex-ask-lexi-link:hover:not(:disabled) {
        color: #111111;
      }
      .sniplex-ask-lexi-link:active:not(:disabled) {
        color: #111111;
      }
      .sniplex-ask-lexi-link:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .sniplex-ask-lexi-link:disabled .sniplex-ask-lexi-label {
        text-decoration: none;
      }
      .sniplex-context-note .lexi-flaticon-ai-icon.sniplex-context-note-icon {
        width: 15px;
        height: 15px;
        margin-top: 1px;
      }
      .sniplex-row-lexi {
        margin-top: 8px;
        margin-bottom: 0;
        justify-content: center;
      }

      .sniplex-toast {
        position: fixed;
        left: 50%;
        bottom: 24px;
        z-index: 999999;
        pointer-events: none;
        transform: translateX(-50%) translateY(10px);
        opacity: 0;
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .sniplex-toast.lexi-toast {
        /* Pale yellow speech bubble + Lucide icon (no emoji font) */
        background: #fffbeb;
        color: #1c1917;
        border: 1px solid #fde68a;
        padding: 10px 18px;
        border-radius: 999px;
        font: 500 13px/1.5 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
        max-width: min(92vw, 380px);
        white-space: normal;
        text-align: center;
        box-shadow: 0 2px 10px rgba(17, 17, 17, 0.06);
        -webkit-font-smoothing: antialiased;
        text-rendering: optimizeLegibility;
      }
      .lexi-toast-inner {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        flex-wrap: wrap;
        vertical-align: middle;
      }
      .lexi-toast-icon {
        flex-shrink: 0;
        width: 18px;
        height: 18px;
        color: #111111;
      }
      .lexi-toast-text {
        text-align: center;
      }
      /* No backdrop-filter — Chrome composites it a frame late (visible “blur popping in”). Fake frost with gradients + inset shine instead (single paint). */
      .sniplex-yt-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-left: 0;
        margin-right: 6px;
        flex: 0 0 auto;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.28);
        background:
          linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0) 52%),
          linear-gradient(180deg, rgba(0, 0, 0, 0.18) 100%, rgba(0, 0, 0, 0) 48%),
          rgba(28, 28, 30, 0.72);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 1px 3px rgba(0, 0, 0, 0.35);
        color: #ffffff;
        font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif;
        padding: 3px 5px;
        cursor: default;
        user-select: none;
      }
      .sniplex-yt-toggle--floating {
        position: fixed;
        left: 14px;
        bottom: 72px;
        z-index: 999997;
      }
      /* Pull toward the seek-bar / control junction; YouTube leaves flex gap before first right-control */
      .sniplex-yt-toggle--docked {
        margin-inline-start: -10px;
      }
      .sniplex-yt-toggle-track {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      .sniplex-yt-toggle-badge {
        width: 26px;
        height: 26px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #ffffff;
        color: #f97316;
        border: 1px solid rgba(255, 255, 255, 0.7);
        flex-shrink: 0;
      }
      .sniplex-yt-toggle-chat {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        padding: 0;
        border: none;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        color: inherit;
        cursor: pointer;
        transition: background 0.15s ease, transform 0.12s ease;
      }
      .sniplex-yt-toggle-chat:hover {
        background: rgba(255, 255, 255, 0.24);
      }
      .sniplex-yt-toggle-chat:active {
        transform: scale(0.94);
      }
      .sniplex-yt-toggle-chat:focus-visible {
        outline: 2px solid rgba(253, 211, 140, 0.95);
        outline-offset: 2px;
      }
      .sniplex-yt-toggle-chat-svg {
        display: block;
      }
      .sniplex-yt-toggle-off {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        padding: 0;
        border: none;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.28);
        color: rgba(255, 255, 255, 0.92);
        font-size: 15px;
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        transition: background 0.15s ease, transform 0.12s ease;
      }
      .sniplex-yt-toggle-off:hover {
        background: rgba(220, 38, 38, 0.55);
      }
      .sniplex-yt-toggle-off:active {
        transform: scale(0.92);
      }
      .sniplex-yt-toggle-off:focus-visible {
        outline: 2px solid rgba(255, 255, 255, 0.85);
        outline-offset: 2px;
      }
      .sniplex-yt-toggle-badge .sniplex-yt-toggle-logo-img {
        width: 16px;
        height: 16px;
        object-fit: contain;
        display: block;
        transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      }
      .sniplex-yt-toggle[data-enabled="true"] {
        background:
          linear-gradient(180deg, rgba(255, 240, 220, 0.22) 0%, rgba(255, 255, 255, 0) 42%),
          rgba(168, 68, 18, 0.94);
        border-color: rgba(253, 211, 140, 0.52);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26), 0 1px 3px rgba(0, 0, 0, 0.26);
      }
      .sniplex-yt-toggle[data-enabled="false"] {
        background:
          linear-gradient(180deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0) 50%),
          linear-gradient(180deg, rgba(0, 0, 0, 0.22) 100%, rgba(0, 0, 0, 0) 45%),
          rgba(26, 26, 28, 0.76);
        border-color: rgba(255, 255, 255, 0.24);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 1px 3px rgba(0, 0, 0, 0.38);
        color: rgba(255, 255, 255, 0.88);
      }
      .sniplex-yt-toggle[data-enabled="false"] .sniplex-yt-toggle-badge .sniplex-yt-toggle-logo-img {
        opacity: 0.55;
      }
    `;
  document.documentElement.appendChild(style);
}

let toastEl = null;
let toastTimer = null;

/** Lexi toast duration (ms) — non-blocking, ~1.8s */
const LEXI_TOAST_MS = 1800;

const LEXI_ICON_BODIES = {
  thumbsUp: "<path d=\"M7 10v12\" /> <path d=\"M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z\" />",
  sprout: "<path d=\"M7 20h10\" /> <path d=\"M10 20c5.5-2.5.8-6.4 3-10\" /> <path d=\"M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z\" /> <path d=\"M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z\" />",
  bookOpen: "<path d=\"M12 7v14\" /> <path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\" />",
  search: "<circle cx=\"11\" cy=\"11\" r=\"8\" /> <path d=\"m21 21-4.3-4.3\" />",
  star: "<path d=\"M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245\" />",
  aiStar:
    "<path d=\"M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z\" /> <path d=\"M5 3v3\" /> <path d=\"M6.5 4.5h-3\" /> <path d=\"M19 16v3\" /> <path d=\"M20.5 17.5h-3\" />",
  library: "<path d=\"m16 6 4 14\" /> <path d=\"M12 6v14\" /> <path d=\"M8 8v12\" /> <path d=\"M4 4v16\" />",
  sparkles: "<path d=\"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z\" /> <path d=\"M20 3v4\" /> <path d=\"M22 5h-4\" /> <path d=\"M4 17v2\" /> <path d=\"M5 18H3\" />",
  wandSparkles: "<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\" /> <path d=\"m14 7 3 3\" /> <path d=\"M5 6v4\" /> <path d=\"M19 14v4\" /> <path d=\"M10 2v2\" /> <path d=\"M7 8H3\" /> <path d=\"M21 16h-4\" /> <path d=\"M11 3H9\" />",
  refreshCw: "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\" /> <path d=\"M21 3v5h-5\" /> <path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\" /> <path d=\"M8 16H3v5\" />",
  penLine: "<path d=\"M12 20h9\" /> <path d=\"M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z\" />",
  target: "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"6\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />",
  listMusic: "<path d=\"M21 15V6\" /> <path d=\"M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z\" /> <path d=\"M12 12H3\" /> <path d=\"M16 6H3\" /> <path d=\"M12 18H3\" />",
  repeat2: "<path d=\"m2 9 3-3 3 3\" /> <path d=\"M13 18H7a2 2 0 0 1-2-2V6\" /> <path d=\"m22 15-3 3-3-3\" /> <path d=\"M11 6h6a2 2 0 0 1 2 2v10\" />",
  eye: "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />",
  leaf: "<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z\" /> <path d=\"M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12\" />",
  zap: "<path d=\"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z\" />",
  headphones: "<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\" />",
  brain: "<path d=\"M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z\" /> <path d=\"M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z\" /> <path d=\"M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4\" /> <path d=\"M17.599 6.5a3 3 0 0 0 .399-1.375\" /> <path d=\"M6.003 5.125A3 3 0 0 0 6.401 6.5\" /> <path d=\"M3.477 10.896a4 4 0 0 1 .585-.396\" /> <path d=\"M19.938 10.5a4 4 0 0 1 .585.396\" /> <path d=\"M6 18a4 4 0 0 1-1.967-.516\" /> <path d=\"M19.967 17.484A4 4 0 0 1 18 18\" />",
  footprints: "<path d=\"M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z\" /> <path d=\"M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z\" /> <path d=\"M16 17h4\" /> <path d=\"M4 13h4\" />",
  ear: "<path d=\"M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0\" /> <path d=\"M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4\" />",
  check: "<path d=\"M20 6 9 17l-5-5\" />",
  cookie: "<path d=\"M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5\" /> <path d=\"M8.5 8.5v.01\" /> <path d=\"M16 15.5v.01\" /> <path d=\"M12 12v.01\" /> <path d=\"M11 17v.01\" /> <path d=\"M7 14v.01\" />",
  flame: "<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z\" />",
  pin: "<path d=\"M12 17v5\" /> <path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\" />",
  volume2: "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\" /> <path d=\"M16 9a5 5 0 0 1 0 6\" /> <path d=\"M19.364 18.364a9 9 0 0 0 0-12.728\" />",
  music: "<path d=\"M9 18V5l12-2v13\" /> <circle cx=\"6\" cy=\"18\" r=\"3\" /> <circle cx=\"18\" cy=\"16\" r=\"3\" />",
  puzzle: "<path d=\"M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z\" />",
  moon: "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\" />"
};

/** Inline SVG for toast — Lucide stroke icons */
function lexiIconSvg(iconKey) {
  const body = LEXI_ICON_BODIES[iconKey] || LEXI_ICON_BODIES.sparkles;
  return (
    '<svg class="lexi-toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    body +
    "</svg>"
  );
}

/** Lexi mark for the YouTube overlay toggle badge. */
function lexiYoutubeToggleBadgeImg() {
  if (!hasChromeRuntime()) return lexiIconSvg("cookie");
  try {
    const url = chrome.runtime.getURL("logo/lexicat_round_icon.png");
    return (
      '<img src="' +
      escapeHtml(url) +
      '" alt="" class="sniplex-yt-toggle-logo-img" width="18" height="18" decoding="async" draggable="false" />'
    );
  } catch {
    return lexiIconSvg("cookie");
  }
}

/** Lexi mark for subtitle popup header. */
function lexiMenuBrandImg() {
  if (!hasChromeRuntime()) return "";
  try {
    const url = chrome.runtime.getURL("logo/lexicat_round_icon.png");
    return (
      '<img src="' +
      escapeHtml(url) +
      '" alt="" class="sniplex-brand-icon" width="22" height="22" decoding="async" draggable="false" />'
    );
  } catch {
    return "";
  }
}

/** Speech-bubble (Lucide-style) for the YouTube toolbar chat control. */
function lexiChatBubbleIconSvg() {
  return (
    '<svg class="sniplex-yt-chat-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>'
  );
}

/** Flaticon “Ai” icon (id 17653338) — packaged PNG; requires web_accessible_resources + license. */
function lexiFlaticonAiIconImg(extraClass = "") {
  if (!hasChromeRuntime()) return lexiIconSvg("aiStar");
  try {
    const url = chrome.runtime.getURL("icons/ai-flaticon-17653338.png");
    const cls = `lexi-flaticon-ai-icon${extraClass ? ` ${extraClass}` : ""}`;
    return `<img src="${escapeHtml(url)}" alt="" class="${cls}" width="20" height="20" decoding="async" />`;
  } catch {
    return lexiIconSvg("aiStar");
  }
}

function lexiToastEscapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function randomLexiEntry(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

const LIFETIME_MILESTONE_LEVELS = [3, 5, 10, 20, 50];
const LIFETIME_MILESTONE_COPY = {
  3: { text: "Nice start.", icon: "thumbsUp" },
  5: { text: "You're getting into it.", icon: "sprout" },
  10: { text: "That's building.", icon: "bookOpen" },
  20: { text: "You're starting to notice patterns.", icon: "search" },
  50: { text: "Fifty bites. That's a real library.", icon: "library" },
};

const GUIDANCE_MESSAGES = [
  { text: "That's a lot of good bites.", icon: "sparkles" },
  { text: "Want to revisit a few?", icon: "refreshCw" },
  { text: "Saving is step one.", icon: "penLine" },
  { text: "Coming back is where it sticks.", icon: "target" },
  { text: "Your library is filling up nicely.", icon: "bookOpen" },
  { text: "Hearing it again is half the lesson.", icon: "listMusic" },
  { text: "When you can, peek at your list.", icon: "eye" },
  { text: "Review is where it really lands.", icon: "leaf" },
];

const GUIDANCE_MIN_SAVES_TODAY = 13;
const GUIDANCE_SAVE_GAP = 6;
const GUIDANCE_CHANCE = 0.18;

function applyMilestoneBackfill(seen, saveCount) {
  const s = { ...(seen || {}) };
  for (const m of LIFETIME_MILESTONE_LEVELS) {
    if (saveCount > m) {
      s[String(m)] = true;
    }
  }
  return s;
}

const LEXI_SAVE_EARLY = [
  { text: "Nice catch.", icon: "thumbsUp" },
  { text: "That's a good word.", icon: "target" },
  { text: "Good start.", icon: "sprout" },
];

const LEXI_SAVE_FREQUENT = [
  { text: "You're picking these up faster.", icon: "zap" },
  { text: "That instinct again.", icon: "repeat2" },
  { text: "You spot interesting words fast.", icon: "eye" },
];

const LEXI_SAVE_GENERAL = [
  { text: "That's a good word.", icon: "thumbsUp" },
  { text: "Nice catch.", icon: "target" },
  { text: "You'll hear this word again.", icon: "headphones" },
  { text: "That word's worth remembering.", icon: "penLine" },
  { text: "Good instinct.", icon: "check" },
  { text: "That word will stick.", icon: "brain" },
  { text: "Keep going.", icon: "footprints" },
  { text: "You're building your ear.", icon: "ear" },
  { text: "That's how it clicks.", icon: "check" },
  { text: "Small bite, big meaning.", icon: "cookie" },
  { text: "Saved. Come back to it.", icon: "refreshCw" },
  { text: "Love that word.", icon: "flame" },
  { text: "Noted for replay.", icon: "pin" },
  { text: "You'll recognize that word later.", icon: "volume2" },
  { text: "Worth hearing that word again.", icon: "music" },
  { text: "Your word collection grows.", icon: "bookOpen" },
  { text: "Word by word.", icon: "puzzle" },
  { text: "Quiet progress counts.", icon: "moon" },
];

function lexibitesTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function nextDailySaveCount(meta) {
  const key = lexibitesTodayKey();
  let today = Number(meta.bitesSavedToday ?? meta.savesToday) || 0;
  const dayKey = meta.savesTodayKey ?? meta.bitesTodayKey;
  if (dayKey !== key) {
    today = 0;
  }
  const bitesSavedToday = today + 1;
  return { bitesSavedToday, savesTodayKey: key };
}

function pickLexiSaveMessage(saveCount) {
  if (saveCount <= 3) {
    return randomLexiEntry(LEXI_SAVE_EARLY);
  }
  if (saveCount > 12 && Math.random() < 0.28) {
    return randomLexiEntry(LEXI_SAVE_FREQUENT);
  }
  return randomLexiEntry(LEXI_SAVE_GENERAL);
}

function pickSaveToastMessage(meta, saveCount, bitesSavedToday) {
  const milestonesSeen = applyMilestoneBackfill(
    meta.milestonesSeen || {},
    saveCount,
  );

  if (
    LIFETIME_MILESTONE_LEVELS.includes(saveCount) &&
    !milestonesSeen[String(saveCount)]
  ) {
    milestonesSeen[String(saveCount)] = true;
    const line = LIFETIME_MILESTONE_COPY[saveCount];
    return {
      text: line.text,
      icon: line.icon,
      milestonesSeen,
      lastGuidanceSaveCount: Number(meta.lastGuidanceSaveCount) || 0,
    };
  }

  const lastG = Number(meta.lastGuidanceSaveCount) || 0;
  if (
    bitesSavedToday >= GUIDANCE_MIN_SAVES_TODAY &&
    saveCount - lastG >= GUIDANCE_SAVE_GAP &&
    Math.random() < GUIDANCE_CHANCE
  ) {
    const line = randomLexiEntry(GUIDANCE_MESSAGES);
    return {
      text: line.text,
      icon: line.icon,
      milestonesSeen,
      lastGuidanceSaveCount: saveCount,
    };
  }

  const line = pickLexiSaveMessage(saveCount);
  return {
    text: line.text,
    icon: line.icon,
    milestonesSeen,
    lastGuidanceSaveCount: lastG,
  };
}

function lexiToast(payload) {
  ensureStyles();
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "sniplex-toast lexi-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    document.documentElement.appendChild(toastEl);
  }

  if (typeof payload === "string") {
    toastEl.textContent = payload;
    toastEl.removeAttribute("aria-label");
  } else {
    const iconKey =
      payload.icon && LEXI_ICON_BODIES[payload.icon]
        ? payload.icon
        : "sparkles";
    const label = payload.text;
    toastEl.setAttribute("aria-label", label);
    toastEl.innerHTML =
      '<span class="lexi-toast-inner">' +
      lexiIconSvg(iconKey) +
      '<span class="lexi-toast-text">' +
      lexiToastEscapeHtml(label) +
      "</span></span>";
  }

  toastEl.style.opacity = "0";
  toastEl.style.transform = "translateX(-50%) translateY(10px)";
  if (toastTimer) clearTimeout(toastTimer);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!toastEl) return;
      toastEl.style.opacity = "1";
      toastEl.style.transform = "translateX(-50%) translateY(0)";
    });
  });
  toastTimer = setTimeout(() => {
    if (!toastEl) return;
    toastEl.style.opacity = "0";
    toastEl.style.transform = "translateX(-50%) translateY(10px)";
  }, LEXI_TOAST_MS);
}

let menuEl = null;
let menuResizeObserver = null;
let menuAnchorEl = null;
let activeCaptionContainer = null;
let captionObserver = null;
let startScheduled = false;
let youtubeToggleEl = null;
let youtubeTogglePositionRaf = 0;
let youtubeTogglePlayerEl = null;
let youtubeTogglePlayerObserver = null;
let captionProcessRaf = 0;
let pendingCaptionContainer = null;
let processingCaptions = false;

/** @param {{ resumePlayback?: boolean }} [opts] — set `resumePlayback: false` when opening Lexi chat so the video stays paused until the drawer closes. */
function closeMenu(opts) {
  const resumePlayback = opts?.resumePlayback !== false;
  if (menuResizeObserver) {
    menuResizeObserver.disconnect();
    menuResizeObserver = null;
  }
  menuAnchorEl = null;
  if (menuEl) {
    menuEl.remove();
    menuEl = null;
  }
  if (resumePlayback) clearLexiMenuPause();
}

// Pause main video while the Lexi popup is open; resume when the menu closes (Save, Close, Escape, outside click).
let lexibitesMenuPauseApplied = false;
let lexibitesWasPlayingBeforeMenu = false;

function getLexiMenuPauseVideo() {
  return document.querySelector("video");
}

function applyLexiMenuPause() {
  const v = getLexiMenuPauseVideo();
  if (!v) return;
  if (lexibitesMenuPauseApplied) return;
  lexibitesMenuPauseApplied = true;
  lexibitesWasPlayingBeforeMenu = !v.paused;
  if (lexibitesWasPlayingBeforeMenu) v.pause();
}

function clearLexiMenuPause() {
  if (!lexibitesMenuPauseApplied) return;
  const v = getLexiMenuPauseVideo();
  lexibitesMenuPauseApplied = false;
  const shouldPlay = lexibitesWasPlayingBeforeMenu;
  lexibitesWasPlayingBeforeMenu = false;
  if (v && shouldPlay) void v.play().catch(() => {});
}

function setLexiYoutubeChatButtonOpenState(chatOpen) {
  const root =
    typeof youtubeToggleEl !== "undefined" && youtubeToggleEl?.isConnected
      ? youtubeToggleEl
      : document.querySelector(".sniplex-yt-toggle");
  const btn = root?.querySelector?.(".sniplex-yt-toggle-chat");
  if (!(btn instanceof HTMLButtonElement)) return;
  if (chatOpen) {
    btn.title = "Close Lexi chat";
    btn.setAttribute("aria-label", "Close Lexi chat");
  } else {
    btn.title = "Open Lexi chat";
    btn.setAttribute("aria-label", "Open Lexi chat");
  }
}

document.addEventListener("lexi:chat-opened", () => {
  setLexiYoutubeChatButtonOpenState(true);
});

document.addEventListener("lexi:chat-closed", () => {
  clearLexiMenuPause();
  setLexiYoutubeChatButtonOpenState(false);
});

function shouldEnableInteractiveCaptions() {
  if (activeSiteAdapter?.name === "youtube") return youtubeOverlayEnabled;
  if (activeSiteAdapter?.name === "netflix") return !currentSettings.netflixOverlayEnabled;
  return true;
}

function unwrapSegmentWords(seg) {
  if (!(seg instanceof HTMLElement)) return;
  const raw = seg.dataset.sniplexLastText || seg.textContent || "";
  seg.textContent = raw;
  delete seg.dataset.sniplexLastText;
}

function refreshYouTubeToggleUi() {
  if (!youtubeToggleEl) return;
  youtubeToggleEl.dataset.enabled = youtubeOverlayEnabled ? "true" : "false";
  const offBtn = youtubeToggleEl.querySelector(".sniplex-yt-toggle-off");
  if (offBtn instanceof HTMLButtonElement) {
    offBtn.hidden = !youtubeOverlayEnabled;
    offBtn.style.display = youtubeOverlayEnabled ? "" : "none";
  }
}

function queueYouTubeTogglePosition() {
  if (youtubeTogglePositionRaf) return;
  youtubeTogglePositionRaf = requestAnimationFrame(() => {
    youtubeTogglePositionRaf = 0;
    positionYouTubeToggle();
  });
}

function positionYouTubeToggle() {
  if (!youtubeToggleEl) return;
  const host = document.querySelector(".ytp-right-controls");
  if (host instanceof HTMLElement) {
    if (youtubeToggleEl.parentElement !== host) host.prepend(youtubeToggleEl);
    if (!youtubeToggleEl.classList.contains("sniplex-yt-toggle--docked")) {
      youtubeToggleEl.classList.remove("sniplex-yt-toggle--floating");
      youtubeToggleEl.classList.add("sniplex-yt-toggle--docked");
      youtubeToggleEl.style.left = "";
      youtubeToggleEl.style.top = "";
      youtubeToggleEl.style.bottom = "";
    }
    return;
  }
  const fallbackParent = document.body || document.documentElement;
  if (youtubeToggleEl.parentElement !== fallbackParent) {
    fallbackParent.appendChild(youtubeToggleEl);
  }
  if (!youtubeToggleEl.classList.contains("sniplex-yt-toggle--floating")) {
    youtubeToggleEl.classList.add("sniplex-yt-toggle--floating");
    youtubeToggleEl.classList.remove("sniplex-yt-toggle--docked");
  }
}

function bindYouTubeTogglePositioning() {
  const player =
    document.querySelector(".html5-video-player") ||
    document.querySelector("#movie_player");
  if (player instanceof HTMLElement && youtubeTogglePlayerEl !== player) {
    if (youtubeTogglePlayerObserver) youtubeTogglePlayerObserver.disconnect();
    youtubeTogglePlayerEl = player;
    /* childList only — YouTube toggles classes constantly under the player; attribute observation caused rAF + class churn on the toggle and reflow of .ytp-right-controls (whole bar repainting). */
    youtubeTogglePlayerObserver = new MutationObserver(() => queueYouTubeTogglePosition());
    youtubeTogglePlayerObserver.observe(player, {
      subtree: true,
      childList: true,
    });
  }
  queueYouTubeTogglePosition();
}

function setYoutubeOverlayEnabled(nextEnabled) {
  youtubeOverlayEnabled = !!nextEnabled;
  refreshYouTubeToggleUi();
  storageSet({ [YOUTUBE_TOGGLE_KEY]: youtubeOverlayEnabled });
  const container = getCaptionContainer();
  if (container) processCaptions(container);
}

/** Opens Lexi chat with the current subtitle line (when CC is on); enables clickable words first if needed. */
function openLexiChatFromWatchPage() {
  const lang = (currentSettings && currentSettings.targetLang) || "en";
  const sourceLang =
    (currentSettings && currentSettings.sourceLang) || "auto";
  const container = getCaptionContainer();
  const captionLine = container ? getCaptionText(container) : "";
  const cleaned = normalizeSpaces(captionLine);
  const t = getVideoTimeSeconds();
  const widened =
    typeof t === "number"
      ? expandCaptionContextFromHistory(cleaned, t)
      : cleaned;
  const contextSentence =
    widened ||
    "(No subtitle line on screen — ask about anything you hear in this scene.)";
  document.dispatchEvent(
    new CustomEvent("lexi:open-chat", {
      bubbles: true,
      composed: true,
      detail: {
        word: "Chat",
        translation: "",
        contextSentence,
        sourceUrl: location.href,
        videoTitle: (document.title || "").trim(),
        language: lang,
        sourceLanguage: sourceLang,
        fromFloatingButton: true,
      },
    }),
  );
}

function ensureYouTubeToggle() {
  if (activeSiteAdapter?.name !== "youtube") return;
  ensureStyles();
  if (youtubeToggleEl && youtubeToggleEl.isConnected) {
    refreshYouTubeToggleUi();
    bindYouTubeTogglePositioning();
    return;
  }
  const root = document.createElement("div");
  root.className = "sniplex-yt-toggle";
  root.setAttribute("role", "group");
  root.setAttribute(
    "aria-label",
    "Lexicat: chat and clickable subtitles",
  );
  root.innerHTML = `
    <span class="sniplex-yt-toggle-track">
      <span class="sniplex-yt-toggle-badge" aria-hidden="true">${lexiYoutubeToggleBadgeImg()}</span>
      <button type="button" class="sniplex-yt-toggle-chat" aria-label="Open Lexi chat" title="Open Lexi chat for this moment">${lexiChatBubbleIconSvg()}</button>
      <button type="button" class="sniplex-yt-toggle-off" aria-label="Turn off clickable subtitles" title="Turn off word highlights" hidden>×</button>
    </span>
  `;
  const chatBtn = root.querySelector(".sniplex-yt-toggle-chat");
  const offBtn = root.querySelector(".sniplex-yt-toggle-off");
  if (chatBtn instanceof HTMLButtonElement) {
    chatBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!youtubeOverlayEnabled) setYoutubeOverlayEnabled(true);
      openLexiChatFromWatchPage();
    });
  }
  if (offBtn instanceof HTMLButtonElement) {
    offBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setYoutubeOverlayEnabled(false);
    });
  }
  youtubeToggleEl = root;
  (document.body || document.documentElement).appendChild(root);
  refreshYouTubeToggleUi();
  bindYouTubeTogglePositioning();
  queueYouTubeTogglePosition();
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

function scheduleProcessCaptions(container) {
  pendingCaptionContainer = container;
  if (captionProcessRaf) return;
  captionProcessRaf = requestAnimationFrame(() => {
    captionProcessRaf = 0;
    const next = pendingCaptionContainer;
    pendingCaptionContainer = null;
    if (next && next.isConnected) processCaptions(next);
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
    if (menuEl && menuAnchorEl && host.contains(menuAnchorEl)) closeMenu();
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
  if (menuEl && menuAnchorEl && host.contains(menuAnchorEl)) closeMenu();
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

/** Parse computed rgb/rgba and return opaque `rgb(r, g, b)` for the same hue. */
function cssColorToOpaqueRgb(cssColor) {
  if (typeof cssColor !== "string" || !cssColor) return null;
  const m = cssColor.trim().match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i,
  );
  if (!m) return null;
  return `rgb(${m[1]}, ${m[2]}, ${m[3]})`;
}

/**
 * YouTube often sets segment text to rgba(255,255,255,alpha) with alpha below 1 for karaoke dimming.
 * Replacing the caption DOM with .sniplex-word spans drops per-word styling, so every word
 * inherits that dimmed color — except hover, which looks solid. Force an opaque segment color.
 */
function normalizeYoutubeCaptionTextOpacity(container) {
  if (activeSiteAdapter?.name !== "youtube") return;
  if (!(container instanceof HTMLElement)) return;
  for (const seg of container.querySelectorAll(".ytp-caption-segment")) {
    if (!(seg instanceof HTMLElement)) continue;
    const cs = getComputedStyle(seg);
    const opaque = cssColorToOpaqueRgb(cs.color);
    if (opaque) {
      seg.style.setProperty("color", opaque, "important");
    }
    if (cs.opacity && cs.opacity !== "1") {
      seg.style.setProperty("opacity", "1", "important");
    }
  }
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

  for (const s of sentences) if (findFocusWordIndex(s, w) >= 0) return s;

  return sentences[0] || captionText;
}

// -------------------- Caption history --------------------
const HISTORY_MAX = 160;
const HISTORY_WINDOW = 18;
/** Widen Lexi chat context from recent rolling cues without extra network calls. */
const LEXI_CONTEXT_LOOKBACK_SEC = 12;
const LEXI_CONTEXT_MAX_CHARS = 480;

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

/**
 * Merge chronologically ordered caption snapshots from rolling CC (YouTube-style karaoke).
 * Reduces duplicated prefixes/suffixes when each snapshot partially overlaps the next.
 */
function mergeRollingCaptionTexts(chronological) {
  let acc = "";
  for (const raw of chronological) {
    const s = normalizeSpaces(raw);
    if (!s) continue;
    if (!acc) {
      acc = s;
      continue;
    }
    if (acc.includes(s)) continue;
    if (s.includes(acc)) {
      acc = s;
      continue;
    }
    let overlap = 0;
    const maxO = Math.min(acc.length, s.length);
    for (let k = maxO; k >= 1; k--) {
      if (acc.slice(-k) === s.slice(0, k)) {
        overlap = k;
        break;
      }
    }
    acc += overlap ? s.slice(overlap) : ` ${s}`;
  }
  return normalizeSpaces(acc);
}

/**
 * Richer subtitle line for Lexi only: combine recent on-screen cues (already in memory).
 * No extra API latency; caps length to keep Lexi token cost bounded.
 */
function expandCaptionContextFromHistory(immediateText, nowT, focusWord) {
  const im = normalizeSpaces(immediateText || "");
  if (typeof nowT !== "number" || Number.isNaN(nowT)) return im;

  const minT = nowT - LEXI_CONTEXT_LOOKBACK_SEC;
  const entries = captionHistory.filter(
    (h) =>
      typeof h.t === "number" &&
      !Number.isNaN(h.t) &&
      h.t >= minT &&
      h.t <= nowT + 0.35,
  );

  const texts = [];
  let prev = "";
  for (const e of entries.sort((a, b) => a.t - b.t)) {
    const line = normalizeSpaces(e.text || "");
    if (!line || line === prev) continue;
    prev = line;
    texts.push(line);
  }
  if (im) {
    const last = texts[texts.length - 1];
    if (last !== im) texts.push(im);
  }

  let out = mergeRollingCaptionTexts(texts);
  if (!out) out = im;

  if (out.length > LEXI_CONTEXT_MAX_CHARS) {
    const w = normalizeSpaces(focusWord || "");
    const idx = w ? findFocusWordIndex(out, w) : -1;
    if (idx >= 0) {
      const half = Math.floor(LEXI_CONTEXT_MAX_CHARS / 2);
      let start = Math.max(0, idx - half);
      let end = Math.min(out.length, start + LEXI_CONTEXT_MAX_CHARS);
      if (end - start < LEXI_CONTEXT_MAX_CHARS) start = Math.max(0, end - LEXI_CONTEXT_MAX_CHARS);
      out = out.slice(start, end);
      const sp = out.indexOf(" ");
      if (start > 0 && sp > 0 && sp < 28) out = out.slice(sp + 1);
    } else {
      out = out.slice(-LEXI_CONTEXT_MAX_CHARS);
      const sp = out.indexOf(" ");
      if (sp > 0 && sp < 28) out = out.slice(sp + 1);
    }
  }
  return normalizeSpaces(out) || im;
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

function requestContextWordTranslation({ sentence, word }, cb) {
  const cleanSentence = normalizeSpaces(sentence);
  const cleanWord = normalizeSpaces(word);
  if (!cleanSentence || !cleanWord) {
    return cb?.({ ok: false, error: "Need word and sentence context." });
  }
  safeSendMessage(
    { type: "CONTEXT_WORD_TRANSLATE_REQUEST", sentence: cleanSentence, word: cleanWord },
    (resp) => cb?.(resp),
  );
}

function requestLexiContextExplain(
  { sentence, word, sentenceTranslation, wordTranslation },
  cb,
) {
  const cleanWord = normalizeSpaces(word);
  const cleanSentence = normalizeSpaces(sentence);
  if (!cleanWord || !cleanSentence) {
    return cb?.({ ok: false, error: "Need word and sentence context." });
  }

  safeSendMessage(
    {
      type: "LEXI_CONTEXT_EXPLAIN_REQUEST",
      word: cleanWord,
      sentence: cleanSentence,
      sentenceTranslation: normalizeSpaces(sentenceTranslation || ""),
      wordTranslation: normalizeSpaces(wordTranslation || ""),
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

  storageGet(["bites", "lexibitesMeta"], (data) => {
    const bites = data.bites || [];
    const meta = data.lexibitesMeta || {};
    const saveCount = (Number(meta.saveCount) || 0) + 1;
    const { bitesSavedToday, savesTodayKey } = nextDailySaveCount(meta);
    const toast = pickSaveToastMessage(meta, saveCount, bitesSavedToday);
    const nextMeta = {
      ...meta,
      saveCount,
      bitesSavedToday,
      savesTodayKey,
      milestonesSeen: toast.milestonesSeen,
      lastGuidanceSaveCount: toast.lastGuidanceSaveCount,
      lastSaveAt: new Date().toISOString(),
    };
    delete nextMeta.savesToday;
    storageSet(
      { bites: [payload, ...bites].slice(0, 500), lexibitesMeta: nextMeta },
      () => {
        lexiToast(toast);
        safeSendMessage({ type: "BITE_SAVED", item: payload }, (resp) => {
          if (resp && resp.syncQueued) {
            setTimeout(() => {
              lexiToast({
                text: "Saved locally. Sign in with Lexicat to sync.",
                icon: "cookie",
              });
            }, LEXI_TOAST_MS + 350);
          }
        });
      },
    );
  });
}

// -------------------- Click menu (compact header dropdowns) --------------------
function openMenu(anchorEl, word, captionText) {
  ensureStyles();
  closeMenu();
  applyLexiMenuPause();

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

  const expandedCaption = expandCaptionContextFromHistory(cleanCaption, nowT, word);
  const sentenceForTranslate =
    normalizeSpaces(sentenceForWord(expandedCaption, word)) ||
    normalizeSpaces(expandedCaption) ||
    cleanSentence ||
    lineContext;

  let segmentStartSec = null;
  let segmentEndSec = null;
  if (typeof nowT === "number" && !Number.isNaN(nowT)) {
    const lineStart = estimateSentenceStart(sentenceForTranslate, nowT);
    const rawStart =
      typeof lineStart === "number" && !Number.isNaN(lineStart)
        ? lineStart
        : nowT - WORD_SEGMENT_PAD_BEFORE;
    segmentStartSec = Math.max(0, rawStart);
    segmentEndSec = nowT + WORD_SEGMENT_PAD_AFTER;
    if (segmentEndSec - segmentStartSec < WORD_SEGMENT_MIN_DURATION) {
      segmentEndSec = segmentStartSec + WORD_SEGMENT_MIN_DURATION;
    }
    if (segmentEndSec - segmentStartSec > WORD_SEGMENT_MAX_DURATION) {
      segmentEndSec = segmentStartSec + WORD_SEGMENT_MAX_DURATION;
    }
    segmentStartSec = Math.round(segmentStartSec * 10) / 10;
    segmentEndSec = Math.round(segmentEndSec * 10) / 10;
  }

  loadSettings(() => {
    const sourceIsRtl =
      isRtlLanguage(currentSettings.sourceLang) ||
      (currentSettings.sourceLang === "auto" &&
        hasRtlText(`${word} ${sentenceForTranslate}`));
    const menu = document.createElement("div");
    menu.className = "sniplex-menu";
    menu.innerHTML = `
        <div class="sniplex-menu-head">
          <span class="sniplex-brand-lockup" lang="en">${lexiMenuBrandImg()}<span class="sniplex-brand"><span class="sniplex-brand-a">Lexi</span></span></span>
          <button class="sniplex-close" data-action="close" aria-label="Close">×</button>
        </div>
        <div class="sniplex-wordtitle">${escapeHtml(word)}</div>
        <div class="sniplex-menu-context"></div>
        <div class="sniplex-translation">
          <div class="sniplex-word-translation" id="sniplex-word-translation"></div>
          <div class="sniplex-context-note" id="sniplex-context-note"></div>
          <div class="sniplex-line-translation" id="sniplex-translation-text"></div>
        </div>
        <div class="sniplex-row sniplex-row-single sniplex-row-save">
          <button class="sniplex-btn" data-action="save-bite" type="button"><span>Save Word</span></button>
        </div>
        <div class="sniplex-row sniplex-row-lexi">
          <button class="sniplex-ask-lexi-link" type="button" data-action="ask-lexi" aria-label="Ask Lexi to explain context">
            ${lexiFlaticonAiIconImg()}<span class="sniplex-ask-lexi-label">Ask Lexi</span>
          </button>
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
    const contextNoteEl = menu.querySelector("#sniplex-context-note");
    const askLexiBtn = menu.querySelector("[data-action=\"ask-lexi\"]");
    const wordTitleEl = menu.querySelector(".sniplex-wordtitle");
    const menuContextEl = menu.querySelector(".sniplex-menu-context");

    if (wordTitleEl) {
      wordTitleEl.style.direction = sourceIsRtl ? "rtl" : "ltr";
      wordTitleEl.style.textAlign = sourceIsRtl ? "right" : "left";
    }
    if (menuContextEl) {
      let contextSnippet = excerptAroundFocusWord(sentenceForTranslate, word, 120);
      if (findFocusWordIndex(contextSnippet, word) < 0 && lineContext) {
        contextSnippet = excerptAroundFocusWord(lineContext, word, 120);
      }
      menuContextEl.innerHTML = highlightFocusWordInContext(contextSnippet, word);
      menuContextEl.style.direction = sourceIsRtl ? "rtl" : "ltr";
      menuContextEl.style.textAlign = sourceIsRtl ? "right" : "left";
    }
    if (wordTranslationEl) {
      wordTranslationEl.style.direction = "ltr";
      wordTranslationEl.style.textAlign = "left";
    }
    if (translationTextEl) {
      translationTextEl.style.direction = "ltr";
      translationTextEl.style.textAlign = "left";
    }

    const translateBase = sentenceForTranslate;

    let latestTranslation = "";
    let latestWordTranslation = "";
    let latestContextNote = "";
    let translatingFor = translateBase;

    function setTranslation(text, wordTranslated, rawText, align) {
      latestTranslation = rawText || text || "";
      if (!translationTextEl) return;
      const toShow = text || "(empty)";
      if (wordTranslated && text) {
        try {
          const escaped = escapeHtml(text);
          const wordEscaped = escapeHtml(wordTranslated).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const re = new RegExp("(" + wordEscaped + ")", "gi");
          const highlighted = escaped.replace(re, "<span class=\"sniplex-word-highlight\">$1</span>");
          if (highlighted !== escaped) {
            translationTextEl.innerHTML = highlighted;
            return;
          }
        } catch {
          /* fall through to alignment / plain text */
        }
      }
      if (
        align &&
        align.sourceSentence &&
        align.sourceWord &&
        align.fullTranslation &&
        toShow &&
        toShow !== "Translating…"
      ) {
        const span = highlightSpanForSourceWordInTarget(
          align.sourceSentence,
          align.fullTranslation,
          align.sourceWord,
        );
        if (span) {
          const local = mapGlobalSpanOntoSnippet(
            toShow,
            align.fullTranslation,
            span,
          );
          if (local) {
            translationTextEl.innerHTML = htmlWithHighlightRange(
              toShow,
              local.start,
              local.end,
            );
            return;
          }
        }
      }
      translationTextEl.textContent = toShow;
    }

    function setWordLine(wordTranslated) {
      latestWordTranslation = wordTranslated || "";
      if (wordTranslationEl) {
        wordTranslationEl.textContent = wordTranslated
          ? `${escapeHtml(word)} → ${escapeHtml(wordTranslated)}`
          : "";
      }
    }

    function setContextNote(note) {
      latestContextNote = normalizeSpaces(note || "")
        .replace(/^context:\s*/i, "")
        .replace(/\bphrase:\s*none\.?\s*/i, "")
        .trim();
      if (contextNoteEl) {
        if (!latestContextNote) {
          contextNoteEl.textContent = "";
          return;
        }
        contextNoteEl.innerHTML =
          lexiFlaticonAiIconImg("sniplex-context-note-icon") +
          `<span>${escapeHtml(latestContextNote)}</span>`;
      }
    }

    function doTranslate(text) {
      const clean = normalizeSpaces(text);
      translatingFor = clean;
      setWordLine("");
      setContextNote("");
      setTranslation("Translating…", null);
      if (!clean) {
        setTranslation("No text to translate.", null);
        return;
      }
      const contextSentence = clean;
      let wordTl = "";
      let sentenceTl = "";

      function refreshLineWithHighlight() {
        if (!sentenceTl) return;
        const errLike =
          sentenceTl.length > 2 &&
          (sentenceTl.toLowerCase().includes("translation failed") ||
            sentenceTl.toLowerCase().includes("isn’t available"));
        if (errLike) {
          setTranslation(sentenceTl, null, sentenceTl);
          return;
        }
        const translatedBase = stripCaptionMeta(sentenceTl) || "(empty)";
        const srcForAlign = stripCaptionMeta(contextSentence) || "";
        const wSrc = normalizeSpaces(word) || "";
        const focusForSnippet = wordTl || wSrc || "";
        let baseLine = excerptAroundFocusWord(translatedBase, focusForSnippet, 120);
        const glossInTgt =
          wordTl && findFocusWordIndex(translatedBase, wordTl) >= 0;
        const snippetHasGloss =
          wordTl && findFocusWordIndex(baseLine, wordTl) >= 0;
        if (wSrc && !glossInTgt && !snippetHasGloss) {
          baseLine = excerptAroundProportional(
            translatedBase,
            srcForAlign,
            wSrc,
            120,
          );
        } else if (wordTl && !glossInTgt && findFocusWordIndex(baseLine, focusForSnippet) < 0) {
          baseLine = excerptAroundProportional(
            translatedBase,
            srcForAlign,
            wSrc,
            120,
          );
        }
        setTranslation(
          baseLine,
          wordTl ? wordTl : normalizeSpaces(word) || null,
          translatedBase,
          {
            sourceSentence: srcForAlign,
            sourceWord: wSrc,
            fullTranslation: translatedBase,
          },
        );
      }

      requestContextWordTranslation(
        { sentence: contextSentence, word: normalizeSpaces(word) },
        (wr) => {
          if (wr?.ok && wr.translated) {
            wordTl = wr.translated;
            setWordLine(wordTl);
          }
          refreshLineWithHighlight();
        },
      );

      requestTranslation(contextSentence, (resp) => {
        if (!resp?.ok) {
          sentenceTl = resp?.error || "Translation failed.";
          setTranslation(sentenceTl, null, sentenceTl);
          return;
        }
        sentenceTl = stripCaptionMeta(resp.translated) || "";
        refreshLineWithHighlight();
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

      if (action === "ask-lexi") {
        const contextSentence = sentenceForTranslate;
        const sentenceTl = stripCaptionMeta(latestTranslation || "").trim();
        const wordTl = (latestWordTranslation || "").trim();
        if (!sentenceTl || sentenceTl === "(empty)" || sentenceTl === "Translating…") {
          lexiToast({
            text: "Wait for the line to finish translating, then tap Ask Lexi.",
            icon: "sparkles",
          });
          return;
        }
        const lang =
          (currentSettings && currentSettings.targetLang) || "en";
        const sourceLang =
          (currentSettings && currentSettings.sourceLang) || "auto";
        document.dispatchEvent(
          new CustomEvent("lexi:open-chat", {
            bubbles: true,
            composed: true,
            detail: {
              word: normalizeSpaces(word),
              translation: wordTl,
              contextSentence,
              sentenceTranslation: sentenceTl,
              sourceUrl: location.href,
              videoTitle: (document.title || "").trim(),
              language: lang,
              sourceLanguage: sourceLang,
            },
          }),
        );
        closeMenu({ resumePlayback: false });
        return;
      }

      if (action === "save-bite") {
        const sentenceToSave = savedWordContextForSave(
          word,
          lineContext,
          cleanSentence,
          cleanCaption,
        );
        const lang =
          (currentSettings && currentSettings.targetLang) || "en";
        const sourceLang =
          (currentSettings && currentSettings.sourceLang) || "auto";
        document.dispatchEvent(
          new CustomEvent("lexi:save-word", {
            bubbles: true,
            composed: true,
            detail: {
              word: normalizeSpaces(word),
              translation: latestWordTranslation || "",
              contextSentence: sentenceToSave,
              sourceUrl: location.href,
              videoTitle: (document.title || "").trim(),
              language: lang,
              sourceLanguage: sourceLang,
              videoTimestampSeconds: tEnd,
              videoTimestampStartSeconds: segmentStartSec,
              videoTimestampEndSeconds: segmentEndSec,
            },
          }),
        );
        saveBite({
          focusWord: word,
          sentenceContext: sentenceToSave,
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
  if (processingCaptions) return;
  processingCaptions = true;
  try {
    ensureStyles();
    ensureYouTubeToggle();

    const segs = getCaptionSegments(container);
    if (activeSiteAdapter?.name === "netflix" && currentSettings.netflixOverlayEnabled) {
      renderNetflixOverlay(container, segs);
    } else {
      if (activeSiteAdapter?.name === "netflix") clearNetflixOverlay();
      if (shouldEnableInteractiveCaptions()) {
        segs.forEach(wrapSegmentWords);
        normalizeYoutubeCaptionTextOpacity(container);
      } else {
        segs.forEach(unwrapSegmentWords);
        closeMenu();
      }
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
  } finally {
    processingCaptions = false;
  }
}

function start() {
  ensureYouTubeToggle();
  const container = getCaptionContainer();
  if (!container) {
    if (activeCaptionContainer && !activeCaptionContainer.isConnected) {
      disconnectCaptionObserver();
    }
    return false;
  }

  if (container === activeCaptionContainer && captionObserver) {
    scheduleProcessCaptions(container);
    return true;
  }

  disconnectCaptionObserver();
  activeCaptionContainer = container;

  scheduleProcessCaptions(container);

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
    scheduleProcessCaptions(container);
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
window.addEventListener("resize", queueYouTubeTogglePosition, { passive: true });
window.addEventListener("scroll", queueYouTubeTogglePosition, { passive: true });
document.addEventListener("fullscreenchange", queueYouTubeTogglePosition);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    scheduleStart();
    queueYouTubeTogglePosition();
  }
});
