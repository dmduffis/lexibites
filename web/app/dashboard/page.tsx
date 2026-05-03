import { RecentVideosRail } from "@/components/dashboard/RecentVideosRail";
import { createClient } from "@/lib/supabase/server";
import { groupSavedWordsByVideo } from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Overview · Lexi",
};

export default async function DashboardOverviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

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
        <h1 className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]">
          Overview
        </h1>
        <p className="mt-2 text-[14px] leading-[1.43] text-graphite-border">
          Vocabulary from the extension — by show, deck, or list.
        </p>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[20px] font-semibold leading-[1.33] tracking-[-0.34px] text-pitch-black">
              Recently watched
            </h2>
            <p className="mt-0.5 text-[14px] text-graphite-border">
              Words grouped by video URL.
            </p>
          </div>
          <Link href="/dashboard/watch" className="gm-link text-[14px]">
            Full history →
          </Link>
        </div>
        <RecentVideosRail groups={videoGroups} />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/dashboard/words" className="group block no-underline">
          <div className="gm-card h-full p-6 transition-colors group-hover:bg-marketplace-gray">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-graphite-border">
              Saved words
            </p>
            <p className="mt-2 text-[40px] font-bold tabular-nums leading-none tracking-tight text-pitch-black">
              {wordCount ?? 0}
            </p>
            <p className="gm-link mt-4 inline-block text-[14px] font-medium">
              Word library →
            </p>
          </div>
        </Link>
        <Link href="/dashboard/decks" className="group block no-underline">
          <div className="gm-card h-full border-dashed p-6 transition-colors group-hover:bg-marketplace-gray">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-graphite-border">
              Decks
            </p>
            <p className="mt-2 text-[40px] font-bold tabular-nums leading-none tracking-tight text-pitch-black">
              {deckCount ?? 0}
            </p>
            <p className="gm-link mt-4 inline-block text-[14px] font-medium">
              Study sets →
            </p>
          </div>
        </Link>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[20px] font-semibold leading-[1.33] tracking-[-0.34px] text-pitch-black">
            Recent words
          </h2>
          <Link href="/dashboard/words" className="gm-link text-[14px]">
            View all
          </Link>
        </div>
        {!recent?.length ? (
          <div className="gm-card border-dashed px-6 py-10 text-center">
            <p className="text-[14px] text-graphite-border">
              No words yet. Save from the LexiBites extension while you watch.
            </p>
          </div>
        ) : (
          <ul className="gm-card divide-y divide-graphite-border p-0">
            {recent.map((w) => (
              <li
                key={w.id}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-pitch-black">{w.word}</p>
                  <p className="truncate text-[14px] text-graphite-border">
                    {w.translation ?? "—"}
                  </p>
                </div>
                <time className="shrink-0 text-[12px] text-graphite-border">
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
