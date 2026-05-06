"use client";

import { createClient } from "@/lib/supabase/client";
import {
  clearPostLoginNext,
  readPostLoginNext,
} from "@/lib/postLoginNextClient";
import {
  OAUTH_CANCELLED_QUERY,
  OAUTH_CANCELLED_VALUE,
} from "@/lib/oauthCancelled";
import { readImplicitGrantTokensFromUrl } from "@/lib/supabase/recoverImplicitGrantSession";
import {
  resolvePostLoginRedirectUrl,
  sanitizePostLoginNextParam,
} from "@/lib/postLoginRedirect";
import { useEffect } from "react";

function urlHasOAuthPayload(): boolean {
  if (typeof window === "undefined") return false;
  const q = new URLSearchParams(window.location.search);
  if (q.has("code")) return true;
  if (q.has("error") && !q.has("code")) return true;
  const h = window.location.hash;
  if (!h || h.length <= 1) return false;
  const params = new URLSearchParams(h.slice(1));
  return (
    params.has("access_token") ||
    params.has("error") ||
    params.has("error_description")
  );
}

function parseImplicitTokensFromHashManual(): {
  access_token: string;
  refresh_token: string;
} | null {
  const raw = window.location.hash?.replace(/^#/, "") ?? "";
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token || !refresh_token) return null;
  return { access_token, refresh_token };
}

function redirectToLoginOAuthCancelled() {
  const nextQuery =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("next")
      : null;
  const rawStored = readPostLoginNext(nextQuery);
  clearPostLoginNext();
  const qs = new URLSearchParams({
    [OAUTH_CANCELLED_QUERY]: OAUTH_CANCELLED_VALUE,
  });
  if (rawStored?.trim()) {
    qs.set("next", sanitizePostLoginNextParam(rawStored.trim()));
  }
  window.location.replace(`/login?${qs.toString()}`);
}

/**
 * Supabase may redirect to Site URL (`/`) with `#access_token=…` instead of
 * `/auth/callback?code=…`. The default SSR browser client is PKCE-only and will not
 * accept implicit fragments — recover tokens and sync into the cookie-backed client.
 */
export function PostOAuthRedirect() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const search = window.location.search;
    const q = new URLSearchParams(search);
    if (q.has("code")) {
      window.location.replace(`/auth/callback${search}`);
      return;
    }

    if (!urlHasOAuthPayload()) return;

    void (async () => {
      const tokensFromHashBeforeInit = parseImplicitTokensFromHashManual();
      const qSearch = new URLSearchParams(window.location.search);
      const hashRaw = window.location.hash.replace(/^#/, "");
      const hashParams = hashRaw ? new URLSearchParams(hashRaw) : null;
      const oauthErrorCode =
        qSearch.get("error") ?? hashParams?.get("error") ?? null;

      if (oauthErrorCode && !qSearch.has("code") && !tokensFromHashBeforeInit) {
        redirectToLoginOAuthCancelled();
        return;
      }

      const main = createClient();
      let session = (await main.auth.getSession()).data.session;

      if (!session) {
        await new Promise((r) => setTimeout(r, 80));
        session = (await main.auth.getSession()).data.session;
      }

      if (!session) {
        const tokens =
          (await readImplicitGrantTokensFromUrl()) ?? tokensFromHashBeforeInit;
        if (tokens) {
          await main.auth.setSession({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
          });
          session = (await main.auth.getSession()).data.session;
        }
      }

      if (!session) return;

      const nextQuery = new URLSearchParams(window.location.search).get("next");
      const rawStored = readPostLoginNext(nextQuery);
      clearPostLoginNext();

      const nextParam = rawStored
        ? sanitizePostLoginNextParam(rawStored)
        : null;
      const target = resolvePostLoginRedirectUrl(
        nextParam,
        window.location.origin,
      );
      window.location.replace(target);
    })();
  }, []);

  return null;
}
