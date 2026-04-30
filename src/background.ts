/**
 * Service worker — translation provider credentials come only from the build (`import.meta.env`).
 * Languages / Netflix prefs come from `chrome.storage` (user-facing popup).
 */
console.log("[LexiBites] background service worker loaded");

const CACHE_MAX = 500;
const cache = new Map<string, { translated: string; at: number }>();

const DEEPL_KEY_FROM_ENV = (
  typeof import.meta.env.VITE_DEEPL_API_KEY === "string"
    ? import.meta.env.VITE_DEEPL_API_KEY
    : ""
).trim();

/** Publisher configures plan at build time (`VITE_DEEPL_PLAN`); not user-facing. */
const PLAN_FROM_ENV: "free" | "pro" =
  import.meta.env.VITE_DEEPL_PLAN === "pro" ? "pro" : "free";

function normalizeSpaces(s: string) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function escapeRegExp(s: string) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function makeCacheKey(text: string, sourceLang: string, targetLang: string) {
  return `${sourceLang || "auto"}|${targetLang || "en"}|${text}`;
}

function cacheGet(key: string) {
  const v = cache.get(key);
  if (!v) return null;
  cache.delete(key);
  cache.set(key, v);
  return v.translated;
}

function cacheSet(key: string, translated: string) {
  cache.set(key, { translated, at: Date.now() });
  if (cache.size > CACHE_MAX) {
    const oldestKey = cache.keys().next().value as string;
    cache.delete(oldestKey);
  }
}

async function getSettings() {
  const data = await chrome.storage.local.get(["settings"]);
  const s = (data.settings || {}) as Record<string, unknown>;
  return {
    sourceLang: String(s.sourceLang || "auto").toLowerCase(),
    targetLang: String(s.targetLang || "en").toLowerCase(),
    deeplPlan: PLAN_FROM_ENV,
    deeplKey: DEEPL_KEY_FROM_ENV,
  };
}

function deeplEndpoint(plan: "free" | "pro") {
  return plan === "pro"
    ? "https://api.deepl.com/v2/translate"
    : "https://api-free.deepl.com/v2/translate";
}

function toDeepLLang(code: string) {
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
}: {
  text: string;
  sourceLang: string;
  targetLang: string;
  deeplPlan: "free" | "pro";
  deeplKey: string;
}) {
  if (!deeplKey) {
    return {
      ok: false as const,
      error: "Translation isn’t available right now. Try again later.",
    };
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

  let data: { message?: string; translations?: Array<{ text?: string }> } | null =
    null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg =
      data?.message ||
      `Translation failed (${res.status}). Try again later.`;
    return { ok: false as const, error: msg, status: res.status };
  }

  const translated = data?.translations?.[0]?.text;
  if (!translated) {
    return { ok: false as const, error: "No translation returned. Try again." };
  }

  return { ok: true as const, translated };
}

function markFocusWord(sentence: string, word: string) {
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
    (_m, prefix: string, matched: string) =>
      `${prefix}<${tag}>${matched}</${tag}>`,
  );
}

async function deeplTranslateContextWord({
  sentence,
  word,
  sourceLang,
  targetLang,
  deeplPlan,
  deeplKey,
}: {
  sentence: string;
  word: string;
  sourceLang: string;
  targetLang: string;
  deeplPlan: "free" | "pro";
  deeplKey: string;
}) {
  const markedText = markFocusWord(sentence, word);
  if (!markedText) {
    return {
      ok: false as const,
      error: "Couldn't match that word in the subtitle line.",
    };
  }

  if (!deeplKey) {
    return {
      ok: false as const,
      error: "Translation isn’t available right now. Try again later.",
    };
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

  let data: { message?: string; translations?: Array<{ text?: string }> } | null =
    null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg =
      data?.message ||
      `Translation failed (${res.status}). Try again later.`;
    return { ok: false as const, error: msg, status: res.status };
  }

  const translated = data?.translations?.[0]?.text;
  if (!translated) {
    return {
      ok: false as const,
      error: "No translation returned. Try again.",
    };
  }

  const match = translated.match(/<sniplex_focus>([\s\S]*?)<\/sniplex_focus>/i);
  const contextual = normalizeSpaces(match?.[1] || "");
  if (!contextual) {
    return {
      ok: false as const,
      error: "Couldn't finish translation. Try again.",
    };
  }

  return { ok: true as const, translated: contextual };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  void (async () => {
    try {
      const settings = await getSettings();
      const { sourceLang, targetLang } = settings;

      if (msg?.type === "TRANSLATE_REQUEST") {
        const rawText = normalizeSpaces(msg.text as string);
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
        const rawSentence = normalizeSpaces(msg.sentence as string);
        const rawWord = normalizeSpaces(msg.word as string);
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

  return true;
});
