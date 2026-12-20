// @vitest-environment node
import { expect, test } from 'vitest';
import { calculateSaju } from '../api/_tools.js';
import { review, fieldPlan, arcStages, prepareDisplay, renderReading } from '../api/_readingPlan.js';
import { chapterSettings, repeatedPassages, narrative, yearFocus } from '../api/_readingVariety.js';
import { clarifyStructure, conflictsWithRoots, matchingPositions, sourceIssue, yearClaim } from '../api/_readingChecks.js';

test('excludes a mislocated root and unsupported seasonal help without counting or regenerating that text', () => {
  const { structure } = calculateSaju({ calendarType: 'solar', birth: '1984-05-16', timeUnknown: true });
  const s = { ...structure, roots: ['년주'], seasonSupport: false };
  expect(conflictsWithRoots('월령의 도움은 있지만 투간은 없습니다.', s)).toBe(true);
  expect(conflictsWithRoots('월령이 직접 돕지 않습니다. 년지에 뿌리가 있습니다.', s)).toBe(false);
  expect(conflictsWithRoots('월지에는 뿌리가 없습니다.', s)).toBe(false);
  expect(conflictsWithRoots('월령의 도움이 없습니다.', { ...s, seasonSupport: true })).toBe(true);
  const invalid = '뿌리는 년주와 일지의 지장간에 일부 보입니다.';
  const checked = { clean: { foundation: invalid, overview: '본문' }, issues: {}, chars: invalid.length + 2 };
  const chart = { structure: s, depth: 'deep', years: [], slots: [] };
  const result = renderReading(prepareDisplay(checked, chart), chart);
  expect(checked.chars).toBe(2);
  expect(checked.issues.foundation).toContain('계산표');
  expect(result.foundation).not.toContain(invalid);
  expect(result.foundation).toContain('계산 근거만 표시');
  expect(result.foundationOnly).toBe(true);
});

test('preserves a deferred transformation and prevents a fabricated continuous transition', () => {
  const chart = { structure: { formations: ['계절 일치 · 충 동반 · 전환 유보'] } };
  for (const text of ['충이 있어도 전환이 멈추지 않습니다.', '합화가 확실합니다.'])
    expect(sourceIssue('foundation', text, chart)).toContain('유보');
  for (const text of ['충이 있으면 전환이 확실하지 않습니다.', '합화를 유보합니다.'])
    expect(sourceIssue('foundation', text, chart)).toBeUndefined();
});

test('keeps a missing hour out of cycle claims and offers a three-pillar alternative', () => {
  const summary = { timeKnown: false, topic: 'general', depth: 'deep', slots: [], markerNames: [] };
  const fields = fieldPlan(summary);
  expect(fields.unknownTime).toContain('월간과 일지 본기');
  expect(fields.foundation).toContain('세 기둥');
  for (const text of ['갑진 대운이 옵니다.', '대운은 순행합니다.', '대운은 8세부터 시작해요.'])
    expect(sourceIssue('unknownTime', text, summary)).toBeTruthy();
  expect(sourceIssue('unknownTime', '대운의 시작을 유보합니다.', summary)).toBeUndefined();
  expect(fieldPlan({ ...summary, timeKnown: true }).unknownTime).toBeUndefined();
});

test('explains the seasonal decision and refuses unsupported transformations', () => {
  const { structure } = calculateSaju({ calendarType: 'solar', birth: '1984-05-16', timeUnknown: true });
  expect(structure.foundation.join(' ')).toMatch(/월지\)는 사화.*본기\)는 병화.*금 기운을 직접 돕는 달은 아니에요.*뿌리.*시주가 없어/);
  expect(sourceIssue('foundation', '신강 후보입니다.', { structure })).toBeTruthy();
  expect(sourceIssue('foundation', '합화가 성립합니다.', { structure })).toBeTruthy();
  expect(sourceIssue('foundation', '합화는 아직 유보합니다.', { structure })).toBeUndefined();
});

test('rejects reversals of calculated strength and invented exposed stems, and removes wire labels', () => {
  const chart = { structure: { strength: '신강 후보', pattern: '투간 우선 후보 없음' } };
  expect(sourceIssue('foundation', '강약은 유보한 편이 안전합니다.', chart)).toBeTruthy();
  expect(sourceIssue('foundation', '실제 투간은 편재와 관성입니다.', chart)).toBeTruthy();
  expect(sourceIssue('foundation', '신강 후보입니다. 격국은 유보합니다.', chart)).toBeUndefined();
  const sample = { cross: 'sky.positions의 첫 두 배치는', time0: 'links의 의미' };
  expect(review(sample, sample, { slots: [{}] }).clean).toEqual({ cross: '별자리 목록 첫 두 배치는', time0: '원국과의 관계 의미' });
});

test('varies scenes by pillars and tone while ignoring free text', () => {
  const scenarios = new Set();
  for (const b of '子丑寅卯辰巳午未申酉戌亥') {
    const chart = { topic: 'general', dayMaster: { hanja: '갑' },
      pillars: [{ hanja: '甲子' }, { hanja: '乙' + b, hidden: [['갑', '비견']] }, { hanja: '甲子' }] };
    const settings = chapterSettings(chart);
    scenarios.add(settings.turningPoint);
    expect(chapterSettings({ ...chart, context: { work: 'private' } })).toEqual(settings);
    const all = ['direct', 'warm', 'objective', 'roast'].map(tone => chapterSettings({ ...chart, tone }));
    for (const k of Object.keys(settings)) expect(new Set(all.map(s => s[k])).size).toBe(4);
    const voice = narrative({ ...chart, tone: 'roast' });
    expect(voice.opening).toMatch(/지도|내비게이션|주차/);
    expect(voice.balance).toContain('스스로 들키는 순간');
  }
  expect(scenarios.size).toBeGreaterThan(3);
});

test('removes pure table directions from counted prose but preserves meaningful qualifications', () => {
  const claim = '같은 힘도 맡은 역할에 따라 쓰임이 달라집니다.';
  for (const filler of [
    '월령의 도움 여부와 투간 목록은 이미 표에 제시된 내용만 참고하면 됩니다.',
    '월령의 도움, 뿌리의 위치, 드러난 목록은 이미 계산표에 있으니 여기서는 해석의 차이만 본다.',
    '월령의 도움 여부, 뿌리 위치, 드러난 목록은 계산표에서만 판단하고 여기서는 다시 단정하지 않는다.',
  ]) {
    const result = review({ foundation: claim + ' ' + filler + ' [보통]' }, { foundation: '' }, {});
    expect(result.clean.foundation).toBe(claim + ' [보통]');
    expect(result.chars).toBe(result.clean.foundation.length);
    expect(review({ foundation: filler + '[낮음]' }, { foundation: '' }, {}).issues.foundation).toBeTruthy();
  }
  const text = '뿌리가 없는 경우는 계산표를 참고하세요. 계산표의 조건과 실제 행동이 다를 수 있어요.';
  expect(review({ foundation: text }, { foundation: '' }, {}).clean.foundation).toBe(text);
});

test('uses distinct monthly dilemmas and rotates satire without consulting personal input', () => {
  const stories = new Set();
  const jokes = new Set();
  for (const [i, god] of '비견 겁재 식신 상관 편재 정재 편관 정관 편인 정인'.split(' ').entries()) {
    const summary = { topic: 'general', tone: 'roast', pillars: [{}, { hidden: [['갑', god]], hanja: '甲' + i }, {}] };
    stories.add(chapterSettings(summary).turningPoint);
    jokes.add(narrative(summary).balance);
    expect(narrative({ ...summary, context: { question: '비밀' } })).toEqual(narrative(summary));
  }
  expect(stories.size).toBe(10);
  expect(jokes.size).toBeGreaterThan(2);
});

test('separates bundled links by their actual pillars and keeps marker confidence conservative', () => {
  const rows = ['년주·월주 甲己 천간합', '년주·일주 酉戌 해', '월주·시주 甲己 천간합', '丑戌未 삼형'];
  const text = '시간·월주 합과 해가 있습니다. 화개살은 보조 단서입니다. [보통]';
  const result = clarifyStructure(text, rows, ['화개살']);
  expect(result).toBe('월주·시주의 천간합과 년주·일주의 해가 있습니다. 화개살은 보조 단서입니다. [낮음]');
  expect(clarifyStructure(result, rows, ['화개살'])).toBe(result);
  expect(clarifyStructure('월주와 일주의 합과 형 [보통]', rows, [])).toBe('원국의 합과 확인이 필요한 형 [보통]');
  expect(clarifyStructure('천간합 [보통] 화개살 [낮음]', rows, ['화개살'])).toBe('천간합 [보통] 화개살 [낮음]');
});

test('checks calculated facts both before and after the position word', () => {
  const summary = {
    dayMaster: { name: '병', element: '화' }, timeKnown: false,
    visibleElements: { 토: 2 }, structure: { strength: '신약 후보' },
    pillars: [{ label: '월주', tenGodStem: '정관', hidden: [['갑', '편인']] }],
  };
  for (const text of ['일간은 을목', '월간은 편인', '월지 정관', '시주 편재', '월주에 비견',
    '상관이 월주에 있어', '겉글자 토가 3개', '사주는 신강합니다'])
    expect(sourceIssue('overview', text, summary), text).toBeTruthy();
  expect(sourceIssue('overview', '일간 병화, 월간 정관, 월지 편인, 시주는 알 수 없습니다.', summary)).toBeUndefined();
});

test('expands known shorthand with correct particles and keeps genuinely missing markers flagged', () => {
  const summary = { markerNames: ['역마살', '화개살', '홍염살', '태극귀인'], depth: 'deep', structure: { relations: [] } };
  const check = (structureReading) => review({ structureReading }, { structureReading: '' }, summary);
  const result = check('역마는 이동, 화개가 보이면 관찰, 홍염과 태극귀인은 보조 단서입니다.');
  expect(result.issues).toEqual({});
  expect(result.clean.structureReading).toBe('역마살은 이동, 화개살이 보이면 관찰, 홍염살과 태극귀인은 보조 단서입니다.');
  expect(check('역마차와 화개장터, 홍염살과 태극귀인').issues.structureReading).toContain('역마살, 화개살');
  expect(check(result.clean.structureReading).clean).toEqual(result.clean);
});

test('checks annual stem, branch and age independently', () => {
  const row = { age: 15, god: '식신', branchGod: '정재' };
  expect(yearClaim('세운의 천간은 식신, 이 해의 지지 본기는 정재', row)).toBeUndefined();
  for (const text of ['세운 천간은 정재', '이 해의 지지 본기는 식신', '대출 계획'])
    expect(yearClaim(text, row)).toBeTruthy();
});
test('accepts accurate lifetime labels but rejects inaccurate years, ages and adult advice to minors', () => {
  const summary = { slots: [{ label: '2010', age: 15, scope: '학습' }] };
  const check = (time0) => review({ time0 }, { time0: '청소년기' }, summary);
  expect(check('2010년 15세에는 친구와 공부하는 모습을 살펴요.').issues).toEqual({});
  for (const str of ['2011년에는', '18세에는', '2010년 15세에 연봉 협상'])
    expect(check(str).clean.time0).toBeUndefined();
});
test('uses different openings and endings for four tones and varies scenes with the monthly sign', () => {
  const make = (main, tone) => narrative({ topic: 'general', pillars: [{}, { hidden: [['갑', main]] }], tone });
  const voices = ['warm', 'direct', 'objective', 'roast'].map(tone => make('비견', tone));
  for (const key of ['opening', 'ending', 'personality', 'comparison', 'guidance']) {
    expect(new Set(voices.map(v => v[key])).size).toBe(4);
  }
  for (const key of ['opening', 'ending']) expect(make('비견')[key]).not.toBe(make('식신')[key]);
});
test('reserves distinct settings for general chapters without changing the topic of focused readings', () => {
  for (const hanja of '甲乙丙丁戊己庚辛壬癸') {
    const summary = { topic: 'general', depth: 'deep', slots: [], markerNames: [], dayMaster: { hanja },
      pillars: [{}, { hidden: [['갑', '비견']], tenGodStem: '편인' }, {}] };
    const settings = chapterSettings(summary);
    expect(new Set(Object.values(settings)).size).toBe(8);
    const fields = fieldPlan(summary);
    for (const [key, scene] of Object.entries(settings)) {
      expect(fields[key]).toContain(scene);
      expect(Object.values(fields).filter(x => x.includes(scene))).toHaveLength(1);
    }
    expect(chapterSettings({ ...summary, topic: 'love' })).toEqual({});
    const report = fieldPlan({ ...summary, tone: 'objective' });
    expect(report.personality).toContain('확인 가능한 행동');
    expect(report.love).not.toContain('대사');
    const roast = fieldPlan({ ...summary, tone: 'roast' });
    expect(roast.verdict).toBeUndefined();
    expect(roast.personality).toContain('상황극');
  }
});
test('ties the explanation to the calculated pattern and keeps the speakers and metric stable', () => {
  const chart = { topic: 'general', depth: 'deep', slots: [], markerNames: [] };
  for (const [pattern, cue] of [['월지 충으로 파격 검토', '월지 충 때문에'], ['투간 우선 후보 없음', '드러나지 않아'],
    ['본기가 드러나 성격 검토','같은 해석'], ['성립 유보','단서를 비교']]) {
    expect(fieldPlan({...chart, structure:{ pattern, relations:[] }}).foundation).toContain(cue);
  }
  expect(narrative({...chart, tone:'objective'}).ending).toContain('비교 방향 고정');
  expect(narrative({...chart, tone:'roast'}).ending).toContain('뒤처리한 친구');
});
test('conditions the deep chapter on both monthly signs without inventing a conflict', () => {
  const chart = { topic: 'general', depth: 'deep', slots: [], markerNames: [],
    pillars: [{}, { hidden: [['갑', '비견']], tenGodStem: '비견' }, {}] };
  expect(fieldPlan(chart).turningPoint).toMatch(/같은 단서.*조건 하나.*반례/);
  chart.pillars[1].tenGodStem = '식신';
  expect(fieldPlan(chart).turningPoint).toMatch(/월지 본기 비견.*월간 식신.*갈등이나 보완/);
  expect(fieldPlan({ ...chart, topic: 'career' }).turningPoint).toBeUndefined();
  expect(fieldPlan({ ...chart, depth: 'basic' }).turningPoint).toBeUndefined();
});
test('distinguishes the primary hidden stem from other hidden stems', () => {
  const summary = { timeKnown: false, pillars: [{ label: '월주', hidden: [['갑', '식신'], ['병', '편재']] }] };
  expect(sourceIssue('career', '월지 본기는 식신', summary)).toBeUndefined();
  expect(sourceIssue('career', '월지 편재', summary)).toBeUndefined();
  expect(sourceIssue('career', '월지 본기는 편재', summary)).toBeTruthy();
  expect(sourceIssue('career', '시지 본기는 식신', summary)).toBeTruthy();
});
test('flags copied work descriptions and deterministic career claims without blocking shared vocabulary', () => {
  const career = '배우의 움직임을 정합니다.';
  const check = (careerOther) => review({ career, careerOther }, { career: '', careerOther: '' }, {});
  expect(check(career).issues.careerOther).toBeTruthy();
  expect(check('이 일이 천직입니다.').issues.careerOther).toBeTruthy();
  expect(check('배우의 의상을 만듭니다.').issues).toEqual({});
});

test('requires two paired placements, not two planet and sign names in unrelated phrases', () => {
  const sky = { positions: ['태양 양자리 4하우스', '달 황소자리 8하우스'] };
  expect(matchingPositions('태양 양자리와 달은 황소자리', sky)).toBe(2);
  expect(matchingPositions('태양과 달을 살펴요. 양자리와 황소자리', sky)).toBe(0);
  expect(matchingPositions('태양 양자리, 태양 양자리', sky)).toBe(1);
});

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
test('deduplicates quoted advice across polite endings without losing negations or changed counts', () => {
  const phrase = '지난 일주일 동안 먼저 말을 건 횟수를 3번 기록해 보세요.';
  const sample = {
    overview: '“' + phrase + '” 다음 장면입니다.',
    balance: phrase.replace('세요', '십시오') + ' 상황은 달라집니다.',
    comparison: phrase.replace('3번', '2번'),
    guidance: phrase.replace('해 보세요', '하지 마세요'),
  };
  expect(review(sample, sample, {}).clean).toEqual({ ...sample, balance: '상황은 달라집니다.' });
  const repeated = { overview: phrase, balance: phrase + ' [낮음]' };
  expect(review(repeated, repeated, {}).issues.balance).toBeTruthy();
});
test('collapses equivalent advice but keeps changed conditions, polarity and duration', () => {
  const sample = {
    overview: '일주일 동안 아침 모임에서 서로 질문한 횟수를 기록해 보세요.',
    money: '7일간 아침 모임에서 서로 질문한 횟수를 적어 두세요. 비용이 다르면 정산은 별개입니다.',
    balance: '2일간 아침 모임에서 서로 질문한 횟수를 적어 두세요.',
    love: '7일간 저녁 모임에서 서로 질문한 횟수를 적어 두세요.',
    comparison: '7일간 아침 모임에서 서로 질문한 횟수를 적어 두지 마세요.',
  };
  expect(review(sample, sample, {}).clean).toEqual({ ...sample, money: '비용이 다르면 정산은 별개입니다.' });
});

test('uses three real life stages and excludes future and baseline duplicates', () => {
  const slots = ['성장기', '청년기', '기준 연도', '가까운 미래', '중년기', '후년기'].map((stage, i) =>
    ({ stage, god: i < 4 ? '정재' : '비견', label: String(1990 + 10 * i), links: [] }));
  const chart = { slots, depth: 'deep', topic: 'general', markerNames: [] };
  expect(new Set(slots.map((_, i) => fieldPlan(chart)['time' + i])).size).toBe(slots.length);
  expect(arcStages(chart)).toEqual([slots[0], slots[4], slots[5]]);
  expect(fieldPlan(chart).lifeArc).toContain('성장기 정재 → 중년기 비견 → 후년기 비견');
  expect(sourceIssue('lifeArc', '성장기에는 비견', chart)).toBeTruthy();
  expect(sourceIssue('lifeArc', '성장기에는 정재', chart)).toBeUndefined();
  expect(sourceIssue('lifeArc', '2011년부터', chart)).toBeTruthy();
  expect(arcStages({ ...chart, slots: slots.slice(0, 2) })).toEqual([]);
  expect(fieldPlan({ ...chart, topic: 'study' }).lifeArc).toBeUndefined();
});
test('removes restated conclusions locally but protects amounts, negative clauses and a new example', () => {
  const sample = {
    overview: '결정하기 전에 두 사람의 일정을 우선 확인하는 편이 좋습니다.',
    balance: '다시 말해, 결정을 내리기 전에 두 사람의 일정을 먼저 확인하는 게 좋습니다. 대관료가 달라지는지 살펴보세요.',
    money: '모임 장소를 빌리기 전에 한 사람당 1.5만 원의 비용을 확인해 보세요.',
    love: '모임 장소를 빌리기 전에 한 사람당 15만 원의 비용을 확인해 보세요.',
  };
  expect(review(sample, sample, {}).clean).toEqual({ ...sample, balance: '대관료가 달라지는지 살펴보세요.' });
  const check = repeatedPassages();
  const text = '약속을 잡을 때는 이동 시간이 30분 이상 걸리는지, 시간을 바꿀 수 있는지 확인하세요. 가능하면 늦기 전에 상대에게 먼저 알려 주는 게 좋습니다.';
  expect(check(text)).toBe(false);
  expect(check(text.replace('30분', '10분'))).toBe(false);
  expect(check(text.replace('있는지', '없는지'))).toBe(false);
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
      const brief = fields[i ? 'annual' + i : 'yearReading'];
      if (row.god !== row.branchGod) expect(brief).toContain(yearFocus(row).secondary);
      else expect(brief).not.toContain('↔');
    }
  }
  expect(seen.size).toBe(10);
});
