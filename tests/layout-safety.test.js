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
