// @vitest-environment node
import { expect, test } from 'vitest';
import { careerFields, careerScenes } from '../api/_careerScenes.js';
import { fieldPlan, renderReading, shape } from '../api/_readingPlan.js';
import { calculateSaju } from '../api/_tools.js';

const gods = '비견 겁재 식신 상관 정재 편재 정관 편관 정인 편인'.split(' ');
const pair = (main, visible) => ({
  pillars: [{ tenGodStem: main }, { tenGodStem: visible, hidden: [['', main]] }, { hidden: [['', main]] }],
});

test('each of 100 monthly combinations gives two different work settings, including identical symbols', () => {
  const domains = new Set();
  const titles = new Set();
  for (const first of gods) for (const second of gods) {
    const chart = pair(first, second);
    const paths = careerScenes(chart);
    expect(paths.map((p) => p.god)).toEqual([first, second]);
    expect(paths[0].domain).not.toBe(paths[1].domain);
    for (const path of paths) domains.add(path.domain);
    const { properties } = shape(careerFields(chart), chart);
    for (const [index, key] of ['careerTitle', 'careerOtherTitle'].entries()) {
      expect(properties[key].enum).toHaveLength(3);
      expect(properties[key].enum).toEqual(paths[index].titles);
      for (const name of properties[key].enum) titles.add(name);
    }
    expect(careerFields(chart).careerTrial).toContain(paths[1].task);
    expect(careerScenes({ ...chart, context: { work: '비공개' }, tone: 'roast' })).toEqual(paths);
  }
  expect(domains.size).toBe(20);
  expect(titles.size).toBe(60);
});

test('keeps the stage example tied to performance jobs, including in selective repair', () => {
  const summary = pair('편관', '편인');
  const schema = shape({ careerTitle: '직업명' }, summary);
  expect(schema.properties.careerTitle.enum).toEqual(['무대 감독', '공연 음향 기사', '무대 조명 기사']);
  expect(schema.required).toEqual(['careerTitle']);
});

test('uses the day branch as an alternate lens when the two monthly signs agree', () => {
  const data = pair('비견', '비견');
  data.pillars[2].hidden[0][1] = '식신';
  expect(careerScenes(data)[1]).toMatchObject({ god: '식신', basis: '일지 본기' });
});

test.each([['general', 'deep'], ['career', 'summary'], ['career', 'basic'], ['career', 'deep'], ['career', 'focus']])('combines the two readings and a tryout for %s %s', (topic, depth) => {
  const chart = calculateSaju({ calendarType: 'solar', birth: '1990-09-17', timeUnknown: true });
  const summary = {
    topic, depth, markerNames: [], slots: [], structure: chart.structure,
    pillars: chart.pillars.map((p) => ({ tenGodStem: p.tenGodStem, hidden: [['', p.tenGodBranches[0]]] })),
  };
  const fields = fieldPlan(summary);
  expect(fields.careerOther).toContain(careerScenes(summary)[1].domain);
  const clean = { careerTitle: '무대 감독', careerOtherTitle: '의상 디자이너', career: '직업 예시 A', careerOther: '직업 예시 B', careerTrial: '연습 과제' };
  const result = renderReading({ clean }, summary);
  for (const part of Object.values(clean)) expect(result.career).toContain(part);
  expect(result.careerOther).toBeUndefined();
  expect(result.careerTrial).toBeUndefined();
  expect(result.careerTitle).toBeUndefined();
  expect(result.careerOtherTitle).toBeUndefined();
  expect(result.career).toContain('각각 20분');
  const trial = renderReading({ clean: { ...clean, careerTrial: '집에서 20분씩 두 번 해 보세요.' } }, summary);
  expect(trial.career.match(/20분/g)).toHaveLength(1);
});
