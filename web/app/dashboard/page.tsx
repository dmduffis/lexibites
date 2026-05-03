import { RecentVideosRail } from "@/components/dashboard/RecentVideosRail";
import { OverviewSearch } from "@/components/dashboard/OverviewSearch";
import { PlayCard } from "@/components/playful/PlayCard";
import { createClient } from "@/lib/supabase/server";
import { groupSavedWordsByVideo } from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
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

  const { data: forVideos } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, created_at, video_title, source_url",
    )
    .order("created_at", { ascending: false })
    .limit(800);

  const videoGroups = groupSavedWordsByVideo((forVideos ?? []) as SavedWordRow[]);

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--play-text)]">
          Overview
        </h1>
        <p className="mt-2 text-sm text-[var(--play-muted)]">
          Your vocabulary from the extension — grouped by show, deck, or list.
        </p>
      </div>

      <section className="max-w-xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Ask Lexi · search
        </p>
        <OverviewSearch />
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[var(--play-text)]">
              Recently watched
            </h2>
            <p className="mt-0.5 text-sm text-[var(--play-muted)]">
              Words roll up by video URL (YouTube, Netflix, …).
            </p>
          </div>
          <Link
            href="/dashboard/watch"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
          >
            Full history →
          </Link>
        </div>
        <RecentVideosRail groups={videoGroups} />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/dashboard/words" className="group block">
          <PlayCard className="h-full p-6 transition group-hover:shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Saved words
            </p>
            <p className="mt-2 text-4xl font-bold tabular-nums text-[var(--play-text)]">
              {wordCount ?? 0}
            </p>
            <p className="mt-3 text-sm font-semibold text-indigo-600">
              Word library →
            </p>
          </PlayCard>
        </Link>
        <Link href="/dashboard/decks" className="group block">
          <PlayCard tint="lavender" className="h-full p-6 transition group-hover:shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Decks
            </p>
            <p className="mt-2 text-4xl font-bold tabular-nums text-[var(--play-text)]">
              {deckCount ?? 0}
            </p>
            <p className="mt-3 text-sm font-semibold text-indigo-600">
              Study sets →
            </p>
          </PlayCard>
        </Link>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--play-text)]">
            Recent words
          </h2>
          <Link
            href="/dashboard/words"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
          >
            View all
          </Link>
        </div>
        {!recent?.length ? (
          <PlayCard className="px-6 py-10 text-center" tint="mint">
            <p className="text-sm text-[var(--play-muted)]">
              No words yet. Save from the LexiBites extension while you watch.
            </p>
          </PlayCard>
        ) : (
          <PlayCard className="divide-y divide-[var(--play-border)] overflow-hidden p-0">
            {recent.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--play-text)]">{w.word}</p>
                  <p className="truncate text-sm text-[var(--play-muted)]">
                    {w.translation ?? "—"}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-zinc-400">
                  {new Date(w.created_at).toLocaleDateString()}
                </time>
              </div>
            ))}
          </PlayCard>
        )}
      </section>
    </div>
  );
}
