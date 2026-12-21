import { Platform } from 'react-native';

// Android emulator reaches your laptop at 10.0.2.2.
// Real phone: EXPO_PUBLIC_API_URL=http://<laptop-ip>:3000
export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://192.168.1.3:8081' : 'http://localhost:3000');

export const SYNC = {
  CONCURRENCY: 3, // parallel uploads
  BATCH_SIZE: 50, // rows read from SQLite per round
  MAX_AUTO_RETRIES: 5, // after this, item waits for manual retry
  BACKOFF_BASE_MS: 2000,
  BACKOFF_MAX_MS: 30000,
  REQUEST_TIMEOUT_MS: 15000,
  PING_TIMEOUT_MS: 3000,
  HEARTBEAT_MS: 5000, // re-check connection while offline / work waiting
  CLEANUP_AFTER_MS: 24 * 60 * 60 * 1000, // delete synced files after 24h
};

export const IMAGE = { MAX_WIDTH: 1600, QUALITY: 0.8 };
