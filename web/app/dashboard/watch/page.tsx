import { VideoSessionCard } from "@/components/dashboard/VideoSessionCard";
import { createClient } from "@/lib/supabase/server";
import {
  groupSavedWordsByVideo,
  videoAnchorId,
} from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { encodeWatchSessionKey } from "@/lib/watchSessionKey";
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
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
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
        <h1 className="gm-heading mt-3 text-[28px] leading-[1.2] sm:text-[36px]">
          Watch history
        </h1>
        <p className="mt-2 max-w-xl text-[14px] text-graphite-border">
          Reopen a session to replay the clip or add words to a deck.
        </p>
      </div>

      {!groups.length ? (
        <div className="gm-card border-dashed px-6 py-12 text-left">
          <Clapperboard
            className="mb-3 h-10 w-10 text-graphite-border"
            aria-hidden
          />
          <p className="text-[14px] text-graphite-border">
            Nothing yet. Save with Lexi while watching and sessions appear here.
          </p>
        </div>
      ) : (
        <ul className="grid w-full min-w-0 list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {groups.map((g, i) => (
            <li key={g.key} className="min-h-0 min-w-0 w-full">
              <VideoSessionCard
                id={videoAnchorId(g.key)}
                group={g}
                accentIndex={i}
                wordChipLimit={8}
                metaExtra={
                  g.sourceUrl ? (
                    <a
                      href={g.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="gm-link block max-w-full truncate text-[12px]"
                    >
                      {g.sourceUrl}
                    </a>
                  ) : null
                }
                footer={
                  <Link
                    href={`/dashboard/watch/${encodeWatchSessionKey(g.key)}`}
                    className="gm-link text-[12px] font-medium"
                  >
                    Open →
                  </Link>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
