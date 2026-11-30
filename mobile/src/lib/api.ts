import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from '@/lib/supabase';
import type { ChatMessage, ChatSession, Profile, SavedWord, StudyDeck } from '@/lib/types';

async function userId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Not signed in');
  return data.user.id;
}

// ---------- Profile ----------

export async function getProfile(): Promise<Profile | null> {
  const id = await userId();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, target_language, native_language, learning_languages')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateProfile(patch: Partial<Pick<Profile, 'display_name' | 'native_language' | 'learning_languages'>>) {
  const id = await userId();
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  if (error) throw error;
}

// ---------- Bites (saved_words) ----------

const BITE_COLUMNS =
  'id, user_id, word, translation, context_sentence, source_url, video_title, language, source_language, media_time_seconds, media_end_seconds, created_at';

export async function listBites(limit = 200): Promise<SavedWord[]> {
  const { data, error } = await supabase
    .from('saved_words')
    .select(BITE_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as SavedWord[];
}

export async function getBite(id: string): Promise<SavedWord | null> {
  const { data, error } = await supabase.from('saved_words').select(BITE_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as SavedWord | null;
}

export async function addBite(input: {
  word: string;
  translation?: string | null;
  context_sentence?: string | null;
  source_language?: string | null;
  language?: string | null;
}): Promise<SavedWord> {
  const user_id = await userId();
  const { data, error } = await supabase
    .from('saved_words')
    .insert({ user_id, video_title: null, source_url: null, ...input })
    .select(BITE_COLUMNS)
    .single();
  if (error) throw error;
  return data as SavedWord;
}

export async function deleteBite(id: string) {
  const { error } = await supabase.from('saved_words').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Decks ----------

export async function listDecks(): Promise<(StudyDeck & { word_count: number })[]> {
  const { data, error } = await supabase
    .from('study_decks')
    .select('id, user_id, name, created_at, updated_at, deck_words(count)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((d: any) => ({ ...d, word_count: d.deck_words?.[0]?.count ?? 0 }));
}

export async function createDeck(name: string): Promise<StudyDeck> {
  const user_id = await userId();
  const { data, error } = await supabase.from('study_decks').insert({ user_id, name }).select().single();
  if (error) throw error;
  return data as StudyDeck;
}

export async function addBiteToDeck(deckId: string, savedWordId: string) {
  const { error } = await supabase
    .from('deck_words')
    .upsert({ deck_id: deckId, saved_word_id: savedWordId }, { onConflict: 'deck_id,saved_word_id', ignoreDuplicates: true });
  if (error) throw error;
}

// ---------- Lexi chat ----------

export async function startChatFromBite(bite: SavedWord): Promise<ChatSession> {
  const user_id = await userId();
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({
      user_id,
      word: bite.word,
      translation: bite.translation,
      context_sentence: bite.context_sentence,
      source_url: bite.source_url,
      video_title: bite.video_title,
      language: bite.language,
      source_language: bite.source_language,
      opened_via_toolbar: false,
    })
    .select()
    .single();
  if (error) throw error;
  return data as ChatSession;
}

/** Open chat without a tapped word, the same way the extension's toolbar button does. */
export async function startOpenChat(language: string | null): Promise<ChatSession> {
  const user_id = await userId();
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({
      user_id,
      word: 'Chat',
      context_sentence: null,
      language,
      source_language: 'auto',
      opened_via_toolbar: true,
    })
    .select()
    .single();
  if (error) throw error;
  return data as ChatSession;
}

export async function getChatSession(id: string): Promise<ChatSession | null> {
  const { data, error } = await supabase.from('chat_sessions').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as ChatSession | null;
}

export async function listMessages(sessionId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, session_id, role, content, created_at')
    .eq('session_id', sessionId)
    .neq('role', 'system')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ChatMessage[];
}

/** Calls the existing `lexi-chat` Edge Function. An empty message asks Lexi for her first reply. */
export async function askLexi(sessionId: string, message: string): Promise<{ text: string; savedWord?: boolean }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sign in to chat with Lexi.');
  const res = await fetch(`${SUPABASE_URL}/functions/v1/lexi-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ session_id: sessionId, message }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body?.ok) throw new Error(body?.error ?? 'Lexi could not respond right now.');
  return { text: String(body.message ?? ''), savedWord: Boolean(body.saved_word) };
}

// ---------- Derived stats ----------

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Consecutive days (ending today or yesterday) with at least one saved bite. */
export function streakFromBites(bites: SavedWord[]): number {
  const days = new Set(bites.map((b) => dayKey(b.created_at)));
  const cursor = new Date();
  if (!days.has(dayKey(cursor.toISOString()))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor.toISOString()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function bitesThisWeek(bites: SavedWord[]): number {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return bites.filter((b) => new Date(b.created_at).getTime() >= weekAgo).length;
}

/** Shows the learner has saved from, most recent first. */
export function recentShows(bites: SavedWord[], max = 4) {
  const byTitle = new Map<string, { title: string; count: number; last: string; sourceUrl: string | null }>();
  for (const b of bites) {
    const title = b.video_title?.trim();
    if (!title) continue;
    const entry = byTitle.get(title);
    if (entry) entry.count += 1;
    else byTitle.set(title, { title, count: 1, last: b.created_at, sourceUrl: b.source_url });
  }
  return [...byTitle.values()].slice(0, max);
}
