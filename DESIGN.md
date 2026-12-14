# DESIGN.md — Sip & Spill ("Bàn Nhậu Sài Gòn Hiện Đại")

> **Version:** 1.0.0
> **Design Read:** Mobile-first real-time party & drinking game web app for ~10 friends at a Saigon party table, with a warm obsidian card-table & amber-gold language, built on React + Vite + CSS Custom Properties (`tokens.css`).
> **Dials:** `DESIGN_VARIANCE: 5` · `MOTION_INTENSITY: 4` · `VISUAL_DENSITY: 5`
> **Timer Policy:** **ZERO countdown timers**, turn clocks, or auto-expiring round indicators anywhere in UI or server state.

---

## 1. 8 Core Design Dimensions

### 1.1 Color Palette (Warm Obsidian Card-Table)
High-contrast warm dark surfaces calibrated for dim bar, rooftop, and living-room party lighting, paired with a tactile ivory playing-card face (`#F8F1E5`) for physical deck legibility.

| Role | Token | Value | Usage |
|---|---|---|---|
| Canvas Background | `--bg-canvas` | `#120E0D` | Root viewport & desktop letterbox backdrop |
| Card / Drawer Surface | `--bg-surface` | `#1D1715` | Primary panels, game cards, bottom dock, drawers |
| Elevated Surface | `--bg-elevated` | `#29211E` | Interactive tiles, player rows, modals, pills |
| Subtle Border | `--border-subtle` | `rgba(250, 243, 234, 0.14)` | Crisp `1px` warm borders separating surfaces |
| Strong Border | `--border-strong` | `rgba(250, 243, 234, 0.26)` | Focused inputs, active card outlines |
| Primary Text | `--text-primary` | `#FAF3EA` | Headlines, primary labels, active turn readouts |
| Secondary Text | `--text-secondary` | `#D4C5B4` | Descriptions, rule text, feed body copy |
| Muted Text | `--text-muted` | `#9C8B7B` | Metadata, timestamps, secondary hints |
| Card Ivory Face | `--card-ivory` | `#F8F1E5` | Physical playing card face (King's Cup) |
| Card Ink | `--card-ink` | `#1B1412` | Black suit & rank typography on ivory card |
| Suit Crimson | `--suit-crimson` | `#C93B2B` | Hearts (`H`) & Diamonds (`D`) suit/rank color |

### 1.2 Accent Color (< 10% Surface Area)
Warm Amber Gold reserved strictly for primary CTAs, active turn highlights, `"1-2-3 Zô!"` cheers focal triggers, and active room code emphasis.

| Role | Token | Value | Usage |
|---|---|---|---|
| Primary Accent | `--accent-primary` | `#F59E0B` | Primary CTA buttons, active state rings, turn badge |
| Accent Hover / Active | `--accent-hover` | `#D97706` | Pressed/hover states on primary controls |
| Accent Subtle Tint | `--accent-subtle` | `rgba(245, 158, 11, 0.14)` | Active selection background tint |
| Accent Ink | `--accent-ink` | `#160F0A` | High-contrast dark ink on amber buttons (`>= 7:1`) |
| Semantic Success | `--status-success` | `#22C55E` | Connected state, completed challenges, safe status |
| Semantic Danger | `--status-danger` | `#EF4444` | Kick/leave destructive actions, penalty sips, errors |
| Semantic Info | `--status-info` | `#38BDF8` | System events, ally/buddy indicators |

### 1.3 Typography (Full Vietnamese Diacritic Support)
- **Body / Interface:** `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif` (`15px`–`16px` base, `line-height: 1.5`, clean Vietnamese tone marks).
- **Monospace / Codes / Counters:** `'JetBrains Mono', ui-monospace, monospace` for 5-char room codes (`K7M9P`), sip counters, and round badges (`font-variant-numeric: tabular-nums`).

### 1.4 Display Font
- **Headings / Card Callouts:** `'Be Vietnam Pro', system-ui, sans-serif` (`700`/`800`, `letter-spacing: -0.02em`) for landing hero title, game titles, and rank callouts.

| Scale Token | Size | Line Height | Weight | Role |
|---|---|---|---|---|
| `--text-display` | `clamp(1.625rem, 6vw, 2rem)` | `1.15` | `800` | Hero brand title & card rank focal text |
| `--text-h2` | `1.25rem` (`20px`) | `1.25` | `700` | View headers, drawer titles, prompt headlines |
| `--text-h3` | `1.0625rem` (`17px`) | `1.35` | `700` | Game catalog titles, card rule headings |
| `--text-body` | `0.9375rem`–`1rem` (`15–16px`) | `1.5` | `400/500` | Rule descriptions, feed shouts, form labels |
| `--text-caption` | `0.8125rem` (`13px`) | `1.4` | `500` | Player status tags, sip counts, round subtitles |
| `--text-mono` | `0.9375rem` (`15px`) | `1.3` | `700` | Room codes, counters, QR fallback code |

### 1.5 Layout Model
- **Mobile-First App Shell:** `width: 100%`, `max-width: 480px`, horizontally centered on tablet/desktop viewports (`min-height: 100dvh`), with zero horizontal overflow at `375x812` and `430x932`.
- **Fixed Top Bar (`TopBar`):** `56px` height (`padding-top: env(safe-area-inset-top)`), housing room code pill, connection indicator, players count trigger, and host settings trigger.
- **Scrollable Main Stage:** Single-column stack (`gap: 12px`–`16px`, `padding: 16px`), with `padding-bottom: calc(92px + env(safe-area-inset-bottom))` clearance when the bottom dock is active so no interactive control is ever obscured.
- **Fixed Bottom Party Dock (`PartyDock`):** Anchored at bottom within the `480px` shell, providing instant thumb-reach access to `"1-2-3 Zô!"`, `+1 Ngụm`, Feed drawer, and Share/QR drawer.

### 1.6 Component Style
- **Radii:** `--radius-card: 16px` (cards, modals, drawers), `--radius-control: 12px` (buttons, inputs, game tiles), `--radius-pill: 9999px` (status badges, mood chips, room code pill).
- **Surface Discipline:** Crisp `1px` warm borders (`--border-subtle`) and subtle elevation steps (`--bg-canvas` -> `--bg-surface` -> `--bg-elevated`), avoiding heavy drop shadows or blanket glassmorphism blurs.
- **Tactile Card Face:** King's Cup playing card renders with `--card-ivory` background, crisp `--card-ink` / `--suit-crimson` corner indices, and a structured rule panel below.

### 1.7 Mood & Vibe
Convivial Saigon rooftop card-table — warm, energetic, immediate, and natural in colloquial Vietnamese (`"1-2-3 Zô!"`, `"Đang sung"`, `"Cần mồi"`, `"Chiến thần bàn nhậu"`), free of corporate phrasing or generic AI clichés.

### 1.8 Density
Balanced (`5/10`) — generous primary game card / prompt focal area on the main stage, while secondary social tools (Players list, Party Feed, Share/QR, Host Controls) live in clean slide-up bottom drawers or centered modals so `375px` screens stay uncluttered.

---

## 2. Anti-Slop & Hard UI/UX Invariants

1. **Official SVG Icons Only (`lucide-react`):** Every UI icon (crown, flame, beer/glass, share, copy, QR, users, message, chevrons, close) MUST come from `lucide-react` or crisp inline geometric SVG (for playing card suits / QR code). **Zero emojis as UI icons.**
2. **No Slop Visual Tropes:**
   - Strictly NO AI-purple/magenta gradients (`#8B5CF6` -> `#EC4899`).
   - Strictly NO blanket `backdrop-filter: blur(...)` glassmorphism across cards.
   - Strictly NO generic `Inter` on gray-900.
   - Strictly NO decorative fake-screenshot blocks or placeholder numbers.
3. **Touch Targets (`>= 44x44px`):** Every visible interactive control (`button`, `a`, `input`, `select`, `[role="button"]`) MUST compute to `min-width: 44px` and `min-height: 44px` (`48px` recommended for primary actions).
4. **Zero Overflow & Overlap:** Across `375x812` and `430x932`:
   - `document.documentElement.scrollWidth <= document.documentElement.clientWidth` on every screen, modal, and drawer.
   - Visible interactive elements in the active screen layer must never overlap each other or sit obscured behind `TopBar` or `PartyDock`.
5. **WCAG AA Accessibility & Reduced Motion:**
   - Minimum `4.5:1` text contrast ratio for body text and `>= 3:1` for large text/graphics.
   - Visible `:focus-visible` outline (`2px solid var(--accent-primary)` with `2px` offset) on all focusable controls.
   - Native dark scrollbars & form controls (`color-scheme: dark`).
   - `@media (prefers-reduced-motion: reduce)` disables non-essential transitions and cheers burst animations.

---

## 3. Component Token Mapping (`client/src/styles/tokens.css`)

```css
:root {
  color-scheme: dark;

  /* Surfaces */
  --bg-canvas: #120E0D;
  --bg-surface: #1D1715;
  --bg-elevated: #29211E;
  --border-subtle: rgba(250, 243, 234, 0.14);
  --border-strong: rgba(250, 243, 234, 0.26);

  /* Text */
  --text-primary: #FAF3EA;
  --text-secondary: #D4C5B4;
  --text-muted: #9C8B7B;

  /* Accent & Semantic */
  --accent-primary: #F59E0B;
  --accent-hover: #D97706;
  --accent-subtle: rgba(245, 158, 11, 0.14);
  --accent-ink: #160F0A;
  --status-success: #22C55E;
  --status-danger: #EF4444;
  --status-info: #38BDF8;

  /* Playing Card */
  --card-ivory: #F8F1E5;
  --card-ink: #1B1412;
  --suit-crimson: #C93B2B;

  /* Typography */
  --font-display: 'Be Vietnam Pro', system-ui, sans-serif;
  --font-body: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* Layout & Geometry */
  --shell-max-width: 480px;
  --topbar-height: 56px;
  --dock-clearance: 92px;
  --touch-min: 44px;
  --radius-card: 16px;
  --radius-control: 12px;
  --radius-pill: 9999px;

  /* Motion */
  --ease-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
  --ease-surface: 240ms cubic-bezier(0.16, 1, 0.3, 1);
}
```
