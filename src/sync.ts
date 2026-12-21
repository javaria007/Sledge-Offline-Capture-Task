import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { API_URL, SYNC } from './config';
import {
  fetchDue,
  hasUnsynced,
  markFailed,
  markSynced,
  markSyncing,
  nextRetryTime,
  notify,
  recoverStuck,
  requeue,
} from './db';
import { cleanupOldFiles } from './storage';
import { Capture } from './types';

/* ====================================================================
 * 1. ARE WE ONLINE?
 *
 * System says connected      -> online
 * System says not connected  -> ask our server once (the system value can
 *                               stay stale after Wi-Fi / flight mode returns).
 *                               Server unreachable too -> offline.
 * ==================================================================== */
let online = true;
export const getOnline = (): boolean => online;

function setOnline(value: boolean): void {
  if (value !== online) {
    console.log('[online changed]', value);
    online = value;
    notify(); // UI re-reads the badge
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function serverReachable(): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/health`,
      { cache: 'no-store' },
      SYNC.PING_TIMEOUT_MS
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function checkOnline(): Promise<boolean> {
  const state = await Network.getNetworkStateAsync();
  let ok = state.isConnected === true;
  if (!ok) ok = await serverReachable();
  console.log('[check]', { type: state.type, isConnected: state.isConnected, final: ok });
  setOnline(ok);
  return ok;
}

/* ====================================================================
 * 2. UPLOAD ONE CAPTURE
 * ==================================================================== */
async function upload(c: Capture): Promise<void> {
  if (!c.filePath) throw new Error('Local file missing');

  const form = new FormData();
  form.append('id', c.id);
  form.append('type', c.type);
  form.append('createdAt', String(c.createdAt));
  form.append('file', {
    uri: c.filePath,
    name: c.type === 'photo' ? `${c.id}.jpg` : `${c.id}.m4a`,
    type: c.type === 'photo' ? 'image/jpeg' : 'audio/mp4',
  } as unknown as Blob);

  let res: Response;
  try {
    res = await fetchWithTimeout(
      `${API_URL}/upload`,
      {
        method: 'POST',
        // Same key on every retry -> server can ignore duplicates.
        headers: { 'Idempotency-Key': c.id },
        body: form,
      },
      SYNC.REQUEST_TIMEOUT_MS
    );
  } catch (e) {
    throw new Error((e as Error).name === 'AbortError' ? 'Request timed out' : 'Network error');
  }
  if (!res.ok) throw new Error(`Server responded ${res.status}`);
}

/* ====================================================================
 * 3. THE QUEUE
 * ==================================================================== */
type Outcome = 'ok' | 'failed' | 'offline';

const backoffDelay = (attempts: number): number =>
  Math.min(SYNC.BACKOFF_BASE_MS * 2 ** (attempts - 1), SYNC.BACKOFF_MAX_MS) +
  Math.floor(Math.random() * 500); // jitter

async function uploadOne(item: Capture): Promise<Outcome> {
  await markSyncing(item.id);
  try {
    await upload(item);
    await markSynced(item.id);
    return 'ok';
  } catch (e) {
    if (!(await checkOnline())) {
      await requeue(item.id); // connection problem, not the item's fault
      return 'offline';
    }
    const attempts = item.attempts + 1;
    await markFailed(item.id, (e as Error).message, attempts, Date.now() + backoffDelay(attempts));
    return 'failed';
  }
}

async function drain(): Promise<void> {
  if (!(await checkOnline())) return;

  while (true) {
    const batch = await fetchDue(SYNC.BATCH_SIZE);
    if (batch.length === 0) return;

    let stop = false;
    const queue = [...batch];

    // Small worker pool: a few uploads in parallel, each item owns its own state.
    const workers = Array.from({ length: Math.min(SYNC.CONCURRENCY, queue.length) }, async () => {
      while (!stop) {
        const item = queue.shift();
        if (!item) return;
        if ((await uploadOne(item)) === 'offline') stop = true;
      }
    });
    await Promise.all(workers);
    if (stop) return; // unclaimed items simply stay 'pending'
  }
}

let running = false;
let rerun = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** Safe to call from anywhere, any number of times. */
export async function runSync(): Promise<void> {
  if (running) {
    rerun = true; // something new arrived while busy: go around once more
    return;
  }
  running = true;
  try {
    do {
      rerun = false;
      await drain();
    } while (rerun);
  } finally {
    running = false;
    scheduleRetry();
  }
}

/** Wake up again when the earliest failed item becomes retryable. */
async function scheduleRetry(): Promise<void> {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const t = await nextRetryTime();
  if (t !== null) retryTimer = setTimeout(runSync, Math.max(t - Date.now(), 500));
}

/* ====================================================================
 * 4. WHEN DOES SYNC RUN?  (call startSync() once, from App.tsx)
 *   - app start                (after recovering stuck items)
 *   - network change           (expo-network listener)
 *   - app back in foreground
 *   - heartbeat every 5s while offline or work is waiting
 *   - right after each capture (see capture.ts)
 * ==================================================================== */
export function startSync(): () => void {
  recoverStuck()
    .then(() => cleanupOldFiles())
    .catch(() => { })
    .finally(runSync);

  const wake = async () => {
    if (await checkOnline()) runSync();
  };

  const netSub = Network.addNetworkStateListener(() => {
    wake();
  });
  const appSub = AppState.addEventListener('change', (s) => {
    if (s === 'active') wake();
  });
  const heartbeat = setInterval(async () => {
    if (!online || (await hasUnsynced())) wake();
  }, SYNC.HEARTBEAT_MS);

  return () => {
    netSub.remove();
    appSub.remove();
    clearInterval(heartbeat);
  };
}