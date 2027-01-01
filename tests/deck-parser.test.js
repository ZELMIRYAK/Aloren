'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const deck = require('../scripts/deck.js');

test('parses title metadata without leaking the title: label', () => {
  const parsed = deck.parse(`theme: monochrome
---
eyebrow: MUSIC
title: Eminem: Голос поколения
- Детройт и хип-хоп`);
  assert.equal(parsed.slides[0].title, 'Eminem: Голос поколения');
  assert.equal(parsed.slides[0].eyebrow, 'MUSIC');
  assert.deepEqual(parsed.slides[0].points, ['Детройт и хип-хоп']);
  assert.doesNotMatch(parsed.slides[0].title, /^title:/i);
});

test('supports pipe-delimited timeline items', () => {
  const parsed = deck.parse(`---
layout: timeline
title: Путь к успеху
- 1996 | Дебютный альбом`);
  assert.equal(parsed.slides[0].points[0], '1996 | Дебютный альбом');
  assert.equal(deck.infer(parsed.slides[0], 1), 'timeline');
});

test('accepts a legacy plain-text heading', () => {
  const parsed = deck.parse(`---
Обычный заголовок
- Первый тезис`);
  assert.equal(parsed.slides[0].title, 'Обычный заголовок');
  assert.deepEqual(parsed.slides[0].points, ['Первый тезис']);
});

test('does not mistake three label-description rows for a comparison slide', () => {
  const parsed = deck.parse(`---\ntitle: Три главных героя\n- Коржик | Активный котёнок\n- Компот | Рассудительный котёнок\n- Карамелька | Младшая сестра`);
  assert.equal(deck.infer(parsed.slides[0], 1), 'cards');
});
