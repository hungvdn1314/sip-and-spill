# activeContext.md

> 🔄 This file is updated at the end of EVERY session.
> It's the first thing the agent reads when a new session starts.

## Current Task
- Completed: Renamed remaining project metadata to `sip-and-spill` (**Sip & Spill**), verified build and test suites, initialized Git on `main`, and pushed the public repository to `https://github.com/hungvdn1314/sip-and-spill`.

## Recent Changes
- 2026-12-14: Completed full v1 implementation via Teamwork, added `shared/formatting.ts`, expanded to 6 games (`kings_cup` 52-card + Rank 5 3-2-1 + Rank 9 "Nối Chữ", `undercover_spy` with per-socket secret isolation, `deep_talk` 105 questions, `truth_or_dare`, `most_likely`, `never_have_i_ever`).
- 2026-12-14: Rebranded to **Sip & Spill**, built `server/persistence.ts` (Upstash Redis REST + atomic FileSnapshot), added Vercel Serverless API (`api/index.ts`, `vercel.json`, `/api/config`, `/api/rooms/:code/join|rejoin|state|message`), upgraded `wsClient.ts` dual-transport (`ws` + adaptive HTTP polling + `pong` timeout + `visibilitychange`/`online` wakeup), added `isAlive` & `4002` tab replacement in `wsHub.ts`, added `Cache-Control` headers, fixed `lastSeenFeedId` unread badge & `stateVersion` monotonic guard, and updated `LobbyView` (12 pills + auto-scaling `spyCount`).
- 2026-12-14: Finalized rename to `sip-and-spill` (`package.json`, `package-lock.json`, `render.yaml`, `DESIGN.md`, `client/src/lib/session.ts`, `memory-bank/*.md`), initialized Git repository (`main`), committed, and pushed public GitHub repository `hungvdn1314/sip-and-spill`.

## Next Steps (in priority order)
- [ ] Import `hungvdn1314/sip-and-spill` into Vercel and attach Upstash Redis (`UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` or Vercel KV) following `DEPLOY.md`.
- [ ] User tests the deployed website on desktop and phone browsers via the public Vercel URL.
- [ ] Optional: Customize Vietnamese card rules or prompt decks in `server/data/decks.ts` to match the friend group's vibe.

## Active Decisions & Reasoning
- Zero countdown timers anywhere in the app: user clarified "countdown" only meant the deadline to finish the project before the party.
- Using `npm start` (`dist/server/index.js` serving `dist/client/`) for live local preview because the production bundle is already built and serves frontend + API + WebSocket cleanly on a single port (`3000`) reachable from LAN phones.
- Local workspace folder path (`c:\Users\Admin\Documents\antigravity\tiec-tung`) remains unchanged on disk while project/repo metadata is `sip-and-spill`.

## Open Questions / Blockers
- None.

## Current Working Branch / PR
- Branch: `main` (`origin`: `https://github.com/hungvdn1314/sip-and-spill`)
- PR: none (direct initial push to `main`)

---
*Last updated: 2026-12-14 by session 6b468fb3-ab26-4c01-9ffa-d6afeb182d90*
