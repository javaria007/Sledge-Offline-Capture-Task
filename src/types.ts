export type CaptureType = 'photo' | 'voice';
export type SyncState = 'pending' | 'syncing' | 'synced' | 'error';

export interface Capture {
  id: string;
  type: CaptureType;
  filePath: string | null; // null after old synced files are cleaned up
  state: SyncState;
  attempts: number;
  lastError: string | null;
  nextRetryAt: number | null;
  createdAt: number;
  syncedAt: number | null;
}
