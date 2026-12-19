# activeContext.md

> 🔄 This file is updated at the end of EVERY session.
> It's the first thing the agent reads when a new session starts.

## Current Task
- Completed: Full **3-Round UI/UX & Motion Redesign (`DESIGN.md` v3.0.0 — Velvet Cocktail Salon)** locked across 3 preview rounds and deployed cleanly to production code.

## Recent Changes
- 2026-12-19 (Visual & Motion Overhaul v3.0.0):
  - **Chrome & Layout Simplification:** Locked **Option A (`Velvet Cocktail Salon`)** with borderless ghost TopBar actions, removed all sip tracking (`+1/+2 Ngụm`, sip leaderboards), `Thả Mood` quick reactions, bottom `Nhắn Bàn`/`Mời Bạn` dock clutter, and `D` dealer chips; replaced bottom dock with **Corner Champagne Orb** (`58×58px` `Zô!` trigger); fixed all 3 undefined CSS token bugs (`--dock-clearance`, `--radius-input`, `--bg-elevated`, `--radius-card`) and `[hidden]` visibility rule.
  - **Spatial Presence & Turn Transitions:** Added clean `AvatarTableStrip` (medallion + online dot + nickname, zero sips/non-alcoholic UI badges) paired with the redesigned frosted **Velvet Turn-Pass Tooltip** (`TurnPassTooltip`), plus **Adaptive Ambient Lighting** (`body[data-vibe]`) across games/intensities.
  - **Cards, Swipe & Secrets:** Accordion 7-game Lobby (`LobbyView`), 1-line collapsible Deep Talk filter putting the keepsake card above the fold (`DeepTalkView` + Style 3 snap & `useCardSwipe`), 3-layer deck stack + foil sheen + swipe physics (`KingsCupView` Style 2), **Symmetric Velvet Curtain Peek** (`UndercoverSpyView` simultaneous per-phone read & `ParanoiaView` anti-peek curtain).
  - **Celebrations, Picker, Votes & Reflex:** Style A **Champagne Sparkle** clinking glasses (`CheersOverlay`), Style B **Winner Spotlight** animated vote bars (`MostLikelyView` & `UndercoverSpyView`), full-screen **F1 Start Lights** tap arena for Rank 5 (`KingsCupView` — giant `Bắt Đầu` / `CHẠM NGAY!` surface, concise copy, zero `(Đèn Xuất Phát)` clutter), and **Đèn Spotlight Toàn Bàn** (`QuickPickerOverlay`) with Hold-to-Charge 4-tier force meter (`1v · 2v · 4v · 6v`) synced via `PickerEvent.power`.
- 2026-12-19 (Earlier): Competitive Optimization Suite (Packages A+B+C: Paranoia game, Mr. White, Lobby inside jokes, Web Audio SFX, 9:16 Party Wrapped).
- 2026-12-16: Hardened serverless Redis CAS (`EVAL`/`SET NX`/`HSET`), `503 STORAGE_UNAVAILABLE`, cross-tab `TAB_REPLACED`, mobile wakeup, Wake Lock & WebView tip (commit `4b3c233`).

## Next Steps (in priority order)
- [ ] Review & commit/push the full v3.0.0 redesign + feature suite to `hungvdn1314/sip-and-spill` (`main`) when user confirms.
- [ ] Import `hungvdn1314/sip-and-spill` into Vercel and attach Upstash Redis (`UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` or Vercel KV) following `DEPLOY.md`.

## Active Decisions & Reasoning
- Zero sip-counting UI anywhere (users track drinks organically around the table; awards & recap focus on real game moments like `Most Likely`, `Cheers`, `Reflex`, and `Spy`).
- Zero countdown clocks anywhere in the app.
- Every temporary `public/preview-round*.html` artifact removed after locking production code.

## Open Questions / Blockers
- None.

## Current Working Branch / PR
- Branch: `main` (`origin`: `https://github.com/hungvdn1314/sip-and-spill`) — verified clean locally after v3.0.0 rollout.
- Last verified on: 2026-12-19 (`npm run build` exit 0, `npm test` 29/29 pass, `npm run test:e2e` 3/3 pass)

---
*Last updated: 2026-12-19 by session 6b468fb3-ab26-4c01-9ffa-d6afeb182d90*
