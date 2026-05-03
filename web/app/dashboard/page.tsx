import { getSupabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Your words · Lexi",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, target_language, native_language")
    .eq("id", user.id)
    .maybeSingle();

  const { data: words, error } = await supabase
    .from("saved_words")
    .select("id, word, translation, context_sentence, language, created_at, video_title")
    .order("created_at", { ascending: false })
    .limit(100);

  let supabaseHost = "(Supabase URL not set)";
  try {
    const u = getSupabaseUrl();
    if (u) supabaseHost = new URL(u).hostname;
  } catch {
    supabaseHost = "(invalid Supabase URL)";
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/" className="text-sm text-indigo-600 hover:text-indigo-800">
            ← Home
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-zinc-900">Your saved words</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {user.email}
            {profile?.target_language
              ? ` · Learning ${profile.target_language}`
              : null}
          </p>
        </div>
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50"
          >
            Sign out
          </button>
        </form>
      </div>

      {error ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>Could not load words: {error.message}</p>
          <p className="mt-2 text-xs text-amber-800">
            The Next.js app is calling{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              {supabaseHost}
            </code>
            . In the Supabase dashboard, open that project → Table Editor and confirm the{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              saved_words
            </code>{" "}
            table exists. If it does not, run{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              npm run db:push
            </code>{" "}
            from the repo root using a root{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              .env
            </code>{" "}
            that points at this same project (same URL as{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              web/.env.local
            </code>
            , Vercel env, or Supabase↔Vercel integration).
          </p>
        </div>
      ) : !words?.length ? (
        <p className="text-zinc-600">
          No saved words yet. Save words from the extension while watching
          shows — they&apos;ll show up here when you&apos;re signed in with the
          same account.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
          {words.map((w) => (
            <li key={w.id} className="px-4 py-3">
              <div className="font-medium text-zinc-900">{w.word}</div>
              {w.translation ? (
                <div className="text-sm text-zinc-600">{w.translation}</div>
              ) : null}
              {w.context_sentence ? (
                <div className="mt-1 text-sm text-zinc-500 line-clamp-2">
                  {w.context_sentence}
                </div>
              ) : null}
              <div className="mt-1 text-xs text-zinc-400">
                {w.video_title ? `${w.video_title} · ` : null}
                {new Date(w.created_at).toLocaleString()}
                {w.language ? ` · ${w.language}` : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
