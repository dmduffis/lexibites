import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

export type LexiProfile = {
  id: string;
  display_name: string | null;
  target_language: string | null;
  native_language: string | null;
};

export type SavedWordRow = {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  source_url: string | null;
  video_title: string | null;
  /** Learner gloss / UI language (e.g. en) — not the subtitle language. */
  language: string | null;
  /** Subtitle / tapped-word language (e.g. ar, es). */
  source_language: string | null;
  created_at: string;
  /** Video time in seconds when saved (extension). */
  media_time_seconds?: number | null;
  media_end_seconds?: number | null;
};

export type ChatSessionRow = {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  /** Full subtitle line translated into the learner's language (when available). */
  sentence_translation: string | null;
  source_url: string | null;
  video_title: string | null;
  /** UI translation target (e.g. en). */
  language: string | null;
  /** Subtitle / tapped-word language (e.g. es) — Lexi examples use this. */
  source_language: string | null;
  opened_via_toolbar: boolean;
  created_at: string;
};

export type ChatMessageRow = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
};

function requireClient(): SupabaseClient | null {
  return getSupabaseClient();
}

/** Best-effort name from Supabase Auth user_metadata (OAuth / IdP). */
function displayNameFromUserMetadata(
  meta: Record<string, unknown> | undefined,
): string | null {
  if (!meta) return null;
  const pick = (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t.length ? t : null;
  };
  const full = pick(meta.full_name);
  if (full) return full;
  const nameVal = meta.name;
  if (typeof nameVal === "string") return pick(nameVal);
  if (nameVal && typeof nameVal === "object" && "full_name" in nameVal) {
    const fn = pick((nameVal as { full_name?: unknown }).full_name);
    if (fn) return fn;
  }
  const given = pick(meta.given_name);
  if (given) return given;
  return null;
}

/**
 * If profiles.display_name is empty, copy from auth user_metadata so Lexi can greet by name.
 * Safe to call on every session refresh (no overwrite once set).
 */
export async function ensureProfileDisplayNameFromAuth(): Promise<void> {
  const sb = requireClient();
  if (!sb) return;
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return;
  const fromMeta = displayNameFromUserMetadata(
    user.user_metadata as Record<string, unknown>,
  );
  if (!fromMeta) return;

  const { data: row } = await sb
    .from("profiles")
    .select("id, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (row?.display_name?.trim()) return;

  const patch = {
    display_name: fromMeta,
    updated_at: new Date().toISOString(),
  };

  if (!row) {
    await sb.from("profiles").insert({
      id: user.id,
      ...patch,
      native_language: "en",
      target_language: "en",
    });
    return;
  }

  await sb.from("profiles").update(patch).eq("id", user.id);
}

export async function fetchLexiProfile(): Promise<LexiProfile | null> {
  const sb = requireClient();
  if (!sb) return null;
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb
    .from("profiles")
    .select("id, display_name, target_language, native_language")
    .eq("id", user.id)
    .maybeSingle();
  return data as LexiProfile | null;
}

export async function upsertLexiProfile(patch: {
  display_name?: string | null;
  target_language?: string | null;
  native_language?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const sb = requireClient();
  if (!sb) return { ok: false, error: "Supabase not configured." };
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to update your profile." };
  const { error } = await sb.from("profiles").upsert(
    {
      id: user.id,
      ...patch,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function insertSavedWord(row: {
  word: string;
  translation?: string;
  context_sentence?: string;
  source_url?: string;
  video_title?: string;
  /** Gloss / UI language (targetLang). */
  language?: string;
  /** Subtitle language (sourceLang), e.g. ar, es. */
  source_language?: string | null;
  /** Segment start (seconds). */
  media_time_seconds?: number | null;
  /** Segment end (seconds). */
  media_end_seconds?: number | null;
}): Promise<
  { ok: true; id: string } | { ok: false; error: string }
> {
  const sb = requireClient();
  if (!sb) return { ok: false, error: "Supabase not configured." };
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to save words to the cloud." };

  const mediaStart =
    typeof row.media_time_seconds === "number" &&
    Number.isFinite(row.media_time_seconds)
      ? row.media_time_seconds
      : null;
  let mediaEnd =
    typeof row.media_end_seconds === "number" &&
    Number.isFinite(row.media_end_seconds)
      ? row.media_end_seconds
      : null;
  if (mediaStart != null && mediaEnd == null) mediaEnd = mediaStart + 4;
  if (mediaStart != null && mediaEnd != null && mediaEnd <= mediaStart) {
    mediaEnd = mediaStart + 2;
  }

  const { data, error } = await sb
    .from("saved_words")
    .insert({
      user_id: user.id,
      word: row.word,
      translation: row.translation ?? null,
      context_sentence: row.context_sentence ?? null,
      source_url: row.source_url ?? null,
      video_title: row.video_title ?? null,
      language: row.language ?? null,
      source_language: row.source_language ?? null,
      media_time_seconds: mediaStart,
      media_end_seconds: mediaEnd,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "Save failed." };
  return { ok: true, id: data.id as string };
}

export async function createChatSession(row: {
  word: string;
  translation?: string;
  context_sentence?: string;
  sentence_translation?: string;
  source_url?: string;
  video_title?: string;
  language?: string;
  /** ISO-ish subtitle/source language (language of the word on screen). */
  source_language?: string;
  /** Player chat icon — not a word tap; Lexi must greet, not explain placeholder "Chat". */
  opened_via_toolbar?: boolean;
}): Promise<{ ok: true; session: ChatSessionRow } | { ok: false; error: string }> {
  const sb = requireClient();
  if (!sb) return { ok: false, error: "Supabase not configured." };
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to chat with Lexi." };

  const { data, error } = await sb
    .from("chat_sessions")
    .insert({
      user_id: user.id,
      word: row.word,
      translation: row.translation ?? null,
      context_sentence: row.context_sentence ?? null,
      sentence_translation: row.sentence_translation ?? null,
      source_url: row.source_url ?? null,
      video_title: row.video_title ?? null,
      language: row.language ?? null,
      source_language: row.source_language ?? null,
      opened_via_toolbar: row.opened_via_toolbar === true,
    })
    .select()
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not start chat." };
  }
  return { ok: true, session: data as ChatSessionRow };
}

export async function fetchChatMessages(
  sessionId: string,
): Promise<ChatMessageRow[]> {
  const sb = requireClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("chat_messages")
    .select("id, role, content, created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return data as ChatMessageRow[];
}

function functionsBaseUrl(): string | null {
  if (!isSupabaseConfigured()) return null;
  const raw = (
    typeof import.meta.env.VITE_SUPABASE_URL === "string"
      ? import.meta.env.VITE_SUPABASE_URL
      : ""
  ).trim();
  if (!raw) return null;
  return raw.replace(/\/$/, "");
}

const LEXI_CHAT_TIMEOUT_MS = 90_000;

export async function sendLexiChatMessage(params: {
  sessionId: string;
  /** Empty string = bootstrap first Lexi reply from session context only */
  message: string;
}): Promise<
  | { ok: true; text: string; savedWord?: boolean }
  | { ok: false; error: string }
> {
  const sb = requireClient();
  if (!sb) return { ok: false, error: "Supabase not configured." };
  const {
    data: { session },
  } = await sb.auth.getSession();
  const token = session?.access_token;
  if (!token) return { ok: false, error: "Sign in to use Lexi chat." };

  const base = functionsBaseUrl();
  if (!base) return { ok: false, error: "Missing Supabase URL." };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LEXI_CHAT_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${base}/functions/v1/lexi-chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey:
          (typeof import.meta.env.VITE_SUPABASE_ANON_KEY === "string"
            ? import.meta.env.VITE_SUPABASE_ANON_KEY
            : "") || "",
      },
      body: JSON.stringify({
        session_id: params.sessionId,
        message: params.message,
      }),
      signal: controller.signal,
    });
  } catch (e: unknown) {
    clearTimeout(timer);
    const aborted =
      (typeof DOMException !== "undefined" &&
        e instanceof DOMException &&
        e.name === "AbortError") ||
      (e instanceof Error && e.name === "AbortError");
    if (aborted) {
      return {
        ok: false,
        error:
          "Lexi timed out. Deploy the `lexi-chat` Edge Function and set OPENAI_API_KEY in Supabase secrets.",
      };
    }
    const msg = e instanceof Error ? e.message : "Network error.";
    return { ok: false, error: msg };
  }
  clearTimeout(timer);

  let json: {
    ok?: boolean;
    message?: string;
    error?: string;
    saved_word?: boolean;
  };
  try {
    json = (await res.json()) as {
      ok?: boolean;
      message?: string;
      error?: string;
      saved_word?: boolean;
    };
  } catch {
    return { ok: false, error: `Bad response from Lexi (${res.status}).` };
  }

  if (!res.ok) {
    return { ok: false, error: json.error || `Request failed (${res.status})` };
  }
  if (!json.ok || typeof json.message !== "string") {
    return { ok: false, error: json.error || "Unexpected response." };
  }
  return {
    ok: true,
    text: json.message,
    savedWord: json.saved_word === true,
  };
}
