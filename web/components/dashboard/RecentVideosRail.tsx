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

const railAccents = [
  "border-t-[3px] border-t-creator-pink",
  "border-t-[3px] border-t-sunshine-yellow",
  "border-t-[3px] border-t-lime-glow",
] as const;

export function RecentVideosRail({ groups }: { groups: VideoWordGroup[] }) {
  const slice = groups.slice(0, 10);

  if (!slice.length) {
    return (
      <div className="gm-card border-dashed px-5 py-10 text-center">
        <p className="text-[14px] leading-[1.43] text-graphite-border">
          Watch with the LexiBites extension and save words — your shows will
          appear here with the vocabulary you collected.
        </p>
      </div>
    );
  }

  return (
    <div className="-mx-1 flex gap-4 overflow-x-auto pb-2 pt-1">
      {slice.map((g, i) => (
        <article
          key={g.key}
          className="w-[min(300px,85vw)] shrink-0 snap-start"
        >
          <div
            className={`gm-card flex h-full flex-col overflow-hidden ${railAccents[i % railAccents.length]}`}
          >
            <div className="flex items-start gap-3 border-b border-graphite-border px-4 py-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-graphite-border bg-light-linen text-pitch-black">
                {g.platform === "youtube" ? (
                  <Tv className="h-5 w-5" strokeWidth={2} aria-hidden />
                ) : (
                  <Clapperboard className="h-5 w-5" strokeWidth={2} aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 text-left text-[15px] font-semibold leading-snug text-pitch-black">
                  {g.displayTitle}
                </h3>
                <p className="mt-1 text-left text-[12px] text-graphite-border">
                  {g.words.length} words · {timeAgo(g.lastSavedAt)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 px-4 py-3">
              {g.words.slice(0, 8).map((w) => (
                <span
                  key={w.id}
                  className="rounded-full border border-subtle-ash bg-marketplace-gray px-2.5 py-1 text-[12px] font-medium text-pitch-black"
                >
                  {w.word}
                </span>
              ))}
              {g.words.length > 8 ? (
                <span className="rounded-full border border-subtle-ash bg-light-linen px-2.5 py-1 text-[12px] text-graphite-border">
                  +{g.words.length - 8}
                </span>
              ) : null}
            </div>
            <div className="mt-auto border-t border-graphite-border px-4 py-2">
              <Link
                href={`/dashboard/watch#${videoAnchorId(g.key)}`}
                className="gm-link text-[12px] font-medium"
              >
                Open session →
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
