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
