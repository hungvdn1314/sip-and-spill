# progress.md

> 🔄 Updated at end of each session. Tracks overall project completion status.

## ✅ What Works
- [x] Room creation & frictionless mobile join (`POST /api/rooms`, `GET /api/rooms/:code`, 5-char code, `/?room=CODE` & `/room/CODE` invite links, QR code in `ShareDrawer.tsx`, `/health` endpoint).
- [x] Real-time sync & persistence: Dual-transport (`ws` with `isAlive`/`pong` watchdog + `4002` tab handling, and Vercel Serverless HTTP adaptive polling), Upstash Redis REST + local `FileSnapshotAdapter`, `localStorage` auto-rejoin, host failover, explicit `Cache-Control` headers.
- [x] 7 complete Vietnamese games with smart auto-formatting (`shared/formatting.ts`): Bài Hoàng Đế (`kings_cup` — full 52-card draw + `reshuffle_deck`, Rank 5 full-screen F1 Start Lights `3-2-1` reflex arena, Rank 9 "Nối Chữ", Rank J/10 auto-format & `remove_rule`, 3-layer card stack + foil sheen + swipe), Thật Hay Thách (`truth_or_dare` — compact merged header + intensity toggle + custom kèo + Lobby jokes), Ai Là Người...? (`most_likely` — Style B Winner Spotlight animated vote bars), Tôi Chưa Từng... (`never_have_i_ever` — de-nested + swipe), Gián Điệp Bàn Nhậu (`undercover_spy` — Mr. White comeback mode, Symmetric Velvet Curtain Peek simultaneous read, Winner Spotlight vote reveal), Tâm Sự Đêm Khuya (`deep_talk` — 120 questions across 5 topics & 3 tiers, 1-line filter + above-the-fold keepsake card), and Thì Thầm Tò Mò (`paranoia` — per-socket secret isolation + anti-peek curtain).
- [x] Live party social layer: Corner Champagne Orb `"Zô!"` + Style A clinking-glasses `CheersOverlay` (`party:cheers`), anonymous Lobby **"Hũ Câu Bí Mật"** (`party:submit_joke`), **Đèn Spotlight Toàn Bàn** (`party:spin_picker` with 4-tier force gauge `1v · 2v · 4v · 6v`), synthesized Web Audio SFX & haptics (`soundHaptics.ts`), Party Wrapped non-sip awards + 9:16 PNG share/download (`recapCanvas.ts`, `GameSummaryView`).
- [x] **Velvet Cocktail Salon (`DESIGN.md` v3.0.0)**: Zero sip-tracking chrome, Adaptive Ambient Lighting (`data-vibe`), `AvatarTableStrip` + `TurnPassTooltip`, Accordion 7-game Lobby, `useCardSwipe` ref-driven touch physics, verified zero horizontal overflow & `>= 44x44px` touch targets on `375x812` & `430x932`.
- [x] Production build (`npm run build`), unit + 10-client WS & CAS concurrency tests (`npm test`: 29/29), Playwright mobile geometry & 2-browser E2E (`npm run test:e2e`: 3/3), and live browser verification.

## 🔄 In Progress
- [ ] User final review & commit/push to GitHub (`hungvdn1314/sip-and-spill`).

## 📋 Backlog (not started)
- [ ] Deploy to Vercel + Upstash Redis (or Render/Docker) per `DEPLOY.md`.

## ❌ Blocked
- None.

## 📊 Milestone Progress
- MVP v1 + Party-Proof Hardening + Optimization Suite + **Velvet Cocktail Salon v3.0.0 UI/UX Overhaul**: 100% complete — Verified 2026-12-19 (`npm run build` exit 0, `npm test` 29/29 pass, `npm run test:e2e` 3/3 pass).

---
*Last updated: 2026-12-19*
