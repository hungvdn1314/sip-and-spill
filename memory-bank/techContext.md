# techContext.md

## Tech Stack

| Layer | Technology | Version | Notes |
|-------|-----------|---------|-------|
| Language | TypeScript | ^5.7.3 | Strict configs: `tsconfig.base.json`, `tsconfig.server.json`, `tsconfig.client.json` |
| Runtime | Node.js | >= 22 (Docker: 24 Alpine) | Runs Express HTTP + `ws` server |
| Backend | Express + `ws` | ^4.21.2 / ^8.18.0 | REST API, SPA static serving, WebSocket `/ws` |
| Frontend | React + React DOM + Vite | ^19.0.0 / ^6.1.1 | Mobile-first SPA built to `dist/client/` |
| UI & Utilities | `lucide-react` + `qrcode` | ^0.475.0 / ^1.5.4 | SVG icon set and QR invite code generation |
| Styling | Custom CSS + Design Tokens | — | `client/src/styles/tokens.css`, `client/src/styles/global.css`, `DESIGN.md` |
| Testing | Vitest + Playwright | ^3.0.7 / ^1.50.1 | Unit tests, 10-client WS integration test, mobile E2E |

## Development Setup

### Prerequisites
- Node.js `>= 22` (Node.js 24 recommended)
- npm

### Installation
```bash
npm install
```

### Environment Variables
```bash
# Optional (defaults shown from .env.example and server/index.ts)
PORT=3000                 # Server listening port (ignored by Vercel; injected by Render/Railway/Fly.io)
NODE_ENV=production       # Runtime environment: development | production
HOST=0.0.0.0              # Bind address (defaults to 0.0.0.0 in server/index.ts)
UPSTASH_REDIS_REST_URL=   # Upstash Redis REST URL (or KV_REST_API_URL via Vercel Marketplace)
UPSTASH_REDIS_REST_TOKEN= # Upstash Redis REST Token (or KV_REST_API_TOKEN via Vercel Marketplace)
PERSIST_FILE=true         # Local/Docker file snapshot persistence (`data/rooms.json`)
```

## Key Commands

| Command | What it does |
|---------|-------------|
| `npm run dev` | Start dev mode concurrently: `tsx watch server/index.ts` (port 3000) + `vite` (port 5173 with proxy) |
| `npm run typecheck` | Run TypeScript checks on both `tsconfig.server.json` and `tsconfig.client.json` |
| `npm run build` | Run typecheck, compile server/shared to `dist/`, and build Vite SPA to `dist/client/` |
| `npm start` | Start compiled production server (`node dist/server/index.js`) |
| `npm test` | Run Vitest unit and 10-client WebSocket integration tests (`tests/unit/`, `tests/integration/`) |
| `npm run test:e2e` | Run Playwright E2E and mobile geometry tests (`375x812` & `430x932`) |

## Project Structure

```text
sip-and-spill/
├── api/                     # Vercel Serverless Express entrypoint (index.ts)
├── client/                  # React 19 + Vite mobile-first frontend
│   └── src/
│       ├── components/      # Shell, drawers, modals, and 6 game views (games/)
│       ├── lib/             # Dual WS/HTTP client, localStorage session, QR helper
│       └── styles/          # tokens.css & global.css
├── server/                  # Express HTTP + WebSocket Hub + RoomStore + persistence.ts
│   ├── data/                # Vietnamese drinking game & deep talk decks (decks.ts)
│   └── games/               # kingsCup, truthOrDare, mostLikely, neverHaveIEver, undercoverSpy, deepTalk
├── shared/                  # Shared types, WS protocol, constants, validation, formatting
├── tests/
│   ├── unit/                # Game engine, persistence & formatting unit tests (games.test.ts)
│   ├── integration/         # 10-client WS & Serverless HTTP sync tests (roomSync10Clients.test.ts)
│   └── e2e/                 # Playwright mobile & 2-browser E2E tests (mobileAndFlow.spec.ts)
├── memory-bank/             # Persistent project context files
├── DESIGN.md                # UI/UX design contract
├── DEPLOY.md                # Public hosting instructions (Vercel + Upstash, Render, Railway, Fly.io, Docker/VPS)
├── vercel.json              # Vercel build, rewrites & Cache-Control headers
├── Dockerfile               # Multi-stage Node 24 Alpine build
├── render.yaml              # Render.com Blueprint config
├── .env.example             # Sample environment variables
├── MISTAKES.md              # Project-specific known failure patterns
└── README.md                # Project overview and local run guide
```

## External Services & APIs
- Optional **Upstash Redis REST** (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or Vercel's `KV_REST_API_URL` / `KV_REST_API_TOKEN`) for durable 24h room persistence on Vercel Serverless or stateful hosts.

## Known Constraints & Limitations
- On Vercel Serverless, Upstash Redis MUST be connected so room state is shared across serverless invocations (HTTP adaptive polling syncs every ~650ms–2500ms); on Node/Docker/Render, WebSockets (`/ws`) provide instant push plus optional Redis or local `data/rooms.json` persistence.
- Maximum room capacity is 20 players (tailored for ~10-person parties).

## Deployment
- **Platform:** Vercel (`vercel.json` + `api/index.ts` + Upstash Redis), Render (`render.yaml`), Railway, Fly.io, or Docker (`Dockerfile`).
- **Build & Start:** `npm run build` then `npm start` (health check endpoint: `GET /health`).
- **Environments:** local dev (`npm run dev` on `:5173`/`:3000`) | local production (`npm start` on `:3000`) | Vercel Serverless / public HTTPS hosting.

---
*Last updated: 2026-12-14*
