# Aloren Presentation Engine 1.0 — engineering notes

## Scope

This upgrade keeps the current browser-side PptxGenJS export path and the existing Aloren application architecture. It does not replace authentication, chat, history, file export, or the Vercel API.

## What changed

- Replaced the previous presentation engine with the adaptive editorial engine from the latest Aloren update and extended its media handling.
- Added aspect-ratio-preserving image rasterization. Source images are never resized into a different aspect ratio.
- Uses PptxGenJS `sizing: { type: 'cover' | 'contain', w, h }` for every placed image. Strong portrait/landscape mismatches use `contain`; closer matches use `cover`.
- The cover now uses a landscape full-bleed image with a dark legibility overlay instead of forcing landscape imagery into a tall half-slide crop.
- A single gallery image uses a 16:9-style editorial split; two or three images use consistent frames. Gallery images are no longer stretched into a 3.2:1 banner.
- User-provided images are now routed into `image` or `gallery` layouts, rather than silently being ignored on ordinary list/card slides.
- Unsplash search requests now include target orientation and return width, height, alt text, and source metadata. The browser selects the candidate with the closest source aspect ratio.
- Added exact duplicate-point removal and split visually separated bullet points (` • `) into separate content items.
- Added the `pillars` composition and strengthened the process composition.
- Expanded diagnostics for image frames, image fit mode, long/dense slides, repeated layouts, duplicate titles, and invalid chart rows.
- Updated the generation brief to request 4–6 purposeful visual slides in image-enabled decks, not a random image on every page.

## Engine choice

PptxGenJS remains the export engine because it is already integrated in Aloren and produces editable PowerPoint objects. Its image sizing API supports `cover` and `contain`, preserving source aspect ratio. POM is a promising future layout-engine reference (Flexbox-style layout and schema validation), while Presenton is a useful reference for template architecture and image/media workflows. Replacing the whole engine with either project now would be a larger migration and would risk the current browser export flow.

References:
- PptxGenJS image sizing: https://gitbrent.github.io/PptxGenJS/docs/api-images.html
- POM: https://github.com/hirokisakabe/pom
- Presenton: https://github.com/presenton/presenton
- pptx-gen: https://github.com/alfonsograziano/pptx-gen

## Tests

Run from the project root:

```bash
node --check scripts/deck.js
node --check scripts/filegen.js
node --check api/files.js
node --test tests/*.test.js
```

The tests cover parser cleanup, duplicate bullet removal, image layout selection, image aspect-ratio geometry, no forced thank-you slide, and use of PptxGenJS image sizing instead of stretching.

## Known limitations

- `cover` and `contain` preserve aspect ratio, but `cover` can still crop edges. Human focal-point review is still needed for important faces, logos, and product details.
- Browser-side structural diagnostics do not replace visual screenshot review in PowerPoint/LibreOffice. A server-side render-and-review service is a separate follow-up because the current Vercel Edge endpoints cannot run LibreOffice.
- The current slide renderer remains a curated layout engine, not a general-purpose Flexbox engine. A future release can add a declarative grid/constraint layer after measuring this release against a larger test corpus.
