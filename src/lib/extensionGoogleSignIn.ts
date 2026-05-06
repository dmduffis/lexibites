/**
 * Google OAuth for the MV3 extension: handled in the service worker via
 * Background opens Google OAuth in a **normal tab**, then PKCE `exchangeCodeForSession`.
 * Content scripts and the popup both call through `chrome.runtime.sendMessage`.
 */

import { friendlyChromeIdentityOAuthError } from "./chromeGoogleOAuthErrors";

export type GoogleSignInResult = { ok: boolean; error?: string };

/** Open a URL in a new browser tab (MV3: routed through the service worker). */
export function openUrlInNewExtensionTab(url: string): void {
  const u = (url || "").trim();
  if (!u) return;
  try {
    if (typeof chrome?.runtime?.sendMessage === "function") {
      chrome.runtime.sendMessage({ type: "OPEN_URL_IN_NEW_TAB", url: u });
      return;
    }
  } catch {
    /* ignore */
  }
  try {
    window.open(u, "_blank", "noopener,noreferrer");
  } catch {
    /* ignore */
  }
}

export async function signInWithGoogleExtension(
  /** Watch page URL (e.g. YouTube / Netflix) so we can return there after OAuth. */
  returnUrl?: string | null,
): Promise<GoogleSignInResult> {
  return new Promise((resolve) => {
    try {
      const trimmed =
        typeof returnUrl === "string" ? returnUrl.trim() : "";
      chrome.runtime.sendMessage(
        {
          type: "LEXIBITES_GOOGLE_SIGN_IN",
          ...(trimmed ? { returnUrl: trimmed } : {}),
        },
        (resp: unknown) => {
          if (chrome.runtime.lastError) {
            resolve({
              ok: false,
              error: friendlyChromeIdentityOAuthError(
                chrome.runtime.lastError.message || "Sign-in failed.",
              ),
            });
            return;
          }
          const r = resp as { ok?: boolean; error?: string } | undefined;
          if (r?.ok === true) {
            resolve({ ok: true });
            return;
          }
          resolve({
            ok: false,
            error:
              typeof r?.error === "string" && r.error.trim()
                ? friendlyChromeIdentityOAuthError(r.error)
                : "Google sign-in failed.",
          });
        },
      );
    } catch (e) {
      resolve({
        ok: false,
        error: e instanceof Error ? e.message : "Google sign-in failed.",
      });
    }
  });
}
