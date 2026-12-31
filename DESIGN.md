# DESIGN.md — Yiğit Narin · Coldwell Banker VIP Ankara
> Design Engineering Contract synthesized from **Emil Kowalski's Motion Rules** (`emilkowalski/skills`), **Impeccable Anti-AI-Slop Standards** (`pbakaus/impeccable`), and **Taste Art Direction** (`Leonxlnx/taste-skill`).

## 1. Brand Identity & Color Tokens (Zero Indigo/Purple AI Slop)
- `--nxa-bg-void: #060A13` (Primary Obsidian Canvas)
- `--nxa-bg-surface: #0D1526` (Elevated Architectural Surface)
- `--nxa-bg-elevated: #121D33` (Interactive Surface / Hover)
- `--nxa-gold: #D4AF6A` (Signature Champagne Gold — Primary Accent)
- `--nxa-gold-bright: #F0D9A8` (Specular Gold Highlight)
- `--nxa-ink-primary: #F8FAFC` (Primary High-Contrast Copy)
- `--nxa-ink-secondary: #94A3B8` (Secondary Editorial Copy)
- `--nxa-ink-muted: #64748B` (Metadata / Hairline Captions)
- `--nxa-hairline: rgba(212, 175, 106, 0.16)` (Structural 1px Dividers)
- **Strict Rule:** Ban generic Tailwind indigo/violet (`#6366f1`, `#8b5cf6`) glows, neon rainbow borders, and heavy drop-shadow soup on quiet-luxury surfaces.

## 2. Typography & Optical Hierarchy
- **Display Serif:** `'Playfair Display', Georgia, serif` — tight optical tracking (`-0.025em`), `line-height: 1.12`, `text-wrap: balance`.
- **UI & Editorial Sans:** `'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif` — `line-height: 1.65`, `text-wrap: pretty`, max measure `65ch` on prose.
- **Data / Prices / Telemetry:** `font-variant-numeric: tabular-nums lining-nums` on all prices, m², KPI counters, and coordinates.
- **Eyebrows:** `11px`, `letter-spacing: 0.18em`, uppercase, weight `700`.

## 3. Strict 8px Spacing Rhythm
- Base unit: `8px` (`--sp-1: 4px`, `--sp-2: 8px`, `--sp-3: 16px`, `--sp-4: 24px`, `--sp-5: 32px`, `--sp-6: 48px`, `--sp-7: 64px`, `--sp-8: 96px`).
- Proximity carries meaning: tight coupling (`6px–8px`) between label & input; generous vertical breathing room (`clamp(72px, 8vw, 112px)`) between distinct editorial sections.

## 4. Motion Engineering (Emil Kowalski / Vercel & Linear Standards)
- **Banned Easings:** Generic `ease`, `ease-in`, and `linear` on UI interactions.
- **Approved Curves:**
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (Default entrances, hovers, modals)
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` (State morphs, tabs)
- **Speed Budget:**
  - Frequent controls (buttons, nav, pills, inputs): `150ms–220ms`, tactile press `scale(0.97)`.
  - Editorial reveals / drawers: `320ms–440ms`, subtle `translateY(14px)` + `scale(0.985)` (never `scale(0)`).
- **GPU Compositor Only:** Animate strictly `transform` and `opacity` (zero layout thrash).
- **Accessibility:** Full `@media (prefers-reduced-motion: reduce)` override.
