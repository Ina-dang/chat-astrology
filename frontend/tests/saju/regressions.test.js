// @vitest-environment node
import { expect, test } from 'vitest';
import { calculateSaju } from '../../api/_tools.js';
import { aspectScene, fieldPlan, formatOpening, prepareDisplay, providerFields, review } from '../../api/_readingPlan.js';
import { chartFacts } from '../../api/_readingFacts.js';
import { dialogueScene, distinctSentences, warmParagraphs } from '../../api/_readingVariety.js';

test('breaks warm prose at complete sentences without clipping text, labels or dialogue', () => {
  const line = '서로 역할을 결정하기 전에 시간이 얼마나 남았는지 먼저 확인하고 일정에 여유가 있으면 같이 정해 보세요. '.repeat(5) + '[낮음]';
  const parts = warmParagraphs(line).split('\n\n');
  expect(parts).toHaveLength(2);
  expect(parts.join(' ')).toBe(line);
  expect(warmParagraphs('“' + line + '”')).toBe('“' + line + '”');
  expect(warmParagraphs('짧은 한 줄이에요.')).toBe('짧은 한 줄이에요.');
});

test('retains confidence when repeated conclusions disappear and never folds a reversal', () => {
  const seen = new Set();
  const fact = '최종 결정을 담당할 사람과 수정 순서를 먼저 정하는 일';
  distinctSentences('핵심은 ' + fact + '이라는 점이에요.', seen);
  expect(distinctSentences('이번에는 여유가 있어요. 중요한 건 ' + fact + '이라는 점입니다. [낮음]', seen))
    .toBe('이번에는 여유가 있어요. [낮음]');
  expect(distinctSentences('반면 중요한 건 ' + fact + '이라는 점입니다.', seen)).toContain('반면');
});

const chart = calculateSaju({ calendarType: 'solar', birth: '1988-06-19', birthTime: '14:30', timeUnknown: false });
const summary = {
  ...chart,
  facts: chartFacts(chart),
  timeKnown: true,
  pillars: chart.pillars.map(p => ({ ...p, hidden: p.hiddenStems.map((s,i) => [s,p.tenGodBranches[i]]) })),
};
const check = (key, value) => review({ [key]: value }, { [key]: '' }, summary);

test('keeps only the usable conclusion and removes copied editing directions across chapters', () => {
  const body = '역할을 나눠 다시 보내십시오. [보통]';
  const result = check('verdict', '도입 복사는 먼저 멈추고, ' + body);
  expect(result.clean.verdict).toBe(body);
  expect(result.normalized).toBe(1);
  expect(result.chars).toBe(body.length);
  expect(check('love', '앞 문단을 다시 설명하면, ' + body).clean.love).toBe(body);
  expect(check('balance', '소품은 메모지 두 장이면 충분하다. ' + body).clean.balance).toBe(body);
  expect(check('strengths', '역할을 나눠 다시 보내십시오. · 약 180자 [보통]').clean.strengths).toBe(body);
  for (const leak of ['앞 문단 요약 금지.', '주차 시간이 128자 남았습니다.', '도입 복사 금지. [낮음]', '녹음이 128자쯤 끊겨요.'])
    expect(check('money',leak).clean.money).toBeUndefined();
  for (const normal of ['제도 도입을 미루면 비용이 늘어요.', '앞 문단을 고치는 편집자입니다.',
    '공연 소품은 직접 챙겼어요.', '문자 128자를 채웁니다.', '대답을 나누는 태도입니다.'])
    expect(check('career', normal).clean.career).toBe(normal);
});

test('checks the correction as well as the denied name and distinguishes the branch from its main stem', () => {
  for (const wrong of ['월지의 본기는 오화가 아니라 병화입니다.', '월지는 정화가 아닌 미토입니다.',
    '월지는 오화이고 그 본기는 병화입니다.', '월지의 본기는 오화가 아닌 병화입니다.'])
    expect(check('foundation', wrong).clean.foundation, wrong).toBeUndefined();
  for (const right of ['월지의 본기는 오화가 아니라 정화입니다.', '월지는 정화가 아닌 오화입니다.',
    '월지는 오화이고 그 본기는 정화입니다.', '월지는 오화이고 그 본기는 식신입니다.'])
    expect(check('foundation', right).clean.foundation, right).toBe(right);
});

test.each([
  ['월지의 본기는 식신입니다.', true],
  ['월지의 본기는 편재입니다.', false],
  ['편재가 월지의 본기입니다.', false],
  ['월지의 본기는 편재가 아닙니다.', true],
  ['월지의 본기는 식신이 아닙니다.', false],
  ['월지의 중심 기운은 편재입니다.', false],
  ['월지의 본기는 식신이 아니라 편재입니다.', false],
  ['월지의 본기는 정재가 아니라 편재입니다.', false],
  ['월지의 중심 글자는 편재가 아닌 식신입니다.', true],
  ['월지 지장간의 편재도 봅니다.', true],
  ['월지 지장간의 정재도 봅니다.', false],
  ['월간의 십성은 정재입니다.', true],
  ['편재를 월간의 십성으로 해석합니다.', false],
  ['정재가 월간의 십성이 아닙니다.', false],
  ['편재가 월지의 본기가 아닙니다.', true],
  ['식신이 월지 본기가 아니라는 말은 틀립니다.', true],
  ['편재가 월지 본기가 아니라는 말은 틀립니다.', false],
  ['태어난 달의 중심 기운은 편재입니다.', false],
  ['월간 정재와 월지 본기 식신이 다릅니다.', true],
  ['월지 본기 식신이 월간 정재와 다릅니다.', true],
  ['시지의 본기는 편재입니다.', true],
  ['시지의 본기는 비견입니다.', false],
])('compares positioned ten gods including corrections and inversions — %s', (text, valid) => {
  const result = check('overview',text);
  expect(!result.issues.overview).toBe(valid);
});

test('rejects a god assigned to an unknown hour in either order', () => {
  const s = {...summary, timeKnown:false, pillars:summary.pillars.slice(0,3)};
  for (const overview of ['시지의 중심 글자는 편재입니다.', '편재가 시간의 십성입니다.'])
    expect(review({overview},{overview:''},s).issues.overview).toBeTruthy();
});

test('names repeated stem positions only when both the count and the named place agree', () => {
  const s = {...summary, pillars:summary.pillars.map((p,i) => ({...p, tenGodStem: i < 2 ? '정인' : '비견'}))};
  const run = text => review({overview:text}, {overview:''}, s);
  expect(run('월간 정인 두 개와 월지의 단서를 같이 봅니다. [보통]').clean.overview).toContain('년간·월간의 정인과');
  for (const text of ['월간 정인 세 개', '시간 정인 두 개']) expect(run(text).issues.overview).toBeTruthy();
});

test('turns a calculated sky label into motivations, preserving direction and relation without leaking dates', () => {
  expect(aspectScene('2027-03-19 · 토성 → 상승점 사각')).toBe('책임과 한계 → 첫인상 · 마찰');
  expect(aspectScene('상승점·태양 대립')).toBe('첫인상 → 자기 목표 · 양쪽의 줄다리기');
  expect(aspectScene('북교점 → 북교점 합')).toContain('예전과 지금');
  expect(() => aspectScene('태양·달 미등록')).toThrow('UNKNOWN_ASPECT');
});

test('keeps editorial dialogue out of model output, repairs and measured prose', () => {
  const s = {...summary,tone:'roast', topic:'general', years:[], slots:[], markerNames:[], depth:'deep'};
  const fields = {personality:'장면'};
  const wire = providerFields(fields, s, {personality:'누락'});
  expect(wire.repair).toEqual({personality:'누락'});
  const prose = '결정권을 나눴는지 확인해 봐. [낮음]';
  const checked = review(wire.restore({personality:prose}), fields, s);
  expect(checked.chars).toBe(prose.length);
  const data = { ...checked.clean };
  formatOpening(data,s);
  expect(data.personality.split('\n\n')).toEqual([dialogueScene(s).lines.map(line => '“' + line + '”').join('\n'),prose]);
  expect(checked.clean.personality).toBe(prose);
  const repeated = {personality:dialogueScene(s).lines[1] + ' 네는 선택을 맡겼지만 상대가 다시 고칠 부분이 더 많아졌어. [낮음]'};
  formatOpening(repeated,s);
  expect(repeated.personality.split('\n\n')[1]).toBe('너는 선택을 맡겼지만 상대가 다시 고칠 부분이 더 많아졌어. [낮음]');
  for (const extra of [{context:{work:'private'}},{tone:'warm'},{topic:'career'},{depth:'basic'}]) {
    const other = {personality:prose};
    formatOpening(other,{...s,...extra});
    expect(other.personality).toBe(prose);
  }
});

test('uses the month god for the conflict and the chart for variations, independent of personal context', () => {
  const setups = new Set();
  for (const god of '비견 겁재 식신 상관 정재 편재 정관 편관 정인 편인'.split(' ')) {
    for (const hanja of ['甲子','乙丑','丙寅','丁卯','戊辰','己巳']) {
      const s = {tone:'roast', pillars:[{}, {hidden:[['기',god]]},{hanja}]};
      const scene = dialogueScene(s);
      expect(dialogueScene({...s, context:{work:'private'}})).toEqual(scene);
      expect(new Set(scene.lines).size).toBe(4);
      expect(scene.lines.join(' ')).toContain(scene.anchor);
      const plan = fieldPlan({...s, topic:'general',depth:'deep',slots:[],years:[],markerNames:[]});
      for (const cue of [god,scene.anchor,scene.motive,scene.action,scene.consequence])
        expect(plan.personality).toContain(cue);
      expect(plan.verdict).toBeUndefined();
      expect(scene.verdict).toContain(scene.anchor);
      expect(scene.lines).not.toContain(scene.verdict);
      expect(scene.verdict).not.toMatch(/도입|물건으로/);
      expect(scene.lines.every(line => /[.?!]$/.test(line))).toBe(true);
      setups.add(scene.lines[0]);
    }
  }
  expect(setups.size).toBe(20);
});

test('keeps the spoken closing line without stage directions or dangling month labels', () => {
  const closing = (tone, verdict) => {
    const data = {verdict};
    formatOpening(data,{tone,topic:'general',depth:'deep',pillars:[{},{hidden:[['기','비견']]}]});
    return data.verdict;
  };
  expect(closing('roast','도입 물건은 많아. 친구가 한 줄로 말하길, “왜 내가 다 해?” [낮음]')).toBe('“왜 내가 다 해?” [낮음]');
  expect(closing('roast','“누가 해?” 하고 친구가 한마디 던진다. [보통]')).toBe('“누가 해?” [보통]');
  expect(closing('warm','“같이 할까?” 비견. [보통]')).toBe('“같이 할까?” [보통]');
  expect(closing('warm','“같이 할까?” 오늘. [보통]')).toContain('오늘.');
  expect(closing('direct','도입에서는 결정을 늦추세요. [낮음]')).toBe('결정을 늦추세요. [낮음]');
});

test('keeps roast openings free of stage directions and character budgets used as time', () => {
  const s = {...summary, topic:'general', depth:'deep', tone:'roast', years:[], slots:[], markerNames:[]};
  const fields = fieldPlan(s);
  expect(fields.overview).not.toMatch(/소품|목격한 장면/);
  const run = overview => review({overview},{overview:fields.overview},s);
  for (const leak of ['주차 시간 128자 남았다고 했지.', '친구가 네 말과 다른 행동을 목격하는 장면이다.',
    '여기서 소품은 녹음 파일 하나다.'])
    expect(run(leak).issues.overview).toBeTruthy();
  expect(run('네가 또 늦었어. 소품은 메모지 두 장이면 충분하다.').clean.overview).toBe('네가 또 늦었어.');
  for (const line of ['주차 시간이 다 됐는데 문자 128자를 더 썼어.', '공연 소품은 네가 다 챙겼잖아.'])
    expect(run(line).issues).toEqual({});
});

test('separates the objective observation from causal prose and rejects internal instructions', () => {
  const s = {...summary, topic:'general', depth:'deep', tone:'objective', years:[], slots:[], markerNames:[]};
  const fields = fieldPlan(s);
  expect(fields.overview).not.toMatch(/화면|결론은/);
  expect(fields.overview).toContain('도구 변경');
  expect(fields.overview).not.toContain('연습 간격이 길어지면');
  const run = overview => review({overview},{overview:fields.overview},s);
  for (const leak of ['결론은 화면 기준으로 보아야 합니다.', '결론은 늘 화면처럼 바깥 결과에서 확인됩니다.',
    '화면에 보이는 결과를 먼저 확인하고 원인을 찾습니다.','결론은 멀리 있지 않고, 바로 앞의 화면에서 보입니다.'])
    expect(run(leak).issues.overview).toBeTruthy();
  expect(run('연습 영상을 큰 화면에서 보면 손의 위치가 보입니다.').issues).toEqual({});
  const cause = '중간 점검을 생략했을 수도 있습니다. [낮음]';
  const checked = run('연습 간격이 길어질수록 손동작의 순서가 흐트러질 가능성이 커집니다. ' + cause);
  expect(checked.clean.overview).toBe(cause);
  expect(checked.chars).toBe(cause.length);
  const other = '연습 간격이 길어지면 쉬는 시간이 늘 수 있습니다. ' + cause;
  expect(run(other).clean.overview).toBe(other);
});

test('preserves the reason, confidence, and opposite outcomes after folding a repeated hypothesis', () => {
  const s = { topic:'general', depth:'deep', tone:'objective', pillars:[{}, {hidden:[['갑','식신']]}] };
  const data = {overview:'[낮음] 연습 간격이 길어지면 순서를 놓치는 빈도가 늘어날 수 있습니다. 반복이 줄기 때문입니다.'};
  formatOpening(data, s);
  expect(data.overview).toBe('[낮음] 연습 간격이 길어지면 손동작의 순서가 어긋나는 횟수가 늘 수 있습니다. 반복이 줄기 때문입니다.');
  const counter = {overview:'반대로 연습 간격이 길어지면 집중하는 시간이 늘 수 있습니다. 휴식 덕분입니다.'};
  formatOpening(counter, s);
  expect(counter.overview).toContain('반대로 연습 간격');
  const reason = {overview:'공동 작업에서 역할이 겹칠 때 자기 초안으로 되돌아가는 빈도가 늘 수 있다는 가설은, 수정 방향이 흔들리기 때문입니다. [보통]'};
  formatOpening(reason, {...s, pillars:[{}, {hidden:[['기','비견']]}]});
  expect(reason.overview).toBe('공동 편집에서 역할이 겹치면 자기 초안으로 되돌리는 횟수가 늘 수 있습니다. 그 이유는 수정 방향이 흔들리기 때문입니다. [보통]');
  const lines = {personality:'차이가 생긴 이유를 보자.', overview:'녹음 파일이 137자쯤 끊겼어.'};
  formatOpening(lines, {...s,tone:'roast'});
  expect(lines.personality.split('\n\n')[1]).toBe('차이가 생긴 이유를 보자.');
  expect(lines.overview).toBe('녹음 파일이 중간에 끊겼어.');
});

test('uses root depth and keeps a second interpretation from surviving a rejected premise', () => {
  const s = {...summary, depth:'deep', topic:'general', slots:[], years:[], markerNames:[]};
  const inner = { ...s, structure:{ ...s.structure, roots:['년주'] },
    pillars:s.pillars.map(p=>({...p,hiddenElements:['금',s.dayMaster.element]})) };
  expect(fieldPlan(inner).foundation).toContain('안쪽에만');
  inner.pillars[0].hiddenElements[0] = s.dayMaster.element;
  expect(fieldPlan(inner).foundation).toContain('본기에 뿌리');
  expect(fieldPlan({...s, depth:'basic'})).not.toHaveProperty('foundationCase');
  expect(fieldPlan({...s, topic:'love'})).not.toHaveProperty('foundationCase');
  const checked = {clean:{foundationCase:'반례입니다.'}, issues:{}, chars:6};
  const result = prepareDisplay(checked,s);
  expect(result.clean).not.toHaveProperty('foundationCase');
  expect(checked.chars).toBe(0);
  expect(check('foundationCase','합화가 성립합니다.').issues.foundationCase).toBeTruthy();
});

test('blocks invented markers, inverted negations and unsupported cycles outside the annual chapter', () => {
  const s = { ...summary, markerNames: ['도화살'], years: [{ label: '2027', gan: '丁未', cycle: '壬戌 대운' }] };
  const values = { personality:'월지의 본기는 정화가 아닙니다.', money:'정미 대운입니다.', career:'천을귀인이 보인다.',
    love:'임술 세운입니다.', overview:'2027년 정미 세운과 임술 대운의 차이' };
  expect(review(values, values, s).clean).toEqual({ overview:values.overview });
});

test('distinguishes branch, hidden stem and god across chapters, particle variants and inverted claims', () => {
  for (const key of ['foundation', 'turningPoint', 'personality', 'career', 'love', 'verdict']) {
    for (const value of ['월지의 본기는 오화입니다.', '월지의 본기는 오화로 봅니다.', '월지의 본기는 병화입니다.',
      '오화를 월지의 본기로 해석합니다.', '월지 본기 午火', '월지의 중심 글자는 오화입니다.',
      '태어난 달의 중심 기운은 오화입니다.', '일간은 기토입니다.', '월지의 본기는 편재입니다.',
      '일주가 갑자입니다.', '강약은 신강 후보입니다.', '월지는 미토입니다.']) {
      const result = check(key, value);
      expect(result.issues[key], value).toBeTruthy();
      expect(result.clean[key]).toBeUndefined();
    }
    for (const value of ['월지의 본기는 오화가 아닙니다.', '월지는 오화이고 그 본기는 정화입니다.',
      '월지 본기 정화', '월지의 본기는 식신입니다.', '월지의 본기가 오화는 아닙니다.']) {
      expect(check(key, value).issues, value).toEqual({});
    }
  }
});

test('keeps interpretation after leaked notation instructions and rejects unresolved internal references', () => {
  const body = '처음 낯선 도구를 써 봅니다. ';
  const end = '실제로는 시간을 들여 익힙니다. [보통]';
  for (const echo of ['명칭은 을·오·오의 글자 기준으로만 참조하면 됩니다. ', '이름으로는 병화는·자수는·계수를 참조하되, '])
    expect(check('foundation', body + echo + end).clean.foundation).toBe(body + end);
  expect(check('practiceAfter', 'practice에 이어 판단합니다.').issues.practiceAfter).toBeTruthy();
  expect(check('overview', '이름으로는 판단하기 어렵습니다.').clean.overview).toBeTruthy();
});

test('normalizes technical prose everywhere without rewriting user input', () => {
  for (const key of ['personality', 'career', 'overview', 'money', 'turningPoint', 'structureReading']) {
    expect(check(key, '己土는 버티는 힘으로 봅니다.').clean[key]).toContain('기토는');
    expect(check(key, '比肩과 食神').clean[key]).toBe('비견과 식신');
    expect(check(key, '모르는 文字').issues[key]).toBeTruthy();
  }
  const input = { personal: '[입력한 상황] 己土' };
  expect(review(input, input, { ...summary, context: { question: '己土' } }).clean).toEqual(input);
  expect(check('personality', '{{월지}}는 {{월지본기}}와 연결됩니다.').clean.personality)
    .toBe('오화는 정화와 연결됩니다.');
  expect(check('personality', '{{아무말}}').issues.personality).toBeTruthy();
});
