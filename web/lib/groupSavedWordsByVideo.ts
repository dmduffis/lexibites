import type { SavedWordRow } from "@/lib/types";

export type VideoWordGroup = {
  key: string;
  displayTitle: string;
  sourceUrl: string | null;
  platform: "youtube" | "netflix" | "other";
  words: SavedWordRow[];
  lastSavedAt: string;
};

export function videoAnchorId(key: string) {
  return `v-${key.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 96)}`;
}

function youtubeVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return id || null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host.endsWith(".youtube.com")) {
      if (u.pathname === "/watch") return u.searchParams.get("v");
      if (u.pathname.startsWith("/shorts/")) return u.pathname.split("/")[2] || null;
      if (u.pathname.startsWith("/live/")) return u.pathname.split("/")[2] || null;
    }
  } catch {
    return null;
  }
  return null;
}

/** YouTube video id for embeds (watch, shorts, youtu.be). */
export function extractYoutubeVideoIdFromUrl(url: string | null | undefined): string | null {
  return youtubeVideoId((url ?? "").trim());
}

function netflixPath(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("netflix")) return u.pathname || null;
  } catch {
    return null;
  }
  return null;
}

/** Same key as `groupSavedWordsByVideo` uses for `/dashboard/watch/[token]`. */
export function watchSessionGroupKeyForWord(w: SavedWordRow): string {
  const url = w.source_url?.trim() ?? "";
  if (url) {
    const yid = youtubeVideoId(url);
    if (yid) return `yt:${yid}`;
    const np = netflixPath(url);
    if (np) return `nf:${np}`;
    return `url:${url}`;
  }
  const title = w.video_title?.trim() || "Unknown video";
  return `title:${title}`;
}

export function groupSavedWordsByVideo(rows: SavedWordRow[]): VideoWordGroup[] {
  const map = new Map<string, VideoWordGroup>();

  for (const w of rows) {
    const url = w.source_url?.trim() ?? "";
    const key = watchSessionGroupKeyForWord(w);
    let platform: VideoWordGroup["platform"] = "other";

    if (url) {
      const yid = youtubeVideoId(url);
      if (yid) {
        platform = "youtube";
      } else if (netflixPath(url)) {
        platform = "netflix";
      }
    }

    const displayTitle =
      w.video_title?.trim() ||
      (url ? url.replace(/^https?:\/\//, "").slice(0, 72) : "Saved clip");

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        displayTitle,
        sourceUrl: url || null,
        platform,
        words: [w],
        lastSavedAt: w.created_at,
      });
    } else {
      existing.words.push(w);
      if (new Date(w.created_at) > new Date(existing.lastSavedAt)) {
        existing.lastSavedAt = w.created_at;
      }
      if (
        w.video_title?.trim() &&
        (!existing.displayTitle || existing.displayTitle.length < 4)
      ) {
        existing.displayTitle = w.video_title.trim();
      }
    }
  }

  const groups = [...map.values()];
  groups.sort(
    (a, b) =>
      new Date(b.lastSavedAt).getTime() - new Date(a.lastSavedAt).getTime(),
  );
  return groups;
}
