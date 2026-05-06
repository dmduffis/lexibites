import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  OAUTH_CANCELLED_QUERY,
  OAUTH_CANCELLED_VALUE,
} from "@/lib/oauthCancelled";
import {
  POST_LOGIN_NEXT_COOKIE,
  resolvePostLoginRedirectUrl,
  sanitizePostLoginNextParam,
} from "@/lib/postLoginRedirect";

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

  if (!code && oauthError) {
    const qs = new URLSearchParams({
      [OAUTH_CANCELLED_QUERY]: OAUTH_CANCELLED_VALUE,
    });
    if (nextForRedirect) qs.set("next", nextForRedirect);
    const res = NextResponse.redirect(`${origin}/login?${qs.toString()}`);
    res.cookies.set(POST_LOGIN_NEXT_COOKIE, "", {
      path: "/",
      maxAge: 0,
    });
    return res;
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target = resolvePostLoginRedirectUrl(nextForRedirect, origin);
      const res = NextResponse.redirect(target);
      res.cookies.set(POST_LOGIN_NEXT_COOKIE, "", {
        path: "/",
        maxAge: 0,
      });
      return res;
    }
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
