# Anumati design system — "Drafting table"

Anumati should feel like a well-kept architect's drafting table: warm paper, precise hairline rules, measured type and a single confident blue. The interface is a measuring instrument, not a marketing dashboard. Decoration never competes with numbers.

## Principles

1. **The plan is the hero.** Drawings, measured values and findings get the space; chrome stays quiet.
2. **Every number has a source.** Values show units, provenance (DXF, traced, entered, PDF text) and the rule that consumed them.
3. **Show the clause, not just the verdict.** Failures always pair a measured value with an allowed value, a difference and a citation.
4. **Calm by default, loud only when it matters.** Failures use a controlled red wash; everything else stays in ink and line.
5. **Pre-check honesty.** Sample-pack and pre-check disclaimers are persistent, not buried.

## Color tokens

Defined as CSS variables in `client/src/index.css`, exposed to Tailwind through `@theme inline`. Light is the default; dark is a first-class theme.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `paper` | `#F6F4EE` | `#101113` | Page background |
| `surface` | `#FFFFFF` | `#18191C` | Cards, panels |
| `surface-2` | `#EFEDE6` | `#202226` | Hover, inset panels |
| `line` | `#DCD8CC` | `#2E3035` | Hairline borders and rules |
| `ink` | `#1C1D1F` | `#ECEBE7` | Primary text |
| `ink-2` | `#6B6A64` | `#A9A7A0` | Secondary text, labels |
| `primary` | `#2442A8` | `#6C86E8` | Actions, links, focus |
| `pass` | `#1E7A4C` | `#4CC38A` | Passing checks |
| `warn` | `#A86A00` | `#E3B341` | Warnings, sample packs |
| `fail` | `#B3261E` | `#F2776B` | Failures |
| `needs` | `#5B4B9E` | `#B3A4F0` | Missing information |

Each status has a `*-wash` background at roughly 8–12% tint for pills, banners and row highlights. Never use status colors for decoration. Purple is reserved exclusively for "needs info".

## Typography

- **Archivo** for UI and headings; **IBM Plex Mono** for numbers, codes, labels and clauses; **Noto Sans Kannada/Devanagari** for regional script.
- Display 44/48, H1 28/34, H2 20/28, body 14–16/22–24, small 12–13/18, mono label 11–12 with `0.02–0.14em` tracking.
- All numeric data uses `font-mono tabular-nums` so columns of measurements align.
- Maximum line length for clause text: 72ch (`.clause-text`).

## Layout and spacing

- 4px base scale; common steps 4, 8, 12, 16, 24, 32, 48.
- Page gutters 16px mobile, 24px tablet, 32px desktop; content max width 1400px in the app, 1280px on public pages.
- Cards use a 1px `line` border, 8px radius and no shadow at rest; shadows appear only for overlays.
- The dimension-line motif (`.dim-line`) marks section breaks: a hairline with end ticks, like a drawing dimension.
- `.grid-paper` provides a faint 24px grid for hero and empty states.

## Components

- **Status pill** — pass, fail, warning, needs info, neutral. Label is always text, never color alone.
- **KPI** — uppercase label, large mono value, optional hint; tone only when the metric is a verdict.
- **Finding row** — code, title, measured vs allowed, delta, status; expands to clause card and fix.
- **Clause card** — rule title, source citation, clause text, tolerance and computed fix.
- **Pack badge** — always names version and status (sample / draft / notified).
- **Buttons** — one primary action per region; destructive actions require confirmation; disabled buttons explain why in a `title`.
- **Forms** — visible labels, helper text, inline errors, 44px targets; never placeholder-only.

## Motion

GSAP is used on the landing page for restrained entrance and scroll reveals, with `prefers-reduced-motion` honored. Lenis smooth scrolling is landing-only. Product screens use CSS transitions under 200ms. 3D scenes rotate slowly or respond to pointer; all have static fallbacks.

## Accessibility

Target WCAG 2.2 AA: semantic landmarks, a skip link, visible focus rings, 4.5:1 text contrast, keyboard-operable dialogs and menus, labelled form controls, `aria-live` for async errors and toasts, no color-only status, 44px touch targets, and reduced-motion support. Tables use real `<table>` semantics with captions or accessible names.

## Voice

Direct, specific, calm. "Rear setback is 1.17 m; clause requires 1.50 m. Move the rear wall 0.35 m forward." Avoid exclamation marks, hype and vague reassurance. Always distinguish measured, allowed and computed values.
