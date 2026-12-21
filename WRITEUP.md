# Write-up

## What I built
A small Expo + TypeScript app for a worker with no signal. They take a photo or a
voice note (voice is mocked). The capture is saved on the phone and uploaded later,
when the connection is back. A small Express server is the mock endpoint, and it
fails some requests on purpose so errors are visible.

## My approach
- **Save first, upload later.** The photo is compressed and saved in the app's storage.
  Then I write a row in SQLite. Only after that does anything touch the network.
  So if the app dies at any moment, the capture is still on the phone.
- **SQLite, not Redux persist.** Each item is one row, so updating one item does not
  rewrite everything. I can also query "what is still pending" directly.
- **Four states:** pending, syncing, synced, error. Every item shows its state on screen.
- **One sync queue.** It takes pending items in chunks of 50 and uploads 3 at a time.
  Each item updates its own state, so one failure does not affect the others.
- **When sync runs:** on app start, when the network changes, when the app comes back
  to the foreground, after each new capture, and every 5 seconds while I am offline or
  something is waiting.
- **How I decide "online":** if the phone says it is connected, I trust it. If it says
  it is not, I ask my server once (`/health`) before deciding. I did this because the
  phone's network state can stay wrong after Wi-Fi or airplane mode comes back.
- **Storage:** photos are resized to 1600px wide (only if bigger) at 0.8 quality.
  Synced files are deleted after 24 hours, but the row stays so the history is kept.
- **While saving:** the screen shows a "Saving capture..." card, because compressing
  a photo takes a moment.

## Retries
- If an upload fails while I am online, the item goes to **error** and retries by itself
  after about 2, 4, 8 and 16 seconds. That is 5 tries in total (the first try plus 4 retries).
- After that, it stays in **error** and the user taps **Retry now**. That starts a fresh
  set of 5 tries.
- If I am offline, nothing is counted as a failure. The item just stays **pending**
  and uploads when the connection returns.

## Failure modes I handled
- **App killed during an upload:** the item would be stuck as "syncing". On startup I
  move every "syncing" item back to "pending".
- **Server saved the item but the response was lost:** the app retries, so the same
  item is sent twice. Each upload carries the capture id as an idempotency key, and the
  server ignores a key it has already seen. The mock server also does this on purpose
  sometimes, so I could test it.
- **Connection drops in the middle of the queue:** the item goes back to "pending",
  it is not counted as a failed try, and the queue stops until I am online again.
- **Server errors or timeouts:** error state, backoff, automatic retry, then manual retry.
- **Many triggers at once:** only one sync loop runs at a time. If something new arrives
  while it is busy, it goes around once more.
- **Phone storage filling up:** compression plus deleting old synced files.

## What I tested
I tested on an Android emulator: airplane mode on, capture items, kill and reopen the
app, airplane mode off, then watch the items sync. The iOS simulator shares the Mac's
network, so its network state was not reliable for this test.

## What I did not do (next steps)
- Real background sync when the app is closed (for example with expo-background-fetch).
  Right now sync runs when the app is open.
- Real audio recording. The voice note is a mock file.
- Upload progress, and resumable uploads for very large files.
- An option to upload the original photo for cases where quality matters.
- The mock server keeps its idempotency keys in memory. A real server would store them
  in a database.
- Auth, and automated tests for the sync queue.

