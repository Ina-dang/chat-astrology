// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import { calculateSaju } from '../../api/_tools.js';
import { natal } from '../../api/_stars.js';
import { parseBirth } from '../../api/_birth.js';

afterEach(() => vi.useRealTimers());

const seoul = { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' };
const sample = {
  calendarType: 'solar',
  birth: '2000-01-01',
  birthTime: '21:00',
  place: seoul,
  timeUnknown: false,
};
const lichun = { ...sample, birth: '2024-02-04', birthTime: '17:00' };
const pillars = (r) => r.pillars.map((p) => p.hanja);

test('checks every minute across a term and rejects invalid ranges', () => {
  const r = calculateSaju({ ...lichun, gender: 'female', window: { before: 0, after: 40 } });
  expect(r.uncertain).toBe(true);
  expect(r.comparison.changes.map((x) => x.key)).toContain('년주');
  expect(r.comparison.dates.length).toBeGreaterThan(1);
  expect(() => parseBirth({ ...sample, window: { before: -1, after: 2 } })).toThrow();
  const chart = natal({ ...sample, window: { before: 60, after: 60 } });
  expect(chart.comparison.changes.some((x) => x.key === '상승점')).toBe(true);
});

test('defaults to apparent solar time only for saju with known time and place', () => {
  const auto = calculateSaju(lichun);
  expect(auto.calendar.solarTime).toBe(true);
  expect(pillars(auto)).toEqual(['癸卯', '乙丑', '戊戌', '庚申']);
  expect(parseBirth(sample, true).calendar.solarTime).toBe(false);
  expect(parseBirth({ ...sample, place: undefined }).calendar.solarTime).toBe(false);
  expect(parseBirth({ ...sample, timeUnknown: true }).calendar.solarTime).toBe(false);
  const midnight = parseBirth({ ...sample, birthTime: '00:05' });
  expect(midnight.clock.toPlainDate().toString()).toBe('1999-12-31');
});

test('KASI 2024 calendar, Korean Feb 4 Lichun 17:27 local, versus the UTC+8 engine clock', () => {
  const first = calculateSaju({ ...lichun, solarTime: false });
  expect(pillars(first)).toEqual(['癸卯', '乙丑', '戊戌', '辛酉']);
  expect(first.warnings[0]).toContain('17:27');
  expect(first.calendar.dayCheck).toBe(pillars(first)[2]);
  const after = calculateSaju({ ...lichun, birthTime: '17:28', solarTime: true });
  expect(pillars(after)).toEqual(['甲辰', '丙寅', '戊戌', '庚申']);
  const sameInstant = calculateSaju({
    ...lichun,
    birthTime: '08:28',
    place: { lat: 51.5, lon: 0, zone: 'Europe/London' },
  });
  expect(pillars(sameInstant).slice(0, 2)).toEqual(pillars(after).slice(0, 2));
  const unknown = calculateSaju({ ...lichun, timeUnknown: true, gender: 'female' });
  expect(unknown.uncertain).toBe(true);
  expect(calculateSaju({ ...lichun, birthTime: '17:27' }).uncertain).toBe(true);
  expect(calculateSaju({ ...sample, timeUnknown: true, dayStart: 23 }).uncertain).toBe(true);
  expect(unknown.pillars).toHaveLength(3);
  expect(unknown.fortune.cycles).toEqual([]);
});

test('day and hour stems both follow the selected midnight rule, cycles require gender', () => {
  const night = { ...lichun, birthTime: '23:15', solarTime: false };
  expect(pillars(calculateSaju(night)).slice(2)).toEqual(['戊戌', '壬子']);
  const chart = calculateSaju({ ...night, dayStart: 23, gender: 'female' });
  expect(pillars(chart).slice(2)).toEqual(['己亥', '甲子']);
  expect(chart.fortune.direction).toBe('역행');
  expect(chart.fortune.years).toHaveLength(5);
  expect(chart.fortune.lifetime).toHaveLength(101);
  expect(chart.fortune.lifetime.map((r) => Number(r.label))).toEqual(
    Array.from({ length: 101 }, (_, age) => Number(chart.calendar.solarDate.slice(0, 4)) + age),
  );
  expect(chart.fortune.months).toHaveLength(12);
  expect(calculateSaju(night).fortune.direction).toBeNull();
});

test.each([
  ['2024-03-10', '02:30'],
  ['2024-11-03', '01:30'],
])('reject DST gap or fold on %s', (birth, birthTime) => {
  expect(() =>
    parseBirth({ ...sample, birth, birthTime, place: { lat: 40.71, lon: -74, zone: 'America/New_York' } }),
  ).toThrow('AMBIGUOUS_TIME');
});

test('reject a nonexistent Korean intercalary month', () => {
  expect(() =>
    parseBirth({ ...sample, calendarType: 'lunar', birth: '2023-03-01', leapMonth: true }),
  ).toThrow();
});

test('geocentric tropical positions, Placidus cusps and Vertex, Swiss Ephemeris JD 2451545.0 UT in Seoul', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2000-07-01T00:00Z'));
  const chart = natal({ ...sample, node: 'mean', year: 2000 });
  const expected = [
    145.43136646, 168.80853354, 197.04234678, 229.88109147, 264.39030399, 296.73346161, 325.43136646,
    348.80853354, 17.04234678, 49.88109147, 84.39030399, 116.73346161,
  ];
  expected.forEach((angle, i) => expect(chart.cusps[i]).toBeCloseTo(angle, 3));
  const lon = [
    280.3689197, 223.3237754, 271.889275, 241.5657983, 327.9633133, 25.2530303, 40.39563896, 314.80922317,
    303.19298122, 251.4547088, 125.040646, 263.4643327,
  ];
  lon.forEach((angle, i) => expect(chart.points[i].lon).toBeCloseTo(angle, 2));
  expect(chart.points[14].lon).toBeCloseTo(283.197934, 3);
  expect(chart.points[12].name).toBe('Chiron');
  expect(chart.points[12].lon).toBeCloseTo(251.623, 2);
  expect(chart.points[0].house).toBe(5);
  expect(chart.points[10].speed).toBeLessThan(0);
  expect(chart.aspects.some((a) => a.phase === 'Applying')).toBe(true);
  expect(chart.aspects.some((a) => a.phase === 'Separating')).toBe(true);
  expect(chart.turns.length).toBeGreaterThan(0);
  expect(new Set(chart.turns.map((t) => t.date.slice(0, 4) + t.moving + t.target + t.aspect)).size).toBe(
    chart.turns.length,
  );
  expect(chart.turns.length).toBeLessThanOrEqual(10);
  expect(chart.turns.every((t) => t.date > '2000-01-01' && t.date < '2005-01-01')).toBe(true);
  vi.setSystemTime(new Date('2018-07-01T00:00Z'));
  const truth = natal({ ...sample, year: 2018 });
  expect(truth.node).toBe('true');
  expect(truth.points[10].lon).toBeCloseTo(123.952895, 2);
  expect(truth.cusps).toEqual(chart.cusps);
  expect(
    truth.turns.some(
      (t) => t.moving === 'North Node' && t.target === 'North Node' && t.aspect === 'Conjunction',
    ),
  ).toBe(true);
});
test('chart does not invent missing houses, unsupported high latitude or pre-birth transits', () => {
  expect(() => natal({ ...sample, place: undefined })).toThrow();
  expect(() => natal({ ...sample, timeUnknown: true })).toThrow();
  expect(() => natal({ ...sample, place: { ...seoul, lat: 70 } })).toThrow('POLAR');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2000-07-01T00:00Z'));
  expect(() => natal({ ...sample, year: 1999 })).toThrow('BEFORE_BIRTH');
});

test('limits transit selection by Seoul year and keeps repeated dates in each of the five years', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2025-12-31T15:00Z'));
  for (const year of [2024, 2032]) expect(() => natal({ ...sample, year })).toThrow('INVALID_INPUT');
  for (const year of [2025, 2026, 2031]) {
    const chart = natal({ ...sample, year });
    expect(chart.turns.length).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) {
      const matches = chart.turns.filter((t) => t.date.startsWith(String(year + i)));
      expect(matches.length).toBeLessThanOrEqual(2);
    }
    for (const turn of chart.turns) {
      const y = Number(turn.date.slice(0, 4));
      expect(y).toBeGreaterThanOrEqual(year);
      expect(y).toBeLessThan(year + 5);
      for (const date of turn.repeats) expect(date.slice(0, 4)).toBe(String(y));
    }
  }
});
