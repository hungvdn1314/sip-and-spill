# systemPatterns.md

## Architecture Overview
**Sip & Spill** is a TypeScript monorepo combining a React 19 + Vite SPA (`client/`), an Express + `ws` real-time server (`server/`), and shared protocol/validation contracts (`shared/`). In production (`npm start` for Node.js/Render/Docker), a single Node.js process serves the built static frontend (`dist/client/`), REST endpoints (`/api/rooms`, `/health`), and WebSocket endpoint (`/ws`) on one port (`3000`). On Vercel Serverless (`api/index.ts` + `vercel.json`), the app runs over HTTP endpoints with adaptive client polling (`client/src/lib/wsClient.ts`) backed by Upstash Redis REST / `FileSnapshotAdapter` persistence (`server/persistence.ts`).

```text
Mobile Phone Browsers (~10 clients)
   │
   ├── HTTP (SPA, POST /api/rooms, GET /api/rooms/:code, GET /health)
   └── WebSocket (/ws)
          ↓
Express App & WS Hub (server/app.ts, server/wsHub.ts)
          ↓
Authoritative In-Memory RoomStore (server/roomStore.ts)
          ↓
Modular Game Engines (server/games/: kingsCup, truthOrDare, mostLikely, neverHaveIEver, undercoverSpy, deepTalk)
          └── Vietnamese Card/Prompt Decks (server/data/decks.ts)
```

## Key Design Patterns

### Server-Authoritative State & Snapshot Broadcast
- **Where used:** `server/roomStore.ts`, `server/wsHub.ts`
- **Why:** Prevents race conditions and client desync when ~10 phones tap actions concurrently.
- **How:** Every incoming WebSocket message is validated via `shared/validation.ts`, applied atomically in `RoomStore`, and broadcast as updated room state to all connected sockets in the room.

### Shared Protocol & Validation Contracts
- **Where used:** `shared/types.ts`, `shared/protocol.ts`, `shared/constants.ts`, `shared/validation.ts`, `shared/formatting.ts`
- **Why:** Guarantees compile-time, runtime, and text-formatting parity between Express/WebSocket handlers and the React client (including live client previews matching server-stored prompts/rules).
- **How:** Both `tsconfig.server.json` and `tsconfig.client.json` reference `shared/` types, message schemas, avatar/mood constants, input validators, and smart auto-formatting helpers (`formatKingsCupForbiddenWord`, `formatKingsCupHouseRule`, `formatMostLikelyPrompt`, `formatNeverHaveIEverPrompt`, `formatTruthOrDarePrompt`).

### Modular Game Engine Dispatch & Per-Player Secret Projection
- **Where used:** `server/games/index.ts`, `server/games/kingsCup.ts`, `server/games/truthOrDare.ts`, `server/games/mostLikely.ts`, `server/games/neverHaveIEver.ts`, `server/games/undercoverSpy.ts`, `server/games/deepTalk.ts`, `server/data/decks.ts`, `server/roomStore.ts`, `server/wsHub.ts`
- **Why:** Keeps each game's rules isolated and guarantees secret words/roles in `undercover_spy` never leak over WebSockets to other players.
- **How:** Each engine implements pure state transitions. `RoomStore.toSnapshot(record, viewerPlayerId)` projects `undercover_spy` per viewer (stripping opponent words/roles until `finished`), and `wsHub.ts` dispatches personalized snapshots to each room socket when `activeGameId === 'undercover_spy'`. Kings Cup Rank 5 uses `scheduleReflexCountdown` in `RoomStore` for synchronized server-driven `3-2-1 -> GO` beats.

### Session Token Rejoin & Host Failover
- **Where used:** `client/src/lib/session.ts`, `client/src/lib/wsClient.ts`, `server/roomStore.ts`
- **Why:** Phone browsers frequently sleep, lock, or refresh mid-party.
- **How:** Client stores `{ roomCode, playerId, sessionToken }` in `localStorage` and sends `room:rejoin` on reconnect; `RoomStore` automatically transfers host privileges if the host leaves or stays disconnected >90s.

### Design Token System
- **Where used:** `DESIGN.md`, `client/src/styles/tokens.css`, `client/src/styles/global.css`
- **Why:** Enforces the Warm Obsidian Saigon Card-Table aesthetic, WCAG AA contrast, `>= 44x44px` touch targets, and `prefers-reduced-motion` without generic template styling.
- **How:** CSS custom properties define surface neutrals, amber/coral/emerald accents, typography, and radii across all components and game views.

## Component Responsibilities

| Component | Responsibility | Key Files |
|-----------|---------------|-----------|
| HTTP & Static Server | Serves `/health`, `/api/rooms`, `/api/rooms/:code`, and built SPA fallback | `server/index.ts`, `server/app.ts` |
| WebSocket Hub | Manages `/ws` connections, heartbeats, and room broadcasts | `server/wsHub.ts` |
| Room State Store | Authoritative in-memory rooms, players, sips, moods, feed, host failover | `server/roomStore.ts` |
| Game Engines & Decks | Implements 4 game loops and Vietnamese card/prompt decks | `server/games/*`, `server/data/decks.ts` |
| Shared Contracts | TypeScript interfaces, WS protocol messages, constants, validators, auto-formatters | `shared/types.ts`, `shared/protocol.ts`, `shared/constants.ts`, `shared/validation.ts`, `shared/formatting.ts` |
| Client Transport & Session | WebSocket reconnect wrapper, `localStorage` session persistence, QR helper | `client/src/lib/wsClient.ts`, `client/src/lib/session.ts`, `client/src/lib/qr.ts` |
| Party Shell & Social UI | Landing, Lobby, TopBar, PartyDock, CheersOverlay, Drawers & Modals | `client/src/App.tsx`, `client/src/components/*.tsx` |
| Game Views | Interactive mobile UIs and end-game summary screen | `client/src/components/games/*.tsx` |

## Data Flow
1. **Create / Join Room:** Host submits nickname + avatar to `POST /api/rooms` and receives `{ roomCode, playerId, sessionToken, room }`. Guests open `/?room=CODE` or `/room/CODE` (or scan QR in `ShareDrawer.tsx`), check `GET /api/rooms/:code`, and join over `/ws`.
2. **Gameplay & Social Sync:** Players trigger game actions (draw card, pick Truth/Dare, submit hidden vote, toggle Never Have I Ever) or social actions (`party:cheers`, `party:shout`, mood, sip) over `/ws`.
3. **Broadcast & Rejoin:** `wsHub` dispatches to `RoomStore`, then broadcasts synchronized state to all ~10 connected clients; reconnecting phones automatically recover their seat via `room:rejoin`.

## Core Abstractions
- `RoomStore` — Authoritative in-memory manager for all active rooms, player sessions, social feeds, and game transitions.
- `WsHubHandle` — Encapsulates `ws` `WebSocketServer` lifecycle and clean teardown alongside `StartedServer`.
- `StartedServer` — Returned by `startServer(port, host)` with `{ app, server, roomStore, wsHub, port, close }`.
- Shared protocol & domain types in `shared/types.ts` and `shared/protocol.ts`.

## Decision Log

### 2026-12-14 — Exclude Countdown Clocks
**What:** Removed all countdown clocks/timers from requirements, UI, and game turns.
**Why:** User clarified "countdown" only meant the deadline to finish the site before the party; the app's sole focus is replacing physical drinking game decks and connecting the group.
**Alternatives considered:** Adding an optional New Year countdown banner or turn timers.
**Implications:** All games advance manually by player/host tap, keeping party pacing relaxed.

### 2026-12-14 — Single-Process Express + `ws` with In-Memory `RoomStore`
**What:** Built a unified Node.js HTTP + WebSocket server storing active rooms in memory rather than adding PostgreSQL/Redis.
**Why:** Minimizes setup and enables one-click free/low-cost deployment on Render, Railway, Fly.io, or Docker for ~10-person ephemeral party nights.
**Alternatives considered:** External database or third-party BaaS (Supabase/Firebase).
**Implications:** Rooms reset if the server process restarts; suitable for single-night sessions.

### 2026-12-14 — Warm Obsidian Saigon Card-Table UI (`DESIGN.md`)
**What:** Created a dedicated dark-mode mobile-first design contract (`DESIGN.md` + `tokens.css`) using `lucide-react` SVG icons.
**Why:** Ensures high legibility in dim party environments, zero horizontal scroll on `375px`/`430px` phones, and `>= 44x44px` touch targets.
**Alternatives considered:** Generic light/purple card templates.
**Implications:** Future UI changes must adhere to `DESIGN.md` and `tokens.css`.

### 2026-12-14 — 6-Game Suite, Full 52-Card Kings Cup & Per-Socket Secret Projection
**What:** Added `undercover_spy` (36 pairs, per-socket secret projection) and `deep_talk` (105 prompts across 5 topics), plus Kings Cup Rank 9 renamed to "Nối Chữ" (no starter word), Rank 5 3-2-1 synchronized reflex start, and full 52-card draw with `reshuffle_deck`.
**Why:** User wanted social deduction + deep sharing games alongside faster, clearer Kings Cup rules.
**Alternatives considered:** Client-side word hiding only.
**Implications:** `wsHub.ts` sends per-socket snapshots during `undercover_spy` so civilian clients never receive spy data over the wire.

### 2026-12-14 — Midnight Velvet & Ember UI Redesign + Real Card Suit Visuals (`DESIGN.md` v2.0.0)
**What:** Upgraded the UI to **Midnight Velvet & Ember** (`#0D0C0F` / `#16151B` / `#E04522` + `#F2D2A2` champagne + `Playfair Display` serif + `Plus Jakarta Sans` + `JetBrains Mono`) using a 3-layer CSS token system in `client/src/styles/tokens.css`, floating frosted pill `PartyDock`, responsive desktop lounge grids (`>= 880px`), `HeroCardFan`, `deep-talk-keepsake`, `spy-envelope-card`, and `PlayingCardSuitIcon` (`♠ ♥ ♦ ♣` real SVG suits replacing suit text in `KingsCupView`).
**Why:** User selected Option 3 (Midnight Lounge) and requested elevating it into a more distinctive tabletop lounge experience with authentic playing-card suit symbols in Game 1.
**Alternatives considered:** Emerald Felt Club (Option 1) and Swiss Print Deck (Option 2).
**Implications:** All UI changes map 1:1 to semantic CSS custom properties in `tokens.css` and `DESIGN.md`.

### 2026-12-14 — Sip & Spill Rebrand, Vercel Dual-Transport & Upstash Redis Persistence
**What:** Rebranded app to **Sip & Spill**, added `server/persistence.ts` (Upstash Redis REST + local FileSnapshot fallback), added Vercel serverless endpoints (`api/index.ts`, `vercel.json`, `server/app.ts`) and dual-transport adaptive HTTP polling in `client/src/lib/wsClient.ts`, hardened WebSocket `isAlive`/`pong` + `4002` tab replacement + `visibilitychange`/`online` wakeup, added explicit `Cache-Control` headers, fixed `lastSeenFeedId` unread badge & `stateVersion` monotonicity, and improved 10-player Lobby display/auto-scaling.
**Why:** Target hosting is Vercel Serverless, which does not support persistent WebSockets or shared RAM across invocations.
**Alternatives considered:** Hosting backend separately on Render while keeping frontend on Vercel.
**Implications:** Single-click deploy to Vercel + Upstash Redis works out of the box while local/Docker/Render retain native WebSockets (`/ws`).

### 2026-12-16 — Multi-Instance Serverless CAS, Presence Hash & Mobile Sleep/Multi-Tab Hardening
**What:** Added optimistic CAS (`EVAL` Lua `expectedStateVersion` & `SET ... NX`) and conflict-free `HSET`/`EXPIRE`/`HGETALL` presence heartbeats in `UpstashRedisAdapter` (`server/persistence.ts`), `runAtomicMutation` retry loop + `suppressAutoPersistDepth` guard in `RoomStore` (`server/roomStore.ts`), `PersistenceUnavailableError` -> HTTP `503 STORAGE_UNAVAILABLE` (`server/app.ts`, `shared/protocol.ts`), `TAB_REPLACED` cross-tab sync (`BroadcastChannel` + `storage` fallback + WS `4002`) without wiping `localStorage`, mobile wakeup (`visibilitychange`, `pageshow`, `focus`, `online`, `2.5s` wakeup pong, `45s` stale WS reconnect), `useRoomWakeLock` + WebView tip (`client/src/lib/wakeLock.ts`), full-seat `undercover_spy` dealing (`server/games/undercoverSpy.ts`), and Rank 5 double-tap skip guard (`KingsCupView.tsx`).
**Why:** Prevents lost updates when 10 friends tap concurrently across multiple Vercel serverless instances, eliminates false `404` session wipes during transient Redis/network glitches or duplicate tabs, and makes mobile minimize/tab-switch recovery seamless.
**Alternatives considered:** Unconditional Redis `SET` overwrites or forcing single-tab logout.
**Implications:** Multi-instance concurrent writes safely serialize via CAS retry, while routine HTTP state polls update presence via Redis hashes with zero `stateVersion` contention.

### 2026-12-19 — 7th Game (Paranoia), Mr. White, Lobby Inside-Joke Pool, Web Audio SFX & Party Wrapped Canvas
**What:** Added Game 7 `paranoia` (*Thì Thầm Tò Mò*, per-socket secret prompt isolation in `server/games/paranoia.ts` + `ParanoiaView.tsx`), optional Mr. White role & comeback guess (`undercoverSpy.ts`), 3-tier `deep_talk` depths (`warmup`/`deep`/`wildcard`, 120 prompts), anonymous Lobby `insideJokePool` (`party:submit_joke` persisted in `PersistedPrivateState`), live reactions (`party:react` + `ReactionOverlay`), random picker (`party:spin_picker` + `QuickPickerOverlay`), `nonAlcoholic` player toggle, Web Audio SFX + `navigator.vibrate` (`soundHaptics.ts`), 3D card flip & touch locks (`global.css`), and 9:16 PNG Party Wrapped export (`recapCanvas.ts`, `GameSummaryView.tsx`).
**Why:** Elevates physical tabletop feel, group psychological tension, and post-party shareability beyond competing party apps without requiring app downloads, accounts, or countdown timers.
**Alternatives considered:** Bundling heavy MP3 files or external image-rendering libraries.
**Implications:** Pure Web Audio synth and Canvas 2D export keep bundle size lightweight (`~125 KB` gzipped JS) and work across both native WS and Vercel Serverless HTTP modes.

---
*Last updated: 2026-12-19*

### 2026-12-19 — Velvet Cocktail Salon v3.0.0 UI/UX & Motion Overhaul (`DESIGN.md` v3.0.0)
**What:** Executed a 3-round live-previewed redesign locking Option A (`Velvet Cocktail Salon`), borderless ghost TopBar, Corner Champagne Orb (`PartyDock` `Zô!`), `AvatarTableStrip` + `TurnPassTooltip` (zero sip tracking & zero dealer chips), Accordion 7-game `LobbyView`, Adaptive Ambient Lighting (`body[data-vibe]`), `useCardSwipe` ref-driven physics, Symmetric Velvet Curtain Peek (`UndercoverSpyView` & `ParanoiaView`), Style A Champagne Sparkle cheers (`CheersOverlay`), Style B Winner Spotlight vote bars (`MostLikelyView` & `UndercoverSpyView`), F1 Start Lights (`KingsCupView` Rank 5), and 4-tier force-charged Table Grid Spotlight Chase (`QuickPickerOverlay` + `PickerEvent.power`).
**Why:** Eliminated SaaS box-nesting, 7-game Lobby scroll bloat, buried Deep Talk filters, bottom dock crowding, and sip-tracking noise identified in competitive visual audit and confirmed across user-selected preview rounds.
**Alternatives considered:** Horizontal Case Strip / Chronograph Dial pickers, TopBar / Flush Bar cheers placements, and 5-button PartyDock.
**Implications:** All UI screens adhere to `DESIGN.md` v3.0.0 while keeping server/shared backward compatibility (`PickerEvent.power` optional).
