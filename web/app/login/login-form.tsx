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
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium text-zinc-700">
        Email
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-base text-zinc-900 outline-none ring-indigo-500 focus:ring-2"
          placeholder="you@example.com"
        />
      </label>
      <button
        type="submit"
        disabled={status === "sending" || status === "sent"}
        className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {status === "sending"
          ? "Sending…"
          : status === "sent"
            ? "Link sent"
            : "Email me a sign-in link"}
      </button>
      {message ? (
        <p
          className={
            status === "error" ? "text-sm text-red-600" : "text-sm text-zinc-600"
          }
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
