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
    <div className="mx-auto max-w-3xl bg-light-linen px-6 py-12">
      <div className="mb-12 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/" className="gm-link text-[14px]">
            ← Home
          </Link>
          <h1 className="gm-heading mt-3">Your saved words</h1>
          <p className="mt-2 text-[14px] leading-[1.43] tracking-[-0.406px] text-graphite-border">
            {user.email}
            {profile?.target_language
              ? ` · Learning ${profile.target_language}`
              : null}
          </p>
        </div>
        <form action="/auth/signout" method="post">
          <button type="submit" className="gm-btn-outline-pill">
            Sign out
          </button>
        </form>
      </div>

      {error ? (
        <div className="border border-graphite-border bg-marketplace-gray px-4 py-4 text-[14px] leading-[1.43] text-pitch-black">
          <p>Could not load words: {error.message}</p>
          <p className="mt-3 text-[12px] leading-[1.5] text-graphite-border">
            The Next.js app is calling{" "}
            <code className="rounded border border-subtle-ash bg-light-linen px-1 py-0.5 font-mono text-[11px]">
              {supabaseHost}
            </code>
            . In the Supabase dashboard, open that project → Table Editor and confirm the{" "}
            <code className="rounded border border-subtle-ash bg-light-linen px-1 py-0.5 font-mono text-[11px]">
              saved_words
            </code>{" "}
            table exists. If it does not, run{" "}
            <code className="rounded border border-subtle-ash bg-light-linen px-1 py-0.5 font-mono text-[11px]">
              npm run db:push
            </code>{" "}
            from the repo root using a root{" "}
            <code className="rounded border border-subtle-ash bg-light-linen px-1 py-0.5 font-mono text-[11px]">
              .env
            </code>{" "}
            that points at this same project (same URL as{" "}
            <code className="rounded border border-subtle-ash bg-light-linen px-1 py-0.5 font-mono text-[11px]">
              web/.env.local
            </code>
            , Vercel env, or Supabase↔Vercel integration).
          </p>
        </div>
      ) : !words?.length ? (
        <div className="flex flex-col gap-4 border border-dashed border-graphite-border bg-marketplace-gray px-6 py-10 text-center">
          <span
            className="mx-auto flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-pitch-black bg-creator-pink text-lg font-bold text-pitch-black"
            aria-hidden
          >
            L
          </span>
          <p className="text-[16px] leading-[1.4] tracking-[-0.32px] text-pitch-black">
            No saved words yet. Save words from the extension while watching
            shows — they&apos;ll show up here when you&apos;re signed in with the
            same account.
          </p>
        </div>
      ) : (
        <ul className="gm-card divide-y divide-graphite-border p-0">
          {words.map((w) => (
            <li key={w.id} className="px-4 py-4 sm:px-5">
              <div className="text-[16px] font-medium leading-[1.4] text-pitch-black">
                {w.word}
              </div>
              {w.translation ? (
                <div className="mt-1 text-[14px] leading-[1.43] text-graphite-border">
                  {w.translation}
                </div>
              ) : null}
              {w.context_sentence ? (
                <div className="mt-2 line-clamp-2 text-[14px] leading-[1.43] text-graphite-border">
                  {w.context_sentence}
                </div>
              ) : null}
              <div className="mt-2 text-[12px] leading-[1.5] text-graphite-border">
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
