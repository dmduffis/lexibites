"use client";

import { POST_LOGIN_NEXT_COOKIE } from "@/lib/postLoginRedirect";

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

export function readPostLoginNext(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const fromSession = sessionStorage.getItem(POST_LOGIN_NEXT_COOKIE)?.trim();
    if (fromSession) return fromSession;
  } catch {
    /* ignore */
  }
  const fromLs = readLocalStorageNext();
  if (fromLs) return fromLs;
  if (typeof document === "undefined") return null;
  const escaped = POST_LOGIN_NEXT_COOKIE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return m?.[1] ? decodeURIComponent(m[1]) : null;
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
