'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const deck = require('../scripts/deck.js');

test('measures multi-line text and estimates a safe occupied height', () => {
  const one = deck.estimateText('Short title', 8, 24, {});
  const long = deck.estimateText('A much longer title that should wrap across multiple lines in a narrow box', 3, 24, {});
  assert.ok(one.h > 0);
  assert.ok(long.lines > 1);
  assert.ok(long.h > one.h);
});

test('detects text-on-text collisions', () => {
  const issues = deck.auditLayout([
    { kind: 'text', label: 'Heading', rect: { x: 1, y: 1, w: 4, h: 1 } },
    { kind: 'text', label: 'Body', rect: { x: 2, y: 1.5, w: 4, h: 1 } }
  ], 3);
  assert.ok(issues.some(x => x.code === 'text-overlap'));
});

test('detects text colliding with a visual shape but ignores panel backgrounds', () => {
  const issues = deck.auditLayout([
    { kind: 'text', label: 'Caption', rect: { x: 1, y: 1, w: 3, h: 1 } },
    { kind: 'shape', role: 'visual', label: 'Badge', rect: { x: 2, y: 1.2, w: 2, h: .6 } },
    { kind: 'shape', role: 'container', label: 'Panel', rect: { x: .5, y: .5, w: 4, h: 2 } }
  ], 4);
  assert.ok(issues.some(x => x.code === 'text-shape-overlap'));
  assert.equal(issues.filter(x => x.b === 'Panel').length, 0);
});

test('detects text overlapping an image', () => {
  const issues = deck.auditLayout([
    { kind: 'text', label: 'Caption', rect: { x: 1, y: 1, w: 3, h: 1 } },
    { kind: 'image', label: 'Photo', rect: { x: 2, y: 1.2, w: 4, h: 2 } }
  ], 5);
  assert.ok(issues.some(x => x.code === 'text-image-overlap'));
});

test('parses a custom art direction and an eight-color palette', () => {
  const parsed = deck.parse(`theme: blue\ndirection: swiss\npalette: 111827 F7F4EE FFFFFF E8E3D9 202124 737373 E33B32 F2B544\n---\nlayout: poster\nimage: modernist architecture at dusk\nA New Visual Era\nA concise supporting statement`);
  assert.equal(parsed.theme.font, 'Arial');
  assert.equal(parsed.theme.dark, '111827');
  assert.equal(parsed.theme.accent, 'E33B32');
  assert.equal(parsed.slides.length, 1);
  assert.equal(deck.infer(parsed.slides[0], 0), 'cover'); // first slide remains the cover by design
});

test('recognizes new composition families on non-cover slides', () => {
  for (const layout of ['split', 'poster', 'editorial', 'bento']) {
    const parsed = deck.parse(`theme: monochrome\ndirection: editorial\n---\nA strong cover\n---\nlayout: ${layout}\nA distinct composition\n- One idea: supporting detail`);
    assert.equal(deck.infer(parsed.slides[1], 1), layout);
  }
});

test('flags decks that overuse one composition family', () => {
  const warnings = deck.validate(`theme: navy\n---\nCover\n---\nlayout: cards\nSlide two\n- A: detail\n- B: detail\n---\nlayout: cards\nSlide three\n- A: detail\n- B: detail\n---\nlayout: cards\nSlide four\n- A: detail\n- B: detail\n---\nlayout: cards\nSlide five\n- A: detail\n- B: detail`);
  assert.ok(warnings.some(w => w.code === 'layout-overuse'));
});

test('does not duplicate plain text items into both lead and description', () => {
  const parsed = deck.parse(`theme: blue\n---\nCover\n---\nlayout: split\nA feature story\n- One plain point without a colon`);
  assert.equal(parsed.slides[1].points[0], 'One plain point without a colon');
  // The layout item parser is exercised through the exported helper contract below.
  assert.equal(deck.parseItem('One plain point without a colon').body, '');
});
