import { VideoSessionCard } from "@/components/dashboard/VideoSessionCard";
import { type VideoWordGroup } from "@/lib/groupSavedWordsByVideo";
import { encodeWatchSessionKey } from "@/lib/watchSessionKey";
import Link from "next/link";

const MAX_ON_OVERVIEW = 6;

export function RecentVideosRail({ groups }: { groups: VideoWordGroup[] }) {
  const slice = groups.slice(0, MAX_ON_OVERVIEW);

  if (!slice.length) {
    return (
      <div className="gm-card border-dashed px-5 py-10 text-left">
        <p className="text-[14px] text-graphite-border">
          Save with Lexi while you watch, and sessions show up here.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid w-full min-w-0 list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {slice.map((g, i) => (
        <li key={g.key} className="min-w-0 w-full">
          <VideoSessionCard
            group={g}
            accentIndex={i}
            wordChipLimit={8}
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
  );
}
