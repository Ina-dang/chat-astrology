// @vitest-environment node
import { expect, test } from 'vitest';
import { calculateSaju } from '../../api/_tools.js';
import { natal } from '../../api/_stars.js';
import { compareCharts } from '../pages/saju/compareCharts';
test('ten continuous solar years align with transit instants and chart comparisons', () => {
  const input = {
    calendarType: 'solar',
    birth: '2000-01-01',
    birthTime: '14:03',
    timeUnknown: false,
    place: { lat: 37.5, lon: 127, zone: 'Asia/Seoul' },
    timeline: true,
  };
  const s = calculateSaju(input),
    c = natal(input);
  const months = s.fortune.calendar.flat();
  expect(months).toHaveLength(120);
  expect(months.slice(0, 12).map((m) => m.gan)).toEqual(s.fortune.months.map((m) => m.gan));
  expect(months.slice(1).every((m, i) => m.at === months[i].until)).toBe(true);
  expect(
    c.turns.some((t) => t.at >= months[119].at && t.at < months[119].until) ||
      c.turns.at(-1).at > months[108].at,
  ).toBe(true);
  const rows = compareCharts(s, c);
  expect(rows).toHaveLength(8);
  expect(rows.every((r) => r.kind !== '판단 유보')).toBe(true);
  expect(compareCharts({ ...s, uncertain: true }, c).every((r) => r.kind === '판단 유보')).toBe(true);
}, 15000);
