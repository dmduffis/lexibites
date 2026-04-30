// public/background.js
console.log("[LexiBites] background service worker loaded");

const CACHE_MAX = 500; // small LRU-ish cache
const cache = new Map(); // key -> { translated, at }

// --- utils ---
function normalizeSpaces(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function makeCacheKey(text, sourceLang, targetLang) {
  return `${sourceLang || "auto"}|${targetLang || "en"}|${text}`;
}

function cacheGet(key) {
  const v = cache.get(key);
  if (!v) return null;
  // refresh recency
  cache.delete(key);
  cache.set(key, v);
  return v.translated;
}

function cacheSet(key, translated) {
  cache.set(key, { translated, at: Date.now() });
  if (cache.size > CACHE_MAX) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
}

async function getSettings() {
  const data = await chrome.storage.local.get(["settings"]);
  const s = data.settings || {};
  return {
    sourceLang: (s.sourceLang || "auto").toLowerCase(),
    targetLang: (s.targetLang || "en").toLowerCase(),
    deeplPlan: s.deeplPlan === "pro" ? "pro" : "free",
    deeplKey: (s.deeplKey || "").trim(),
  };
}

function deeplEndpoint(plan) {
  return plan === "pro"
    ? "https://api.deepl.com/v2/translate"
    : "https://api-free.deepl.com/v2/translate";
}

function toDeepLLang(code) {
  // DeepL wants uppercase codes like EN, ES, DE, FR, etc.
  // (Some languages also allow regional variants; we keep it simple for now.)
  return String(code || "")
    .trim()
    .toUpperCase();
}

async function deeplTranslate({
  text,
  sourceLang,
  targetLang,
  deeplPlan,
  deeplKey,
}) {
  if (!deeplKey) {
    return { ok: false, error: "Missing DeepL API key. Add it in Settings." };
  }

  const endpoint = deeplEndpoint(deeplPlan);

  const params = new URLSearchParams();
  params.append("text", text);
  params.append("target_lang", toDeepLLang(targetLang));

  if (sourceLang && sourceLang !== "auto") {
    params.append("source_lang", toDeepLLang(sourceLang));
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${deeplKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg =
      data?.message ||
      `DeepL error ${res.status}. Check your plan (free/pro), endpoint, and API key.`;
    return { ok: false, error: msg, status: res.status };
  }

  const translated = data?.translations?.[0]?.text;
  if (!translated) {
    return { ok: false, error: "DeepL returned no translation." };
  }

  return { ok: true, translated };
}

function markFocusWord(sentence, word) {
  const cleanSentence = normalizeSpaces(sentence);
  const cleanWord = normalizeSpaces(word);
  if (!cleanSentence || !cleanWord) return "";

  const tag = "sniplex_focus";
  const boundaryRe = new RegExp(
    `(^|[^\\p{L}\\p{N}])(${escapeRegExp(cleanWord)})(?=[^\\p{L}\\p{N}]|$)`,
    "iu",
  );

  if (!boundaryRe.test(cleanSentence)) return "";

  return cleanSentence.replace(
    boundaryRe,
    (_, prefix, matched) => `${prefix}<${tag}>${matched}</${tag}>`,
  );
}

async function deeplTranslateContextWord({
  sentence,
  word,
  sourceLang,
  targetLang,
  deeplPlan,
  deeplKey,
}) {
  const markedText = markFocusWord(sentence, word);
  if (!markedText) {
    return { ok: false, error: "Could not map word into sentence context." };
  }

  if (!deeplKey) {
    return { ok: false, error: "Missing DeepL API key. Add it in Settings." };
  }

  const endpoint = deeplEndpoint(deeplPlan);
  const params = new URLSearchParams();
  params.append("text", markedText);
  params.append("target_lang", toDeepLLang(targetLang));
  params.append("tag_handling", "xml");

  if (sourceLang && sourceLang !== "auto") {
    params.append("source_lang", toDeepLLang(sourceLang));
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${deeplKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg =
      data?.message ||
      `DeepL error ${res.status}. Check your plan (free/pro), endpoint, and API key.`;
    return { ok: false, error: msg, status: res.status };
  }

  const translated = data?.translations?.[0]?.text;
  if (!translated) {
    return { ok: false, error: "DeepL returned no contextual translation." };
  }

  const match = translated.match(/<sniplex_focus>([\s\S]*?)<\/sniplex_focus>/i);
  const contextual = normalizeSpaces(match?.[1] || "");
  if (!contextual) {
    return { ok: false, error: "Could not extract contextual word translation." };
  }

  return { ok: true, translated: contextual };
}

// --- message handler ---
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      const settings = await getSettings();
      const { sourceLang, targetLang } = settings;

      if (msg?.type === "TRANSLATE_REQUEST") {
        const rawText = normalizeSpaces(msg.text);
        if (!rawText) {
          sendResponse({ ok: false, error: "No text to translate." });
          return;
        }

        const cacheKey = makeCacheKey(rawText, sourceLang, targetLang);
        const cached = cacheGet(cacheKey);
        if (cached) {
          sendResponse({ ok: true, translated: cached, cached: true });
          return;
        }

        const result = await deeplTranslate({
          text: rawText,
          ...settings,
        });

        if (result.ok) cacheSet(cacheKey, result.translated);

        sendResponse(result);
        return;
      }

      if (msg?.type === "CONTEXT_WORD_TRANSLATE_REQUEST") {
        const rawSentence = normalizeSpaces(msg.sentence);
        const rawWord = normalizeSpaces(msg.word);
        if (!rawSentence || !rawWord) {
          sendResponse({ ok: false, error: "Need word and sentence context." });
          return;
        }

        const cacheKey = makeCacheKey(
          `context:${rawWord}@@${rawSentence}`,
          sourceLang,
          targetLang,
        );
        const cached = cacheGet(cacheKey);
        if (cached) {
          sendResponse({ ok: true, translated: cached, cached: true });
          return;
        }

        const result = await deeplTranslateContextWord({
          sentence: rawSentence,
          word: rawWord,
          ...settings,
        });

        if (result.ok) cacheSet(cacheKey, result.translated);

        sendResponse(result);
      }
    } catch (err) {
      console.warn("[LexiBites] translate failed", err);
      sendResponse({
        ok: false,
        error: "Translation failed (internal error).",
      });
    }
  })();

  // keep channel open for async sendResponse
  return true;
});
