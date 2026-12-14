# DESIGN.md — Sip & Spill ("Midnight Velvet & Ember")

> **Version:** 2.0.0
> **Design Read:** Mobile-first real-time party & drinking game web app for ~10 Vietnamese friends around a table, with a smoked cocktail lounge aesthetic ("Midnight Velvet & Ember"), built on React + Vite + 3-Layer CSS Custom Properties (`tokens.css`) + Modern Native Web APIs.
> **Dials:** `DESIGN_VARIANCE: 7` · `MOTION_INTENSITY: 6` · `VISUAL_DENSITY: 5`
> **Timer Policy:** **ZERO countdown timers**, turn clocks, or auto-expiring round indicators anywhere in UI or server state.

---

## 1. 8 Core Design Dimensions

### 1.1 Color Palette (Midnight Velvet & Ember — 3-Layer Token Architecture)
Deep smoked-velvet charcoal surfaces with tactile grain and top specular rim highlights for late-night party ambiance, paired with warm linen ivory (`#FAF4E8`) playing cards (`PlayingCardVisual.tsx`).

| Layer / Role | Token | Value | Usage |
|---|---|---|---|
| Canvas Background | `--bg-canvas` | `#0D0C0F` | Root viewport with warm ember top spotlight |
| Card / Surface | `--bg-surface` | `#16151B` | Primary cards, modals, drawers |
| Elevated Surface | `--bg-elevated` | `#201E26` | Interactive tiles, player rows, pills |
| Subtle / Strong Border | `--border-subtle` / `--border-strong` | `rgba(247,243,236, 0.13 / 0.27)` | Crisp `1px` warm borders |
| Primary Text | `--text-primary` | `#F7F3EC` | Headlines, active labels, question copy |
| Secondary / Muted Text | `--text-secondary` / `--text-muted` | `#C7BFB4` / `#9B9287` | Descriptions, metadata (`>= 4.5:1` AA) |
| Card Ivory / Ink / Suit | `--card-ivory` / `--card-ink` / `--suit-crimson` | `#FAF4E8` / `#181513` / `#C62828` | Physical playing card face & real `♠ ♥ ♦ ♣` suits |

### 1.2 Accent Color (Locked Single Ember Accent < 10% Surface Area + Champagne Highlight)
- **Solid Primary CTAs & Cheers:** `--accent-primary: #E04522` with `--accent-ink: #FFFFFF` (`>= 4.6:1` WCAG AA contrast), `--accent-hover: #C73717`.
- **Accent Text & Icons on Dark Velvet:** `--accent-text: #FF7A59` (`7.1:1` on `#16151B`) + secondary warm metallic `--champagne: #F2D2A2` for room codes, King pips, and deep-talk keepsake borders.
- **Semantic Signals:** `--status-success` / `--status-success-text` (`#22C55E` / `#86EFAC`), `--status-danger` / `--status-danger-text` (`#EF4444` / `#FCA5A5`), `--status-info` / `--status-info-text` (`#38BDF8` / `#7DD3FC`).

### 1.3 Typography (Full Vietnamese Diacritic Support)
- **Display Font:** `'Playfair Display', Georgia, serif` (`700`–`800`, italic `line-height >= 1.15` with descender padding) for hero title, playing-card headlines, and keepsake framing.
- **Body / Controls:** `'Plus Jakarta Sans', system-ui, sans-serif` (`15px` base, `line-height: 1.55`).
- **Monospace / Codes / Counters:** `'JetBrains Mono', ui-monospace, monospace` (`tabular-nums`) for 5-char room codes, sip counters, and deck counts.

### 1.4 Layout Model
- **Mobile-First & Responsive Desktop Lounge:** `--shell-max-width: 500px` on mobile, expanding cleanly to `960px` at `@media (min-width: 880px)` with 2-column `.landing-grid`, `.lobby-grid`, `.game-grid`, and `.kings-stage-grid`.
- **Frosted TopBar & Floating Pill Dock:** `.topbar` (`60px` + safe area) and floating pill `.party-dock` (`bottom: 10px`, `border-radius: 9999px`, `backdrop-filter: blur(20px)` with `@media (prefers-reduced-transparency: reduce)` solid fallback).
- **Dock Clearance:** `--dock-clearance: 112px` (`padding-bottom: calc(var(--dock-clearance) + env(safe-area-inset-bottom) + 20px)`) ensures zero stage controls are ever obscured behind the floating pill dock.

### 1.5 Component & Shape System
- **Strict Shape Lock:** Cards & drawers `22px` (`--radius-card`), inputs & elevated tiles `14px` (`--radius-input`), buttons/pills/dock `9999px` (`--radius-control`).
- **Real Playing-Card Visuals (`PlayingCardVisual.tsx`):**
  - `HeroCardFan` renders a tactile 3-card fan (`A♠`, `Q♥`, `K♦`) on Landing.
  - `KingsCupView` renders real SVG playing-card suit symbols (`♠ ♥ ♦ ♣`) at corners, watermark, center emblem, ornate card back, and 4 King pips (`K♠`, `K♥`, `K♦`, `K♣`) instead of plain text suit names.

### 1.6 Modern Web Guidance & Accessibility
- `html { scrollbar-gutter: stable; }`, `overscroll-behavior: contain` on scrollable sheets/modals/feeds, `min-height: 100dvh`, `Escape` key dismissal on modals/drawers, `>= 44x44px` touch targets, `:focus-visible` outline (`2px solid var(--accent-text)`), and `@media (prefers-reduced-motion: reduce)`.
- Zero emojis as UI icons (`lucide-react` + `PlayingCardSuitIcon` only), zero AI-purple gradients, zero countdown clocks.
