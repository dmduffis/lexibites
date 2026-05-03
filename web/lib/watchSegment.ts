import type { SavedWordRow } from "@/lib/types";

const LEGACY_FALLBACK_DURATION_SEC = 4;

/**
 * Clip bounds in seconds (fractional, e.g. milliseconds via decimals).
 * Used for YouTube IFrame `startSeconds` / `endSeconds` and UI.
 */
export function playbackSegmentForWord(w: SavedWordRow): {
  start: number;
  end: number;
} {
  const rawStart =
    typeof w.media_time_seconds === "number" && Number.isFinite(w.media_time_seconds)
      ? w.media_time_seconds
      : null;
  const start = rawStart != null ? Math.max(0, rawStart) : 0;

  let end =
    typeof w.media_end_seconds === "number" && Number.isFinite(w.media_end_seconds)
      ? w.media_end_seconds
      : start + LEGACY_FALLBACK_DURATION_SEC;

  if (end <= start) end = start + LEGACY_FALLBACK_DURATION_SEC;
  return { start, end };
}
