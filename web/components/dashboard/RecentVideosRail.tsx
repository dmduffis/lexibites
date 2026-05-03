import { PlayCard } from "@/components/playful/PlayCard";
import {
  type VideoWordGroup,
  videoAnchorId,
} from "@/lib/groupSavedWordsByVideo";
import { Clapperboard, Tv } from "lucide-react";
import Link from "next/link";

function timeAgo(iso: string) {
  const d = new Date(iso);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const tintCycle: Array<"lavender" | "peach" | "mint"> = [
  "lavender",
  "peach",
  "mint",
];

const iconAccents = [
  "bg-midnight text-white",
  "bg-sky-blue text-white",
  "bg-meadow-green text-white",
] as const;

export function RecentVideosRail({ groups }: { groups: VideoWordGroup[] }) {
  const slice = groups.slice(0, 10);

  if (!slice.length) {
    return (
      <PlayCard className="px-5 py-10 text-center" tint="lavender">
        <p className="text-sm text-ash">
          Watch with the LexiBites extension and save words — your shows will
          appear here with the vocabulary you collected.
        </p>
      </PlayCard>
    );
  }

  return (
    <div className="-mx-1 flex gap-4 overflow-x-auto pb-2 pt-1 scrollbar-thin">
      {slice.map((g, i) => (
        <article
          key={g.key}
          className="w-[min(300px,85vw)] shrink-0 snap-start scroll-ml-4"
        >
          <PlayCard
            tint={tintCycle[i % tintCycle.length]}
            className="flex h-full flex-col overflow-hidden transition-[box-shadow] hover:shadow-[var(--shadow-elevated)]"
          >
            <div className="flex items-start gap-3 border-b border-stone-surface px-4 py-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconAccents[i % iconAccents.length]}`}
              >
                {g.platform === "youtube" ? (
                  <Tv className="h-6 w-6" strokeWidth={2} aria-hidden />
                ) : (
                  <Clapperboard className="h-6 w-6" strokeWidth={2} aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 font-semibold leading-snug text-charcoal-primary">
                  {g.displayTitle}
                </h3>
                <p className="mt-1 text-xs text-ash">
                  {g.words.length} words · {timeAgo(g.lastSavedAt)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 px-4 py-3">
              {g.words.slice(0, 8).map((w) => (
                <span
                  key={w.id}
                  className="rounded-full bg-secondary-pill px-2.5 py-1 text-xs font-medium text-charcoal-primary"
                >
                  {w.word}
                </span>
              ))}
              {g.words.length > 8 ? (
                <span className="rounded-full bg-stone-surface px-2.5 py-1 text-xs font-medium text-graphite">
                  +{g.words.length - 8}
                </span>
              ) : null}
            </div>
            <div className="mt-auto border-t border-stone-surface px-4 py-2">
              <Link
                href={`/dashboard/watch#${videoAnchorId(g.key)}`}
                className="lexi-link text-xs"
              >
                Open session →
              </Link>
            </div>
          </PlayCard>
        </article>
      ))}
    </div>
  );
}
