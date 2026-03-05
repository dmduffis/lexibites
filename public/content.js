// public/content.js
console.log("Sniplex content script loaded");

// 1) Use ONLY real subtitle segments (avoid UI text like "English (auto-generated)")
const CAPTION_SEGMENT = ".ytp-caption-segment";

function getVideoTimeSeconds() {
  const v = document.querySelector("video");
  return v && typeof v.currentTime === "number" ? v.currentTime : null;
}

function safeSendMessage(payload) {
  try {
    chrome.runtime.sendMessage(payload, () => {
      void chrome.runtime.lastError; // popup often closed; avoid console noise
    });
  } catch {}
}

function normalizeSpaces(s) {
  return s.replace(/\s+/g, " ").trim();
}

function endsSentence(s) {
  return /[.!?…]+["')\]]*\s*$/.test(s);
}

// Extract current visible caption text (subtitle-only)
function getCaptionText() {
  const nodes = document.querySelectorAll(CAPTION_SEGMENT);
  if (!nodes || nodes.length === 0) return "";

  const text = Array.from(nodes)
    .map((n) => (n.textContent || "").trim())
    .filter(Boolean)
    .join(" ");

  return normalizeSpaces(text);
}

/**
 * YouTube auto-captions often "grow" the same line:
 * prev: "I wake up. I was"
 * curr: "I wake up. I was in the shower"
 * We only want to append the NEW tail: "in the shower"
 */
function deltaAppend(prev, curr) {
  prev = normalizeSpaces(prev || "");
  curr = normalizeSpaces(curr || "");
  if (!curr) return "";
  if (!prev) return curr;

  // Common: curr extends prev
  if (curr.startsWith(prev)) {
    return normalizeSpaces(curr.slice(prev.length));
  }

  // Another common: window shifts; find overlap between prev suffix and curr prefix
  const max = Math.min(prev.length, curr.length);
  for (let k = max; k > 10; k--) {
    const suffix = prev.slice(prev.length - k);
    if (curr.startsWith(suffix)) {
      return normalizeSpaces(curr.slice(k));
    }
  }

  // Fallback: treat as new fragment (speaker changed, caption reset, etc.)
  return curr;
}

// ---- State ----
let lastCaption = "";

// Sentence builder state (assembled from deltas)
let sentenceParts = [];
let sentenceStartedAt = null;

function addToSentence(fragment, t) {
  const clean = normalizeSpaces(fragment);
  if (!clean) return null;

  if (sentenceParts.length === 0) sentenceStartedAt = t;

  // Avoid obvious repeats
  const last = sentenceParts[sentenceParts.length - 1];
  if (last && clean === last) return null;

  sentenceParts.push(clean);

  const assembled = normalizeSpaces(sentenceParts.join(" "));

  // Keep sentences from becoming monsters (auto-captions can run on)
  const tooLong = assembled.length > 220;

  if (endsSentence(assembled) || tooLong) {
    const finalSentence = assembled;
    const startedAt = sentenceStartedAt;

    sentenceParts = [];
    sentenceStartedAt = null;

    return {
      finalSentence,
      startedAt,
      forced: tooLong && !endsSentence(assembled),
    };
  }

  return null;
}

let lastProbeAt = 0;

setInterval(() => {
  const currCaption = getCaptionText();

  // Light debug probe every ~5s
  const now = Date.now();
  if (now - lastProbeAt > 5000) {
    lastProbeAt = now;
    const nodes = document.querySelectorAll(CAPTION_SEGMENT).length;
    console.log("[Sniplex] probe:", {
      captionNodes: nodes,
      sample: currCaption ? currCaption.slice(0, 90) : "(empty)",
    });
  }

  if (!currCaption) return;

  // Only process changes
  if (currCaption !== lastCaption) {
    const prev = lastCaption;
    lastCaption = currCaption;

    const t = getVideoTimeSeconds();

    // Store latest caption (for UI)
    const captionMeta = {
      url: location.href,
      t,
      selector: CAPTION_SEGMENT,
      count: document.querySelectorAll(CAPTION_SEGMENT).length,
      at: new Date().toISOString(),
    };

    chrome.storage.local.set({
      latestCaption: currCaption,
      latestCaptionMeta: captionMeta,
    });

    safeSendMessage({
      type: "CAPTION_UPDATE",
      text: currCaption,
      meta: captionMeta,
    });

    // Sentence builder: append only the NEW delta
    const inc = deltaAppend(prev, currCaption);
    const finalized = addToSentence(inc, t);

    if (finalized) {
      const sentenceMeta = {
        url: location.href,
        tStart: finalized.startedAt,
        tEnd: t,
        at: new Date().toISOString(),
        forced: finalized.forced,
      };

      console.log("[Sniplex] Sentence:", finalized.finalSentence, sentenceMeta);

      chrome.storage.local.set({
        latestSentence: finalized.finalSentence,
        latestSentenceMeta: sentenceMeta,
      });

      safeSendMessage({
        type: "SENTENCE_UPDATE",
        sentence: finalized.finalSentence,
        meta: sentenceMeta,
      });
    }
  }
}, 250);
