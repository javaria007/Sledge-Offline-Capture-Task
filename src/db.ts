import * as SQLite from 'expo-sqlite';
import { SYNC } from './config';
import { Capture, CaptureType } from './types';

/* ------------------------------------------------------------------
 * Change notifications. Every write below calls notify(), so the UI
 * just subscribes once and refreshes. Nobody has to remember to emit.
 * ------------------------------------------------------------------ */
const listeners = new Set<() => void>();

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const notify = (): void => listeners.forEach((fn) => fn());

/* ------------------------------ database ------------------------------ */
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('captures.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS captures (
          id            TEXT PRIMARY KEY NOT NULL,
          type          TEXT NOT NULL,
          file_path     TEXT,
          state         TEXT NOT NULL,
          attempts      INTEGER NOT NULL DEFAULT 0,
          last_error    TEXT,
          next_retry_at INTEGER,
          created_at    INTEGER NOT NULL,
          synced_at     INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_captures_state ON captures(state);
      `);
      return db;
    })();
  }
  return dbPromise;
}

interface Row {
  id: string;
  type: CaptureType;
  file_path: string | null;
  state: Capture['state'];
  attempts: number;
  last_error: string | null;
  next_retry_at: number | null;
  created_at: number;
  synced_at: number | null;
}

const toCapture = (r: Row): Capture => ({
  id: r.id,
  type: r.type,
  filePath: r.file_path,
  state: r.state,
  attempts: r.attempts,
  lastError: r.last_error,
  nextRetryAt: r.next_retry_at,
  createdAt: r.created_at,
  syncedAt: r.synced_at,
});

// "Due" = pending, or errored with backoff elapsed and retries left.
const DUE_SQL = `(state = 'pending'
  OR (state = 'error' AND attempts < ? AND next_retry_at IS NOT NULL AND next_retry_at <= ?))`;

/* -------------------------------- reads -------------------------------- */
export async function listCaptures(): Promise<Capture[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT * FROM captures ORDER BY created_at DESC');
  return rows.map(toCapture);
}

export async function fetchDue(limit: number): Promise<Capture[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT * FROM captures WHERE ${DUE_SQL} ORDER BY created_at ASC LIMIT ?`,
    [SYNC.MAX_AUTO_RETRIES, Date.now(), limit]
  );
  return rows.map(toCapture);
}

/** Any work left (even if its retry time is in the future)? */
export async function hasUnsynced(): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM captures
     WHERE state IN ('pending', 'syncing') OR (state = 'error' AND attempts < ?)`,
    [SYNC.MAX_AUTO_RETRIES]
  );
  return (row?.c ?? 0) > 0;
}

/** When does the earliest errored item become retryable? */
export async function nextRetryTime(): Promise<number | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ t: number | null }>(
    `SELECT MIN(next_retry_at) AS t FROM captures
     WHERE state = 'error' AND attempts < ? AND next_retry_at IS NOT NULL`,
    [SYNC.MAX_AUTO_RETRIES]
  );
  return row?.t ?? null;
}

export async function listOldSynced(olderThan: number) {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; file_path: string }>(
    `SELECT id, file_path FROM captures
     WHERE state = 'synced' AND file_path IS NOT NULL AND synced_at < ?`,
    [olderThan]
  );
  return rows.map((r) => ({ id: r.id, filePath: r.file_path }));
}

/* -------------------------------- writes -------------------------------- */
export async function insertCapture(c: {
  id: string;
  type: CaptureType;
  filePath: string;
  createdAt: number;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO captures (id, type, file_path, state, attempts, created_at)
     VALUES (?, ?, ?, 'pending', 0, ?)`,
    [c.id, c.type, c.filePath, c.createdAt]
  );
  notify();
}

export async function markSyncing(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE captures SET state = 'syncing' WHERE id = ?`, [id]);
  notify();
}

export async function markSynced(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE captures SET state = 'synced', synced_at = ?, last_error = NULL, next_retry_at = NULL
     WHERE id = ?`,
    [Date.now(), id]
  );
  notify();
}

export async function markFailed(
  id: string,
  error: string,
  attempts: number,
  nextRetryAt: number
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE captures SET state = 'error', attempts = ?, last_error = ?, next_retry_at = ?
     WHERE id = ?`,
    [attempts, error, nextRetryAt, id]
  );
  notify();
}

/** Went offline mid-upload: not the item's fault, so no attempt is counted. */
export async function requeue(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE captures SET state = 'pending' WHERE id = ?`, [id]);
  notify();
}

export async function manualRetry(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE captures SET state = 'pending', attempts = 0, last_error = NULL, next_retry_at = NULL
     WHERE id = ? AND state = 'error'`,
    [id]
  );
  notify();
}

/** App was killed mid-upload: 'syncing' would be stuck forever otherwise. */
export async function recoverStuck(): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE captures SET state = 'pending' WHERE state = 'syncing'`);
  notify();
}

export async function clearFilePath(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE captures SET file_path = NULL WHERE id = ?', [id]);
  notify();
}
