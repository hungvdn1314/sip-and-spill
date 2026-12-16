# activeContext.md

> 🔄 This file is updated at the end of EVERY session.
> It's the first thing the agent reads when a new session starts.

## Current Task
- Completed: Full **"100% Party-Proof" Concurrency & Mobile Lifecycle Hardening** across persistence, serverless CAS locking, multi-tab coordination, mobile sleep/wakeup recovery, Wake Lock, in-app WebView helper, game-flow edge cases, and copy cleanup.

## Recent Changes
- 2026-12-16: Hardened **Sip & Spill** for 10+ concurrent players on Vercel Serverless + Upstash Redis and unreliable mobile networks:
  - Added Upstash Redis Lua `EVAL` CAS optimistic locking on `stateVersion` + `SET ... NX` room creation + `HSET`/`EXPIRE`/`HGETALL` conflict-free presence heartbeats (`server/persistence.ts`, `server/roomStore.ts`), `runAtomicMutation` retry loop, and `PersistenceUnavailableError` -> HTTP `503 STORAGE_UNAVAILABLE` (`server/app.ts`, `shared/protocol.ts`) so transient storage hiccups never false-trigger `404` session loss.
  - Added cross-tab synchronization (`BroadcastChannel` + `storage` fallback) and `4002` -> `TAB_REPLACED` handling without wiping `localStorage`, plus a `"Chơi Tiếp Ở Tab Này"` recovery banner (`client/src/lib/wsClient.ts`, `client/src/App.tsx`).
  - Added fast mobile wakeup (`visibilitychange`, `pageshow`, `focus`, `online`), `2.5s` wakeup ping timeout, `45s` stale socket reconnect, `rejoinCredentials` auto-rejoin before draining queued taps, `12s` create/join timeouts, `useRoomWakeLock` + Zalo/Messenger in-app WebView tip banner (`client/src/lib/wakeLock.ts`).
  - Fixed `undercover_spy` to deal secret words to all seated `room.players` (including briefly disconnected phones), guarded `KingsCupView` Rank 5 double-tap resolve skip during `arming`/`go`, and removed unnecessary "no countdown" brag copy in `LandingView.tsx` & `LobbyView.tsx`.
  - Added multi-instance 10-client serverless concurrency & `503` outage tests (`tests/integration/roomSync10Clients.test.ts`) and CAS/Undercover unit tests (`tests/unit/games.test.ts`).
- 2026-12-14: Completed full v1 implementation via Teamwork, rebranded to **Sip & Spill**, built Upstash Redis REST + Vercel Serverless dual-transport, and rolled out **Midnight Velvet & Ember** (`DESIGN.md` v2.0.0) with SVG card suits (`♠ ♥ ♦ ♣`), pushed up to `6bbb63a`.

## Next Steps (in priority order)
- [x] Commit & push the "100% Party-Proof" hardening changes to `hungvdn1314/sip-and-spill` (`main`).
- [ ] Import `hungvdn1314/sip-and-spill` into Vercel and attach Upstash Redis (`UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` or Vercel KV) following `DEPLOY.md`.

## Active Decisions & Reasoning
- Zero countdown clocks anywhere in the app (silent domain guarantee, without advertising it unnecessarily in UI copy).
- Serverless HTTP routes share `runAtomicMutation` with `expectedStateVersion` CAS scoped strictly to `serverlessMode` (while single-process Node keeps RAM authoritative and suppresses duplicate async flushes via `suppressAutoPersistDepth`).
- Multi-tab conflicts pause the older tab cleanly with `TAB_REPLACED` while preserving `localStorage` tokens.

## Open Questions / Blockers
- None.

## Current Working Branch / PR
- Branch: `main` (`origin`: `https://github.com/hungvdn1314/sip-and-spill`) — "100% Party-Proof" hardening committed and pushed.
- PR: none
- Last verified on: 2026-12-16 (`npm run build` exit 0, `npm test` 26/26 pass, `npm run test:e2e` 3/3 pass)

---
*Last updated: 2026-12-16 by session 6b468fb3-ab26-4c01-9ffa-d6afeb182d90*
