# Aloren Presentation Engine

## What changed

- Replaced the previous small, repetitive slide renderer with an adaptive editorial layout engine.
- Added composition families: cover, section, agenda, cards, timeline, stats, hero metric, comparison, editable chart, quote, list, process, matrix, statement, roadmap, gallery and image-led layout.
- Added theme families for history, green, navy, blue, magenta, monochrome and orange.
- Added semantic layout inference when a slide does not specify a layout.
- Added optional slide metadata: `eyebrow`, `subtitle`, `source`, `image`, `photo` and `layout`.
- Removed the forced “Спасибо за внимание” slide. The authored final slide is now preserved.
- Added structural preflight checks for repeated titles/layouts, long titles, dense slides and malformed chart data.
- Improved image crop behavior and added safer fallbacks when an image cannot be retrieved.
- Updated the generation prompt to plan the narrative, art direction and each slide independently before writing the PPTX source.

## Layout authoring format

```text
theme: navy
---
layout: cover
eyebrow: COMPANY STRATEGY
image: modern architecture glass office facade editorial photograph
A Clearer Direction
- A concise subtitle that explains the promise
---
layout: hero
Growth with focus
- 42% | year-over-year revenue growth
---
layout: timeline
Milestones
- 2022: Product launch
- 2023: Market expansion
- 2024: International growth
---
layout: statement
The next chapter
- A concise, evidence-based conclusion
```

## Notes

The structural preflight is a deterministic code-level check. It is not a substitute for a full pixel-level visual QA service. The renderer produces editable PowerPoint text, shapes and charts; it does not flatten slides into images.


## Regression fixes (2027-01)

- The slide parser now accepts an explicit `title:` metadata field and stores only its value. Schema labels such as `title:` are also stripped from visible text as a defensive fallback.
- The generation prompt explicitly prohibits emitting metadata keys as visible slide copy.
- Footer numbering uses the actual slide index instead of the previous hard-coded `00` value.
- Timeline, process, card and list items now correctly split `Label | explanation` as well as `Label: explanation`.
- The first KPI in a four-stat layout uses a more conservative font size to avoid breaking compact values such as `220+ млн` across lines.

Run the parser regression checks with `node --test tests/deck-parser.test.js`.
