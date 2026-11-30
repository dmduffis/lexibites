import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  OAUTH_CANCELLED_QUERY,
  OAUTH_CANCELLED_VALUE,
} from "@/lib/oauthCancelled";
import {
  POST_LOGIN_NEXT_COOKIE,
  resolvePostLoginRedirectUrl,
  sanitizePostLoginNextParam,
} from "@/lib/postLoginRedirect";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/env";

type PendingCookie = {
  name: string;
  value: string;
  options?: CookieOptions;
};

/**
 * Session cookies must be set on the redirect we return. `cookies().set()`
 * in a route handler is not copied onto `NextResponse.redirect()` in `next dev`,
 * so local sign-in exchanged the code and then sent the browser to the app
 * with no session. Production on Vercel still attached them.
 */
function redirectWithCookies(location: string, pending: PendingCookie[]) {
  const response = NextResponse.redirect(location);
  for (const cookie of pending) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }
  return response;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const nextQuery = searchParams.get("next");
  const cookieStore = await cookies();
  const nextCookieRaw = cookieStore.get(POST_LOGIN_NEXT_COOKIE)?.value;
  const combinedRaw =
    (nextQuery && nextQuery.trim()) ||
    (nextCookieRaw && nextCookieRaw.trim()) ||
    "";
  const nextForRedirect = combinedRaw
    ? sanitizePostLoginNextParam(combinedRaw)
    : null;

  const pending: PendingCookie[] = [];

  if (!code && oauthError) {
    const qs = new URLSearchParams({
      [OAUTH_CANCELLED_QUERY]: OAUTH_CANCELLED_VALUE,
    });
    if (nextForRedirect) qs.set("next", nextForRedirect);
    const res = redirectWithCookies(`${origin}/login?${qs.toString()}`, pending);
    res.cookies.set(POST_LOGIN_NEXT_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  }

  if (code) {
    const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: PendingCookie[]) {
          pending.splice(0, pending.length, ...cookiesToSet);
        },
      },
    });
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target = resolvePostLoginRedirectUrl(nextForRedirect, origin);
      const res = redirectWithCookies(target, pending);
      res.cookies.set(POST_LOGIN_NEXT_COOKIE, "", { path: "/", maxAge: 0 });
      return res;
    }

    const qs = new URLSearchParams();
    if (error.message) qs.set("reason", error.message.slice(0, 180));
    const failUrl = qs.size
      ? `${origin}/auth/auth-code-error?${qs.toString()}`
      : `${origin}/auth/auth-code-error`;
    return redirectWithCookies(failUrl, pending);
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
