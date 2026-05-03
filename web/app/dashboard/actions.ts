"use server";

import {
  isAllowedLanguageCode,
  normalizeLanguageCodes,
} from "@/lib/languageOptions";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** Only in-app dashboard paths (avoid open redirects). */
function safeDeckFormRedirect(raw: string, fallback: string): string {
  const path = raw.trim().split("#")[0]?.split("?")[0] ?? "";
  if (path === "/dashboard" || path.startsWith("/dashboard/")) return raw.trim() || fallback;
  return fallback;
}

export async function createDeckFromForm(formData: FormData) {
  const returnTo = safeDeckFormRedirect(
    String(formData.get("returnTo") ?? ""),
    "/dashboard/decks",
  );
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(returnTo);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/decks");

  const { error } = await supabase
    .from("study_decks")
    .insert({ user_id: user.id, name });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/dashboard/decks");
  revalidatePath("/dashboard");
  redirect(returnTo);
}

export async function deleteDeckForm(formData: FormData) {
  const deckId = String(formData.get("deckId") ?? "");
  if (!deckId) redirect("/dashboard/decks");

  const supabase = await createClient();
  await supabase.from("study_decks").delete().eq("id", deckId);

  revalidatePath("/dashboard/decks");
  redirect("/dashboard/decks");
}

export async function createDeckAndAddSavedWord(input: {
  name: string;
  savedWordId: string;
}): Promise<{ ok: true; deckId: string } | { error: string }> {
  const name = input.name.trim();
  if (!name) return { error: "Deck name is required." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to create a deck." };

  const { data: deck, error: deckErr } = await supabase
    .from("study_decks")
    .insert({ user_id: user.id, name })
    .select("id")
    .single();

  if (deckErr || !deck?.id) {
    return { error: deckErr?.message ?? "Could not create deck." };
  }

  const { error: linkErr } = await supabase.from("deck_words").insert({
    deck_id: deck.id,
    saved_word_id: input.savedWordId,
    sort_order: 0,
  });

  if (linkErr) {
    return { error: linkErr.message };
  }

  revalidatePath("/dashboard/decks");
  revalidatePath(`/dashboard/decks/${deck.id}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/watch", "layout");

  return { ok: true as const, deckId: deck.id };
}

export async function createDeckWithWords(input: {
  name: string;
  savedWordIds: string[];
}): Promise<{ ok: true; deckId: string } | { error: string }> {
  const name = input.name.trim();
  if (!name) return { error: "Deck name is required." };

  const uniqueIds = [...new Set(input.savedWordIds.filter(Boolean))];

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to create a deck." };

  const { data: deck, error: deckErr } = await supabase
    .from("study_decks")
    .insert({ user_id: user.id, name })
    .select("id")
    .single();

  if (deckErr || !deck?.id) {
    return { error: deckErr?.message ?? "Could not create deck." };
  }

  if (uniqueIds.length > 0) {
    const rows = uniqueIds.map((saved_word_id, sort_order) => ({
      deck_id: deck.id,
      saved_word_id,
      sort_order,
    }));
    const { error: linkErr } = await supabase.from("deck_words").insert(rows);
    if (linkErr) {
      await supabase.from("study_decks").delete().eq("id", deck.id);
      return { error: linkErr.message };
    }
  }

  revalidatePath("/dashboard/decks");
  revalidatePath(`/dashboard/decks/${deck.id}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/watch", "layout");

  return { ok: true as const, deckId: deck.id };
}

export async function addWordToDeck(deckId: string, savedWordId: string) {
  const supabase = await createClient();

  const { data: maxRow } = await supabase
    .from("deck_words")
    .select("sort_order")
    .eq("deck_id", deckId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (maxRow?.sort_order ?? -1) + 1;

  const { error } = await supabase.from("deck_words").insert({
    deck_id: deckId,
    saved_word_id: savedWordId,
    sort_order: nextOrder,
  });

  if (error) return { error: error.message as string };
  revalidatePath(`/dashboard/decks/${deckId}`);
  return { ok: true as const };
}

export async function removeWordFromDeck(deckId: string, deckWordId: string) {
  const supabase = await createClient();
  await supabase.from("deck_words").delete().eq("id", deckWordId);
  revalidatePath(`/dashboard/decks/${deckId}`);
}

function emptyToNull(v: string | undefined | null): string | null {
  const t = (v ?? "").trim();
  return t.length ? t : null;
}

export async function updateSavedWord(input: {
  id: string;
  word: string;
  translation?: string | null;
  context_sentence?: string | null;
  language?: string | null;
  source_language?: string | null;
  video_title?: string | null;
  source_url?: string | null;
  /** When both are finite numbers, clip bounds are updated together. */
  media_time_seconds?: number;
  media_end_seconds?: number;
}): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to edit words." };

  const word = input.word.trim();
  if (!word) return { error: "Word is required." };

  const patch: Record<string, unknown> = {
    word,
    translation: emptyToNull(input.translation),
    context_sentence: emptyToNull(input.context_sentence),
    language: emptyToNull(input.language),
    source_language: emptyToNull(input.source_language),
    video_title: emptyToNull(input.video_title),
    source_url: emptyToNull(input.source_url),
  };

  if (
    typeof input.media_time_seconds === "number" &&
    Number.isFinite(input.media_time_seconds) &&
    typeof input.media_end_seconds === "number" &&
    Number.isFinite(input.media_end_seconds)
  ) {
    if (input.media_end_seconds <= input.media_time_seconds) {
      return { error: "Clip end must be after clip start." };
    }
    if (input.media_time_seconds < 0) {
      return { error: "Clip start must be zero or positive." };
    }
    patch.media_time_seconds = input.media_time_seconds;
    patch.media_end_seconds = input.media_end_seconds;
  }

  const { error } = await supabase
    .from("saved_words")
    .update(patch)
    .eq("id", input.id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/words");
  revalidatePath("/dashboard/watch", "layout");
  revalidatePath("/dashboard/decks", "layout");

  return { ok: true };
}

export async function deleteSavedWord(
  id: string,
): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to delete words." };

  const { error } = await supabase
    .from("saved_words")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/words");
  revalidatePath("/dashboard/watch", "layout");
  revalidatePath("/dashboard/decks", "layout");

  return { ok: true };
}

export async function updateSavedWordMediaSegment(input: {
  id: string;
  media_time_seconds: number;
  media_end_seconds: number;
}): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to edit segments." };

  const start = Number(input.media_time_seconds);
  const end = Number(input.media_end_seconds);
  if (!Number.isFinite(start) || start < 0) {
    return { error: "Start time must be a non-negative number." };
  }
  if (!Number.isFinite(end) || end <= start) {
    return { error: "End time must be greater than start." };
  }

  const { error } = await supabase
    .from("saved_words")
    .update({
      media_time_seconds: start,
      media_end_seconds: end,
    })
    .eq("id", input.id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/words");
  revalidatePath("/dashboard/watch", "layout");
  revalidatePath("/dashboard/decks", "layout");

  return { ok: true };
}

export async function updateLearningProfile(input: {
  displayName: string;
  nativeLanguage: string;
  learningLanguages: string[];
}): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update your profile." };

  const native = input.nativeLanguage.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  if (!native || !isAllowedLanguageCode(native)) {
    return { error: "Pick a valid native language." };
  }

  const learning = normalizeLanguageCodes(input.learningLanguages);
  if (!learning.length) {
    return { error: "Choose at least one language you are learning." };
  }

  const display = input.displayName.trim().slice(0, 160);
  const primary = learning[0]!;

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: display.length ? display : null,
      native_language: native,
      learning_languages: learning,
      target_language: primary,
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/profile");
  return { ok: true };
}
