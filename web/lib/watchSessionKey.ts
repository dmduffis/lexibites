/**
 * URL-safe token for `/dashboard/watch/[token]` (group key from groupSavedWordsByVideo).
 * Pure UTF-8 base64url (no Node `Buffer` / `base64url`) so it runs in the browser for client links.
 */
function utf8BytesToLatin1Binary(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]!);
  }
  return out;
}

export function encodeWatchSessionKey(groupKey: string): string {
  const bytes = new TextEncoder().encode(groupKey);
  const base64 = btoa(utf8BytesToLatin1Binary(bytes));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeWatchSessionKey(token: string): string | null {
  try {
    const t = token.trim();
    if (!t) return null;
    let b64 = t.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4;
    if (pad) b64 += "=".repeat(4 - pad);
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const key = new TextDecoder().decode(bytes);
    return key.length ? key : null;
  } catch {
    return null;
  }
}
