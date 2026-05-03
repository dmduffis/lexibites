import { OverviewSearch } from "@/components/dashboard/OverviewSearch";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

export const metadata = {
  title: "Dashboard · Lexi",
};

export default async function DashboardOverviewPage() {
  const supabase = await createClient();

  const { count: wordCount } = await supabase
    .from("saved_words")
    .select("*", { count: "exact", head: true });

  const { count: deckCount } = await supabase
    .from("study_decks")
    .select("*", { count: "exact", head: true });

  const { data: recent } = await supabase
    .from("saved_words")
    .select("id, word, translation, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Overview
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Search vocabulary or jump into words and decks.
        </p>
      </div>

      <section className="max-w-xl space-y-3">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Lexi search
        </p>
        <OverviewSearch />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/dashboard/words"
          className="rounded-2xl border border-white/[0.06] bg-[#1a1a1d] p-6 transition hover:border-[#a78bfa]/30"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Saved words
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
            {wordCount ?? 0}
          </p>
          <p className="mt-2 text-sm text-[#a78bfa]">Open word library →</p>
        </Link>
        <Link
          href="/dashboard/decks"
          className="rounded-2xl border border-white/[0.06] bg-[#1a1a1d] p-6 transition hover:border-[#a78bfa]/30"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Decks
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
            {deckCount ?? 0}
          </p>
          <p className="mt-2 text-sm text-[#a78bfa]">Organize sets →</p>
        </Link>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-300">Recent words</h2>
          <Link
            href="/dashboard/words"
            className="text-xs font-medium text-[#a78bfa] hover:text-[#c4b5fd]"
          >
            View all
          </Link>
        </div>
        {!recent?.length ? (
          <p className="rounded-2xl border border-dashed border-white/10 bg-[#1a1a1d]/50 px-4 py-8 text-center text-sm text-zinc-500">
            No words yet. Save from the LexiBites extension while you watch.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-[#1a1a1d]">
            {recent.map((w) => (
              <li
                key={w.id}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-zinc-100">{w.word}</p>
                  <p className="truncate text-sm text-zinc-500">
                    {w.translation ?? "—"}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-zinc-600">
                  {new Date(w.created_at).toLocaleDateString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
