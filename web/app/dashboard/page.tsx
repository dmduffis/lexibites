import { DashboardGreeting } from "@/components/dashboard/DashboardGreeting";
import { createClient } from "@/lib/supabase/server";
import { countSince, streakFromDates } from "@/lib/biteStats";
import { groupSavedWordsByVideo } from "@/lib/groupSavedWordsByVideo";
import { learnerFirstName } from "@/lib/learnerFirstName";
import { normalizeLanguageCodes } from "@/lib/languageOptions";
import type { SavedWordRow } from "@/lib/types";
import { encodeWatchSessionKey } from "@/lib/watchSessionKey";
import { Bookmark, Clapperboard, Layers, Search } from "lucide-react";
import Image from "next/image";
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

  const bites = (forVideos ?? []) as SavedWordRow[];
  const videoGroups = groupSavedWordsByVideo(bites);
  const recent = bites.slice(0, 6);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const createdAts = bites.map((b) => b.created_at);
  const biteCount = bites.length;
  const streak = streakFromDates(createdAts);
  const thisWeek = countSince(createdAts, weekAgo);

  const { data: decksRows, error: decksError } = await supabase
    .from("study_decks")
    .select("id, name, created_at, updated_at, deck_words(count)")
    .order("updated_at", { ascending: false })
    .limit(24);

  const deckList = (decksRows ?? []) as DeckRow[];

  const tiles = [
    {
      label: "Bites",
      value: biteCount >= 800 ? "800+" : String(biteCount),
      note: `${thisWeek} this week`,
      face: "bg-cobalt text-white border-cobalt-deep",
      noteClass: "text-cobalt-on",
    },
    {
      label: "Streak",
      value: String(streak),
      note: streak === 1 ? "day in a row" : "days in a row",
      face: "bg-lime text-ink border-lime-deep",
      noteClass: "text-ink/70",
    },
    {
      label: "Decks",
      value: String(deckList.length),
      note: "to study",
      face: "bg-cobalt-tint text-cobalt-deep border-[#C9D3FF]",
      noteClass: "text-cobalt-deep/80",
    },
    {
      label: "Shows",
      value: String(videoGroups.length),
      note: "you learned from",
      face: "bg-surface text-ink border-line",
      noteClass: "text-ink-soft",
    },
  ];

  return (
    <div className="pb-8">
      <div className="flex items-start justify-between gap-4">
        <DashboardGreeting
          firstName={learnerFirstName(
            user,
            profile?.display_name as string | null,
          )}
          nativeLanguage={(profile?.native_language as string | null) ?? null}
          learningLanguages={learningLanguagesSafe}
        />
        <Image
          src="/logo/lexicat_round_icon.png"
          alt=""
          width={96}
          height={96}
          className="hidden h-20 w-20 shrink-0 object-contain sm:block sm:h-24 sm:w-24"
          priority
        />
      </div>

      <ul className="mt-8 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
        {tiles.map((tile) => (
          <li
            key={tile.label}
            className={`rounded-[18px] border px-4 py-3.5 ${tile.face}`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">
              {tile.label}
            </p>
            <p className="mt-2 font-display text-[36px] font-extrabold leading-none tracking-[-0.04em]">
              {tile.value}
            </p>
            <p className={`mt-2 text-[12px] font-medium ${tile.noteClass}`}>
              {tile.note}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <section className="rounded-[22px] border border-line bg-surface p-3 sm:p-4">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <h2 className="font-display text-[16px] font-extrabold tracking-[-0.03em] text-ink">
              Pick up where you left off
            </h2>
            <Link
              href="/dashboard/watch"
              className="text-[13px] font-semibold text-ink-soft no-underline hover:text-cobalt-deep"
            >
              View all
            </Link>
          </div>
          {videoGroups.length === 0 ? (
            <p className="px-2 py-6 text-[14px] text-ink-soft">
              Save a word while you watch and the show lands here.
            </p>
          ) : (
            <ul className="list-none p-0">
              {videoGroups.slice(0, 5).map((show) => (
                <li key={show.key}>
                  <Link
                    href={`/dashboard/watch/${encodeWatchSessionKey(show.key)}`}
                    className="flex items-center gap-3 rounded-[14px] px-2 py-2.5 no-underline hover:bg-ground"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-cobalt text-white">
                      <Clapperboard size={15} strokeWidth={2.2} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-ink">
                        {show.displayTitle}
                      </span>
                      <span className="block text-[12px] text-ink-soft">
                        {show.words.length}{" "}
                        {show.words.length === 1 ? "bite" : "bites"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[22px] border border-[#C9D3FF] bg-cobalt-tint/60 p-3 sm:p-4">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <h2 className="font-display text-[16px] font-extrabold tracking-[-0.03em] text-ink">
              Recent bites
            </h2>
            <Link
              href="/dashboard/words"
              className="text-[13px] font-semibold text-ink-soft no-underline hover:text-cobalt-deep"
            >
              View all
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-2 py-6 text-[14px] text-ink-soft">
              Nothing saved yet. Lexi keeps the word and the line you heard it
              in.
            </p>
          ) : (
            <ul className="list-none p-0">
              {recent.map((word) => (
                <li key={word.id}>
                  <Link
                    href="/dashboard/words"
                    className="flex items-center gap-3 rounded-[14px] px-2 py-2.5 no-underline hover:bg-surface/80"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface text-cobalt">
                      <Bookmark size={15} strokeWidth={2.2} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-ink">
                        {word.word}
                      </span>
                      <span className="block truncate text-[12px] text-ink-soft">
                        {word.translation?.trim() ||
                          word.video_title?.trim() ||
                          "Saved bite"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-3 rounded-[22px] border border-lime-deep/40 bg-lime/35 p-3 sm:p-4">
        <div className="flex items-center justify-between px-2 pb-2 pt-1">
          <h2 className="font-display text-[16px] font-extrabold tracking-[-0.03em] text-ink">
            Decks
          </h2>
          <Link
            href="/dashboard/decks"
            className="text-[13px] font-semibold text-ink/70 no-underline hover:text-ink"
          >
            View all
          </Link>
        </div>
        {decksError ? (
          <p className="px-2 py-4 text-[14px] text-ink">{decksError.message}</p>
        ) : deckList.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-4">
            <p className="text-[14px] text-ink/80">
              No decks yet. Bundle bites into a set you can study.
            </p>
            <Link
              href="/dashboard/decks#new-deck"
              className="gm-btn-primary gm-btn-primary--sm no-underline"
            >
              New deck
            </Link>
          </div>
        ) : (
          <ul className="grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {deckList.slice(0, 6).map((deck) => {
              const n = deck.deck_words?.[0]?.count ?? 0;
              return (
                <li key={deck.id}>
                  <Link
                    href={`/dashboard/decks/${deck.id}`}
                    className="flex items-center gap-3 rounded-[14px] bg-surface/70 px-3 py-2.5 no-underline hover:bg-surface"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-ink text-lime">
                      <Layers size={15} strokeWidth={2.2} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-ink">
                        {deck.name}
                      </span>
                      <span className="block text-[12px] text-ink-soft">
                        {n} {n === 1 ? "word" : "words"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <form
        action="/dashboard/words"
        className="sticky bottom-4 z-20 mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-[18px] border border-line bg-surface px-3 py-2 shadow-[0_10px_30px_rgba(18,19,26,0.08)]"
      >
        <span className="shrink-0 rounded-[10px] bg-cobalt-tint px-2 py-1 text-[12px] font-bold text-cobalt-deep">
          Lexi
        </span>
        <label className="sr-only" htmlFor="home-search">
          Search bites
        </label>
        <input
          id="home-search"
          name="q"
          placeholder="Search bites, shows, or translations"
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-ink outline-none placeholder:text-muted-icon"
        />
        <button
          type="submit"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-cobalt-deep bg-cobalt text-white shadow-[0_3px_0_0_var(--color-cobalt-deep)]"
          aria-label="Search"
        >
          <Search size={16} strokeWidth={2.4} aria-hidden />
        </button>
      </form>
    </div>
  );
}
