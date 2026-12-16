# progress.md

> 🔄 Updated at end of each session. Tracks overall project completion status.

## ✅ What Works
- [x] Room creation & frictionless mobile join (`POST /api/rooms`, `GET /api/rooms/:code`, 5-char code, `/?room=CODE` & `/room/CODE` invite links, QR code in `ShareDrawer.tsx`, `/health` endpoint).
- [x] Real-time sync & persistence: Dual-transport (`ws` with `isAlive`/`pong` watchdog + `4002` tab handling, and Vercel Serverless HTTP adaptive polling), Upstash Redis REST + local `FileSnapshotAdapter`, `localStorage` auto-rejoin, host failover, explicit `Cache-Control` headers.
- [x] 6 complete Vietnamese games with smart auto-formatting (`shared/formatting.ts`): Bài Hoàng Đế (`kings_cup` — full 52-card draw + `reshuffle_deck`, Rank 5 clock-synced 3-2-1 reflex start, Rank 9 "Nối Chữ", Rank J/10 auto-format & `remove_rule`), Thật Hay Thách (`truth_or_dare` — 48 prompts + reroll + custom kèo), Ai Là Người...? (`most_likely` — 32 prompts + auto-formatted custom), Tôi Chưa Từng... (`never_have_i_ever` — 32 prompts + auto-formatted custom with sip rollback), Gián Điệp Bàn Nhậu (`undercover_spy` — 36 word pairs, per-socket/token secret isolation, hidden voting), and Tâm Sự Đêm Khuya (`deep_talk` — 105 questions across 5 topics).
- [x] Live party social layer: `"1-2-3 Zô!"` cheers overlay (`party:cheers`), quick shoutouts & feed (`party:shout` + `lastSeenFeedId` unread count), player mood statuses, sip counters & party titles, host controls, 12-player Lobby preview & auto-scaling `spyCount`.
- [x] Mobile-first UI verified on `375x812` & `430x932` (zero horizontal overflow, `>= 44x44px` touch targets, no overlapping/obscured interactive controls).
- [x] Production build (`npm run build`), unit + 10-client WS, Serverless HTTP & multi-instance CAS concurrency tests (`npm test`: 26/26), Playwright mobile & 2-browser E2E (`npm run test:e2e`: 3/3), and Vercel + Docker + Render configs (`vercel.json`, `api/index.ts`, `Dockerfile`, `render.yaml`, `.env.example`, `DEPLOY.md`).
- [x] `memory-bank/` (6 files) and root `MISTAKES.md` initialized.
- [x] Project renamed to `sip-and-spill` (**Sip & Spill**), Git initialized on `main`, and pushed to public GitHub repo `hungvdn1314/sip-and-spill`.
- [x] Full UI redesign **Midnight Velvet & Ember** (`DESIGN.md` v2.0.0, 3-layer CSS tokens, floating glass dock, `HeroCardFan`, `deep-talk-keepsake`, `spy-envelope-card`) + real SVG playing-card suit icons (`♠ ♥ ♦ ♣`) in `Bài Hoàng Đế` (`PlayingCardVisual.tsx`).
- [x] **"100% Party-Proof" Hardening**: Redis Lua CAS + `SET NX` + `HSET` presence, `503 STORAGE_UNAVAILABLE` resilience, `TAB_REPLACED` cross-tab sync without `localStorage` wipe, mobile sleep/wakeup fast reconnect (`2.5s` ping, `45s` stale WS close, `pageshow`/`focus`/`online`), Wake Lock (`useRoomWakeLock`) & Zalo/Messenger WebView tip, `undercover_spy` full-seat dealing, and Rank 5 double-tap skip guard.

## 🔄 In Progress
- [ ] Live local preview & user hands-on testing on `http://localhost:3000`.

## 📋 Backlog (not started)
- [ ] Deploy to public internet hosting (Render / Railway / Fly.io / Docker VPS) per `DEPLOY.md`.
- [ ] Optional: Add custom inside-joke prompts or house rules for the friend group in `server/data/decks.ts`.
- [ ] Optional: Create project-level `AGENTS.md` if desired by the user.

## ❌ Blocked
- None.

## 🐛 Known Issues / Tech Debt
- In-memory fallback (`MemoryOnlyAdapter`) only applies when neither Upstash Redis (`UPSTASH_REDIS_REST_URL`/`TOKEN` or Vercel KV) nor a writable file path (`FileSnapshotAdapter`) is configured; production Vercel deployments require connecting Upstash Redis with 24h TTL per `DEPLOY.md` — Priority: Low.

## 📊 Milestone Progress
- MVP v1 & "100% Party-Proof" Hardening (6-Game Suite, Vercel CAS + Redis Persistence, Mobile Lifecycle & Tests): 100% complete — Verified 2026-12-16 (`npm run build` exit 0, `npm test` 26/26 pass, `npm run test:e2e` 3/3 pass).
- Public Hosting Deployment: 0% complete — Target: Before party.

---
*Last updated: 2026-12-16*
