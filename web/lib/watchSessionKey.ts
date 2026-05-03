import { Buffer } from "node:buffer";

/** URL-safe token for `/dashboard/watch/[token]` (group key from groupSavedWordsByVideo). */
export function encodeWatchSessionKey(groupKey: string): string {
  return Buffer.from(groupKey, "utf8").toString("base64url");
}

export function decodeWatchSessionKey(token: string): string | null {
  try {
    const key = Buffer.from(token, "base64url").toString("utf8");
    return key.length ? key : null;
  } catch {
    return null;
  }
}
