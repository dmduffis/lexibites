import { WordsPageClient } from "@/components/dashboard/WordsPageClient";
import { getTtsBackendFromEnv } from "@/lib/tts/backend";
import { createClient } from "@/lib/supabase/server";
import type { SavedWordRow } from "@/lib/types";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata = {
  title: "Saved words · Lexi",
};

function WordsFallback() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-9 w-40 border border-graphite-border bg-marketplace-gray" />
      <div className="h-36 border border-graphite-border bg-marketplace-gray" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-72 border border-graphite-border bg-marketplace-gray"
            style={{ borderRadius: "16px" }}
          />
        ))}
      </div>
    </div>
  );
}

export default async function WordsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/words");

  const sp = await searchParams;
  const initialQuery = sp.q ?? "";
  const urlKey = `${initialQuery}|${sp.view ?? ""}`;
  const ttsBackend = getTtsBackendFromEnv();

  const { data: words, error } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return (
      <div className="border border-graphite-border bg-marketplace-gray px-4 py-3 text-[14px] text-pitch-black">
        Could not load words: {error.message}
      </div>
    );
  }

  return (
    <Suspense fallback={<WordsFallback />}>
      <WordsPageClient
        key={urlKey}
        words={(words ?? []) as SavedWordRow[]}
        initialQuery={initialQuery}
        ttsBackend={ttsBackend}
      />
    </Suspense>
  );
}
