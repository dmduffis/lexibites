/**
 * Post-auth redirect targets after `/auth/callback`.
 * External URLs are allowlisted only (YouTube / Netflix) so we never open-redirect to arbitrary sites.
 */

/** Short-lived cookie so `next` survives OAuth when providers strip query params from redirect URLs. */
export const POST_LOGIN_NEXT_COOKIE = "lexi_post_login_next";

export function isAllowedExternalReturnUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    return (
      h === "youtu.be" ||
      h === "youtube.com" ||
      h.endsWith(".youtube.com") ||
      h === "netflix.com" ||
      h.endsWith(".netflix.com")
    );
  } catch {
    return false;
  }
}

/** Safe `next` for login page + OAuth/magic-link `redirectTo` query (server + client). */
export function sanitizePostLoginNextParam(
  next: string | string[] | undefined | null,
): string {
  const raw = Array.isArray(next) ? next[0] : next;
  if (typeof raw !== "string" || !raw.trim()) return "/dashboard";

  let t = raw.trim();
  try {
    t = decodeURIComponent(t);
  } catch {
    /* use raw */
  }

  if (t.startsWith("/") && !t.startsWith("//")) {
    if (t.includes("..") || t.startsWith("/login")) return "/dashboard";
    return t;
  }

  if (isAllowedExternalReturnUrl(t)) return t;
  return "/dashboard";
}

/** Resolve final Location header after PKCE exchange (path on origin or allowlisted URL). */
export function resolvePostLoginRedirectUrl(
  nextParam: string | null,
  requestOrigin: string,
): string {
  const next = (nextParam ?? "").trim() || "/dashboard";
  if (next.startsWith("/") && !next.startsWith("//")) {
    return `${requestOrigin.replace(/\/$/, "")}${next.startsWith("/") ? next : `/${next}`}`;
  }
  if (isAllowedExternalReturnUrl(next)) return next;
  return `${requestOrigin.replace(/\/$/, "")}/dashboard`;
}
