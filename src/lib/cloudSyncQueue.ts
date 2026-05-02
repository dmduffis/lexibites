/** Pending cloud `save_bite` retries after sign-in or transient failures. */

export const CLOUD_SYNC_QUEUE_KEY = "lexibites_cloud_sync_queue";
export const CLOUD_SYNC_NEEDS_ATTENTION_KEY = "lexibites_cloud_sync_needs_attention";

export type QueuedCloudBite = {
  biteId: string;
  bite: {
    focusWord: string;
    sentenceContext?: string;
    wordTranslation?: string;
    contextTranslation?: string;
    timestamp?: number | null;
    sourceUrl?: string;
    sourceTitle?: string;
  };
  nativeLanguage: string;
  targetLanguage: string;
  level: string | null;
  shareAnonymousData: boolean;
  enqueuedAt: string;
};

const MAX_QUEUE = 25;

export function isCloudSyncRetryableError(message: string): boolean {
  const m = (message || "").toLowerCase();
  if (!m) return true;
  if (m.includes("only youtube")) return false;
  return true;
}

export async function enqueueCloudSyncRetry(entry: QueuedCloudBite): Promise<void> {
  if (typeof chrome === "undefined" || !chrome.storage?.local) return;
  const data = await chrome.storage.local.get([CLOUD_SYNC_QUEUE_KEY]);
  const raw = data[CLOUD_SYNC_QUEUE_KEY];
  const q: QueuedCloudBite[] = Array.isArray(raw) ? raw : [];
  if (q.some((x) => x.biteId === entry.biteId)) return;
  const next = [entry, ...q].slice(0, MAX_QUEUE);
  await chrome.storage.local.set({
    [CLOUD_SYNC_QUEUE_KEY]: next,
    [CLOUD_SYNC_NEEDS_ATTENTION_KEY]: true,
  });
}

export type FlushSaveFn = (entry: QueuedCloudBite) => Promise<{ ok: boolean }>;

/** Oldest first; stops at first failure so order is preserved. */
export async function flushCloudSyncQueue(
  saveOne: FlushSaveFn,
): Promise<{ flushed: number; remaining: number }> {
  if (typeof chrome === "undefined" || !chrome.storage?.local) {
    return { flushed: 0, remaining: 0 };
  }
  const data = await chrome.storage.local.get([CLOUD_SYNC_QUEUE_KEY]);
  const raw = data[CLOUD_SYNC_QUEUE_KEY];
  const q: QueuedCloudBite[] = Array.isArray(raw) ? [...raw] : [];
  if (q.length === 0) {
    await chrome.storage.local.set({ [CLOUD_SYNC_NEEDS_ATTENTION_KEY]: false });
    return { flushed: 0, remaining: 0 };
  }

  let flushed = 0;
  for (let i = q.length - 1; i >= 0; i--) {
    const entry = q[i]!;
    const r = await saveOne(entry);
    if (!r.ok) break;
    q.splice(i, 1);
    flushed++;
  }

  await chrome.storage.local.set({
    [CLOUD_SYNC_QUEUE_KEY]: q,
    [CLOUD_SYNC_NEEDS_ATTENTION_KEY]: q.length > 0,
  });
  return { flushed, remaining: q.length };
}
