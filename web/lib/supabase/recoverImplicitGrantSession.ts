"use client";

import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/env";

const RECOVERY_STORAGE_KEY = "sb-implicit-oauth-recovery";

/**
 * `createBrowserClient` (@supabase/ssr) forces `flowType: "pkce"`. When Supabase sends
 * users back to Site URL with `#access_token=…` (implicit grant), GoTrue throws
 * "Not a valid PKCE flow url" and never saves a session. Use a throwaway implicit client
 * to run `initialize()`, read tokens, then hand them to the real cookie-backed client.
 */
export async function readImplicitGrantTokensFromUrl(): Promise<{
  access_token: string;
  refresh_token: string;
} | null> {
  if (typeof window === "undefined") return null;
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key) return null;

  const recovery = createSupabaseJsClient(url, key, {
    auth: {
      flowType: "implicit",
      persistSession: true,
      detectSessionInUrl: true,
      autoRefreshToken: false,
      storageKey: RECOVERY_STORAGE_KEY,
      storage: window.localStorage,
    },
  });

  const { error } = await recovery.auth.initialize();
  if (error) return null;

  const session = (await recovery.auth.getSession()).data.session;
  const access_token = session?.access_token;
  const refresh_token = session?.refresh_token;
  if (!access_token || !refresh_token) return null;

  try {
    await recovery.auth.signOut({ scope: "local" });
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(RECOVERY_STORAGE_KEY);
  } catch {
    /* ignore */
  }

  return { access_token, refresh_token };
}
