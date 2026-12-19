# DESIGN.md — Sip & Spill ("Velvet Cocktail Salon")

> **Version:** 3.0.0
> **Design Read:** Mobile-first real-time party & drinking game web app for ~10 Vietnamese friends around a table, built in the locked **Option A · Velvet Cocktail Salon** aesthetic on React + Vite + 3-Layer CSS Custom Properties (`tokens.css`) + Modern Native Web APIs.
> **Dials:** `DESIGN_VARIANCE: 7` · `MOTION_INTENSITY: 7` · `VISUAL_DENSITY: 5`
> **Timer Policy:** **ZERO countdown timers**, turn clocks, or auto-expiring round indicators anywhere in UI or server state.

---

## 1. 8 Core Design Dimensions

### 1.1 Color Palette & Adaptive Ambient Lighting (`data-vibe`)
- **Surfaces:** Canvas `#0D0C0F` (`--bg-canvas`), Smoked Velvet Card `#17151D` (`--bg-surface`), Elevated Tile `#221F2A` (`--bg-elevated`), hairline border `rgba(247, 243, 236, 0.09)` (`--border-subtle`).
- **Adaptive Ambient Lighting:** `body[data-vibe]` transitions ambient radial glows (`500ms`) per mood: Ember (`kings_cup`), Warm Champagne (`deep_talk`), Cool Cyan (`tod_chill`), Crimson Heat (`tod_spicy`), and Smoked Wine (`undercover_spy` / `paranoia`).
- **Playing Card Face:** Warm linen ivory (`#FAF4E8`), ink (`#181513`), suit crimson (`#C62828`), and 3-layer deck stack edges.

### 1.2 Accent Color (Locked Single Ember + Champagne Metallic)
- Primary CTAs & Corner Champagne Orb: `--accent-primary: #E04522` (`--accent-ink: #FFFFFF`).
- Highlight text & metallic framing: `--accent-text: #FF7A59` and `--champagne: #F2D2A2`.

### 1.3 Typography (Full Vietnamese Diacritic Support)
- **Display Font:** `'Playfair Display', 'Times New Roman', 'Noto Serif', serif` (`700`–`800`, italic `line-height >= 1.15`).
- **Body / Controls:** `'Plus Jakarta Sans', system-ui, sans-serif` (`15px` base, `line-height: 1.55`).
- **Monospace / Codes / Counters:** `'JetBrains Mono', ui-monospace, monospace` (`tabular-nums`).

### 1.4 Chrome, Navigation & Zero-Sip Discipline
- **Borderless Ghost TopBar:** Room code pill on the left; borderless ghost icon buttons (`Loa`, `Số người`, `Cài đặt`) on the right.
- **Corner Champagne Orb (`PartyDock`):** Single `58×58px` circular `Zô!` trigger anchored cleanly at bottom-right (`--dock-clearance: 88px`), freeing the main stage from bottom bars.
- **Avatar Table Strip & Velvet Turn-Pass Tooltip:** Clean horizontal circular medallions (avatar + online dot + nickname) — **zero sip tracking** and **zero dealer chips** anywhere in UI. Turn transitions display a smoked-velvet frosted tooltip pill above the stage.

### 1.5 Locked Interactions & Motion Choreography
- **Lobby 7 Trò:** Option A Accordion Focus Cards (`kings_cup` expanded by default).
- **Bài Hoàng Đế:** Style 2 card deal (`rotateY` flip + diagonal champagne foil sheen), 3-layer deck stack, clean ivory center glyph (no opaque emblem box), pointer drag-tilt & horizontal swipe.
- **Tâm Sự Đêm Khuya:** 1-line collapsible filter (`Tất Cả · Mọi Tầng`) keeping the keepsake card above the fold + Style 3 snappy snap-in & swipe.
- **Bí Mật (`Gián Điệp` & `Thì Thầm`):** Style 1 Symmetric Velvet Curtain Peek (`320ms` smooth slide-up and slide-down; simultaneous per-phone reading in `Gián Điệp`).
- **Celebrations (`1-2-3 Zô!`):** Style A Champagne Sparkle (twin clinking SVG glasses + 10 CSS sparks).
- **Lật Phiếu (`Ai Là Người` & `Gián Điệp`):** Style B Winner Spotlight with animated horizontal bars (`0% → X%`) and dimmed non-winners.
- **Phản Xạ Lá 5 (`Bàn Tay Nhanh`):** Full-screen focus arena (hiding `AvatarTableStrip` & `PartyDock`) with giant center tap pad (`start-reflex-btn` → F1 3-bulb `3-2-1` arming → full-bleed emerald `CHẠM NGAY!` surface) and concise copy.
- **Vòng Quay Chỉ Định (`QuickPickerOverlay`):** Table Grid Spotlight Chase across all seated players with Hold-to-Charge 4-tier force meter (`1v · Nhẹ`, `2v · Vừa`, `4v · Mạnh`, `6v · Cực Đại!`), 2-tile comet trail, and dramatic deceleration curve.

### 1.6 Modern Web Guidance & Accessibility
- `[hidden] { display: none !important; }`, `html { scrollbar-gutter: stable; }`, `overscroll-behavior: contain`, `>= 44×44px` touch targets, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, `@media (prefers-reduced-transparency: reduce)`, zero emojis as UI icons.
