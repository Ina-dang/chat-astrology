// @vitest-environment node
import { expect, test } from 'vitest';
import { calculateSaju } from '../api/_tools.js';
import { review, fieldPlan } from '../api/_readingPlan.js';
import { repeatedPassages, yearFocus } from '../api/_readingVariety.js';

test('removes an identical long sentence locally but retains the rest of each chapter', () => {
  const repeated = '작은 오해가 생겼을 때 무엇을 기대했는지 먼저 물어보세요.';
  const sample = {
    overview: repeated + ' ' + repeated,
    career: '[보통] ' + repeated + ' 동료의 다른 아이디어도 들어보세요.',
    money: '비용을 비교하세요. 첫 달 예상액과 실제 사용액은 얼마나 차이나나요?',
  };
  const result = review(sample, sample, {});
  expect(result.issues).toEqual({});
  expect(result.clean.overview).toBe(repeated);
  expect(result.clean.career).toContain('동료의');
  expect(result.clean.career).not.toContain('오해');
  expect(result.clean.money).toBe(sample.money);
});
test('catches a copied year with a new introduction without penalizing a shared technical term', () => {
  const check = repeatedPassages();
  const same = '주변 사람의 부탁을 거절하지 못해 원래 맡았던 일까지 늦어질 수 있습니다. 새 요청을 받으면 미뤄도 되는 일이 무엇인지 먼저 서로 묻고 가능한 시간을 다시 합의하세요.';
  expect(check('올해 정관 ' + same)).toBe(false);
  expect(check('다음 해 정관 ' + same)).toBe(true);
  expect(check('정관의 의미는 소속 안에서 책임을 한 번 더 돌아보는 일입니다.')).toBe(false);
});
test('year themes are derived from the yearly stem and the main hidden branch relative to each day', () => {
  const seen = new Set();
  for (const birth of ['1983-06-01', '1983-06-02', '1983-06-04', '1983-06-06', '1983-06-08']) {
    const { fortune, structure } = calculateSaju({ calendarType: 'solar', birth, timeUnknown: true });
    const { years } = fortune;
    const fields = fieldPlan({ years, structure, depth: 'deep', topic: 'general', markerNames: [], slots: [] });
    expect(new Set(years.map((y) => yearFocus(y).title)).size).toBe(5);
    for (const [i, row] of years.entries()) {
      seen.add(row.god);
      expect(row.branchGod).toBeTruthy();
      expect(fields[i ? 'annual' + i : 'yearReading']).toContain(yearFocus(row).scene);
      expect(fields[i ? 'annual' + i : 'yearReading']).toContain(yearFocus(row).secondary);
    }
  }
  expect(seen.size).toBe(10);
});
