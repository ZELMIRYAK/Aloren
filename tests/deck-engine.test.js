const test = require('node:test');
const assert = require('node:assert/strict');
const deck = require('../scripts/deck.js');

test('parser strips leaked schema labels and deduplicates repeated bullets', () => {
  const parsed = deck.parse(`theme: blue
---
layout: cover
title: ChatGPT: Эволюция диалога
subtitle: Как изменилась работа с технологиями
---
layout: list
Главные герои
- Коржик: активный и энергичный
- Компот: умный и любознательный
- Карамелька: рассудительная
- Коржик: активный и энергичный
`);
  assert.equal(parsed.slides[0].title, 'ChatGPT: Эволюция диалога');
  assert.equal(parsed.slides[0].subtitle, 'Как изменилась работа с технологиями');
  assert.equal(parsed.slides[1].points.length, 3);
});

test('photo metadata selects image or gallery layouts', () => {
  const one = deck.parse(`---
layout: list
photo: 1
Главные герои
- Коржик
- Компот
` ).slides[0];
  const many = deck.parse(`---
layout: list
photo: 1, 2, 3
Визуальная история
- Эпоха первая
` ).slides[0];
  assert.equal(deck.infer(one, 1), 'image');
  assert.equal(deck.infer(many, 1), 'gallery');
});

test('image fitting never changes source aspect ratio', () => {
  const contain = deck.fitRect(1600, 900, 870, 270, 'contain');
  const cover = deck.fitRect(1600, 900, 870, 270, 'cover');
  assert.ok(Math.abs(contain.w / contain.h - 16 / 9) < 1e-9);
  assert.ok(Math.abs(cover.w / cover.h - 16 / 9) < 1e-9);
  assert.equal(contain.cropped, false);
  assert.equal(cover.cropped, true);
});

test('text-only build does not force a thank-you slide', async () => {
  const calls = [];
  class FakeSlide {
    addShape(type, opts) { calls.push({ type: 'shape', opts }); }
    addText(text, opts) { calls.push({ type: 'text', text, opts }); }
    addChart(type, data, opts) { calls.push({ type: 'chart', opts }); }
    addImage(opts) { calls.push({ type: 'image', opts }); }
  }
  class FakeDeck {
    addSlide() { return new FakeSlide(); }
    async write() { return new Blob(['pptx']); }
  }
  const source = `theme: navy
---
layout: cover
Технологии меняют бизнес
Подзаголовок
---
layout: process
Как работает система
- Ввод: пользователь задаёт задачу
- Анализ: система разбирает запрос
- Ответ: модель формирует результат
---
layout: statement
Главный вывод
Инструмент усиливает возможности человека
`;
  const result = await deck.build(FakeDeck, source, [], async () => null);
  assert.ok(result instanceof Blob);
  assert.equal(calls.some(c => c.type === 'text' && /Спасибо за внимание/i.test(String(c.text))), false);
});

test('photo build uses PowerPoint cover sizing instead of stretching', async () => {
  const calls = [];
  class FakeSlide {
    addShape(type, opts) { calls.push({ type: 'shape', opts }); }
    addText(text, opts) { calls.push({ type: 'text', text, opts }); }
    addChart(type, data, opts) { calls.push({ type: 'chart', opts }); }
    addImage(opts) { calls.push({ type: 'image', opts }); }
  }
  class FakeDeck {
    addSlide() { return new FakeSlide(); }
    async write() { return new Blob(['pptx']); }
  }
  const source = `theme: blue
---
layout: cover
image: editorial portrait of a scientist in a modern laboratory, landscape documentary photo
Наука будущего
Открытия меняют мир
`;
  await deck.build(FakeDeck, source, [], async () => ({
    data: 'data:image/jpeg;base64,ZmFrZQ==', width: 1600, height: 900, ratio: 16/9, alt: 'Scientist'
  }));
  const image = calls.find(c => c.type === 'image');
  assert.ok(image);
  assert.equal(image.opts.sizing.type, 'cover');
  assert.equal(image.opts.sizing.w, image.opts.w);
  assert.equal(image.opts.sizing.h, image.opts.h);
});


test('portrait photography uses contain in a wide frame instead of cutting off the subject', async () => {
  const calls = [];
  class FakeSlide {
    addShape(type, opts) { calls.push({ type: 'shape', opts }); }
    addText(text, opts) { calls.push({ type: 'text', text, opts }); }
    addChart(type, data, opts) { calls.push({ type: 'chart', opts }); }
    addImage(opts) { calls.push({ type: 'image', opts }); }
  }
  class FakeDeck {
    addSlide() { return new FakeSlide(); }
    async write() { return new Blob(['pptx']); }
  }
  const source = `theme: green
---
layout: image
image: portrait of a botanist in a greenhouse
Botanical research
- Field observation: Studying plant growth in controlled conditions
- Biodiversity: Comparing native species
`;
  await deck.build(FakeDeck, source, [], async () => ({
    data: 'data:image/jpeg;base64,ZmFrZQ==', width: 900, height: 1400, ratio: 900/1400, alt: 'Botanist'
  }));
  const image = calls.find(c => c.type === 'image');
  assert.ok(image);
  assert.equal(image.opts.sizing.type, 'contain');
});


test('plain bullet items are not duplicated as both heading and body', async () => {
  const calls = [];
  class FakeSlide {
    addShape(type, opts) { calls.push({ type: 'shape', opts }); }
    addText(text, opts) { calls.push({ type: 'text', text, opts }); }
    addChart(type, data, opts) { calls.push({ type: 'chart', opts }); }
    addImage(opts) { calls.push({ type: 'image', opts }); }
  }
  class FakeDeck {
    addSlide() { return new FakeSlide(); }
    async write() { return new Blob(['pptx']); }
  }
  const source = `theme: orange
---
layout: gallery
image: three friends outdoors, editorial photo
Family time
- Play and discover together
- Parents provide support
- Friendship and cooperation
`;
  await deck.build(FakeDeck, source, [], async () => ({
    data: 'data:image/jpeg;base64,ZmFrZQ==', width: 1600, height: 900, ratio: 16/9
  }));
  const matching = calls.filter(c => c.type === 'text' && c.text === 'Play and discover together');
  assert.equal(matching.length, 1);
});
