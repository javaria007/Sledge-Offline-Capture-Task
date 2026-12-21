# Sledge Capture – offline field-capture prototype

React Native (Expo) + TypeScript. Captures are saved on-device (files + SQLite),
survive app restarts, and sync to a mock server with retries.

## Run

```bash
# 1. mock server (terminal A)
cd server && npm install && npm start      # FAIL_RATE=0.5 npm start to fail more

# 2. app (terminal B)
npm install
npx expo install --fix                      # aligns package versions with your Expo SDK
npx expo start --android                    # or --ios
```

- Android emulator reaches the server at `http://10.0.2.2:3000` (default).
- Real device / iOS: `EXPO_PUBLIC_API_URL=http://<laptop-ip>:3000 npx expo start`
  (same Wi-Fi).

## Demo script (for the recording)

1. Turn airplane mode ON.
2. Capture 2 items (Pick / Voice). They show `PENDING`.
3. Kill the app, reopen: items are still there.
4. Turn airplane mode OFF: items go `SYNCING` → `SYNCED` (some show `ERROR` and auto-retry).

## Structure (7 source files + UI)

```
App.tsx                 starts sync, shows HomeScreen
src/config.ts           server URL + tunable numbers (concurrency, retries, backoff)
src/types.ts            Capture, SyncState
src/theme.ts            colors, spacing, font sizes, ms() scale helper
src/db.ts               SQLite schema + every query (source of truth)
src/storage.ts          saving/compressing/deleting files on disk
src/capture.ts          user actions: take photo, pick, voice note, retry
src/sync.ts             online check + upload + queue/retry + sync triggers
src/HomeScreen.tsx      the screen (+ .styles.ts)
src/components/         CaptureItem, Badge (+ .styles.ts each)
server/                 Express + multer mock endpoint
```

Rule of thumb: UI reads SQLite and calls `capture.ts`; only `sync.ts` talks to the server.

## How "online" is decided

NetInfo says disconnected -> OFFLINE. Otherwise we ping `GET /health`; if the server
answers -> ONLINE. NetInfo's `isInternetReachable` is ignored because it can stay stale
after Wi-Fi returns. A 5s heartbeat re-checks while offline or while work is waiting.
