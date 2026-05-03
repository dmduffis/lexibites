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
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
    if (!origin) {
      setStatus("error");
      setMessage("Missing site URL—set NEXT_PUBLIC_SITE_URL or open this page in the browser.");
      return;
    }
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
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-5">
      <label className="flex flex-col gap-2 text-left">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted)]">
          Email
        </span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="lb-input py-3 text-base"
          placeholder="you@example.com"
        />
      </label>
      <button
        type="submit"
        disabled={status === "sending" || status === "sent"}
        className="lb-btn-primary w-full justify-center py-3.5 text-base disabled:opacity-60"
      >
        {status === "sending"
          ? "Sending…"
          : status === "sent"
            ? "Link sent"
            : "Email me a magic link"}
      </button>
      {message ? (
        <p
          className={
            status === "error"
              ? "text-center text-sm text-[var(--lb-danger)]"
              : "text-center text-sm text-[var(--lb-muted)]"
          }
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
