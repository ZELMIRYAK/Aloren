# Aloren Design Engine — update 1

This update changes the presentation-generation layer without replacing the existing PPTX renderer or the Layout Safety Engine.

## Changed files

- `scripts/deck.js`
  - Adds per-deck design directions: `editorial`, `cinematic`, `swiss`, `brutalist`, `organic`, `technical`.
  - Adds an optional custom eight-color HEX palette.
  - Adds four composition families: `split`, `poster`, `editorial`, `bento`.
  - Adds image placement for `split` and `poster`, and uses a searched image as a fallback for `gallery`.
  - Detects excessive reuse of one layout family.
  - Fixes plain-text item parsing so a point without a colon is not duplicated as both heading and description.
- `scripts/filegen.js`
  - Extends the art-direction prompt to request a unique visual concept, custom palette, design direction, and a more varied composition rhythm.
  - Gives the model instructions to use photography in different aspect ratios and to treat images as part of the composition.
- `tests/layout-safety.test.js`
  - Adds regression tests for custom palettes, directions, new composition families, layout overuse, and duplicate plain-text items.

## New generation metadata

At the top of a presentation, the model may emit:

```text
theme: monochrome
direction: swiss
palette: 111827 F5F2EC FFFFFF E8E4DC 1E232B 6E737B E33B32 E5B84B
```

Palette order: `dark light paper card ink muted accent second`.

New layouts can be selected per slide:

```text
layout: split
layout: poster
layout: editorial
layout: bento
```

## Validation performed

- `node --check scripts/deck.js`
- `node --check scripts/filegen.js`
- `node --test tests/*.test.js` — 12 tests passed.
- Generated a six-slide PPTX smoke test and rendered it through LibreOffice to PDF for a visual sanity check.

## Scope and next work

This is the first design-engine iteration, not a claim that every generated deck is now professional by default. It introduces more expressive composition primitives and better art direction, but subject-aware image focal cropping, a broader library of bespoke vector motifs, and rendered-slide visual QA are still future improvements.
