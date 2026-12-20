// @vitest-environment node
import { expect, test, describe } from 'vitest';
import { calculateSaju } from '../../api/_tools.js';
import { selectPeriods, fieldPlan, review, renderReading, koreanPair } from '../../api/_readingPlan.js';
import { skyFacts } from '../../api/_readingEvidence.js';
import { skySections, sourceIssue } from '../../api/_readingChecks.js';

const base = { calendarType: 'solar', birth: '2000-01-01', birthTime: '12:00', timeUnknown: false };
test('distinguishes a monthly branch from its main stem and keeps correct claims intact', () => {
  const chart = calculateSaju({ ...base, birth: '1988-06-19' });
  const summary = { slots: [], structure: chart.structure, markerNames: [] };
  const read = foundation => renderReading(
    { clean: { foundation, structureReading: '未丑冲과 丑戌刑, 丑戌未 삼형' } }, summary, chart.pillars[1]);
  expect(chart.structure.foundation[0]).toContain('월지)는 오화, 그 안의 중심 글자(본기)는 정화');
  expect(read('월지의 본기는 오화입니다.').foundation).toBe('월지는 오화이고 그 본기는 정화입니다.');
  expect(read('월지 본기는 정화입니다.').foundation).toBe('월지 본기는 정화입니다.');
  expect(read('월지 본기는 오화가 아닙니다.').foundation).toBe('월지 본기는 오화가 아닙니다.');
  expect(read('강약').structureReading).toBe('미축충과 축술형, 축술미 삼형');
});

test('collapses repeated sky headings and inflected subjects after validation while preserving dates', () => {
  const sky = { positions: ['북교점 사수자리'], node: '진 노드', angles: ['달·태양 대립'],
    turns: ['2027-01-03 · 목성 → 중천 사각', '2027-02-02 · 금성 → 달 삼각'] };
  const clean = { cross: '두 관점', skyAngle: '「달·태양 대립」 의견이 갈려요.',
    skyNode: '북교점 사수자리. 배움을 나눠요.', skyTurn0: '목성 → 중천 사각. 선택을 살펴요.',
    skyTurn1: '금성 → 달 삼각은 별개의 주제예요.' };
  const { cross } = renderReading({ clean }, { sky, slots: [], depth: 'deep', structure: calculateSaju(base).structure });
  expect(cross).toContain('달·태양 대립\n의견이 갈려요.');
  expect(cross).toContain('북교점 사수자리 · 진 노드\n배움을 나눠요.');
  expect(cross).toContain(sky.turns[0] + '\n선택을 살펴요.');
  expect(cross).toContain(sky.turns[1] + '\n이 각도는 별개의 주제예요.');
  expect(cross.split('금성 → 달 삼각')).toHaveLength(2);
  const second = renderReading({ clean: { ...clean, skyNode:'북교점 사수자리는 배움을 뜻해요.',
    skyAngle:'달과 태양의 대립은 두 마음을 비춰요.', skyTurn0:'목성과 중천의 사각은 부담이 돼요.' } },
    { sky, slots: [], depth:'deep', structure:calculateSaju(base).structure });
  expect(second.cross).toContain('진 노드\n이 배치는 배움을 뜻해요.');
  expect(second.cross).toContain('달·태양 대립\n이 각도는 두 마음을 비춰요.');
  expect(second.cross).toContain(sky.turns[0] + '\n이 각도는 부담이 돼요.');
  expect(clean.skyAngle).toContain('「달·태양 대립」');
});
test('accepts correct dates and catches a wrong annual link, year or cycle', () => {
  const years = [{ label: '2032', gan: '壬子', cycle: '乙卯 대운', links: ['일주 子午 충'] }];
  const check = (yearReading) => review({ yearReading }, { yearReading: '각 해' }, { years }).issues;
  expect(check('2032년 임자 세운, 을묘 대운, 일주의 충을 살펴요.')).toEqual({});
  for (const value of ['2031년', '계축 세운', '임자 대운', '일주의 충·파가 보입니다.', '일주의 충·파까지'])
    expect(check(value).yearReading).toBeTruthy();
});
test('requires actual chart facts even when both sky placements are correct', () => {
  const summary = {
    dayMaster: { name: '정', element: '화' },
    pillars: [{ label: '년주' }, { label: '월주', hidden: [['갑', '정인']] }],
    sky: { positions: ['태양 게자리', '달 물병자리'], changed: [] },
  };
  const check = text => review({ cross: text + ' 태양 게자리와 달 물병자리를 비교합니다.' }, { cross: '' }, summary);
  for (const text of ['일간 또는 월지라는 말로 보면', '일간이라는 말로 보면', '일간 정화', '일간 정화와 편재']) {
    expect(check(text).issues.cross).toBeTruthy();
    expect(check(text).clean.cross).toBeUndefined();
  }
  expect(check('일간 정화와 월지 본기 정인').issues).toEqual({});
});

test('keeps pillars, roots and astrological angles distinct', () => {
  const summary = { pillars: [{ label: '월주', tenGodStem: '정재', hidden: [['갑', '정관']] }], sky: {} };
  expect(sourceIssue('cross', '원국의 상승점은', summary)).toBeTruthy();
  expect(sourceIssue('overview', '월간 갑목에서 동시에 뿌리를 얻어', summary)).toBeTruthy();
  expect(sourceIssue('balance', '편재 기운이 월주에 섞여', summary)).toBeTruthy();
  expect(sourceIssue('balance', '정관이 월주에 있어', summary)).toBeUndefined();
});
test('checks the exact pair and aspect separately for natal and moving points', () => {
  const sky = { positions: ['상승점 염소자리', '중천 전갈자리', '태양 게자리'], changed: [],
    angles: ['상승점·태양 대립'], turns: ['2027-01-20 · 토성 → 상승점 사각'] };
  const issue = (text, key = 'skyAngle') => sourceIssue(key, text, { sky });
  expect(issue('태양과 상승점의 대립은 이런 조합이에요.')).toBeUndefined();
  const scene = '회의에서 먼저 결론을 말하면 질문이 줄어들어요. 반대로 질문을 먼저 받으면 놓친 실마리가 드러나요.';
  expect(issue(scene)).toBeUndefined();
  expect(issue(scene, 'skyTurn0')).toBeUndefined();
  for (const label of ['토성의 힘.', '목성은 커집니다.', '화성·금성 육각.', '대립입니다.', '엉뚱한 천체.', '토성 → 달 사각.'])
    expect(issue(label + ' ' + scene)).toBeTruthy();
  expect(issue('자료 부족.')).toBeTruthy();
  expect(issue('상승점 염소자리와 중천 전갈자리의 조합은')).toBeTruthy();
  expect(issue('상승점·태양 삼각')).toBeTruthy();
  expect(issue('상승점·태양 대립, 토성·상승점 사각')).toBeTruthy();
  expect(issue('토성과 상승점의 사각을 살펴요.', 'skyTurn0')).toBeUndefined();
  expect(issue('상승점 → 토성 사각', 'skyTurn0')).toBeTruthy();
  expect(issue('상승점과 태양의 대립', 'skyTurn0')).toBeTruthy();
});
test('guards changed placements, invented dates and ungrounded personal claims', () => {
  const sky = { positions: ['태양 게자리 6하우스', '중천 사수자리'], changed: ['금성'], range: true, turns: [], angles: [] };
  expect(skySections(sky)).toEqual({});
  for (const text of ['금성은 변화', '태양 사자자리', '태양 게자리 7하우스', '3월에 결정'])
    expect(sourceIssue('cross', text, { sky })).toBeTruthy();
  expect(sourceIssue('cross', '태양 게자리 6하우스와 중천 사수자리', { sky })).toBeUndefined();
  for (const text of ['상반기에는 지원을 미루세요', '이직이 확정입니다', '현재 직업은 기술자입니다', '북교점과 2하우스'])
    expect(sourceIssue('career', text, {})).toBeTruthy();
  expect(sourceIssue('career', '상반기라도 기회가 있다면 실제 조건을 검토하세요.', {})).toBeUndefined();
});
test('allows personal attribution only within an opted-in personal chapter', () => {
  const sample = { time0: '[입력한 상황] 기준으로는 공부가 맞습니다.' };
  const summary = { slots: [{ age: 30 }], depth: 'basic' };
  expect(review(sample, sample, summary).clean).toEqual({});
  const opted = { ...summary, context: { work: '학습' } };
  const data = { ...sample, personal: '[입력한 상황]에 근거한 예시입니다.' };
  expect(review(data, data, opted).clean).toEqual({ personal: data.personal });
});
test('excludes a conditional element mislabeled as adverse while keeping correct explanations', () => {
  const summary = {
    depth: 'deep', markerNames: [], yearNames: [],
    structure: { choices: [], synthesis: { items: [{ element: '목', role: '조건부' }] } },
  };
  const sample = { balanceReading: '병약은 목을 주의 기운으로 봅니다.', overview: '가'.repeat(4100) };
  const result = review(sample, sample, summary);
  expect(result.clean.balanceReading).toBeUndefined();
  expect(result.issues.balanceReading).toContain('조건부');
  sample.balanceReading = '목은 조건부, 토와 화는 기신 후보입니다.';
  expect(review(sample, sample, summary).issues).toEqual({});
});
const cases = [
  { birth: '1901-01-01', gender: 'female' },
  { birth: '1945-08-15', timeUnknown: true },
  { birth: '1964-02-29', gender: 'male' },
  { birth: '1988-06-12', place: { zone: 'Asia/Seoul', lat: 37.55, lon: 127 }, gender: 'female' },
  { birth: '2004-04-13', birthTime: '23:35', dayStart: 23 },
  { calendarType: 'lunar', birth: '2023-02-03', leapMonth: true },
  { birth: '2024-02-04', birthTime: '17:28', gender: 'male' },
  { birth: '2024-02-04', birthTime: '17:26', gender: 'female' },
  ...Array.from({ length: 12 }, (_, i) => ({
    birth: 1980 + i + '-' + String(i + 1).padStart(2, '0') + '-15',
    birthTime: i % 2 ? '01:00' : '22:59',
    gender: i % 2 ? 'male' : 'female',
  })),
];
describe.each(cases)('reading for $birth at $birthTime', (input) => {
  test('keeps past, current and future slots distinct and age-matched', () => {
    const { fortune: f, structure: s, calendar, dayMaster } = calculateSaju({ ...base, ...input });
    const slots = selectPeriods(f, 'general');
    expect(slots.map((x) => x.stage).sort()).toEqual(
      ['성장기', '청년기', '중년기', '후년기', '기준 연도', '가까운 미래'].sort(),
    );
    expect(new Set(slots.map((x) => x.label)).size).toBe(6);
    expect(slots.find((x) => x.stage === '가까운 미래').label > f.years[0].label).toBe(true);
    for (const x of slots) {
      expect(x.age).toBe(Number(x.label) - Number(calendar.solarDate.slice(0, 4)));
      expect(koreanPair(x.gan)).toMatch(/^[가-힣]{2}$/);
      if (x.age < 19) expect(x.scope).toContain('학습');
    }
    const annual = selectPeriods(f, 'newYear');
    expect(annual.filter((x) => x.stage === '절입월')).toHaveLength(3);
    const summary = {
      depth: 'deep',
      years: f.years,
      slots,
      topic: 'general',
      structure: s,
      markerNames: [],
      yearNames: [],
      yearBasis: '',
    };
    const fields = fieldPlan(summary);
    const sample = Object.fromEntries(
      Object.keys(fields).map((k) => [
        k,
        k +
          ' 삼형 ' +
          '실제로 이 판단이 맞는지 기록해 보세요. '.repeat(k.startsWith('time') ? 4 : 13),
      ]),
    );
    const reviewed = review(sample, fields, summary);
    expect(reviewed.issues).toEqual({});
    const final = renderReading(reviewed, summary);
    expect(final.yearReading.split('\n\n')).toHaveLength(5);
    f.years.forEach((row, i) => {
      expect(final.yearReading.split('\n\n')[i]).toContain(row.label + '년 · ' + koreanPair(row.gan));
    });
    for (const c of s.choices) {
      const section = final.balanceReading.split('\n\n').find((x) => x.startsWith(c.method));
      expect(section).toContain('→ ' + (c.element ? c.element + ' 후보' : '판단 유보'));
    }
    for (const row of slots)
      expect(final.timing).toContain(row.label + '년 · ' + row.stage + ' · ' + row.age + '세');
    for (const key of ['love', 'money', 'personality', 'career']) expect(final[key]).toBeTruthy();
    expect(s.synthesis.items.map((x) => x.element).sort()).toEqual([...'목화토금수'].sort());
    if (input.timeUnknown) expect(s.synthesis.primary).toBeNull();
    if (s.strength === '신강 후보') expect(s.synthesis.primary).not.toBe(dayMaster.element);
  });
});
test('keeps calculated judgements and annual gaps visible after invalid or missing model output', () => {
  const { structure, fortune } = calculateSaju(base);
  const summary = { structure, years: fortune.years, slots: [], markerNames: [], depth: 'deep' };
  const wrong = { balanceReading: '병약은 유보가 맞습니다.', annual1: '2039년 해설', annual2: '가을에 점검' };
  const reviewed = review(wrong, wrong, summary);
  expect(Object.keys(reviewed.issues)).toEqual(['balanceReading', 'annual1']);
  const final = renderReading(reviewed, summary);
  expect(final.balanceReading).not.toContain('유보가 맞습니다');
  expect(final.yearReading.split('\n\n')[1]).toContain('확인이 필요');
  expect(final.yearReading.split('\n\n')[2]).toContain('가을에 점검');
});
test('uses conditional roles when climate and strength disagree and never recommends an excess as support', () => {
  const results = cases.map((input) => calculateSaju({ ...base, ...input }));
  expect(results.some((x) => x.structure.synthesis.items.some((i) => i.role === '상충'))).toBe(true);
  for (const r of results)
    for (const item of r.structure.synthesis.items) {
      if (r.elements[item.element] >= 4) expect(['희신 후보', '용신 후보']).not.toContain(item.role);
    }
});
test('rejects fabricated pairs, duplicate answers, adult advice to a child and missing fields together', () => {
  const summary = { slots: [{ age: 11 }], depth: 'basic' };
  const fields = { time0: '시기', balance: '주의', strengths: '강점', overview: '요약', guidance: '실천' };
  const r = review(
    { time0: '계약 조건을 확인하세요.', overview: '일주 甲子', balance: '같은 내용', strengths: '같은 내용' },
    fields,
    summary,
  );
  expect(Object.keys(r.issues).sort()).toEqual(['time0', 'overview', 'strengths', 'guidance'].sort());
  expect(r.clean).toEqual({ balance: '같은 내용' });
});
test('keeps the four focused deep topics separate from the general reading', () => {
  for (const topic of ['career', 'love', 'personality', 'money']) {
    const fields = fieldPlan({ topic, slots: [], depth: 'focus', markerNames: [] });
    expect(fields.scene && fields.alternative && fields.experiment).toBeTruthy();
    expect(fields.personality).toBeUndefined();
  }
});
test('excludes changed houses and exact positions from the AI comparison', () => {
  const place = { lat: 37.5, lon: 127, zone: 'Asia/Seoul' };
  expect(() => skyFacts({ ...base, place, window: { before: 60, after: 60 } })).toThrow('NO_STABLE_POINTS');
  const sky = skyFacts({ ...base, place, window: { before: 15, after: 15 } });
  expect(sky.changed.length).toBeGreaterThan(0);
  for (const changed of sky.changed)
    expect(sky.positions.some((p) => p.startsWith(changed + ' '))).toBe(false);
  expect(sky.turns).toEqual([]);
  const exact = skyFacts({ ...base, place });
  expect(exact.positions.length).toBeGreaterThan(sky.positions.length);
  expect(JSON.stringify(exact)).not.toMatch(/undefined|Asia|2000-01-01|37\.5/);
});
