# Aloren Layout Safety Update

This update prioritizes slide geometry and collision prevention.

## Included

- Estimates text line count and occupied height before adding a text box.
- Shrinks text to fit its allocated box using deterministic sizing rather than relying only on PowerPoint viewer autofit.
- Reserves a stable title/subtitle band and moves content layouts below it.
- Tracks text, images, and visual shapes on each slide.
- Detects text/text, text/shape, text/image, overflow, and out-of-bounds collisions.
- Applies a small vertical correction when a newly placed text element collides with an earlier element.
- Stops PPTX export if a critical collision remains, instead of silently delivering a broken slide.
- Fixes automatic layout inference so three `label | description` rows are not misclassified as a two-column comparison.
- Keeps long statistic labels such as “Миллионы” on one line by reducing their display size.

## Tests

Run:

```bash
node --check scripts/deck.js
node --test tests/*.test.js
```

The collision audit is exposed as `AlorenDeck.auditLayout()` in the browser and `require('./scripts/deck.js').auditLayout()` in Node.

## Important limitation

The geometric audit uses conservative text metrics and object bounding boxes. It catches common collisions before export, but it is not a replacement for rendering in PowerPoint/LibreOffice across every font and platform. The next quality gate should compare rendered slide images as well.
