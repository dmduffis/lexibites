import { DashboardGreeting } from "@/components/dashboard/DashboardGreeting";
import { DeckTile } from "@/components/dashboard/DeckTile";
import { OverviewRecentWords } from "@/components/dashboard/OverviewRecentWords";
import { RecentVideosRail } from "@/components/dashboard/RecentVideosRail";
import { createClient } from "@/lib/supabase/server";
import { groupSavedWordsByVideo } from "@/lib/groupSavedWordsByVideo";
import { learnerFirstName } from "@/lib/learnerFirstName";
import { normalizeLanguageCodes } from "@/lib/languageOptions";
import { getTtsBackendFromEnv } from "@/lib/tts/backend";
import type { SavedWordRow } from "@/lib/types";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Overview · Lexi",
};

type DeckRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deck_words: { count: number }[] | null;
};

export default async function DashboardOverviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "display_name, native_language, target_language, learning_languages",
    )
    .eq("id", user.id)
    .maybeSingle();

  const rawLearning = profile?.learning_languages as
    | string[]
    | null
    | undefined;
  const learningLanguages = normalizeLanguageCodes(
    Array.isArray(rawLearning) && rawLearning.length > 0
      ? rawLearning
      : profile?.target_language
        ? [String(profile.target_language).toLowerCase()]
        : ["en"],
  );
  const learningLanguagesSafe = learningLanguages.length
    ? learningLanguages
    : ["en"];

  const { data: forVideos } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
    )
    .order("created_at", { ascending: false })
    .limit(800);

  const videoGroups = groupSavedWordsByVideo(
    (forVideos ?? []) as SavedWordRow[],
  );

  const { data: recent } = await supabase
    .from("saved_words")
    .select(
      "id, word, translation, context_sentence, language, source_language, created_at, video_title, source_url, media_time_seconds, media_end_seconds",
    )
    .order("created_at", { ascending: false })
    .limit(5);

  const { data: decksRows, error: decksError } = await supabase
    .from("study_decks")
    .select("id, name, created_at, updated_at, deck_words(count)")
    .order("updated_at", { ascending: false })
    .limit(6);

  const deckList = (decksRows ?? []) as DeckRow[];
  const ttsBackend = getTtsBackendFromEnv();

  return (
    <div className="space-y-12">
      <div>
        <DashboardGreeting
          firstName={learnerFirstName(
            user,
            profile?.display_name as string | null,
          )}
          nativeLanguage={(profile?.native_language as string | null) ?? null}
          learningLanguages={learningLanguagesSafe}
        />
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[20px] font-semibold leading-[1.33] tracking-[-0.34px] text-pitch-black">
              Recently watched
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-snug text-graphite-border">
              Lexi saves, grouped by show or video.
            </p>
          </div>
          <Link href="/dashboard/watch" className="gm-link text-[14px]">
            All sessions →
          </Link>
        </div>
        <RecentVideosRail groups={videoGroups} />
      </section>

      <section className="space-y-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold leading-[1.33] tracking-[-0.34px] text-pitch-black">
              Decks
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-snug text-graphite-border">
              Study sets built from your saves.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard/decks" className="gm-link text-[14px]">
              All decks →
            </Link>
          </div>
        </div>

        {decksError ? (
          <p className="border border-graphite-border bg-marketplace-gray px-4 py-3 text-[14px] text-pitch-black">
            Could not load decks: {decksError.message}
          </p>
        ) : !deckList.length ? (
          <div className="gm-card border-dashed px-6 py-8 text-left">
            <p className="text-[15px] font-medium text-pitch-black">
              No decks yet
            </p>
            <p className="mt-2 max-w-md text-[14px] leading-[1.43] text-graphite-border">
              Create a deck and pull in words from your library.
            </p>
            <Link
              href="/dashboard/decks#new-deck"
              className="gm-btn-primary mt-5 inline-flex text-[14px] no-underline"
            >
              New deck
            </Link>
          </div>
        ) : (
          <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {deckList.map((d) => {
              const n = d.deck_words?.[0]?.count ?? 0;
              return (
                <li key={d.id}>
                  <Link
                    href={`/dashboard/decks/${d.id}`}
                    className="group block h-full"
                  >
                    <DeckTile>
                      <span className="text-[17px] font-semibold text-pitch-black">
                        {d.name}
                      </span>
                      <span className="mt-1 text-[14px] text-deck-muted">
                        {n} {n === 1 ? "word" : "words"}
                      </span>
                      <span className="gm-link mt-auto inline-block pt-4 text-[12px] font-semibold">
                        Open deck →
                      </span>
                    </DeckTile>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-semibold leading-[1.33] tracking-[-0.34px] text-pitch-black">
              Recent words
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-snug text-graphite-border">
              Newest from Lexi and the extension.
            </p>
          </div>
          <Link href="/dashboard/words" className="gm-link text-[14px]">
            Saved words →
          </Link>
        </div>
        {!recent?.length ? (
          <div className="gm-card border-dashed px-6 py-10 text-left">
            <p className="text-[14px] leading-relaxed text-graphite-border">
              Save words with Lexi while you watch, and they&apos;ll show up
              here.
            </p>
          </div>
        ) : (
          <OverviewRecentWords
            words={(recent ?? []) as SavedWordRow[]}
            ttsBackend={ttsBackend}
          />
        )}
      </section>
    </div>
  );
}
