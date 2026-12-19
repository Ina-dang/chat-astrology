// @vitest-environment node
import { expect, test } from 'vitest';
import handler from '../../api/tarot/result.js';
import { handleTarotRequest } from '../../api/_tools.js';
import { handleTarotRequest as developmentHandler } from '../../../backend/tools.js';
import { createRequire } from 'node:module';

const cards = createRequire(import.meta.url)('../../src/data/tarot-cards.json');
test.each([
  ['choice', 5],
  ['relationship', 5],
  ['career', 5],
  ['celtic', 10],
])('reads every position of %s', async (spread, n) => {
  const selected = Object.keys(cards)
    .slice(0, n)
    .map((id, i) => ({ id, orientation: i % 2 ? 'upright' : 'reversed' }));
  const {
    body: { data },
  } = await request({ spread, cards: selected });
  expect(new Set(data.cards.map((c) => c.position)).size).toBe(n);
  for (const c of data.cards) {
    expect(c.interpretation).not.toContain('undefined');
    expect(data.summary).toContain(c.theme);
  }
  expect((await request({ spread, cards: selected.slice(1) })).statusCode).toBe(400);
});

async function request(body, method = 'POST') {
  const response = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  await handler({ body, method }, response);
  return response;
}

test('development and deployment share the handler and all 78 cards have upright and reversed readings', async () => {
  expect(developmentHandler).toBe(handleTarotRequest);
  const ids = Object.keys(cards);
  expect(ids).toHaveLength(78);
  const scenes = new Set();
  const interpretations = new Set();
  for (const id of ids) {
    for (const orientation of ['upright', 'reversed']) {
      const response = await request({ spread: 'one', cards: [{ id, orientation }] });
      expect(response.statusCode).toBe(200);
      expect(response.body.code).toBe('OK');
      expect(response.body.data.cards[0]).toMatchObject({ id, orientation, position: 'focus' });
      expect(response.body.data.cards[0].keywords.length).toBeGreaterThan(0);
      const { scene, theme, interpretation } = response.body.data.cards[0];
      expect(scene.trim()).toBeTruthy();
      expect(interpretation).toContain(theme);
      expect(response.body.data.summary).toBeNull();
      scenes.add(scene);
      interpretations.add(interpretation);
    }
  }
  expect(scenes.size).toBe(78);
  expect(interpretations.size).toBe(156);
});

test('reads a repeated suit in order and changes the conclusion with the last orientation', async () => {
  const spread = (orientation) =>
    request({
      spread: 'three',
      cards: [
        { id: 'CUPS_5', orientation: 'upright' },
        { id: 'CUPS_2', orientation: 'reversed' },
        { id: 'MOON', orientation },
      ],
    });
  const first = (await spread('upright')).body.data;
  const next = (await spread('reversed')).body.data;
  expect(first.summary).toMatch(/감정과 관계.*잃은 것.*기울어진 관계.*불분명한 단서/);
  expect(next.summary).toContain('걷히기 시작한 혼란');
  expect(next.cards[2].scene).toBe(first.cards[2].scene);
  expect(next.cards[2].interpretation).not.toBe(first.cards[2].interpretation);
  expect(next.summary).toContain('지금의 감정이');
  const swapped = await request({
    spread: 'three',
    cards: [
      { id: 'CUPS_5', orientation: 'upright' },
      { id: 'MOON', orientation: 'reversed' },
      { id: 'CUPS_2', orientation: 'reversed' },
    ],
  });
  expect(swapped.body.data.summary).toContain('가까운 사람과의 관계');
});

test('returns a three-card spread without changing card order or orientation', async () => {
  const selected = [
    { id: 'FOOL', orientation: 'upright' },
    { id: 'CUPS_10', orientation: 'reversed' },
    { id: 'PENTACLES_14', orientation: 'upright' },
  ];
  const response = await request({ spread: 'three', cards: selected });
  expect(
    response.body.data.cards.map(({ id, orientation, position }) => ({ id, orientation, position })),
  ).toEqual([
    { ...selected[0], position: 'past' },
    { ...selected[1], position: 'present' },
    { ...selected[2], position: 'future' },
  ]);
});

test('rejects malformed, duplicate and unknown cards', async () => {
  const valid = {
    spread: 'three',
    cards: [
      { id: 'FOOL', orientation: 'upright' },
      { id: 'MAGICIAN', orientation: 'reversed' },
      { id: 'WORLD', orientation: 'upright' },
    ],
  };
  for (const body of [
    null,
    undefined,
    [],
    {},
    { spread: 'one', cards: [] },
    { ...valid, cards: [valid.cards[0], valid.cards[0], valid.cards[2]] },
    { ...valid, cards: [{ id: 'constructor', orientation: 'upright' }, ...valid.cards.slice(1)] },
    { ...valid, cards: [{ id: 'FOOL', orientation: 'sideways' }] },
    { ...valid, extra: true },
  ]) {
    const response = await request(body);
    expect(response.statusCode).toBe(400);
    expect(response.body.code).toBe('ERROR');
  }
});

test('rejects non-POST requests with Allow header', async () => {
  const response = await request(undefined, 'GET');
  expect(response.statusCode).toBe(405);
  expect(response.headers.Allow).toBe('POST');
});
