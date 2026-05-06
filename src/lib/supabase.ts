import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = (
  typeof import.meta.env.VITE_SUPABASE_URL === "string"
    ? import.meta.env.VITE_SUPABASE_URL
    : ""
).trim();
const SUPABASE_ANON_KEY = (
  typeof import.meta.env.VITE_SUPABASE_ANON_KEY === "string"
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : ""
).trim();

const ANON_STORAGE_KEY = "lexibites_anonymous_id";

/** Session blob for @supabase/supabase-js (shared by popup + service worker RPC). */
export const LEXIBITES_AUTH_STORAGE_KEY = "lexibites-supabase-auth";

const chromeStorageAdapter = {
  getItem: async (key: string) => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return null;
    const data = await chrome.storage.local.get(key);
    const v = data[key];
    return v == null ? null : String(v);
  },
  setItem: async (key: string, value: string) => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return;
    await chrome.storage.local.set({ [key]: value });
  },
  removeItem: async (key: string) => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return;
    await chrome.storage.local.remove(key);
  },
};

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
}

/** Production page opened from email confirmation links (override in env for forks). */
export const DEFAULT_AUTH_EMAIL_REDIRECT = "https://lexibites.vercel.app";

/**
 * Confirmation / magic-link `redirect_to` target (HTTPS page you host).
 * Defaults to lexibites.vercel.app; set `VITE_SUPABASE_AUTH_REDIRECT_URL` to override.
 * Add the exact URL under Supabase → Authentication → URL Configuration → Redirect URLs.
 */
export function getAuthEmailRedirectTo(): string {
  const raw = (
    typeof import.meta.env.VITE_SUPABASE_AUTH_REDIRECT_URL === "string"
      ? import.meta.env.VITE_SUPABASE_AUTH_REDIRECT_URL
      : ""
  ).trim();

  const tryParse = (s: string): string | null => {
    try {
      const u = new URL(s);
      if (u.protocol !== "https:" && u.protocol !== "http:") return null;
      return u.href.replace(/\/$/, "") || u.origin;
    } catch {
      return null;
    }
  };

  if (raw) {
    const parsed = tryParse(raw);
    if (parsed) return parsed;
  }
  return DEFAULT_AUTH_EMAIL_REDIRECT;
}

/** Lexi web app login page (magic link / Google). Override with `VITE_WEB_LOGIN_URL`. */
export function getWebAppLoginPageUrl(): string {
  const raw = (
    typeof import.meta.env.VITE_WEB_LOGIN_URL === "string"
      ? import.meta.env.VITE_WEB_LOGIN_URL
      : ""
  ).trim();
  if (raw) {
    try {
      const u = new URL(raw);
      if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
      const path = u.pathname.replace(/\/$/, "") || "/";
      if (path === "/") {
        return `${u.origin}/login`;
      }
      return u.href;
    } catch {
      /* fall through */
    }
  }
  const base = getAuthEmailRedirectTo().replace(/\/$/, "");
  if (/\/login$/i.test(base)) return base;
  return `${base}/login`;
}

/** Same as {@link getWebAppLoginPageUrl} but adds `?next=` so the web app can return to a video tab after sign-in. */
export function getWebAppLoginPageUrlWithReturn(
  returnUrl: string | null | undefined,
): string {
  const base = getWebAppLoginPageUrl();
  const ret = (returnUrl ?? "").trim();
  if (!ret) return base;
  try {
    const u = new URL(base);
    u.searchParams.set("next", ret);
    return u.href;
  } catch {
    return base;
  }
}

/**
 * Single client for the extension UI: persists Supabase Auth in chrome.storage.local
 * so the service worker can read the same session for cloud save RPCs.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: LEXIBITES_AUTH_STORAGE_KEY,
        storage: chromeStorageAdapter,
      },
    });
  }
  return client;
}

function isSessionExpired(expiresAt: number | undefined): boolean {
  if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return false;
  const expMs = expiresAt > 1e12 ? expiresAt : expiresAt * 1000;
  return expMs < Date.now();
}

/**
 * Bearer for PostgREST when a user session exists (MV3 service worker).
 * Uses `auth.getSession()` first so the Supabase client can refresh an expired
 * access token from storage; the old path only read JSON and dropped valid
 * sessions whenever `expires_at` passed, which made the UI look signed-in
 * while the background still queued “sign in” cloud sync.
 */
export async function getPersistedAccessTokenForRpc(): Promise<string | null> {
  try {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.auth.getSession();
      if (error) {
        console.warn("[LexiBites] auth.getSession (RPC)", error.message);
      }
      const t = data.session?.access_token;
      if (typeof t === "string" && t.length > 0) return t;
    }
  } catch (e) {
    console.warn("[LexiBites] getPersistedAccessTokenForRpc getSession", e);
  }

  try {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return null;
    const data = await chrome.storage.local.get(LEXIBITES_AUTH_STORAGE_KEY);
    const raw = data[LEXIBITES_AUTH_STORAGE_KEY];
    if (typeof raw !== "string") return null;
    const session = JSON.parse(raw) as {
      access_token?: string;
      expires_at?: number;
    };
    if (typeof session.access_token !== "string") return null;
    if (isSessionExpired(session.expires_at)) return null;
    return session.access_token;
  } catch {
    return null;
  }
}

async function callSupabaseRpc(
  functionName: string,
  payload: Record<string, unknown>,
): Promise<{ data: unknown; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: "Supabase is not configured." };
  }
  const userJwt = await getPersistedAccessTokenForRpc();
  const bearer = userJwt ?? SUPABASE_ANON_KEY;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${bearer}`,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    return { data: null, error: text || `${res.status}` };
  }
  if (!text) return { data: null, error: null };
  try {
    const parsed = JSON.parse(text) as unknown;
    const data = Array.isArray(parsed) ? parsed[0] : parsed;
    return { data, error: null };
  } catch {
    return { data: null, error: "Invalid JSON from Supabase." };
  }
}

/** Stable random id per install; not tied to identity or browsing. */
export async function getOrCreateAnonymousId(): Promise<string> {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    const data = await chrome.storage.local.get([ANON_STORAGE_KEY]);
    const existing = data[ANON_STORAGE_KEY];
    if (typeof existing === "string" && existing.length >= 8) return existing;
  }
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    await chrome.storage.local.set({ [ANON_STORAGE_KEY]: id });
  }
  return id;
}

export type UserProfileRow = {
  id: string;
  auth_user_id?: string | null;
  share_anonymous_data: boolean;
  native_language: string;
  target_language: string;
  level: string | null;
};

export async function getOrCreateUserProfile(params: {
  nativeLanguage: string;
  targetLanguage: string;
  level?: string | null;
  shareAnonymousData: boolean;
}): Promise<{ ok: true; profile: UserProfileRow } | { ok: false; error: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase is not configured." };

  const anonymousId = await getOrCreateAnonymousId();
  const { data, error } = await sb.rpc("create_or_get_anonymous_user", {
    p_anonymous_id: anonymousId,
    p_native_language: params.nativeLanguage,
    p_target_language: params.targetLanguage,
    p_level: params.level ?? null,
    p_share_anonymous_data: params.shareAnonymousData,
  });

  if (error) {
    console.warn("[LexiBites] create_or_get_anonymous_user", error);
    return { ok: false, error: error.message || "Profile request failed." };
  }

  const row = data as Record<string, unknown> | null;
  if (!row || row.ok !== true) {
    const err = typeof row?.error === "string" ? row.error : "Profile request failed.";
    return { ok: false, error: err };
  }

  return {
    ok: true,
    profile: {
      id: String(row.id),
      auth_user_id: row.auth_user_id == null ? null : String(row.auth_user_id),
      share_anonymous_data: !!row.share_anonymous_data,
      native_language: String(row.native_language),
      target_language: String(row.target_language),
      level: row.level == null ? null : String(row.level),
    },
  };
}

export type BitePayload = {
  focusWord: string;
  sentenceContext?: string;
  wordTranslation?: string;
  contextTranslation?: string;
  timestamp?: number | null;
  sourceUrl?: string;
  sourceTitle?: string;
};

/** YouTube watch / shorts / youtu.be → video id; otherwise null. */
export function extractYoutubeVideoId(url: string): string | null {
  const u = (url || "").trim();
  if (!u) return null;
  try {
    const parsed = new URL(u);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      return id || null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host.endsWith(".youtube.com")) {
      if (parsed.pathname === "/watch") {
        return parsed.searchParams.get("v");
      }
      if (parsed.pathname.startsWith("/shorts/")) {
        return parsed.pathname.split("/")[2] || null;
      }
      if (parsed.pathname.startsWith("/live/")) {
        return parsed.pathname.split("/")[2] || null;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function saveBiteToBackend(params: {
  bite: BitePayload;
  nativeLanguage: string;
  targetLanguage: string;
  level?: string | null;
  shareAnonymousData: boolean;
}): Promise<{ ok: true; biteId?: string; shared: boolean } | { ok: false; error: string }> {
  const sourceUrl = (params.bite.sourceUrl || "").trim();
  const platformVideoId = extractYoutubeVideoId(sourceUrl);
  if (!platformVideoId) {
    return { ok: false, error: "Only YouTube bites sync to the cloud for now." };
  }

  const anonymousId = await getOrCreateAnonymousId();
  const { data, error } = await callSupabaseRpc("save_bite", {
    p_anonymous_id: anonymousId,
    p_native_language: params.nativeLanguage,
    p_target_language: params.targetLanguage,
    p_level: params.level ?? null,
    p_share_anonymous_data: params.shareAnonymousData,
    p_platform: "youtube",
    p_platform_video_id: platformVideoId,
    p_video_title: (params.bite.sourceTitle || "").trim() || null,
    p_video_url: sourceUrl || null,
    p_detected_language: null,
    p_focus_word: params.bite.focusWord,
    p_sentence_context: params.bite.sentenceContext ?? null,
    p_word_translation: params.bite.wordTranslation ?? null,
    p_context_translation: params.bite.contextTranslation ?? null,
    p_timestamp_seconds:
      typeof params.bite.timestamp === "number" ? params.bite.timestamp : null,
    p_source_url: sourceUrl || null,
    p_source_title: (params.bite.sourceTitle || "").trim() || null,
  });

  if (error) {
    console.warn("[LexiBites] save_bite", error);
    return { ok: false, error: error };
  }

  const row = data as Record<string, unknown> | null;
  if (!row || row.ok !== true) {
    const err = typeof row?.error === "string" ? row.error : "Save failed.";
    return { ok: false, error: err };
  }

  return {
    ok: true,
    biteId: typeof row.bite_id === "string" ? row.bite_id : undefined,
    shared: !!row.shared,
  };
}

export type PopularWord = { word: string; count: number };

export async function getVideoInsights(params: {
  platformVideoId: string;
  targetLanguage: string;
}): Promise<
  | { ok: true; totalSharedBites: number; popularWords: PopularWord[] }
  | { ok: false; error: string }
> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase is not configured." };

  const { data, error } = await sb.rpc("get_video_insights", {
    p_platform_video_id: params.platformVideoId,
    p_target_language: params.targetLanguage,
  });

  if (error) {
    console.warn("[LexiBites] get_video_insights", error);
    return { ok: false, error: error.message || "Insights request failed." };
  }

  const row = data as Record<string, unknown> | null;
  if (!row || row.ok !== true) {
    const err = typeof row?.error === "string" ? row.error : "Insights request failed.";
    return { ok: false, error: err };
  }

  const raw = row.popularWords;
  const popularWords: PopularWord[] = Array.isArray(raw)
    ? raw
        .map((x) => {
          const o = x as Record<string, unknown>;
          return {
            word: String(o.word ?? ""),
            count: Number(o.count ?? 0),
          };
        })
        .filter((x) => x.word)
    : [];

  return {
    ok: true,
    totalSharedBites: Number(row.totalSharedBites ?? 0),
    popularWords,
  };
}

export type RecommendedVideo = {
  title: string | null;
  url: string | null;
  platformVideoId: string;
  totalSharedBites: number;
  topWords: PopularWord[];
};

export async function getRecommendations(params: {
  targetLanguage: string;
  level?: string | null;
}): Promise<{ ok: true; videos: RecommendedVideo[] } | { ok: false; error: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase is not configured." };

  const { data, error } = await sb.rpc("get_recommendations", {
    p_target_language: params.targetLanguage,
    p_level: params.level ?? null,
  });

  if (error) {
    console.warn("[LexiBites] get_recommendations", error);
    return { ok: false, error: error.message || "Recommendations failed." };
  }

  const row = data as Record<string, unknown> | null;
  if (!row || row.ok !== true) {
    const err = typeof row?.error === "string" ? row.error : "Recommendations failed.";
    return { ok: false, error: err };
  }

  const rawVideos = row.videos;
  const videos: RecommendedVideo[] = Array.isArray(rawVideos)
    ? rawVideos.map((v) => {
        const o = v as Record<string, unknown>;
        const tw = o.topWords;
        const topWords: PopularWord[] = Array.isArray(tw)
          ? tw
              .map((x) => {
                const w = x as Record<string, unknown>;
                return { word: String(w.word ?? ""), count: Number(w.count ?? 0) };
              })
              .filter((x) => x.word)
          : [];
        return {
          title: o.title == null ? null : String(o.title),
          url: o.url == null ? null : String(o.url),
          platformVideoId: String(o.platformVideoId ?? ""),
          totalSharedBites: Number(o.totalSharedBites ?? 0),
          topWords,
        };
      })
    : [];

  return { ok: true, videos };
}
