// public/content.js
console.log(
  "Sniplex content script loaded (click menu + timed sentence start)",
);

const CAPTION_CONTAINER_SELECTOR = ".ytp-caption-window-container";
const CAPTION_SEGMENT_SELECTOR = ".ytp-caption-segment";

// ---- helpers ----
function getVideoTimeSeconds() {
  const v = document.querySelector("video");
  return v && typeof v.currentTime === "number" ? v.currentTime : null;
}

function normalizeSpaces(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function safeSendMessage(payload) {
  try {
    chrome.runtime.sendMessage(payload, () => void chrome.runtime.lastError);
  } catch {}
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

// ---- styles + UI ----
function ensureStyles() {
  if (document.getElementById("sniplex-style")) return;

  const style = document.createElement("style");
  style.id = "sniplex-style";
  style.textContent = `
    .sniplex-word { cursor: pointer; border-radius: 4px; padding: 0 2px; }
    .sniplex-word:hover { background: rgba(255, 255, 0, 0.35); }

    .sniplex-menu {
      position: fixed;
      z-index: 999999;
      background: rgba(20,20,20,0.96);
      color: white;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 12px;
      padding: 10px;
      min-width: 220px;
      max-width: 360px;
      font: 12px/1.2 system-ui, Arial;
      box-shadow: 0 12px 30px rgba(0,0,0,0.35);
    }
    .sniplex-menu-title {
      font-size: 13px;
      font-weight: 800;
      margin-bottom: 8px;
      word-break: break-word;
    }
    .sniplex-menu-sub {
      opacity: 0.78;
      margin-bottom: 10px;
      max-height: 70px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sniplex-row { display: flex; gap: 8px; }
    .sniplex-btn {
      flex: 1;
      border: 1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.06);
      color: white;
      padding: 8px 10px;
      border-radius: 10px;
      cursor: pointer;
      user-select: none;
    }
    .sniplex-btn:hover { background: rgba(255,255,255,0.10); }
    .sniplex-btn.secondary { flex: 0; padding: 8px 10px; opacity: 0.92; }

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

function closeMenu() {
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

// ---- caption wrapping ----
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
  if (seg.dataset.sniplexProcessed === "1") return;

  const raw = seg.textContent || "";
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
  seg.dataset.sniplexProcessed = "1";
}

function getCaptionText(container) {
  const segs = container.querySelectorAll(CAPTION_SEGMENT_SELECTOR);
  if (segs.length) {
    return normalizeSpaces(
      Array.from(segs)
        .map((s) => s.textContent || "")
        .join(" "),
    );
  }
  return normalizeSpaces(container.textContent || "");
}

// ---- sentence extraction (sentence containing clicked word) ----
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

  for (const s of sentences) {
    if (boundaryRe.test(s)) return s;
  }

  const wl = w.toLowerCase();
  for (const s of sentences) {
    if (s.toLowerCase().includes(wl)) return s;
  }

  return sentences[0] || captionText;
}

// ---- caption history (for tStart/tEnd estimation) ----
// We keep a short rolling history of caption snapshots.
const HISTORY_MAX = 160; // enough for ~15–30 seconds depending on update rate
const HISTORY_WINDOW = 18; // seconds back to search for sentence start

let captionHistory = []; // { t: number, text: string, at: string }
let lastCaptionForHistory = "";

// Choose an “anchor” from the sentence (first few words) and find earliest time in recent history.
function estimateSentenceStart(sentence, nowT) {
  if (typeof nowT !== "number") return null;

  const s = normalizeSpaces(sentence);
  if (!s) return null;

  // Anchor = first 4 word tokens (letters/numbers)
  const words = s
    .split(/\s+/)
    .map((x) => x.trim())
    .filter(Boolean);

  const anchorWords = words.slice(0, 4);
  const anchor = anchorWords.join(" ").toLowerCase();

  if (!anchor) return null;

  const lowerSentence = s.toLowerCase();

  // Search in recent window only (prevents weird matches far earlier)
  const minT = nowT - HISTORY_WINDOW;
  const maxT = nowT + 1.0;

  const candidates = captionHistory.filter(
    (h) => typeof h.t === "number" && h.t >= minT && h.t <= maxT,
  );

  // If we can find the full sentence appearing, use earliest occurrence.
  let best = null;

  for (const h of candidates) {
    const ht = (h.text || "").toLowerCase();
    if (!ht) continue;

    if (ht.includes(lowerSentence)) {
      if (best === null || h.t < best) best = h.t;
      continue;
    }

    // Else try anchor (more forgiving for partial punctuation)
    if (ht.includes(anchor)) {
      if (best === null || h.t < best) best = h.t;
    }
  }

  return best;
}

function pushCaptionHistory(text, t) {
  const clean = normalizeSpaces(text);
  if (!clean) return;
  if (clean === lastCaptionForHistory) return;
  if (typeof t !== "number") return;

  lastCaptionForHistory = clean;

  captionHistory.push({
    t,
    text: clean,
    at: new Date().toISOString(),
  });

  if (captionHistory.length > HISTORY_MAX) {
    captionHistory = captionHistory.slice(captionHistory.length - HISTORY_MAX);
  }
}

// ---- storage actions ----
function saveWord(word, captionText) {
  const payload = {
    kind: "word",
    word: normalizeSpaces(word),
    context: captionText,
    url: location.href,
    t: getVideoTimeSeconds(),
    at: new Date().toISOString(),
  };

  chrome.storage.local.get(["words"], (data) => {
    const words = data.words || [];
    words.unshift(payload);
    chrome.storage.local.set({ words: words.slice(0, 500) });
  });

  toast(`Saved word: ${payload.word}`);
  safeSendMessage({ type: "WORD_SAVED", item: payload });
}

function saveSentenceTimed(sentenceText, tStart, tEnd) {
  const payload = {
    kind: "sentence",
    text: normalizeSpaces(sentenceText),
    url: location.href,
    // Backward compat: keep t as "end-ish" time
    t: typeof tEnd === "number" ? tEnd : getVideoTimeSeconds(),
    // New fields:
    tStart: typeof tStart === "number" ? tStart : null,
    tEnd: typeof tEnd === "number" ? tEnd : null,
    at: new Date().toISOString(),
  };

  chrome.storage.local.get(["snips"], (data) => {
    const snips = data.snips || [];
    snips.unshift(payload);
    chrome.storage.local.set({ snips: snips.slice(0, 500) });
  });

  toast("Saved sentence ✅");
  safeSendMessage({ type: "SENTENCE_SAVED", item: payload });
}

// ---- click menu ----
function openMenu(anchorEl, word, captionText) {
  ensureStyles();
  closeMenu();

  const sentence = sentenceForWord(captionText, word);

  // Estimate times right now (when menu opens)
  const nowT = getVideoTimeSeconds();
  const tEnd = typeof nowT === "number" ? nowT : null;
  const tStart = estimateSentenceStart(sentence, nowT);

  const timingHint =
    typeof tStart === "number" && typeof tEnd === "number"
      ? `~${tStart.toFixed(1)}s → ${tEnd.toFixed(1)}s`
      : "";

  const menu = document.createElement("div");
  menu.className = "sniplex-menu";
  menu.innerHTML = `
    <div class="sniplex-menu-title">${escapeHtml(word)}</div>
    <div class="sniplex-menu-sub">${escapeHtml(sentence)}${timingHint ? `<div style="margin-top:6px; opacity:.7">${escapeHtml(timingHint)}</div>` : ""}</div>
    <div class="sniplex-row">
      <button class="sniplex-btn" data-action="save-word">Save word</button>
      <button class="sniplex-btn" data-action="save-sentence">Save sentence</button>
      <button class="sniplex-btn secondary" data-action="close">✕</button>
    </div>
  `;

  document.documentElement.appendChild(menu);
  menuEl = menu;
  positionMenuNearElement(anchorEl, menu);

  menu.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("button");
    if (!btn) return;
    const action = btn.getAttribute("data-action");

    if (action === "save-word") {
      saveWord(word, captionText);
      closeMenu();
      return;
    }

    if (action === "save-sentence") {
      const now = getVideoTimeSeconds();
      const sentenceNow =
        sentenceForWord(
          getCaptionText(
            document.querySelector(CAPTION_CONTAINER_SELECTOR) || {
              querySelectorAll: () => [],
            },
          ),
          word,
        ) || sentence;
      const start = estimateSentenceStart(sentenceNow, now);
      saveSentenceTimed(sentenceNow, start, now);
      closeMenu();
      return;
    }

    if (action === "close") {
      closeMenu();
    }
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

// ---- observe captions ----
function processCaptions(container) {
  ensureStyles();

  // Wrap each segment’s words
  const segs = container.querySelectorAll(CAPTION_SEGMENT_SELECTOR);
  segs.forEach(wrapSegmentWords);

  // Update latestCaption for popup UI
  const latest = getCaptionText(container);
  const t = getVideoTimeSeconds();

  if (latest && typeof t === "number") {
    // history for timing
    pushCaptionHistory(latest, t);

    const meta = { url: location.href, t, at: new Date().toISOString() };
    chrome.storage.local.set({
      latestCaption: latest,
      latestCaptionMeta: meta,
    });
    safeSendMessage({ type: "CAPTION_UPDATE", text: latest, meta });
  }
}

function start() {
  const container = document.querySelector(CAPTION_CONTAINER_SELECTOR);
  if (!container) return false;

  processCaptions(container);

  // Delegate clicks on words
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

  const obs = new MutationObserver(() => processCaptions(container));
  obs.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
  });

  console.log("[Sniplex] Interactive captions ready ✅");
  return true;
}

// YouTube is SPA-ish; retry until captions exist
let tries = 0;
const timer = setInterval(() => {
  tries += 1;
  if (start() || tries > 60) clearInterval(timer);
}, 500);
