/**
 * Service worker — translation provider credentials come only from the build (`import.meta.env`).
 * Languages / Netflix prefs come from `chrome.storage` (user-facing popup).
 */
console.log("[LexiBites] background service worker loaded");

const CACHE_MAX = 500;
const cache = new Map<string, { translated: string; at: number }>();

const OPENAI_KEY_FROM_ENV = (
  typeof import.meta.env.VITE_OPENAI_API_KEY === "string"
    ? import.meta.env.VITE_OPENAI_API_KEY
    : ""
).trim();
const OPENAI_RESPONSES_ENDPOINT = "https://api.openai.com/v1/responses";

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
    translateApiKey: OPENAI_KEY_FROM_ENV,
  };
}

function toLang(code: string) {
  return String(code || "")
    .trim()
    .toLowerCase();
}

function extractResponseText(data: unknown) {
  const d = data as
    | {
        output_text?: string;
        output?: Array<{ content?: Array<{ text?: string }> }>;
        error?: { message?: string };
      }
    | undefined;
  if (typeof d?.output_text === "string" && d.output_text.trim()) {
    return d.output_text.trim();
  }
  return (
    d?.output
      ?.flatMap((o) => o.content || [])
      .map((c) => c.text || "")
      .find((t) => typeof t === "string" && t.trim()) || ""
  ).trim();
}

async function openAiTranslateRequest({
  text,
  sourceLang,
  targetLang,
  translateApiKey,
  preserveMarkup = false,
}: {
  text: string;
  sourceLang: string;
  targetLang: string;
  translateApiKey: string;
  preserveMarkup?: boolean;
}) {
  const source = sourceLang && sourceLang !== "auto" ? toLang(sourceLang) : "auto";
  const target = toLang(targetLang);
  const systemInstruction = preserveMarkup
    ? `You are a translation engine. Translate from ${source} to ${target}. Preserve XML tags exactly as-is and only translate natural language text nodes. Return only translated text.`
    : `You are a translation engine. Translate from ${source} to ${target}. Return only translated text.`;

  const res = await fetch(OPENAI_RESPONSES_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${translateApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      input: [
        { role: "system", content: systemInstruction },
        { role: "user", content: text },
      ],
      temperature: 0,
    }),
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const providerMessage =
      ((data as { error?: { message?: string } } | null)?.error?.message as
        | string
        | undefined) || "";
    return {
      ok: false as const,
      error: providerMessage || `Translation failed (${res.status}). Try again later.`,
      status: res.status,
    };
  }

  const translated = normalizeSpaces(extractResponseText(data));
  if (!translated) {
    return { ok: false as const, error: "No translation returned. Try again." };
  }

  return { ok: true as const, translated };
}

async function openAiTranslateText({
  text,
  sourceLang,
  targetLang,
  translateApiKey,
}: {
  text: string;
  sourceLang: string;
  targetLang: string;
  translateApiKey: string;
}) {
  try {
    if (!translateApiKey) {
      return {
        ok: false as const,
        error: "Translation isn’t available right now. Try again later.",
      };
    }

    return await openAiTranslateRequest({
      text,
      sourceLang,
      targetLang,
      translateApiKey,
      preserveMarkup: false,
    });
  } catch (error) {
    console.warn("[LexiBites] OpenAI translate request failed", error);
    return {
      ok: false as const,
      error: "Translation request failed. Check extension host permissions.",
    };
  }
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

async function openAiTranslateContextWord({
  sentence,
  word,
  sourceLang,
  targetLang,
  translateApiKey,
}: {
  sentence: string;
  word: string;
  sourceLang: string;
  targetLang: string;
  translateApiKey: string;
}) {
  const matchedWord = markFocusWord(sentence, word);
  if (!matchedWord) {
    return {
      ok: false as const,
      error: "Couldn't match that word in the subtitle line.",
    };
  }

  if (!translateApiKey) {
    return {
      ok: false as const,
      error: "Translation isn’t available right now. Try again later.",
    };
  }

  try {
    const source = sourceLang && sourceLang !== "auto" ? toLang(sourceLang) : "auto";
    const target = toLang(targetLang);

    const res = await fetch(OPENAI_RESPONSES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${translateApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        input: [
          {
            role: "system",
            content:
              `You are a translation engine. Translate with full sentence context from ${source} to ${target}. ` +
              "Return strict JSON only with keys: translated_sentence, focus_word_translation, show_context_note, context_note. " +
              "focus_word_translation must be the natural translation of the selected source word as used in this sentence, not a dictionary list. " +
              "Set show_context_note to true only when the word meaning materially shifts in context (idiom/expression, figurative use, polysemy ambiguity, or grammar-driven nuance). " +
              "Set show_context_note to false for straightforward literal uses. " +
              "For context_note, write natural learner-friendly prose in 1-2 short sentences (no field labels like Literal/Phrase/Here/Why). " +
              "Always include the literal/core meaning, then explain the contextual meaning in this sentence. " +
              "Only mention phrase meaning when a real multi-word expression is present; never write placeholders like 'phrase: none'. " +
              "If show_context_note is false, context_note must be an empty string. " +
              "If there is an expression, name it explicitly and explain why the meaning shifts.",
          },
          {
            role: "user",
            content: JSON.stringify({
              sentence,
              focus_word: word,
            }),
          },
        ],
        temperature: 0,
      }),
    });

    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      // ignore
    }

    if (!res.ok) {
      const providerMessage =
        ((data as { error?: { message?: string } } | null)?.error?.message as
          | string
          | undefined) || "";
      return {
        ok: false as const,
        error: providerMessage || `Translation failed (${res.status}). Try again later.`,
        status: res.status,
      };
    }

    const raw = extractResponseText(data);
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    let parsed:
      | {
          translated_sentence?: string;
          focus_word_translation?: string;
          show_context_note?: boolean;
          context_note?: string;
        }
      | null = null;
    try {
      parsed = JSON.parse(cleaned) as {
        translated_sentence?: string;
        focus_word_translation?: string;
        show_context_note?: boolean;
        context_note?: string;
      };
    } catch {
      // ignore - fallback below
    }

    const contextual = normalizeSpaces(parsed?.focus_word_translation || "");
    const translatedSentence = normalizeSpaces(parsed?.translated_sentence || "");
    const showContextNote = parsed?.show_context_note === true;
    const contextNote = showContextNote
      ? normalizeSpaces(parsed?.context_note || "")
      : "";
    if (contextual || translatedSentence) {
      return {
        ok: true as const,
        translated: contextual || translatedSentence,
        translatedSentence,
        contextNote,
      };
    }

    // Fallback to general translation only if structured extraction fails.
    const fallback = await openAiTranslateText({
      text: word,
      sourceLang,
      targetLang,
      translateApiKey,
    });
    if (fallback.ok) return fallback;

    return { ok: false as const, error: "Couldn't finish translation. Try again." };
  } catch (error) {
    console.warn("[LexiBites] OpenAI context translate request failed", error);
    return {
      ok: false as const,
      error: "Translation request failed. Try again.",
    };
  }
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

        const result = await openAiTranslateText({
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

        const result = await openAiTranslateContextWord({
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
