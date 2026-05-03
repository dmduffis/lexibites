"use client";

import { createClient } from "@/lib/supabase/client";
import { useState } from "react";

type Props = {
  /** Post-login path (passed through `/auth/callback`). */
  nextPath: string;
};

/** Magic-link target: on local dev always use the tab origin so `.env.local` can keep a prod `NEXT_PUBLIC_SITE_URL` for builds without hijacking OTP. */
function otpRedirectOrigin(): string {
  const { hostname, origin } = window.location;
  const localHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]";
  if (localHost) return origin;
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ?? "";
  return fromEnv || origin;
}

export function LoginForm({ nextPath }: Props) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setMessage(null);
    const supabase = createClient();
    const next = encodeURIComponent(nextPath.startsWith("/") ? nextPath : "/dashboard");
    const origin = otpRedirectOrigin();
    const redirectUrl = `${origin}/auth/callback?next=${next}`;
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
    setMessage("Check your email for the Lexi sign-in link.");
  }

  return (
    <form
      onSubmit={onSubmit}
      className="gm-card flex w-full max-w-sm flex-col gap-4 p-6"
    >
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
          {status === "error" &&
          /invalid api key/i.test(message) ? (
            <p className="mt-3 text-[12px] leading-[1.5] text-red-800">
              In <code className="font-mono">web/.env.local</code> (and Vercel),
              set <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (or
              Vercel’s <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>) to
              the <strong>publishable</strong> or <strong>anon (public)</strong> key
              for the <em>same</em> project as{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> (Supabase
              → Project Settings → API / API Keys). No quotes, no line breaks. Restart{" "}
              <code className="font-mono">npm run dev</code> after editing.
            </p>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
