import { PlayCard } from "@/components/playful/PlayCard";
import { createClient } from "@/lib/supabase/server";
import {
  groupSavedWordsByVideo,
  videoAnchorId,
} from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { Clapperboard } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Watch history · Lexi",
};

export default async function WatchHistoryPage() {
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, created_at, video_title, source_url",
    )
    .order("created_at", { ascending: false })
    .limit(800);

  if (error) {
    return (
      <p className="rounded-[10px] border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Could not load history: {error.message}
      </p>
    );
  }

  const groups = groupSavedWordsByVideo((rows ?? []) as SavedWordRow[]);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/dashboard" className="lexi-link text-xs font-semibold">
          ← Overview
        </Link>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-charcoal-primary">
          Watch history
        </h1>
        <p className="mt-1 text-sm text-ash">
          Words grouped by video session (from URLs saved with each word in the
          extension). Same architecture as the Chrome popup: one card per show
          or clip.
        </p>
      </div>

      {!groups.length ? (
        <PlayCard className="px-6 py-12 text-center" tint="peach">
          <Clapperboard
            className="mx-auto mb-3 h-10 w-10 text-ash"
            aria-hidden
          />
          <p className="text-sm text-ash">
            Nothing here yet. Save words while watching — we&apos;ll tie them to
            each video automatically.
          </p>
        </PlayCard>
      ) : (
        <ul className="space-y-6">
          {groups.map((g) => (
            <li key={g.key} id={videoAnchorId(g.key)}>
              <PlayCard tint="white" className="overflow-hidden">
                <div className="border-b border-stone-surface bg-parchment-card px-5 py-4">
                  <h2 className="text-lg font-semibold text-charcoal-primary">
                    {g.displayTitle}
                  </h2>
                  <p className="mt-1 text-xs text-ash">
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
                      className="lexi-link mt-2 inline-block max-w-full truncate text-xs"
                    >
                      {g.sourceUrl}
                    </a>
                  ) : null}
                </div>
                <ul className="divide-y divide-stone-surface">
                  {g.words.map((w) => (
                    <li
                      key={w.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3"
                    >
                      <div>
                        <span className="font-semibold text-charcoal-primary">
                          {w.word}
                        </span>
                        {w.translation ? (
                          <span className="ml-2 text-sm text-ash">
                            {w.translation}
                          </span>
                        ) : null}
                      </div>
                      <time className="text-xs text-smoke">
                        {new Date(w.created_at).toLocaleDateString()}
                      </time>
                    </li>
                  ))}
                </ul>
              </PlayCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
