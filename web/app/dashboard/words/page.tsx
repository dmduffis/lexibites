import { WordsPageClient } from "@/components/dashboard/WordsPageClient";
import { createClient } from "@/lib/supabase/server";
import type { SavedWordRow } from "@/lib/types";
import { Suspense } from "react";

export const metadata = {
  title: "Words · Lexi",
};

function WordsFallback() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 rounded-[10px] bg-stone-surface" />
      <div className="h-36 rounded-[12px] bg-stone-surface" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-[10px] bg-stone-surface" />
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
  const sp = await searchParams;
  const initialQuery = sp.q ?? "";
  const urlKey = `${initialQuery}|${sp.view ?? ""}`;

  const supabase = await createClient();

  const { data: words, error } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, created_at, video_title, source_url",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return (
      <div className="rounded-[10px] border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm text-amber-950">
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
      />
    </Suspense>
  );
}
