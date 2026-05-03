"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createDeck(name: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
  const trimmed = name.trim();
  if (!trimmed) return { error: "Name required" as const };
  const { data, error } = await supabase
    .from("study_decks")
    .insert({ user_id: user.id, name: trimmed })
    .select("id")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/dashboard/decks");
  return { data: { id: data.id } };
}

export async function createDeckFromForm(formData: FormData) {
  const name = String(formData.get("name") ?? "");
  const result = await createDeck(name);
  if ("error" in result) return;
  if ("data" in result && result.data?.id) {
    redirect(`/dashboard/decks/${result.data.id}`);
  }
}

export async function renameDeck(deckId: string, name: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
  const trimmed = name.trim();
  if (!trimmed) return { error: "Name required" as const };
  const { error } = await supabase
    .from("study_decks")
    .update({ name: trimmed })
    .eq("id", deckId)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/decks");
  revalidatePath(`/dashboard/decks/${deckId}`);
  return { ok: true as const };
}

export async function deleteDeck(deckId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
  const { error } = await supabase
    .from("study_decks")
    .delete()
    .eq("id", deckId)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/decks");
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function deleteDeckForm(formData: FormData) {
  const id = String(formData.get("deckId") ?? "");
  if (!id) return;
  const r = await deleteDeck(id);
  if ("error" in r && r.error) return;
  redirect("/dashboard/decks");
}

export async function addWordToDeck(deckId: string, savedWordId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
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
  if (error) {
    if (error.code === "23505")
      return { error: "Word is already in this deck" as const };
    return { error: error.message };
  }
  revalidatePath("/dashboard/decks");
  revalidatePath(`/dashboard/decks/${deckId}`);
  revalidatePath("/dashboard/words");
  return { ok: true as const };
}

export async function removeWordFromDeck(
  deckId: string,
  deckWordId: string,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
  const { error } = await supabase
    .from("deck_words")
    .delete()
    .eq("id", deckWordId)
    .eq("deck_id", deckId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/decks/${deckId}`);
  revalidatePath("/dashboard/decks");
  return { ok: true as const };
}
