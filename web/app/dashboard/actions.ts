"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createDeckFromForm(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/dashboard/decks");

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
  redirect("/dashboard/decks");
}

export async function deleteDeckForm(formData: FormData) {
  const deckId = String(formData.get("deckId") ?? "");
  if (!deckId) redirect("/dashboard/decks");

  const supabase = await createClient();
  await supabase.from("study_decks").delete().eq("id", deckId);

  revalidatePath("/dashboard/decks");
  redirect("/dashboard/decks");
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
}): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to edit words." };

  const word = input.word.trim();
  if (!word) return { error: "Word is required." };

  const { error } = await supabase
    .from("saved_words")
    .update({
      word,
      translation: emptyToNull(input.translation),
      context_sentence: emptyToNull(input.context_sentence),
      language: emptyToNull(input.language),
      source_language: emptyToNull(input.source_language),
      video_title: emptyToNull(input.video_title),
      source_url: emptyToNull(input.source_url),
    })
    .eq("id", input.id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/words");
  revalidatePath("/dashboard/watch");
  revalidatePath("/dashboard/decks", "layout");

  return { ok: true };
}
