"use client";

import {
  POST_LOGIN_NEXT_COOKIE,
  isAllowedExternalReturnUrl,
} from "@/lib/postLoginRedirect";

/** Survives OAuth round-trips when sessionStorage is unavailable (e.g. isolated partitions). */
const LS_KEY = `${POST_LOGIN_NEXT_COOKIE}_ttl`;

type LsPayload = { u: string; exp: number };

const TTL_MS = 15 * 60 * 1000;

/** Cookie + sessionStorage + localStorage so `next` survives OAuth (stripped query params, IT/private mode). */
export function persistPostLoginNext(safeNext: string): void {
  if (typeof document === "undefined") return;
  const enc = encodeURIComponent(safeNext);
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${POST_LOGIN_NEXT_COOKIE}=${enc}; Path=/; Max-Age=900; SameSite=Lax${secure}`;
  try {
    sessionStorage.setItem(POST_LOGIN_NEXT_COOKIE, safeNext);
  } catch {
    /* private mode / quota */
  }
  try {
    const payload: LsPayload = {
      u: safeNext,
      exp: Date.now() + TTL_MS,
    };
    localStorage.setItem(LS_KEY, JSON.stringify(payload));
  } catch {
    /* private mode / quota */
  }
}

function readLocalStorageNext(): string | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LsPayload;
    if (
      typeof parsed?.u === "string" &&
      parsed.u.trim() &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    ) {
      return parsed.u.trim();
    }
    localStorage.removeItem(LS_KEY);
  } catch {
    try {
      localStorage.removeItem(LS_KEY);
    } catch {
      /* ignore */
    }
  }
  return null;
}

/** Prefer real watch URLs over stale `/dashboard` left in sessionStorage from older tabs or flows. */
function rankRawPostLoginNext(raw: string): number {
  const t = raw.trim();
  if (!t) return -1;
  if (isAllowedExternalReturnUrl(t)) return 100;
  if (t.startsWith("/") && !t.startsWith("//")) {
    if (t.includes("..") || t.startsWith("/login")) return -1;
    return t === "/dashboard" ? 1 : 40;
  }
  return -1;
}

function gatherPostLoginNextCandidates(): string[] {
  const out: string[] = [];
  if (typeof window === "undefined") return out;
  try {
    const s = sessionStorage.getItem(POST_LOGIN_NEXT_COOKIE)?.trim();
    if (s) out.push(s);
  } catch {
    /* ignore */
  }
  const fromLs = readLocalStorageNext();
  if (fromLs) out.push(fromLs);
  if (typeof document !== "undefined") {
    const escaped = POST_LOGIN_NEXT_COOKIE.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );
    const m = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
    const c = m?.[1] ? decodeURIComponent(m[1]).trim() : null;
    if (c) out.push(c);
  }
  return out;
}

function pickBestPostLoginNextCandidate(candidates: string[]): string | null {
  const uniq = [...new Set(candidates.map((x) => x.trim()).filter(Boolean))];
  if (uniq.length === 0) return null;
  uniq.sort((a, b) => rankRawPostLoginNext(b) - rankRawPostLoginNext(a));
  const top = uniq[0];
  return rankRawPostLoginNext(top) > 0 ? top : null;
}

/**
 * Merge cookie / storage values (and optional `?next=` from the URL when callers pass it in).
 * Avoid trusting sessionStorage alone — it often retains `/dashboard` and hides the video URL in the cookie.
 */
export function readPostLoginNext(urlQueryNext?: string | null): string | null {
  if (typeof window === "undefined") return null;
  const extras = urlQueryNext?.trim() ? [urlQueryNext.trim()] : [];
  return pickBestPostLoginNextCandidate([
    ...extras,
    ...gatherPostLoginNextCandidates(),
  ]);
}

export function clearPostLoginNext(): void {
  if (typeof document !== "undefined") {
    const secure =
      window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${POST_LOGIN_NEXT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  }
  try {
    sessionStorage.removeItem(POST_LOGIN_NEXT_COOKIE);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    /* ignore */
  }
}
