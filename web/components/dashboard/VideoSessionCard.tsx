import {
  extractYoutubeVideoIdFromUrl,
  type VideoWordGroup,
} from "@/lib/groupSavedWordsByVideo";
import { Clapperboard, Tv } from "lucide-react";
import type { ReactNode } from "react";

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

type Props = {
  group: VideoWordGroup;
  /** Rotates pink / yellow / lime top accent */
  accentIndex: number;
  /** `undefined` → 8 chips + “+N”. `null` → every word as a chip (watch history). */
  wordChipLimit?: number | null;
  /** Anchor id for deep links (e.g. watch page) */
  id?: string;
  /** Extra line under title row (e.g. source URL on full history) */
  metaExtra?: ReactNode;
  /** Bottom bar (e.g. link to session on overview) */
  footer?: ReactNode;
};

/**
 * One video/session surface; same chrome as Recently watched on the dashboard.
 */
export function VideoSessionCard({
  group,
  accentIndex,
  wordChipLimit,
  id,
  metaExtra,
  footer,
}: Props) {
  const limit =
    wordChipLimit === null ? group.words.length : (wordChipLimit ?? 8);
  const chips = group.words.slice(0, limit);
  const overflow = Math.max(0, group.words.length - chips.length);
  const ytId = extractYoutubeVideoIdFromUrl(group.sourceUrl);
  const ytThumb = ytId
    ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
    : null;

  return (
    <article
      id={id}
      className="flex h-full w-full min-w-0 max-w-full scroll-mt-8 flex-col"
    >
      <div
        className={`gm-card flex h-full min-h-0 w-full max-w-full flex-col overflow-hidden ${railAccents[accentIndex % railAccents.length]}`}
      >
        <div className="border-b border-graphite-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <h3 className="line-clamp-2 min-h-8 min-w-0 flex-1 text-left text-[15px] font-semibold leading-snug text-pitch-black">
              {group.displayTitle}
            </h3>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-graphite-border bg-light-linen text-pitch-black">
              {group.platform === "youtube" ? (
                <Tv className="h-5 w-5" strokeWidth={2} aria-hidden />
              ) : (
                <Clapperboard className="h-5 w-5" strokeWidth={2} aria-hidden />
              )}
            </div>
          </div>
          <div className="mt-2 overflow-hidden rounded-xl border border-graphite-border bg-marketplace-gray">
            {ytThumb ? (
              <img
                src={ytThumb}
                alt=""
                className="block h-44 w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="flex h-44 w-full items-center justify-center bg-marketplace-gray text-graphite-border">
                {group.platform === "youtube" ? (
                  <Tv className="h-9 w-9" strokeWidth={1.8} aria-hidden />
                ) : (
                  <Clapperboard className="h-9 w-9" strokeWidth={1.8} aria-hidden />
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 px-4 py-3">
          {chips.map((w) => (
            <span
              key={w.id}
              className="rounded-full border border-subtle-ash bg-marketplace-gray px-2.5 py-1 text-[12px] font-medium text-pitch-black"
            >
              {w.word}
            </span>
          ))}
          {overflow > 0 ? (
            <span className="rounded-full border border-subtle-ash bg-light-linen px-2.5 py-1 text-[12px] text-graphite-border">
              +{overflow}
            </span>
          ) : null}
        </div>
        {footer ? (
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-graphite-border px-4 py-2">
            <p className="text-[12px] text-graphite-border">
              {group.words.length} words · {timeAgo(group.lastSavedAt)}
            </p>
            {footer}
          </div>
        ) : null}
      </div>
    </article>
  );
}
