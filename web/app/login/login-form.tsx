"use client";

import { createClient } from "@/lib/supabase/client";
import { useState } from "react";

type Props = {
  /** Post-login path (passed through `/auth/callback`). */
  nextPath: string;
};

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
    const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ?? "";
    const origin = fromEnv || window.location.origin;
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
    <form onSubmit={onSubmit} className="lexi-card flex w-full max-w-sm flex-col gap-4 p-5">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-charcoal-primary">
        Email
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-[10px] border border-stone-surface bg-card px-3 py-2.5 text-base text-charcoal-primary outline-none ring-midnight transition focus:ring-2"
          placeholder="you@example.com"
        />
      </label>
      <button
        type="submit"
        disabled={status === "sending" || status === "sent"}
        className="lexi-btn-primary disabled:cursor-not-allowed disabled:opacity-50"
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
            status === "error" ? "text-sm text-red-600" : "text-sm text-graphite"
          }
        >
          <p>{message}</p>
          {status === "error" &&
          /invalid api key/i.test(message) ? (
            <p className="mt-2 text-xs text-red-800">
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
