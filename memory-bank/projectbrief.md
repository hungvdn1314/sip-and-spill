# projectbrief.md

## Project Name
Sip & Spill (`sip-and-spill`)

## One-Line Description
Mobile-first, real-time multiplayer party & drinking game web app for ~10 friends around a table, replacing physical drinking game card decks via a public web link.

## Goals
- Replace traditional physical drinking game card decks for a ~10-person party using smartphone browsers.
- Synchronize party rooms, game turns, votes, and live social interactions in real time across all connected phones.
- Package cleanly for public internet hosting with zero app installation, zero login friction, and zero countdown timers.

## Scope

### In Scope
- Frictionless room creation and joining (5-character room code, invite links `/?room=CODE` & `/room/CODE`, QR code via `ShareDrawer.tsx`).
- Authoritative WebSocket `/ws` real-time sync (designed for ~10 players, supporting up to 20 players per room), `localStorage` session auto-rejoin (`room:rejoin`), and automatic host failover on leave or >90s disconnect.
- 6 complete Vietnamese party & drinking games: Bài Hoàng Đế (`kings_cup`), Thật Hay Thách (`truth_or_dare`), Ai Là Người...? (`most_likely`), Tôi Chưa Từng... (`never_have_i_ever`), Gián Điệp Bàn Nhậu (`undercover_spy`), and Tâm Sự Đêm Khuya (`deep_talk`).
- Live party social layer: `"1-2-3 Zô!"` cheers banner (`party:cheers`), quick shoutouts & party feed (`party:shout`), player mood statuses (*Đang sung*, *Cần mồi*, *Giữ nhịp*, *Tới bến*), sip counter & party titles, and host controls.
- Mobile-first UI (`375px` and `430px` viewports, WCAG AA contrast, `>= 44x44px` touch targets, `prefers-reduced-motion`).
- Public deployment readiness (`vercel.json`, `api/index.ts`, Upstash Redis persistence via `server/persistence.ts`, `Dockerfile`, `render.yaml`, `.env.example`, `/health` endpoint, `DEPLOY.md`).

### Out of Scope
- Countdown clock or timer widgets (explicitly excluded by the user; "countdown" only referred to the deadline before the party).
- User accounts, passwords, or OAuth login flows.
- Long-term user accounts/analytics or multi-day cross-session leaderboards (Redis is used strictly for 24h ephemeral party room persistence).
- Native iOS/Android apps.

## Success Criteria
- 10 concurrent WebSocket clients remain synchronized across room state, social interactions, all 6 game loops (including per-player secret isolation in `undercover_spy`), session rejoin, and host failover.
- Automated mobile viewport verification at `375x812` and `430x932` confirms zero horizontal overflow (`scrollWidth <= clientWidth`), zero overlapping/obscured interactive elements, and touch targets `>= 44x44px`.
- Clean production build (`npm run build`) and ready-to-deploy configuration for public internet hosting.

## Stakeholders
- **Owner & Host:** Project owner preparing the website before the party.
- **End Users:** Friend group (~10 party guests) playing together on smartphone browsers.

---
*Last updated: 2026-12-14*
