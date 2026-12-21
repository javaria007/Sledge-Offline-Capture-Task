# Write-up (edit in your own words)

## Approach
- Save first, upload later: file copied to app storage, then SQLite row, then network.
- SQLite is the source of truth (not Redux persist): atomic per-row writes, indexed queries.
- State machine: pending → syncing → synced | error.
- Sync engine: single drain loop, chunked reads (50), 3 parallel uploads, exponential backoff
  with jitter, auto-retry up to 5 times, manual Retry resets attempts.
- Triggers: app start, connectivity change (NetInfo), app foreground (AppState), after each capture,
  plus a 5s heartbeat while offline or work is waiting.
- Online detection: NetInfo `isConnected` + a real ping to the server (`/health`). `isInternetReachable`
  is not trusted because it can stay stale after Wi-Fi returns (seen on emulators).

## Failure modes handled
- App killed mid-upload → `syncing` reset to `pending` on startup.
- Response lost (server stored it, app got 500) → Idempotency-Key = capture id; server dedupes.
- Connection drops mid-queue → item re-queued without counting an attempt; engine stops.
- Server errors/timeouts → `error` state, backoff, auto retry, then manual retry.
- Concurrent triggers → `running`/`rerun` flags so only one drain loop runs.
- Storage growth → photos resized to 1600px / 0.8 quality; synced files deleted after 24h
  (row kept for history).

## Not done / next steps
- True background sync when the app is killed (expo-background-fetch / TaskManager).
- Real audio recording (expo-av), upload progress, resumable/chunked uploads.
- Original-quality upload option for quality-critical photos.
- Dead-letter state, auth, tests for the sync engine.

## My experience
(Add 1–2 real offline-app problems you hit before and how they shaped this design.)
