# AUVIRA design system

Design language adapted from the layout patterns of kuemmerlein.de (studied 4 Dec 2026 with Firecrawl):
inset rounded full-bleed hero, a signature corner **notch**, large light serif display type,
two-column "heading left / copy and ● link right" section intros, rounded sage panels with
stacked circles, pill chips, notched cards with a lime dot, and a lime footer.
**No text, imagery, logo or code was copied.** Fonts are free alternatives; all copy is AUVIRA's own.

## Colour

Lime is the theme colour. It is a **fill**: dark text on lime, or lime text on evergreen/ink.
Lime is never used for text on white (1.15:1, fails).

| Token | Hex | Use |
|---|---|---|
| `lime` | #F4F584 | Theme. Primary buttons, notch buttons, footer, active circles, chips on hover |
| `lime-deep` | #E8EB5E | Hover state for lime fills |
| `lime-soft` | #F9F9C4 | Quiet notices (out-of-area capture) |
| `ink` | #121512 | Body text, dark buttons |
| `ink-soft` | #4A504B | Secondary text |
| `evergreen` | #123D35 | Hero, customer panel, focus rings on light surfaces |
| `paper` | #FFFFFF | Page background, cards |
| `mist` | #F4F4F0 | Card and field fills |
| `sage` / `sage-soft` | #DCDDD0 / #E5E6DC | Standards panel, inactive circles |
| `line` | #E3E3DC | Hairlines |
| `success` / `warning` / `danger` / `info` | #1F6B45 / #8A5A00 / #A3261F / #1D4F7A | Semantic |

### Contrast (WCAG 2.2)

| Pair | Ratio | Result |
|---|---|---|
| `ink` on `paper` | 18.39:1 | AAA |
| `ink` on `mist` | 16.68:1 | AAA |
| `ink` on `sage` | 13.40:1 | AAA |
| `ink` on `lime` | 15.98:1 | AAA |
| `ink` on `lime-deep` | 14.43:1 | AAA |
| `ink` on `lime-soft` | 16.97:1 | AAA |
| `ink-soft` on `paper` | 8.27:1 | AAA |
| `ink-soft` on `mist` | 7.50:1 | AAA |
| `ink-soft` on `sage` | 6.02:1 | AA |
| `ink-soft` on `sage-soft` | 6.57:1 | AA |
| `lime` on `evergreen` | 10.46:1 | AAA |
| `paper` on `evergreen` | 12.04:1 | AAA |
| `lime` on `ink` | 15.98:1 | AAA |
| `evergreen` on `paper` (focus ring) | 12.04:1 | AAA |
| `lime` on `paper` | 1.15:1 | **FAIL: never use** |
| `success` / `warning` / `danger` / `info` on `paper` | 6.47 / 5.93 / 7.36 / 8.57 | AA+ |

Focus: 2px evergreen outline on light surfaces, lime on dark (`.on-dark`).

## Type

- **Display** (H1, H2, large lines): Fraunces, weight 300, `opsz 144`, `SOFT 0`, `WONK 0`, tracking −0.018em. Never all caps.
- **Everything else**: Manrope. Labels are 11px, 600, uppercase, 0.16em tracking.
- Two families only, self-hosted by `next/font`, `display: swap`.
- Scale: `.h1` clamp(2.5rem → 4.75rem), `.h2` clamp(2.1rem → 3.7rem), `.h3` clamp(1.35rem → 1.8rem).

## Shape and motion

- Radius 8 / 14 / 20 / 28. Panels and cards 28px; inner images 20px. **Buttons are always fully rounded.**
- Two shadows: `--shadow-soft`, `--shadow-lift`.
- **Notch** (`<Notch />`): a rounded square cut from a panel's bottom-right corner, holding a lime button or dot.
- Motion 200–700ms ease-out (`--ease-out-soft`): fade-and-lift reveals, circles filling lime on scroll, dot links growing on hover. No parallax, no autoplay carousels, no scroll-jacking. All motion is disabled under `prefers-reduced-motion`.

## Components (live on the homepage)

`Header` (overlay → solid on scroll, mega menu, log-in chooser, mobile sheet) · `StickyBar` (mobile) ·
`Footer` (lime) · `BookingPanel` (GET form, ARIA comboboxes) · `PhotoSlot` (image or labelled placeholder) ·
`Notch` · `StandardsCircles` · `T` (token renderer) · `.btn-*`, `.dot-link`, `.label`, `.display`, `.glass`.

A live gallery at `/_design` is still to be built (Phase 1 item).
