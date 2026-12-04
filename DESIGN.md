# Movie Finder — Obsidian Cinema Design System (`DESIGN.md`)

## 1. Visual Thesis & Register
- **Register:** Precision Cinema Discovery Studio (AI Semantic ML + Live Media).
- **Color Strategy:** Restrained Dark Mode (Obsidian neutral ramp + singular Cinema Crimson action accent + semantic IMDb Gold rating token).
- **Anti-Slop Guardrails:**
  - Zero `Inter` / `Roboto` / `Arial`.
  - Zero AI-purple / indigo mesh glows.
  - Zero `<img>` hover transforms (`scale`/`rotate`). Hover state lives on the Double-Bezel card frame and elevation.
  - Zero emojis as UI icons (`@phosphor-icons/react` exclusively).
  - Single theme lock (`#070709` dark canvas across all views).

## 2. Color Tokens (OKLCH & Hex)
- `--bg-void`: `#070709` (`oklch(0.13 0.008 285)`) — Primary viewport canvas
- `--shell-bezel`: `rgba(255, 255, 255, 0.035)` — Outer Double-Bezel enclosure
- `--shell-ring`: `rgba(255, 255, 255, 0.08)` — Outer 1px machined border
- `--core-surface`: `#111116` (`oklch(0.18 0.01 285)`) — Inner card core
- `--core-elevated`: `#18181F` (`oklch(0.21 0.012 285)`) — Hover / active surface
- `--ink-primary`: `#F8FAFC` — Primary text (18.4:1 contrast on `#070709`)
- `--ink-secondary`: `#A1A1AA` — Body & metadata text (7.8:1 contrast on `#070709`)
- `--ink-muted`: `#71717A` — Non-essential captions & bounds (4.6:1 contrast)
- `--accent-crimson`: `#E11D48` — Primary CTA, active indicator, BorderBeam lead
- `--accent-gold`: `#F59E0B` — IMDb rating & BorderBeam trail
- `--accent-emerald`: `#10B981` — Backend ready telemetry dot

## 3. Typography & Scale
- **Display & UI Sans:** `'Plus Jakarta Sans'`, system-ui, sans-serif
- **Telemetry & Scores Mono:** `'JetBrains Mono'`, monospace
- **Hero H1:** `clamp(2.25rem, 4vw, 3.25rem)`, `font-weight: 700`, `letter-spacing: -0.03em`, `line-height: 1.08`, `max-w-5xl` (2-line max).

## 4. Shape & Double-Bezel Architecture
- **Outer Bezel:** `rounded-[28px] p-1.5 bg-white/[0.035] border border-white/[0.08]`
- **Inner Core:** `rounded-[22px] bg-[#111116] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`
- **Interactive Pills:** `rounded-full` (Fluid Island nav, buttons, prompt chips).

## 5. Motion Tokens
- **Spring (Tabs & Morphing Modal):** `{ type: "spring", stiffness: 360, damping: 32 }`
- **Micro-Transition:** `200ms cubic-bezier(0.22, 1, 0.36, 1)` on `transform`, `opacity`, `background-color`, `border-color`.
- **Reduced Motion:** Full `@media (prefers-reduced-motion: reduce)` and `useReducedMotion()` fallback to instant opacity crossfades.
