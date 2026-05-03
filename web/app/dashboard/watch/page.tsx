import { createClient } from "@/lib/supabase/server";
import {
  groupSavedWordsByVideo,
  videoAnchorId,
} from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { Clapperboard } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Watch history · Lexi",
};

export default async function WatchHistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/watch");

  const { data: rows, error } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url",
    )
    .order("created_at", { ascending: false })
    .limit(800);

  if (error) {
    return (
      <p className="border border-graphite-border bg-marketplace-gray px-4 py-3 text-[14px] text-pitch-black">
        Could not load history: {error.message}
      </p>
    );
  }

  const groups = groupSavedWordsByVideo((rows ?? []) as SavedWordRow[]);

  return (
    <div className="space-y-10">
      <div>
        <Link href="/dashboard" className="gm-link text-[12px] font-semibold uppercase tracking-[0.06em]">
          ← Overview
        </Link>
        <h1 className="gm-heading mt-3 text-[28px] leading-[1.2] sm:text-[36px]">
          Watch history
        </h1>
        <p className="mt-2 text-[14px] text-graphite-border">
          Words grouped by video session (from URLs saved with each word in the
          extension).
        </p>
      </div>

      {!groups.length ? (
        <div className="gm-card border-dashed px-6 py-12 text-center">
          <Clapperboard
            className="mx-auto mb-3 h-10 w-10 text-graphite-border"
            aria-hidden
          />
          <p className="text-[14px] text-graphite-border">
            Nothing here yet. Save words while watching — we&apos;ll tie them to
            each video automatically.
          </p>
        </div>
      ) : (
        <ul className="space-y-6">
          {groups.map((g) => (
            <li key={g.key} id={videoAnchorId(g.key)}>
              <div className="gm-card overflow-hidden p-0">
                <div className="border-b border-graphite-border bg-marketplace-gray px-5 py-4">
                  <h2 className="text-[18px] font-semibold text-pitch-black">
                    {g.displayTitle}
                  </h2>
                  <p className="mt-1 text-[12px] text-graphite-border">
                    Last saved{" "}
                    {new Date(g.lastSavedAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    {" · "}
                    {g.words.length} words
                  </p>
                  {g.sourceUrl ? (
                    <a
                      href={g.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="gm-link mt-2 inline-block max-w-full truncate text-[12px]"
                    >
                      {g.sourceUrl}
                    </a>
                  ) : null}
                </div>
                <ul className="divide-y divide-graphite-border">
                  {g.words.map((w) => (
                    <li
                      key={w.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3"
                    >
                      <div>
                        <span className="font-semibold text-pitch-black">
                          {w.word}
                        </span>
                        {w.translation ? (
                          <span className="ml-2 text-[14px] text-graphite-border">
                            {w.translation}
                          </span>
                        ) : null}
                      </div>
                      <time className="text-[12px] text-graphite-border">
                        {new Date(w.created_at).toLocaleDateString()}
                      </time>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
