/**
 * Human-friendly clip times: plain seconds, minutes:seconds, or hours:minutes:seconds.
 * Examples: "4.5" → 4.5s, "1:03.5" → 63.5s, "0:45" → 45s, "1:00:03" → 3603s.
 * Note: "04:05" is 4 min 5 s (245 s), not 4.5 s — use "4.5" or "00:04.5" after normalization.
 */

export function parseTimecodeToSeconds(raw: string): number | null {
  const t = raw.trim().replace(/,/g, ".");
  if (!t) return null;

  const parts = t.split(":").map((p) => p.trim()).filter((p) => p.length > 0);
  if (parts.length === 1) {
    const n = Number(parts[0]);
    if (!Number.isFinite(n) || n < 0) return null;
    return n;
  }
  if (parts.length === 2) {
    const min = Number(parts[0]);
    const sec = Number(parts[1]);
    if (!Number.isFinite(min) || !Number.isFinite(sec)) return null;
    if (min < 0 || sec < 0) return null;
    return min * 60 + sec;
  }
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const min = Number(parts[1]);
    const sec = Number(parts[2]);
    if (!Number.isFinite(h) || !Number.isFinite(min) || !Number.isFinite(sec)) {
      return null;
    }
    if (h < 0 || min < 0 || sec < 0) return null;
    return h * 3600 + min * 60 + sec;
  }
  return null;
}

/** Rounds to ms for stable display / storage. */
export function roundClipSeconds(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Display: **`MM:SS`** or **`MM:SS.sss`** under one hour (both parts zero‑padded to 2 digits),
 * and **`H:MM:SS.sss`** when the clip is an hour or longer. You can still type plain seconds
 * (e.g. `4.5`) or `m:ss` in forms — values normalize to this display on blur.
 */
export function formatSecondsAsTimecode(total: number): string {
  if (!Number.isFinite(total) || total < 0) return "00:00";
  const rounded = roundClipSeconds(total);
  const ms = Math.round((rounded % 1) * 1000);
  const whole = Math.floor(rounded);
  const h = Math.floor(whole / 3600);
  const frac =
    ms > 0
      ? `.${ms.toString().padStart(3, "0").replace(/0+$/, "")}`
      : "";

  if (h > 0) {
    const m = Math.floor((whole % 3600) / 60);
    const s = whole % 60;
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}${frac}`;
  }

  const minTotal = Math.floor(whole / 60);
  const s = whole % 60;
  return `${minTotal.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}${frac}`;
}
