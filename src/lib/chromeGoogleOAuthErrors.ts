/** Normalize Chrome `identity.launchWebAuthFlow` / Supabase messages for Lexi UI. */
export function friendlyChromeIdentityOAuthError(raw: string): string {
  const t = raw.trim();
  if (/did not approve access/i.test(t)) return "Google sign-in was cancelled.";
  if (/access_denied/i.test(t)) return "Google sign-in was cancelled.";
  if (/access.*was denied/i.test(t)) return "Google sign-in was cancelled.";
  if (/authorization page could not be loaded/i.test(t)) {
    return "Google sign-in can’t open inside Lexi’s panel (Chrome blocked the auth page). Use “Sign in in browser” below—that opens the Lexi site and brings you back to the video.";
  }
  return t;
}
