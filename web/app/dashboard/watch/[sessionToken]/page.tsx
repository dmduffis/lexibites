import {
  WatchSessionClient,
  type StudyDeckLite,
} from "@/components/dashboard/WatchSessionClient";
import { createClient } from "@/lib/supabase/server";
import {
  extractYoutubeVideoIdFromUrl,
  groupSavedWordsByVideo,
} from "@/lib/groupSavedWordsByVideo";
import type { SavedWordRow } from "@/lib/types";
import { getTtsBackendFromEnv } from "@/lib/tts/backend";
import { decodeWatchSessionKey } from "@/lib/watchSessionKey";
import { notFound, redirect } from "next/navigation";

export const metadata = {
  title: "Watch session · Lexi",
};

export default async function WatchSessionPage({
  params,
}: {
  params: Promise<{ sessionToken: string }>;
}) {
  const { sessionToken } = await params;
  const groupKey = decodeWatchSessionKey(sessionToken);
  if (!groupKey) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(
      `/login?next=${encodeURIComponent(`/dashboard/watch/${sessionToken}`)}`,
    );
  }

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
        Could not load session: {error.message}
      </p>
    );
  }

  const groups = groupSavedWordsByVideo((rows ?? []) as SavedWordRow[]);
  const group = groups.find((g) => g.key === groupKey);
  if (!group) notFound();

  const { data: deckRows } = await supabase
    .from("study_decks")
    .select("id, name")
    .order("name", { ascending: true });

  const youtubeVideoId = extractYoutubeVideoIdFromUrl(group.sourceUrl);
  const ttsBackend = getTtsBackendFromEnv();

  return (
    <WatchSessionClient
      displayTitle={group.displayTitle}
      sourceUrl={group.sourceUrl}
      youtubeVideoId={youtubeVideoId}
      words={group.words}
      decks={(deckRows ?? []) as StudyDeckLite[]}
      ttsBackend={ttsBackend}
    />
  );
}
