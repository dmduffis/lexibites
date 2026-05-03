import type { SavedWordRow } from "@/lib/types";

/** Stable DOM id for deep-links from the dashboard rail */
export function videoAnchorId(key: string): string {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `vg-${(h >>> 0).toString(16)}`;
}

export type VideoWordGroup = {
  /** Stable key for React lists */
  key: string;
  /** Display title — video title or hostname fallback */
  displayTitle: string;
  sourceUrl: string | null;
  platform: "youtube" | "netflix" | "other";
  /** Latest save time among words from this watch session */
  lastSavedAt: string;
  words: SavedWordRow[];
};

/** Normalize YouTube / Netflix URLs so the same video rolls up to one card */
export function videoGroupKey(row: {
  source_url: string | null;
  video_title: string | null;
}): string {
  const url = row.source_url?.trim();
  if (url) {
    try {
      const u = new URL(url);
      const host = u.hostname.replace(/^www\./, "");
      if (host === "youtu.be") {
        const id = u.pathname.replace(/^\//, "").split("/")[0];
        return id ? `yt:${id}` : `url:${url}`;
      }
      if (host.includes("youtube.com")) {
        const v = u.searchParams.get("v");
        if (v) return `yt:${v}`;
        const m = u.pathname.match(/\/shorts\/([^/?]+)/);
        if (m?.[1]) return `yt:${m[1]}`;
      }
      if (host.includes("netflix.com")) {
        return `nf:${u.pathname}`;
      }
      return `url:${host}${u.pathname}`;
    } catch {
      return `raw:${url}`;
    }
  }
  const t = row.video_title?.trim();
  return t ? `title:${t}` : "unknown";
}

function inferPlatform(url: string | null): VideoWordGroup["platform"] {
  if (!url) return "other";
  try {
    const h = new URL(url).hostname;
    if (h.includes("youtube.com") || h.includes("youtu.be")) return "youtube";
    if (h.includes("netflix.com")) return "netflix";
    return "other";
  } catch {
    return "other";
  }
}

function titleForGroup(
  key: string,
  words: SavedWordRow[],
): string {
  const withTitle = words.find((w) => w.video_title?.trim());
  if (withTitle?.video_title?.trim()) return withTitle.video_title.trim();
  const url = words.find((w) => w.source_url)?.source_url;
  if (url) {
    try {
      const u = new URL(url);
      if (u.hostname.includes("youtube") || u.hostname.includes("youtu.be"))
        return "YouTube video";
      if (u.hostname.includes("netflix")) return "Netflix";
      return u.hostname.replace(/^www\./, "");
    } catch {
      /* fall through */
    }
  }
  if (key.startsWith("yt:")) return "YouTube video";
  if (key.startsWith("nf:")) return "Netflix";
  if (key === "unknown") return "Unknown video";
  return "Saved session";
}

/**
 * Groups `saved_words` rows by watch session (URL when possible, else title).
 * Sorted by most recently saved word in each group.
 */
export function groupSavedWordsByVideo(
  rows: SavedWordRow[],
): VideoWordGroup[] {
  const map = new Map<string, SavedWordRow[]>();
  for (const row of rows) {
    const k = videoGroupKey(row);
    const list = map.get(k) ?? [];
    list.push(row);
    map.set(k, list);
  }

  const groups: VideoWordGroup[] = [];
  for (const [key, words] of map) {
    const lastSavedAt = words.reduce((acc, w) => {
      const t = new Date(w.created_at).getTime();
      return t > acc ? t : acc;
    }, 0);
    const sourceUrl =
      words.find((w) => w.source_url?.trim())?.source_url ?? null;
    groups.push({
      key,
      displayTitle: titleForGroup(key, words),
      sourceUrl,
      platform: inferPlatform(sourceUrl),
      lastSavedAt: new Date(lastSavedAt).toISOString(),
      words: words.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    });
  }

  groups.sort(
    (a, b) =>
      new Date(b.lastSavedAt).getTime() - new Date(a.lastSavedAt).getTime(),
  );
  return groups;
}
