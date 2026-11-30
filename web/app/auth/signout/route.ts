import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/env";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const pending: {
    name: string;
    value: string;
    options?: CookieOptions;
  }[] = [];
  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: {
          name: string;
          value: string;
          options?: CookieOptions;
        }[],
      ) {
        pending.splice(0, pending.length, ...cookiesToSet);
      },
    },
  });
  await supabase.auth.signOut();
  const origin = new URL(request.url).origin;
  const response = NextResponse.redirect(`${origin}/`, { status: 302 });
  for (const cookie of pending) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }
  return response;
}
