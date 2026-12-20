// @vitest-environment node
import { expect, test } from 'vitest';
import { careerFields, careerScenes } from '../api/_careerScenes.js';
import { exploration, exploreCareers } from '../api/_careerExploration.js';
import { fieldPlan, renderReading, review } from '../api/_readingPlan.js';
import { calculateSaju } from '../api/_tools.js';

const gods = '비견 겁재 식신 상관 정재 편재 정관 편관 정인 편인'.split(' ');
const pair = (main, visible) => ({
  pillars: [{ tenGodStem: main }, { tenGodStem: visible, hidden: [['', main]] }, { hidden: [['', main]] }],
});

test('each of 100 monthly combinations gives two different work settings, including identical symbols', () => {
  const domains = new Set();
  const titles = new Set();
  const trials = new Set();
  for (const first of gods) for (const second of gods) {
    const chart = pair(first, second);
    const paths = careerScenes(chart);
    expect(paths.map((p) => p.god)).toEqual([first, second]);
    expect(paths[0].domain).not.toBe(paths[1].domain);
    for (const branch of '子丑寅卯辰巳午未申酉戌亥') {
      chart.pillars[2].hanja = '甲' + branch;
      for (const p of careerScenes(chart)) {
        domains.add(p.domain);
        expect(new Set([p.title, ...p.alternatives.map(x => x.title)]).size).toBe(6);
        titles.add(p.title);
        trials.add(p.trial);
        expect(JSON.stringify(careerFields(chart))).not.toContain(p.trial);
      }
    }
    expect(careerScenes({ ...chart, context: { work: '비공개' }, tone: 'roast' })).toEqual(careerScenes(chart));
  }
  expect(domains.size).toBe(40);
  expect(titles.size).toBe(120);
  expect(trials.size).toBe(120);
  const jobs = Object.values(exploration).flatMap(rows => rows.flatMap(([, names]) => names));
  expect(new Set(jobs.map(([,code]) => code)).size).toBe(210);
  const all = [...titles, ...jobs.map(([title]) => title)].map(t=>t.replaceAll(' ',''));
  expect(new Set(all).size).toBe(330);
});

test('explores five distinct additional work settings, even with only one chart signal', () => {
  const reached = new Set();
  for (const first of gods) for (const second of gods) {
    for (let i = 0; i < 60; i++) {
      const s = pair(first, second);
      s.pillars[2].hanja = '甲乙丙丁戊己庚辛壬癸'[i%10] + '子丑寅卯辰巳午未申酉戌亥'[i%12];
      const paths = careerScenes(s);
      const extra = exploreCareers(s, paths);
      const all = [...paths,...extra];
      expect(new Set(all.map(x=>x.title)).size).toBe(7);
      expect(new Set(all.map(x=>x.domain)).size).toBeGreaterThanOrEqual(5);
      expect(exploreCareers({ ...s, tone:'warm', context:{ work:'비밀' } }, paths)).toEqual(extra);
      extra.forEach(({title})=>reached.add(title));
    }
  }
  expect(reached.size).toBe(210);
});

test('rotates each example twice per twelve days and prevents mixing up the jobs', () => {
  const summary = pair('편관', '편인');
  const counts = {};
  for (const b of '子丑寅卯辰巳午未申酉戌亥') {
    summary.pillars[2].hanja = '甲' + b;
    const [stage, other] = careerScenes(summary);
    counts[stage.title] = (counts[stage.title] ?? 0) + 1;
    expect(careerFields(summary).career).toContain(stage.title);
    expect(review({ career: other.title }, { career: '' }, summary).issues.career).toBeTruthy();
  }
  expect(counts).toEqual({ '무대 감독': 2, '공연 음향 기사': 2, '무대 조명 기사': 2, '응급의학과 의사': 2, '간호사': 2, '응급구조사': 2 });
});

test('uses the day branch as an alternate lens when the two monthly signs agree', () => {
  const data = pair('비견', '비견');
  data.pillars[2].hidden[0][1] = '식신';
  expect(careerScenes(data)[1]).toMatchObject({ god: '식신', basis: '일지 본기' });
});

test('compares autonomy and friction for both specific jobs without generating exercises', () => {
  const fields = careerFields(pair('비견', '정관'));
  expect(fields.career).toMatch(/비견.*방법을 스스로 정할 재량.*사전 승인/);
  expect(fields.careerOther).toMatch(/정관.*명확한 책임 범위.*권한 없는 책임/);
  expect(JSON.stringify(fields)).not.toContain('20분');
});

test.each([['general', 'deep'], ['career', 'summary'], ['career', 'basic'], ['career', 'deep'], ['career', 'focus']])('combines the two readings and a tryout for %s %s', (topic, depth) => {
  const chart = calculateSaju({ calendarType: 'solar', birth: '1990-09-17', timeUnknown: true });
  const summary = {
    topic, depth, markerNames: [], slots: [], structure: chart.structure,
    pillars: chart.pillars.map((p) => ({ tenGodStem: p.tenGodStem, hidden: [['', p.tenGodBranches[0]]] })),
  };
  const fields = fieldPlan(summary);
  expect(fields.careerOther).toContain(careerScenes(summary)[1].domain);
  const clean = { career: '직업 예시 A', careerOther: '직업 예시 B' };
  const result = renderReading({ clean }, summary);
  for (const part of Object.values(clean)) expect(result.career).toContain(part);
  expect(result.careerOther).toBeUndefined();
  expect(result.careerTrial).toBeUndefined();
  expect(result.careerTitle).toBeUndefined();
  expect(result.careerOtherTitle).toBeUndefined();
  expect(result.career).toContain('각각 20분');
  for (const p of careerScenes(summary)) expect(result.career.split(p.title + ' · ' + p.trial)).toHaveLength(2);
});
