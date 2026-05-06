/**
 * Service worker — translation provider credentials come only from the build (`import.meta.env`).
 * Languages / Netflix prefs come from `chrome.storage` (user-facing popup).
 */
import {
  enqueueCloudSyncRetry,
  flushCloudSyncQueue,
  isCloudSyncRetryableError,
  type QueuedCloudBite,
} from "./lib/cloudSyncQueue";
import { friendlyChromeIdentityOAuthError } from "./lib/chromeGoogleOAuthErrors";
import {
  extractYoutubeVideoId,
  getPersistedAccessTokenForRpc,
  getSupabaseClient,
  isSupabaseConfigured,
  saveBiteToBackend,
} from "./lib/supabase";

console.log("[LexiBites] background service worker loaded");

const CACHE_MAX = 500;
const cache = new Map<string, { translated: string; at: number }>();

const OPENAI_KEY_FROM_ENV = (
  typeof import.meta.env.VITE_OPENAI_API_KEY === "string"
    ? import.meta.env.VITE_OPENAI_API_KEY
    : ""
).trim();
const OPENAI_RESPONSES_ENDPOINT = "https://api.openai.com/v1/responses";
const OPENAI_TRANSLATE_MODEL = "gpt-4o";
const OPENAI_LEXI_MODEL = "gpt-4o-mini";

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
    cloudSyncEnabled: s.cloudSyncEnabled === true,
    cloudSyncAccountOnly: s.cloudSyncAccountOnly === true,
    shareAnonymousData: s.shareAnonymousData === true,
    learningLevel:
      typeof s.learningLevel === "string" && s.learningLevel.trim()
        ? String(s.learningLevel).trim()
        : null,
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
      model: OPENAI_TRANSLATE_MODEL,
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
        model: OPENAI_TRANSLATE_MODEL,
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

/** Optional learner tip — only when user taps “Ask Lexi” in the subtitle menu. */
async function openAiLexiContextExplain({
  sentenceSource,
  word,
  sentenceTranslation,
  wordTranslation,
  sourceLang,
  targetLang,
  translateApiKey,
}: {
  sentenceSource: string;
  word: string;
  sentenceTranslation: string;
  wordTranslation: string;
  sourceLang: string;
  targetLang: string;
  translateApiKey: string;
}): Promise<
  | { ok: true; contextNote: string }
  | { ok: false; error: string; status?: number }
> {
  if (!translateApiKey) {
    return {
      ok: false,
      error: "Add VITE_OPENAI_API_KEY to your build to use Ask Lexi.",
    };
  }

  const source = sourceLang && sourceLang !== "auto" ? toLang(sourceLang) : "auto";
  const target = toLang(targetLang);

  try {
    const res = await fetch(OPENAI_RESPONSES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${translateApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_LEXI_MODEL,
        input: [
          {
            role: "system",
            content:
              `You help language learners reading ${source === "auto" ? "unknown-source" : source} subtitles translated into ${target}. ` +
              "The user already sees machine translations of the full line and the tapped word. " +
              "Return strict JSON only: {\"context_note\": string}. " +
              `context_note must be written in ${target} (the learner's language). ` +
              "If an extra tip helps—idiom, tone, polysemy, grammar, or why the word gloss fits this line—write 1–3 short natural sentences. " +
              "If the translations already suffice and there is nothing meaningful to add, return {\"context_note\":\"\"}. " +
              "No labels like 'Note:' or 'Here'. No repetition of the full sentence translation.",
          },
          {
            role: "user",
            content: JSON.stringify({
              source_sentence: sentenceSource,
              focus_word: word,
              sentence_translation: sentenceTranslation,
              word_translation: wordTranslation,
            }),
          },
        ],
        temperature: 0.2,
      }),
    });

    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      /* ignore */
    }

    if (!res.ok) {
      const providerMessage =
        ((data as { error?: { message?: string } } | null)?.error?.message as
          | string
          | undefined) || "";
      return {
        ok: false,
        error: providerMessage || `Ask Lexi failed (${res.status}).`,
        status: res.status,
      };
    }

    const raw = extractResponseText(data);
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    let parsed: { context_note?: string } | null = null;
    try {
      parsed = JSON.parse(cleaned) as { context_note?: string };
    } catch {
      return { ok: false, error: "Couldn’t read Lexi’s reply. Try again." };
    }

    const contextNote = normalizeSpaces(String(parsed?.context_note ?? ""));
    return { ok: true, contextNote };
  } catch (error) {
    console.warn("[LexiBites] Lexi context explain failed", error);
    return { ok: false, error: "Ask Lexi failed. Try again." };
  }
}

function queuedPayloadFromBiteItem(
  item: {
    id?: string;
    focusWord: string;
    sentenceContext?: string;
    wordTranslation?: string;
    contextTranslation?: string;
    timestamp?: number | null;
    sourceUrl?: string;
    sourceTitle?: string;
  },
  settings: Awaited<ReturnType<typeof getSettings>>,
): QueuedCloudBite {
  return {
    biteId: String(item.id || `q-${Date.now()}`),
    bite: {
      focusWord: item.focusWord,
      sentenceContext: item.sentenceContext,
      wordTranslation: item.wordTranslation,
      contextTranslation: item.contextTranslation,
      timestamp: item.timestamp,
      sourceUrl: item.sourceUrl,
      sourceTitle: item.sourceTitle,
    },
    nativeLanguage: settings.targetLang,
    targetLanguage: settings.sourceLang,
    level: settings.learningLevel,
    shareAnonymousData: settings.shareAnonymousData,
    enqueuedAt: new Date().toISOString(),
  };
}

/**
 * Google OAuth in the service worker: Supabase returns an authorize URL; we open it in a
 * normal browser tab (not `launchWebAuthFlow`), watch for the redirect to
 * `chrome.identity.getRedirectURL()`, then PKCE exchange.
 *
 * `launchWebAuthFlow` often fails with “Authorization page could not be loaded” when Chrome’s
 * auth surface blocks Google; a regular tab behaves like normal browsing.
 *
 * Add `chrome.identity.getRedirectURL()` to Supabase → Authentication → Redirect URLs.
 */
function isWatchReturnUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    return (
      h === "youtu.be" ||
      h === "youtube.com" ||
      h.endsWith(".youtube.com") ||
      h === "netflix.com" ||
      h.endsWith(".netflix.com")
    );
  } catch {
    return false;
  }
}

function urlsAreEquivalent(a: string, b: string): boolean {
  try {
    return new URL(a).href === new URL(b).href;
  } catch {
    return false;
  }
}

async function focusWatchTabAfterGoogleSignIn(opts: {
  watchTabId?: number;
  watchWindowId?: number;
  returnUrl?: string;
}): Promise<void> {
  const { watchTabId, watchWindowId, returnUrl } = opts;
  if (typeof watchTabId !== "number") return;
  try {
    if (typeof watchWindowId === "number") {
      await chrome.windows.update(watchWindowId, { focused: true });
    }
    const raw = (returnUrl ?? "").trim();
    const target = raw && isWatchReturnUrl(raw) ? raw : undefined;
    if (target) {
      try {
        const tab = await chrome.tabs.get(watchTabId);
        const current = tab.url ?? "";
        if (!urlsAreEquivalent(current, target)) {
          await chrome.tabs.update(watchTabId, { active: true, url: target });
          return;
        }
      } catch {
        await chrome.tabs.update(watchTabId, { active: true, url: target });
        return;
      }
    }
    await chrome.tabs.update(watchTabId, { active: true });
  } catch (e) {
    console.warn("[LexiBites] focus watch tab after Google sign-in", e);
  }
}

async function googleOAuthSignIn(opts: {
  watchTabId?: number;
  watchWindowId?: number;
  returnUrl?: string;
} = {}): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase is not configured in this build." };
  }
  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Could not create Supabase client." };
  }
  const authClient = sb;

  const redirectTo =
    typeof chrome.identity?.getRedirectURL === "function"
      ? chrome.identity.getRedirectURL()
      : "";

  if (!redirectTo) {
    return {
      ok: false,
      error: "Chrome identity redirect URL unavailable (missing identity permission?).",
    };
  }

  let redirectOrigin: string;
  try {
    redirectOrigin = new URL(redirectTo).origin;
  } catch {
    return { ok: false, error: "Invalid Chrome OAuth redirect URL." };
  }

  const { data, error } = await authClient.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const authPageUrl = data?.url;
  if (!authPageUrl) {
    return { ok: false, error: "No OAuth URL returned from Supabase." };
  }

  return await new Promise((resolve) => {
    let settled = false;
    function finish(out: { ok: boolean; error?: string }) {
      if (settled) return;
      settled = true;
      resolve(out);
    }

    chrome.tabs.create({ url: authPageUrl, active: true }, (tab) => {
      const tabId = tab?.id;
      if (!tabId) {
        finish({ ok: false, error: "Could not open sign-in tab." });
        return;
      }

      const timeoutId = setTimeout(() => {
        cleanup();
        chrome.tabs.remove(tabId).catch(() => {});
        finish({ ok: false, error: "Google sign-in timed out." });
      }, 5 * 60 * 1000);

      function cleanup() {
        clearTimeout(timeoutId);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        chrome.tabs.onRemoved.removeListener(onRemoved);
      }

      function onRemoved(removedId: number) {
        if (removedId !== tabId) return;
        cleanup();
        finish({ ok: false, error: "Google sign-in was cancelled." });
      }

      async function onUpdated(
        updatedTabId: number,
        info: { url?: string },
      ) {
        if (updatedTabId !== tabId || !info.url) return;
        const tabUrl = info.url;

        let parsed: URL;
        try {
          parsed = new URL(tabUrl);
        } catch {
          return;
        }

        if (parsed.origin !== redirectOrigin) return;

        const denied = parsed.searchParams.get("error");
        if (
          denied === "access_denied" ||
          denied === "authorization_denied"
        ) {
          cleanup();
          chrome.tabs.remove(tabId).catch(() => {});
          finish({ ok: false, error: "Google sign-in was cancelled." });
          return;
        }

        const codeInHash = parsed.hash
          ? new URLSearchParams(parsed.hash.replace(/^#/, "")).get("code")
          : null;
        const code = parsed.searchParams.get("code") ?? codeInHash;
        if (!code) return;

        cleanup();
        chrome.tabs.remove(tabId).catch(() => {});

        const { error: sessionError } =
          await authClient.auth.exchangeCodeForSession(tabUrl);

        if (sessionError) {
          finish({
            ok: false,
            error: friendlyChromeIdentityOAuthError(
              sessionError.message.trim(),
            ),
          });
          return;
        }
        await focusWatchTabAfterGoogleSignIn(opts);
        finish({ ok: true });
      }

      chrome.tabs.onUpdated.addListener(onUpdated);
      chrome.tabs.onRemoved.addListener(onRemoved);
    });
  });
}

async function flushPendingCloudSyncFromQueue() {
  return flushCloudSyncQueue(async (entry) => {
    const sync = await saveBiteToBackend({
      bite: entry.bite,
      nativeLanguage: entry.nativeLanguage,
      targetLanguage: entry.targetLanguage,
      level: entry.level,
      shareAnonymousData: entry.shareAnonymousData,
    });
    return { ok: sync.ok };
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  void (async () => {
    try {
      const settings = await getSettings();
      const { sourceLang, targetLang } = settings;

      if (msg?.type === "FLUSH_PENDING_CLOUD_SYNC") {
        const out = await flushPendingCloudSyncFromQueue();
        sendResponse({ ok: true, flushed: out.flushed, remaining: out.remaining });
        return;
      }

      if (msg?.type === "BITE_SAVED" && msg.item) {
        if (!settings.cloudSyncEnabled || !isSupabaseConfigured()) {
          sendResponse({ ok: true, synced: false });
          return;
        }
        const item = msg.item as {
          id?: string;
          focusWord: string;
          sentenceContext?: string;
          wordTranslation?: string;
          contextTranslation?: string;
          timestamp?: number | null;
          sourceUrl?: string;
          sourceTitle?: string;
        };

        const sourceUrl = (item.sourceUrl || "").trim();
        const canCloudYoutube = Boolean(extractYoutubeVideoId(sourceUrl));

        const token = await getPersistedAccessTokenForRpc();
        if (settings.cloudSyncAccountOnly && !token) {
          if (!canCloudYoutube) {
            sendResponse({ ok: true, synced: false });
            return;
          }
          await enqueueCloudSyncRetry(queuedPayloadFromBiteItem(item, settings));
          sendResponse({
            ok: true,
            synced: false,
            syncQueued: true,
            focusWord: item.focusWord,
          });
          return;
        }

        const sync = await saveBiteToBackend({
          bite: item,
          nativeLanguage: settings.targetLang,
          targetLanguage: settings.sourceLang,
          level: settings.learningLevel,
          shareAnonymousData: settings.shareAnonymousData,
        });

        if (sync.ok) {
          await flushPendingCloudSyncFromQueue();
          sendResponse({
            ok: true,
            synced: true,
            syncError: undefined,
          });
          return;
        }

        const errMsg = sync.error || "";
        const queueIt =
          canCloudYoutube && isCloudSyncRetryableError(errMsg);
        if (queueIt) {
          await enqueueCloudSyncRetry(queuedPayloadFromBiteItem(item, settings));
        }

        sendResponse({
          ok: true,
          synced: false,
          syncError: errMsg,
          syncQueued: queueIt,
          focusWord: queueIt ? item.focusWord : undefined,
        });
        return;
      }

      if (msg?.type === "LEXI_CONTEXT_EXPLAIN_REQUEST") {
        const rawSentence = normalizeSpaces((msg as { sentence?: string }).sentence || "");
        const rawWord = normalizeSpaces((msg as { word?: string }).word || "");
        const sentenceTranslation = normalizeSpaces(
          (msg as { sentenceTranslation?: string }).sentenceTranslation || "",
        );
        const wordTranslation = normalizeSpaces(
          (msg as { wordTranslation?: string }).wordTranslation || "",
        );
        if (!rawSentence || !rawWord) {
          sendResponse({ ok: false, error: "Need the subtitle line and word." });
          return;
        }

        const cacheKey = makeCacheKey(
          `lexiExplain|${rawWord}|${rawSentence}|${sentenceTranslation}|${wordTranslation}`,
          sourceLang,
          targetLang,
        );
        const cachedNote = cacheGet(cacheKey);
        if (cachedNote !== null) {
          sendResponse({ ok: true, contextNote: cachedNote, cached: true });
          return;
        }

        const result = await openAiLexiContextExplain({
          sentenceSource: rawSentence,
          word: rawWord,
          sentenceTranslation,
          wordTranslation,
          sourceLang,
          targetLang,
          translateApiKey: settings.translateApiKey,
        });

        if (result.ok) {
          cacheSet(cacheKey, result.contextNote);
        }

        sendResponse(result);
        return;
      }

      if (
        msg?.type === "OPEN_URL_IN_NEW_TAB" &&
        typeof (msg as { url?: string }).url === "string"
      ) {
        const rawUrl = (msg as { url: string }).url.trim();
        if (
          rawUrl.startsWith("https://") ||
          rawUrl.startsWith("http://")
        ) {
          chrome.tabs.create({ url: rawUrl });
        }
        sendResponse({ ok: true });
        return;
      }

      if (msg?.type === "LEXIBITES_GOOGLE_SIGN_IN") {
        const tabId = sender.tab?.id;
        const windowId = sender.tab?.windowId;
        const returnUrl =
          typeof (msg as { returnUrl?: unknown }).returnUrl === "string"
            ? (msg as { returnUrl: string }).returnUrl.trim()
            : "";
        const result = await googleOAuthSignIn({
          watchTabId: typeof tabId === "number" ? tabId : undefined,
          watchWindowId: typeof windowId === "number" ? windowId : undefined,
          returnUrl: returnUrl || undefined,
        });
        sendResponse(result);
        return;
      }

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
        return;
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
