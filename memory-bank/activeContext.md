# activeContext.md

> 🔄 This file is updated at the end of EVERY session.
> It's the first thing the agent reads when a new session starts.

## Current Task
- Completed: Locked **Option 3 — Midnight Velvet & Ember** (`DESIGN.md` v2.0.0) into production React/CSS across all screens, modals, drawers, and 6 games, with **real physical SVG playing-card suit icons (`♠ ♥ ♦ ♣`)** replacing text suit names in `Bài Hoàng Đế`.

## Recent Changes
- 2026-12-14: Completed full v1 implementation via Teamwork, added `shared/formatting.ts`, expanded to 6 games (`kings_cup` 52-card + Rank 5 3-2-1 + Rank 9 "Nối Chữ", `undercover_spy` with per-socket secret isolation, `deep_talk` 105 questions, `truth_or_dare`, `most_likely`, `never_have_i_ever`).
- 2026-12-14: Rebranded to **Sip & Spill**, built `server/persistence.ts` (Upstash Redis REST + atomic FileSnapshot), added Vercel Serverless API (`api/index.ts`, `vercel.json`), upgraded `wsClient.ts` dual-transport (`ws` + adaptive HTTP polling), hardened `wsHub.ts` & `LobbyView`.
- 2026-12-14: Renamed remaining project metadata to `sip-and-spill`, initialized Git on `main`, and pushed public GitHub repository `hungvdn1314/sip-and-spill` (`5360c5d`).
- 2026-12-14: Ran 3-option interactive design preview, then implemented the user-selected & elevated **Midnight Velvet & Ember** redesign (`index.html`, `client/src/styles/tokens.css`, `client/src/styles/global.css`, `client/src/components/PlayingCardVisual.tsx`, `KingsCupView.tsx`, and harmonized all views/modals/drawers + `DESIGN.md` v2.0.0).

## Next Steps (in priority order)
- [ ] Commit & push the Midnight Velvet & Ember UI redesign changes to `hungvdn1314/sip-and-spill` (`main`) when ready.
- [ ] Import `hungvdn1314/sip-and-spill` into Vercel and attach Upstash Redis (`UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` or Vercel KV) following `DEPLOY.md`.

## Active Decisions & Reasoning
- Zero countdown timers anywhere in the app.
- Locked **Midnight Velvet & Ember** (`#0D0C0F` / `#16151B` / `#E04522` + `#F2D2A2` champagne + `Playfair Display` serif + `Plus Jakarta Sans` + `JetBrains Mono`) with 3-layer CSS custom properties (`tokens.css`).
- Replaced suit text words (`Bích`/`Cơ`/`Rô`/`Chuồn`) on visible playing-card faces with classic SVG suit silhouettes (`PlayingCardSuitIcon` in `PlayingCardVisual.tsx`), keeping Vietnamese suit names strictly in `aria-label` for accessibility.

## Open Questions / Blockers
- None.

## Current Working Branch / PR
- Branch: `main` (`origin`: `https://github.com/hungvdn1314/sip-and-spill`) — Midnight Velvet & Ember UI redesign committed and pushed.
- PR: none
- Last verified on: 2026-12-14 (`npm run build`, `npm test`, `npm run test:e2e`, live browser check)

---
*Last updated: 2026-12-14 by session 6b468fb3-ab26-4c01-9ffa-d6afeb182d90*
