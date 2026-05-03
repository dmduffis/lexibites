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
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Could not load history: {error.message}
      </p>
    );
  }

  const groups = groupSavedWordsByVideo((rows ?? []) as SavedWordRow[]);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/dashboard"
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
        >
          ← Overview
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--play-text)]">
          Watch history
        </h1>
        <p className="mt-1 text-sm text-[var(--play-muted)]">
          Words grouped by video session (from URLs saved with each word in the
          extension). Same architecture as the Chrome popup: one card per show
          or clip.
        </p>
      </div>

      {!groups.length ? (
        <PlayCard className="px-6 py-12 text-center" tint="peach">
          <Clapperboard
            className="mx-auto mb-3 h-10 w-10 text-indigo-400"
            aria-hidden
          />
          <p className="text-sm text-[var(--play-muted)]">
            Nothing here yet. Save words while watching — we&apos;ll tie them to
            each video automatically.
          </p>
        </PlayCard>
      ) : (
        <ul className="space-y-6">
          {groups.map((g) => (
            <li key={g.key} id={videoAnchorId(g.key)}>
              <PlayCard tint="white" className="overflow-hidden">
                <div className="border-b border-[var(--play-border)] bg-gradient-to-r from-indigo-50/80 to-violet-50/50 px-5 py-4">
                  <h2 className="text-lg font-semibold text-[var(--play-text)]">
                    {g.displayTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--play-muted)]">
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
                      className="mt-2 inline-block truncate text-xs font-medium text-indigo-600 hover:underline"
                    >
                      {g.sourceUrl}
                    </a>
                  ) : null}
                </div>
                <ul className="divide-y divide-[var(--play-border)]">
                  {g.words.map((w) => (
                    <li
                      key={w.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3"
                    >
                      <div>
                        <span className="font-semibold text-[var(--play-text)]">
                          {w.word}
                        </span>
                        {w.translation ? (
                          <span className="ml-2 text-sm text-[var(--play-muted)]">
                            {w.translation}
                          </span>
                        ) : null}
                      </div>
                      <time className="text-xs text-zinc-400">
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
