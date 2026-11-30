"use client";

import { createClient } from "@/lib/supabase/client";
import { persistPostLoginNext } from "@/lib/postLoginNextClient";
import { isAllowedExternalReturnUrl } from "@/lib/postLoginRedirect";
import { useEffect, useState } from "react";

/** Must match the page origin so the `next` cookie/sessionStorage apply to the OAuth return URL. */
function oauthCallbackOrigin(): string {
  return typeof window !== "undefined" ? window.location.origin : "";
}

type Props = {
  /** Post-login path (passed through `/auth/callback`). */
  nextPath: string;
  /** True when `?next=` was present — prime cookie/storage as soon as the page loads (before Google redirect). */
  primeReturnStorage?: boolean;
};

export function LoginForm({
  nextPath,
  primeReturnStorage = false,
}: Props) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    if (!primeReturnStorage) return;
    const safe =
      nextPath.startsWith("/") || isAllowedExternalReturnUrl(nextPath)
        ? nextPath
        : null;
    if (safe) persistPostLoginNext(safe);
  }, [primeReturnStorage, nextPath]);

  async function continueWithGoogle() {
    setGoogleBusy(true);
    setMessage(null);
    setStatus("idle");
    const supabase = createClient();
    const safeNext =
      nextPath.startsWith("/") || isAllowedExternalReturnUrl(nextPath)
        ? nextPath
        : "/dashboard";
    const next = encodeURIComponent(safeNext);
    const origin = oauthCallbackOrigin();
    const redirectUrl = `${origin}/auth/callback?next=${next}`;
    persistPostLoginNext(safeNext);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectUrl,
      },
    });
    if (error) {
      setGoogleBusy(false);
      setStatus("error");
      setMessage(error.message);
      return;
    }
    if (data.url) {
      window.location.assign(data.url);
      return;
    }
    setGoogleBusy(false);
    setStatus("error");
    setMessage("Couldn’t start Google sign-in. Try again.");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setMessage(null);
    const supabase = createClient();
    const safeNext =
      nextPath.startsWith("/") || isAllowedExternalReturnUrl(nextPath)
        ? nextPath
        : "/dashboard";
    const next = encodeURIComponent(safeNext);
    const origin = oauthCallbackOrigin();
    const redirectUrl = `${origin}/auth/callback?next=${next}`;
    persistPostLoginNext(safeNext);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: redirectUrl,
      },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }
    setStatus("sent");
    setMessage("Check your email for the Lexicat sign-in link.");
  }

  return (
    <div className="gm-card flex w-full max-w-sm flex-col gap-4 p-6">
      <button
        type="button"
        className="gm-btn-outline-pill w-full justify-center gap-2 rounded-[var(--radius-buttons-primary)] px-6 py-3 text-[16px] font-medium"
        disabled={googleBusy || status === "sending"}
        onClick={() => void continueWithGoogle()}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path
            fill="#FFC107"
            d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
          />
          <path
            fill="#FF3D00"
            d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
          />
          <path
            fill="#4CAF50"
            d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
          />
          <path
            fill="#1976D2"
            d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
          />
        </svg>
        {googleBusy ? "Redirecting…" : "Continue with Google"}
      </button>

      <div className="flex items-center gap-3 text-[13px] text-graphite-border">
        <span className="h-px flex-1 bg-subtle-ash" />
        <span className="shrink-0 text-pitch-black/60">or use email</span>
        <span className="h-px flex-1 bg-subtle-ash" />
      </div>

      <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
        <label className="flex flex-col gap-2 text-[14px] font-medium leading-[1.43] tracking-[-0.406px] text-pitch-black">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="gm-input"
            placeholder="you@example.com"
          />
        </label>
        <button
          type="submit"
          disabled={status === "sending" || status === "sent"}
          className="gm-btn-primary w-full sm:w-auto"
        >
          {status === "sending"
            ? "Sending…"
            : status === "sent"
              ? "Link sent"
              : "Email me a sign-in link"}
        </button>
        {message ? (
          <div
            className={
              status === "error"
                ? "text-[14px] leading-[1.43] text-red-700"
                : "text-[14px] leading-[1.43] text-graphite-border"
            }
          >
            <p>{message}</p>
            {status === "error" && /invalid api key/i.test(message) ? (
              <p className="mt-3 text-[12px] leading-[1.5] text-red-800">
                In <code className="font-mono">web/.env.local</code> (and
                Vercel), set{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                (or Vercel’s{" "}
                <code className="font-mono">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>
                ) to the <strong>publishable</strong> or{" "}
                <strong>anon (public)</strong> key for the <em>same</em> project
                as <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                (Supabase → Project Settings → API / API Keys). No quotes, no
                line breaks. Restart{" "}
                <code className="font-mono">npm run dev</code> after editing.
              </p>
            ) : null}
          </div>
        ) : null}
      </form>
    </div>
  );
}
