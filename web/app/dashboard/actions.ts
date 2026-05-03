"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function createDeck(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false as const, error: "Name required." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Not signed in." };

  const { data, error } = await supabase
    .from("study_decks")
    .insert({ user_id: user.id, name })
    .select("id")
    .single();

  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/dashboard/decks");
  return { ok: true as const, id: data.id };
}

export async function deleteDeck(deckId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Not signed in." };

  const { error } = await supabase.from("study_decks").delete().eq("id", deckId).eq("user_id", user.id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/dashboard/decks");
  return { ok: true as const };
}

export async function addWordToDeck(deckId: string, savedWordId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Not signed in." };

  const { count } = await supabase
    .from("deck_words")
    .select("id", { count: "exact", head: true })
    .eq("deck_id", deckId);

  const sortOrder = typeof count === "number" ? count : 0;

  const { error } = await supabase.from("deck_words").insert({
    deck_id: deckId,
    saved_word_id: savedWordId,
    sort_order: sortOrder,
  });

  if (error) return { ok: false as const, error: error.message };
  revalidatePath(`/dashboard/decks/${deckId}`);
  revalidatePath("/dashboard/decks");
  return { ok: true as const };
}

export async function removeWordFromDeck(deckId: string, savedWordId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Not signed in." };

  const { error } = await supabase
    .from("deck_words")
    .delete()
    .eq("deck_id", deckId)
    .eq("saved_word_id", savedWordId);

  if (error) return { ok: false as const, error: error.message };
  revalidatePath(`/dashboard/decks/${deckId}`);
  revalidatePath("/dashboard/decks");
  return { ok: true as const };
}
