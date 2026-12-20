// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import handler from '../../api/saju/interpretation.js';
import { calculateSaju } from '../../api/_tools.js';
import { annualBasis, aspectScene } from '../../api/_readingPlan.js';
import { skyFacts } from '../../api/_readingEvidence.js';
import { careerScenes } from '../../api/_careerScenes.js';

const validInput = {
  calendarType: 'solar',
  birth: '1986-05-29',
  birthTime: '10:00',
  timeUnknown: false,
  leapMonth: false,
};

function providerOutput(interpretation) {
  return JSON.stringify({
    ...interpretation,
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['time' + i, '과정 점검 ' + i])),
  });
}
function sampleFields(options) {
  const schema = JSON.parse(options.body).text.format.schema;
  const lines = JSON.parse(options.body).instructions.split('\n');
  const anchors = key => [...lines.find(line => line.startsWith(key + ' → ')).matchAll(/「([^」]+)」/g)]
    .map(([, label]) => label).join(' ');
  const markers = JSON.parse(options.body).instructions.match(/빠짐없이 쓴다 · (.+?)(?: · 약)? \d+자/m)?.[1] ?? '';
  return Object.fromEntries(
    schema.required.map((k) => [
      k,
      ({ practice: '혼자 해 보는 날', practiceAfter: '시범을 본 다음 날',
        reconcile: '양보하는 장면', reconcileAfter: '다시 만나 합의하는 장면' }[k] ?? k) +
        (k === 'cross' ? ' ' + anchors(k) : '') +
        (k === 'personal' ? '[입력한 상황]' : '') +
        (k === 'structureReading' ? markers.replaceAll('·', ' ') + (lines.some(line => line.startsWith('structureReading → ') && line.includes('삼형')) ? ' 삼형 ' : ' ') : ' ') +
        '검토할 수 있는 사례입니다. '.repeat(k.startsWith('time') ? 6 : 20),
    ]),
  );
}
function responseFor(value) {
  return Response.json({
    status: 'completed',
    model: 'test',
    usage: { input_tokens: 30, output_tokens: 10 },
    output: [{ content: [{ type: 'output_text', text: JSON.stringify(value) }] }],
  });
}
async function request(body = validInput) {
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
  await handler({ method: 'POST', body }, response);
  return response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
  globalThis.__wolDamSajuRateLimits?.clear();
  globalThis.__wolDamSajuInterpretationCache?.clear();
});

// Only invented cases. Keep the provider mocked even when a local API key is present.
const seoul = { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' };
// Synthetic fixtures only. Never send a live request from the build.
const assessment = [
  ['warm','1964-02-29','',false], ['objective','1988-06-19','14:30',false,{solarTime:true}],
  ['roast','2001-11-15','09:05',true,{calendarType:'lunar',place:{lat:35.1796,lon:129.0756,zone:'Asia/Seoul'}}],
  ['direct','1986-05-29','10:00',false], ['roast','1994-06-03','14:15',true,{place:{lat:40.7128,lon:-74.006,zone:'America/New_York'}}],
  ['warm','1974-09-19','12:00',true,{window:{before:5,after:5}}],
  ['objective','1984-12-23','10:00',true,{place:{lat:-33.87,lon:151.21,zone:'Australia/Sydney'}}],
  ['direct','2000-02-29','23:35',true,{dayStart:23}], ['roast','1955-11-20','12:20',false],
  ['warm','2006-08-25','08:15',true,{node:'mean'}], ['objective','1990-04-08','',false],
  ['direct','1972-09-14','',false], ['roast','1998-01-26','17:35',false,{calendarType:'lunar'}],
  ['warm','1980-01-01','00:01',false], ['objective','1996-10-21','09:00',true,{solarTime:true}],
  ['direct','1995-08-08','15:19',true,{calendarType:'lunar'}],
  ...[
    ['1997-02-11','08:10',true,{gender:'male'}], ['1977-10-02','19:25',false,{gender:'female'}],
    ['2004-04-28','03:05',true,{gender:'male'}], ['1997-02-12','',false,{gender:'female'}],
  ].flatMap(row => ['direct','warm','objective','roast'].map(tone => [tone,...row])),
].map(([tone,birth,birthTime,includeStars,options],i)=>({
  ...validInput, depth:'deep', year:2027, topic:'general', place:seoul, solarTime:false,
  gender:i < 3 || i%2 === 0 ? 'male' : 'female', tone,birth,birthTime,includeStars,timeUnknown:!birthTime,...options,
}));
test.each(assessment)('limits prompt size and protects chapter coverage for $tone $birth', async input => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_,opts)=>responseFor(sampleFields(opts)));
  vi.stubGlobal('fetch',mock);
  const res = await request(input);
  expect(res.body.code).toBe('OK');
  expect(mock).toHaveBeenCalledTimes(1);
  const payload = JSON.parse(mock.mock.calls[0][1].body);
  const {instructions, input:facts} = payload;
  // Text length catches regressions offline. The online target uses billed tokens.
  expect(instructions.length + facts.length).toBeLessThan(4800);
  expect(instructions.match(/limitation 외/g)).toHaveLength(1);
  expect(instructions).not.toMatch(/도입 복사|도입 회수|앞 문단 요약/);
  expect(facts).not.toMatch(/"context"|"personal"|"birth"|"place"|"question"/);
  expect(facts).not.toContain(input.birth);
  expect(payload.text.format.schema.required).toEqual(expect.arrayContaining([
    'foundation','foundationCase','turningPoint','structureReading','balanceReading','career','careerOther','money','love',
  ]));
  if (input.tone === 'roast') {
    for (const cue of ['친구 반말','상황극 뒤 해석만','동료의 매운 한마디','더 만든 작업','실제 잃은 걸','네 문자','인격·외모','상대가 치른 값'])
      expect(instructions).toContain(cue);
  } else expect(instructions).not.toMatch(/ROAST|동료의 매운 한마디|네 문자/);
  expect(res.body.data.quality).toMatchObject({firstComplete:true,annual:{written:5}});
});

const cases = [
  ...Array.from({ length: 20 }, (_, i) => ({
    birth: '1996-05-' + String(i + 1).padStart(2, '0'),
    birthTime: i < 10 ? '01:20' : '21:30',
    gender: i < 10 ? 'male' : 'female',
    tone: ['warm', 'direct', 'objective', 'roast'][i % 4],
  })),
  { birth: '1988-06-19', birthTime: '14:30', gender: 'male', place: seoul },
  { birth: '1964-02-29', birthTime: '', timeUnknown: true, gender: 'female' },
  { birth: '2001-11-15', birthTime: '09:05', calendarType: 'lunar', gender: 'male', includeStars: true,
    place: { lat: 35.1796, lon: 129.0756, zone: 'Asia/Seoul' } },
  { birth: '2023-02-03', calendarType: 'lunar', leapMonth: true },
  { birth: '2000-02-29', gender: 'female', birthTime: '23:35', dayStart: 23 },
  { birth: '1980-01-01', birthTime: '00:01', solarTime: false },
  { birth: '1955-11-20', birthTime: '12:20', gender: 'female' },
  { birth: '2015-09-20', birthTime: '13:30', gender: 'male' },
  { birth: '1994-06-03', place: { lat: 40.7128, lon: -74.006, zone: 'America/New_York' }, includeStars: true },
  { birth: '1984-12-23', place: { lat: -33.87, lon: 151.21, zone: 'Australia/Sydney' }, includeStars: true },
  { birth: '2006-08-25', birthTime: '08:15', gender: 'female', place: seoul, node: 'mean', includeStars: true },
  { birth: '1974-09-19', birthTime: '12:00', gender: 'male', place: seoul, window: { before: 5, after: 5 }, includeStars: true },
];
test.each(cases)('checks the no-context provider contract for $birth, $birthTime', async (fixture) => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
  vi.stubGlobal('fetch', mock);
  const { includeStars = false, ...birth } = { ...validInput, ...fixture };
  const chart = calculateSaju(birth);
  const response = await request({ ...birth, includeStars, depth: 'deep' });
  if (chart.uncertain) {
    expect(response.body.code).toBe('TIME_REQUIRED');
    expect(mock).not.toHaveBeenCalled();
    return;
  }
  expect(response.statusCode).toBe(200);
  expect(mock).toHaveBeenCalledTimes(1);
  const sent = JSON.parse(mock.mock.calls[0][1].body);
  const prompt = JSON.parse(sent.input);
  expect(sent.input).not.toContain(birth.birth);
  if (birth.birthTime) expect(sent.input).not.toContain(birth.birthTime);
  expect(sent.input).not.toMatch(/"context"|"consent"|"birth"|"gender"|"place"|"lat"|"lon"|"zone"/);
  expect(sent.text.format.schema.required).not.toContain('personal');
  expect(prompt.tone).toBe(fixture.tone ?? 'direct');
  expect(Boolean(prompt.sky)).toBe(includeStars);
  if (birth.window) expect(sent.instructions).not.toMatch(/\nsky(?:Turn|Angle)/);
  expect(prompt.pillars.map((p) => p.hanja)).toEqual(chart.pillars.map((p) => p.hanja));
  expect(prompt.years).toEqual(chart.fortune.years.map(y =>
    [y.label, y.age, y.god, y.branchGod, y.cycle?.split(' ')[0] || null]));
  const sizes = [...sent.instructions.matchAll(/ (\d+)자$/gm)].map(m => Number(m[1]));
  expect(sizes).toHaveLength(sent.text.format.schema.required.length);
  expect(sizes.reduce((a, b) => a + b)).toBeLessThanOrEqual(6000);
  expect(sent.instructions).toContain('용어는 첫 등장에만 쉬운 말로');
  expect(prompt.structure.relations).toEqual(chart.structure.relations.map(link => link.replace(/ \p{Script=Han}{2} /u,' ')));
  if (prompt.tone === 'warm') expect(sent.instructions).toContain('문단당 세 문장 이내');
  if (prompt.tone === 'warm' && includeStars) {
    expect(sent.instructions).toContain('연도별 본문은 한글로 행동부터 시작');
    expect(sent.instructions).toContain('종합 4000~6000자');
  }
  if (prompt.tone === 'direct' && includeStars) expect(sent.instructions).toContain('뒤늦게 드러난 이득');
  if (prompt.tone === 'roast') {
    expect(sent.instructions).toContain('모든 항목 마지막에 [보통] 또는 [낮음]');
    expect(sent.instructions).toMatch(/^personality → .*대사·상황 요약 금지/m);
    expect(sent.instructions).toMatch(/^turningPoint → .*전후 두 문단.*어느 단서가 왜 선택을 바꿨는지/m);
    expect(sent.instructions.includes('총평 생략')).toBe(!includeStars);
    expect(sizes.reduce((a,b) => a+b)).toBeLessThan(5300);
  }
  expect(sizes.filter(n => n <= 40)).toEqual([]);
  expect(sent.instructions).toContain(chart.dayMaster.name + chart.dayMaster.element + ' 일간 · 월지 본기 ' +
    chart.pillars[1].tenGodBranches[0]);
  const formation = chart.structure.formations[0];
  if (formation?.includes('충 동반')) expect(sent.instructions).toContain('충 동반에 연결');
  if (!formation) expect(sent.instructions).not.toContain('합이 있어도');
  if (birth.timeUnknown) {
    expect(prompt.pillars).toHaveLength(3);
    expect(sent.instructions.match(/시주·대운 추정/g)).toHaveLength(1);
    expect(sent.instructions).toContain('월간 ' + chart.pillars[1].tenGodStem +
      ' · 일지 본기 ' + chart.pillars[2].tenGodBranches[0]);
    expect(prompt.years.every((y) => y[4] === null)).toBe(true);
  }
  const result = response.body.data;
  expect(result.quality.sources).toEqual({ personal: false, stars: includeStars });
  expect(result.turningPoint).toBeTruthy();
  expect(result.foundation).toBeTruthy();
  expect(result.foundation).toContain('foundationCase');
  expect(result.foundationCase).toBeUndefined();
  expect(result.lifeArc).toBeTruthy();
  expect(result.evidence.lifeArc).toHaveLength(4);
  expect(prompt.structure.synthesis.primary).toBe(chart.structure.synthesis.primary);
  expect(prompt.structure.synthesis.items).toBeUndefined();
  expect(prompt.structure.synthesis.explanation).toBeUndefined();
  expect(sent.instructions.split('같은 직무에서 몰입할 환경')).toHaveLength(2);
  if (prompt.sky) {
    const sky = skyFacts(birth);
    expect(Object.keys(prompt.sky).sort()).toEqual(['changed', 'range']);
    expect(sent.instructions).not.toMatch(/\d{4}-\d\d-/);
    for (const position of sky.positions.slice(0, 2)) expect(sent.instructions).toContain(position);
    if (sky.angles.length) expect(sent.instructions).toContain('skyAngle → ' + aspectScene(sky.angles[0]));
    sky.turns.slice(0, 2).forEach((turn, i) => {
      expect(sent.instructions).toContain('skyTurn' + i + ' → ' + aspectScene(turn));
      expect(sent.instructions).not.toContain(turn.split(' · ').at(-1));
    });
  }
  expect(result.evidence.foundation).toEqual([...chart.structure.foundation, ...chart.structure.formations]);
  expect(result.evidence.foundation.join(' ')).toContain('투간');
  expect(prompt.structure.seasonSupport).toBe(chart.structure.seasonSupport);
  expect(prompt.structure.roots).toEqual(chart.structure.roots);
  expect(prompt.structure.indicators).toBeUndefined();
  expect(result.quality.firstComplete).toBe(true);
  expect(Boolean(result.unknownTime)).toBe(Boolean(birth.timeUnknown));
  if (birth.timeUnknown) expect(result.evidence.unknownTime.join(' ')).toContain('세 기둥');
  expect(prompt.structure.formations).toEqual(chart.structure.formations.slice(0, 1));
  expect(prompt.structure.foundation).toBeUndefined();
  expect(result.evidence.turningPoint[0]).toContain(prompt.pillars[1].hidden[0][1]);
  expect(result.evidence.turningPoint[1]).toContain(prompt.pillars[1].tenGodStem);
  expect(sent.instructions.match(/해마다 다른 선택/g)).toHaveLength(1);
  expect(JSON.stringify(sent).length).toBeLessThan(15000);
  expect(result.quality.complete).toBe(true);
  expect(result.quality.annual).toEqual({ total: 5, written: 5, missing: [] });
  expect(result.quality.defaulted).toBeGreaterThan(0);
  expect(result.overview).toMatch(/^\[낮음\]/);
  expect(result.personal).toBeUndefined();
  expect(result.evidence.personal).toBeUndefined();
  expect(result.career).toMatch(/첫 번째 길 · [\s\S]+두 번째 길 · [\s\S]+직접 비교해 보기/);
  for (const path of careerScenes(prompt)) {
    expect(result.career).toContain(' · ' + path.title + '\n');
    expect(result.career).toContain(path.trial);
  }
  expect(sent.text.format.schema.required).not.toContain('careerTitle');
  expect(sent.text.format.schema.required).not.toContain('careerTrial');
  expect(prompt.structure.symbols).toBeUndefined();
  expect(prompt.markerNames).toBeUndefined();
  expect(sent.instructions).not.toMatch(/sky\.positions|markerNames|links 한 가지/);
  for (const path of careerScenes(prompt)) {
    expect(JSON.stringify(sent)).not.toContain(path.trial);
    expect(result.careerOptions).toContainEqual({ title:path.title, basis:path.basis, god:path.god, fit:path.fit, cost:path.cost });
    expect(result.moreCareers).toHaveLength(5);
    for (const title of result.moreCareers) expect(JSON.stringify(sent)).not.toContain(title);
    for (const option of path.alternatives) {
      expect(JSON.stringify(sent)).not.toContain(option.trial);
      expect(JSON.stringify(sent)).not.toContain(option.title);
    }
  }
  for (const key of sent.text.format.schema.required) {
    expect(sent.text.format.schema.properties[key]).toEqual({ type: 'string' });
    expect(sent.instructions.split('\n' + key + ' → ')).toHaveLength(2);
  }
  expect(result.careerOther).toBeUndefined();
  expect(result.careerTrial).toBeUndefined();
  const sections = result.yearReading.split('\n\n');
  expect(sections).toHaveLength(5);
  chart.fortune.years.forEach((row, i) => expect(sections[i]).toContain(annualBasis(row)));
  const lifetime = result.timing.split('\n\n');
  for (const [i, slot] of prompt.slots.entries()) {
    const linked = prompt.years.some((year) => year[0] === slot[0]);
    expect(sent.text.format.schema.required.includes('time' + i)).toBe(!linked);
    expect(lifetime[i].includes('5년 흐름에서 보기')).toBe(linked);
    if (linked) expect(slot).toHaveLength(1);
    else expect(slot).toEqual([expect.any(String), expect.any(String), expect.any(Number), expect.any(String)]);
    expect(lifetime[i]).not.toContain('확인이 필요');
  }
  for (const item of chart.structure.synthesis.items)
    expect(result.balanceReading).toContain(item.element + ' ' + item.role);
});

test.each(['summary', 'basic', 'focus', 'deep'])('sends only applicable rules once at %s depth', async depth => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
  vi.stubGlobal('fetch', mock);
  const personalized = depth === 'deep';
  await request({ ...validInput, depth, topic: depth === 'focus' ? 'career' : 'general',
    ...(personalized && { context: { question: '가상 질문' }, consent: true }) });
  const { instructions, input, text } = JSON.parse(mock.mock.calls[0][1].body);
  const fields = text.format.schema.required;
  expect(instructions.match(/limitation 외/g)).toHaveLength(1);
  expect(instructions.match(/직설적 존댓말/g)).toHaveLength(1);
  expect(instructions.match(/의료/g)).toHaveLength(1);
  expect(instructions).not.toMatch(/가상 질문|출력 예시 형식|skyAngle/);
  expect(instructions.includes('structureReading에서만')).toBe(fields.includes('structureReading'));
  expect(instructions.includes('직업 장')).toBe(fields.includes('career'));
  expect(instructions.includes('해마다 다른 선택')).toBe(fields.some(k => k.startsWith('year_')));
  expect(instructions.includes('내부 명령')).toBe(personalized);
  if (personalized) expect(instructions).not.toContain('실천은 guidance');
  const facts = JSON.parse(input);
  for (const slot of facts.slots) {
    if (slot.stage && facts.years.some(y => y.label === slot.label)) {
      expect(Object.keys(slot).sort()).toEqual(['label', 'stage']);
    }
  }
});

test('attaches new feedback tickets to cache hits without including private context or hitting AI again', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  vi.stubEnv('BLOB_READ_WRITE_TOKEN','test-store');
  try {
    const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
    vi.stubGlobal('fetch',mock);
    const input = { ...validInput, tone:'warm' };
    const first = (await request(input)).body;
    const next = (await request(input)).body;
    expect(next.usage.cached).toBe(true);
    expect(first.data.feedbackTicket).toBeTruthy();
    expect(next.data.feedbackTicket).toBeTruthy();
    expect(first.data.feedbackTicket).not.toBe(next.data.feedbackTicket);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][1].body).not.toMatch(/feedbackTicket|test-store/);
  } finally {
    vi.unstubAllEnvs();
  }
});

test('keeps optional context out of both cache and instructions and rejects invalid requests', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const context = { question: '나의 질문' };
  expect((await request({ ...validInput, context })).statusCode).toBe(400);
  expect((await request({ ...validInput, depth: 'invalid' })).statusCode).toBe(400);
  const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
  vi.stubGlobal('fetch', mock);
  for (let i = 0; i < 2; i++)
    expect(
      (await request({ ...validInput, depth: 'deep', tone: 'warm', context, consent: true })).statusCode,
    ).toBe(200);
  expect(mock).toHaveBeenCalledTimes(2);
  const body = JSON.parse(mock.mock.calls[0][1].body);
  expect(body.instructions).not.toContain(context.question);
  expect(JSON.parse(body.input).context).toEqual(context);
  expect(body.max_output_tokens).toBeGreaterThan(3600);
});
test('only sends server-derived sky data after opt-in and traces personalized sources without raw text', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
  vi.stubGlobal('fetch', mock);
  const place = { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' };
  const input = { ...validInput, place };
  expect((await request({ ...validInput, includeStars: true })).statusCode).toBe(400);
  expect((await request({ ...input, includeStars: 'true' })).statusCode).toBe(400);
  expect((await request({ ...input, sky: { points: [] } })).statusCode).toBe(400);
  await request(input);
  expect(JSON.parse(JSON.parse(mock.mock.calls[0][1].body).input).sky).toBeUndefined();
  const context = { question: '기록되지 않을 질문' };
  const response = await request({
    ...input,
    context,
    consent: true,
    includeStars: true,
    window: { before: 15, after: 15 },
  });
  const sent = JSON.parse(mock.mock.calls[1][1].body).input;
  expect(sent).not.toMatch(/126\.978|37\.5665|Asia\/Seoul|1986-05-29|10:00/);
  expect(JSON.parse(sent).sky.range).toBe(true);
  const sky = skyFacts({ ...input, window: { before: 15, after: 15 } });
  expect(sky.positions.length).toBeGreaterThan(0);
  expect(sky.turns).toEqual([]);
  expect(response.body.data.cross).toContain(sky.positions[0]);
  expect(response.body.data.evidence.cross).toContain(sky.positions[0]);
  expect(JSON.stringify(response.body.data.evidence)).not.toContain(context.question);
  expect(response.body.data.evidence.personal[0]).toContain('질문');
});
test('sends only calculated chart data and returns structured interpretation', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const interpretation = {
    timing: '시기',
    comparison: '관점',
    verdict: '총평',
    overview: '전체 흐름',
    strengths: '강점',
    balance: '균형',
    guidance: '조언',
    limitation: '참고 정보',
  };
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      status: 'completed',
      model: 'gpt-5.4-mini',
      output: [{ content: [{ type: 'output_text', text: providerOutput(interpretation) }] }],
      usage: { input_tokens: 300, output_tokens: 200 },
    }),
  });
  vi.stubGlobal('fetch', fetchMock);

  const response = await request();
  const openaiBody = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(fetchMock.mock.calls[0][1].headers['Accept-Encoding']).toBe('identity');

  expect(response.statusCode).toBe(200);
  expect(response.body.data).toMatchObject({
    ...Object.fromEntries(Object.entries(interpretation).map(([k, v]) =>
      [k, k === 'limitation' ? v : '[낮음] ' + v])),
    timing: expect.stringContaining('년 · '),
    quality: { complete: true },
  });
  expect(response.body.data.timing).not.toContain('근거 없는 시기');
  const slots = JSON.parse(openaiBody.input).slots;
  expect(slots.map((s) => s.stage)).toEqual(
    expect.arrayContaining(['기준 연도', '가까운 미래', '성장기', '청년기', '중년기', '후년기']),
  );
  expect(openaiBody.text.format.schema.required).toContain('time5');
  expect(response.body.usage).toEqual({
    model: 'gpt-5.4-mini',
    inputTokens: 300,
    outputTokens: 200,
    cached: false,
  });
  expect(openaiBody).toMatchObject({
    model: 'gpt-5.4-mini',
    store: false,
    max_output_tokens: 3600,
  });
  expect(openaiBody.reasoning).toBeUndefined();
  expect(openaiBody.input).toContain('丙寅');
  expect(openaiBody.input).not.toContain('1986-05-29');
  expect(JSON.parse(openaiBody.input).pillars[1].hidden[0]).toEqual(['병(丙)', '정재']);
  expect(openaiBody.input).not.toContain('10:00');
  expect(JSON.parse(openaiBody.input).onlyInHiddenStems).toEqual(['토']);
  expect(JSON.parse(openaiBody.input).pillars[1].hiddenElements).toEqual(['화', '금', '토']);

  const cached = await request();
  expect(cached.body.usage.cached).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  interpretation.overview = '[높음] 행동 가설';
  const input = {
    ...validInput,
    place: { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' },
    topic: 'newYear',
    gender: 'female',
  };
  expect((await request(input)).body.data.overview).toBe('[보통] 행동 가설');
  await request({ ...input, tone: 'roast' });
  await request({ ...input, tone: 'roast', topic: 'money' });
  expect(fetchMock).toHaveBeenCalledTimes(4);
  const roast = JSON.parse(fetchMock.mock.calls[2][1].body);
  expect(roast.instructions).toContain('ROAST 10/10');
  expect(JSON.parse(roast.input).years).toHaveLength(5);
  const annual = JSON.parse(roast.input);
  expect(annual.months).toHaveLength(12);
  const selected = annual.slots.filter(slot => slot.stage === '절입월');
  expect(selected).toHaveLength(3);
  for (const slot of selected) {
    expect(annual.months.find(row => row.label === slot.label)).toHaveProperty('god');
    expect(slot.age).toBe(annual.years[0].age);
    expect(slot).not.toHaveProperty('gan');
  }
  expect(roast.input).not.toMatch(/126\.978|37\.5665|Asia\/Seoul|1986-05-29|10:00|female/);
  expect(JSON.parse(JSON.parse(fetchMock.mock.calls[3][1].body).input).months).toBeUndefined();
});
test('runs a context-free chart and sky reading without birth metadata or optional situation fields', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
  vi.stubGlobal('fetch', mock);
  const res = await request({
    ...validInput, depth: 'deep', includeStars: true, year: 2028,
    place: { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' },
  });
  const sent = JSON.parse(mock.mock.calls[0][1].body);
  const sky = skyFacts({ ...validInput, year: 2028, place: seoul });
  expect(sent.input).not.toMatch(/1986-05-29|10:00|37\.5665|126\.978|Asia\/Seoul|"context"|"consent"/);
  expect(sent.text.format.schema.required).not.toContain('personal');
  expect(res.body.data.personal).toBeUndefined();
  expect(res.body.data.evidence.personal).toBeUndefined();
  expect(res.body.data.quality).toMatchObject({
    checks: [], sources: { personal: false, stars: true }, attempts: 1,
  });
  expect(res.body.data.cross).toContain(sky.positions.find((x) => x.startsWith('북교점')));
  expect(res.body.data.cross).toContain(sky.angles[0]);
  for (const turn of sky.turns.slice(0, 2)) expect(res.body.data.cross).toContain(turn);
  expect(mock).toHaveBeenCalledTimes(1);
});
test('strips optional sources before repairing an unrelated field', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    const fields = sampleFields(opts);
    if (!JSON.parse(JSON.parse(opts.body).input).repair) fields.career = '고유직무연습생 경력';
    return responseFor(fields);
  });
  vi.stubGlobal('fetch', mock);
  const res = await request({
    ...validInput, depth: 'deep', includeStars: true, consent: true,
    context: { work: '고유직무연습생' }, place: { lat: 37, lon: 127, zone: 'Asia/Seoul' },
  });
  expect(mock).toHaveBeenCalledTimes(2);
  const retry = JSON.parse(mock.mock.calls[1][1].body);
  expect(retry.input).not.toMatch(/고유직무연습생|"context"|"sky"/);
  expect(retry.text.format.schema.required).toEqual(['career']);
  expect(retry.instructions).not.toMatch(/skyAngle|structureReading|slots|해마다|4000~6000|도입 회수|내부 명령/);
  expect(retry.instructions.match(/같은 직무에서 몰입할 환경/g)).toHaveLength(1);
  expect(res.body.data.career).not.toContain('고유직무연습생');
  expect(JSON.stringify(res.body.data.quality)).not.toContain('고유직무연습생');
  expect(res.body.data.quality.checks).toMatchObject([{ chapter: '직업', resolved: true }]);
});

test.each([
  ['gpt-5-mini', 'gpt-5.4-mini'],
  ['gpt-5-mini-2025-08-07', 'gpt-5.4-mini'],
  [' gpt-5.4-nano ', 'gpt-5.4-nano'],
])('handles model setting %s and logs only safe error details', async (setting, model) => {
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.OPENAI_MODEL = setting;
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const fetchMock = vi.fn().mockResolvedValue(
    Response.json(
      {
        error: { code: 'model_not_found', message: 'private details' },
      },
      { status: 404, headers: { 'x-request-id': 'req_test' } },
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  try {
    const response = await request();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe(model);
    expect(response.statusCode).toBe(502);
    expect(response.body.code).toBe('AI_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('private details');
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      event: 'saju_interpretation',
      status: 'provider_error',
      model,
      httpStatus: 404,
      code: 'model_not_found',
      requestId: 'req_test',
    });
  } finally {
    log.mockRestore();
  }
});

test('repairs an age-inappropriate time and a missing section only, counting both calls', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    const data = sampleFields(opts);
    if (!JSON.parse(JSON.parse(opts.body).input).repair) {
      data.time0 = '직장 계약을 확인하세요.';
      delete data.overview;
    }
    return responseFor(data);
  });
  vi.stubGlobal('fetch', mock);
  const res = await request();
  expect(res.body.data.quality).toMatchObject({ complete: true, repaired: true });
  expect(JSON.parse(mock.mock.calls[1][1].body).text.format.schema.required.sort()).toEqual([
    'overview',
    'time0',
  ]);
  expect(res.body.data.timing).not.toContain('계약');
  expect(res.body.usage.inputTokens).toBe(60);
  expect(res.body.usage.repair).toEqual({ inputTokens: 30, outputTokens: 10 });
  expect(res.body.data.quality.firstComplete).toBe(false);
});
function sizedReading(opts, size) {
  const data = Object.fromEntries(Object.entries(sampleFields(opts)).map(([k, v]) => [k, v.slice(0, 90).trim()]));
  data.overview += '가'.repeat(size - Object.values(data).join('').length);
  return data;
}
test.each([3999, 4000, 6000, 6001])('uses a single call for a complete %i-character reading', async (size) => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => responseFor(sizedReading(opts, size)));
  vi.stubGlobal('fetch', mock);
  const input = { ...validInput, depth: 'deep' };
  const res = await request(input);
  expect(res.body.data.quality).toMatchObject({
    complete: true, attempts: 1, repaired: false, characters: size, issues: [],
    withinTarget: size >= 4000 && size <= 6000,
  });
  expect((await request(input)).body.usage.cached).toBe(true);
  expect(mock).toHaveBeenCalledTimes(1);
});
test('budgets all chapters on the first call and repairs only missing evidence even when short', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    if (JSON.parse(JSON.parse(opts.body).input).repair) return responseFor(sampleFields(opts));
    return responseFor({ ...sizedReading(opts, 3300), cross: '별자리 근거 누락', year_2027: '1950년으로 변경' });
  });
  vi.stubGlobal('fetch', mock);
  const res = await request({
    ...validInput, year: 2027, depth: 'deep', includeStars: true, consent: true,
    context: { question: '일과 공부를 어떻게 나눌까요?' },
    place: { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' },
  });
  expect(res.body.data.quality).toMatchObject({ attempts: 2, repaired: true, complete: true });
  const [first, retry] = mock.mock.calls.map(([, opts]) => JSON.parse(opts.body));
  const schema = first.text.format.schema;
  expect(schema.required).toEqual(expect.arrayContaining(['cross', 'personal', 'year_2028', 'year_2031']));
  for (const key of schema.required)
    expect(first.instructions.split('\n').find(line => line.startsWith(key + ' → '))).toMatch(/약 \d+자/);
  expect(retry.text.format.schema.required.sort()).toEqual(['cross', 'year_2027']);
  expect(JSON.parse(retry.input).years.map(y => y.label)).toEqual(['2027']);
  expect(JSON.parse(retry.input).slots).toBeUndefined();
  expect(retry.instructions).not.toContain('4000~6000');
});
test('does not accept a longer revision that fails the same check or retry a third time', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    if (JSON.parse(JSON.parse(opts.body).input).repair) return responseFor({ structureReading: '미확인'.repeat(400) });
    return responseFor({ ...sizedReading(opts, 3000), structureReading: '기존 해설' });
  });
  vi.stubGlobal('fetch', mock);
  const input = { ...validInput, depth: 'focus', topic: 'career' };
  const res = await request(input);
  expect(res.body.data.quality).toMatchObject({ complete: false, attempts: 2, repaired: false });
  expect(res.body.data.structureReading).toBeUndefined();
  expect(res.body.data.quality.checks.some(x => !x.resolved)).toBe(true);
  expect(mock).toHaveBeenCalledTimes(2);
  expect((await request(input)).body.usage.cached).toBe(false);
});
test('reports failed repair without publishing the response text or guessing token usage', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    if (JSON.parse(JSON.parse(opts.body).input).repair) throw Error('opaque server detail');
    return responseFor({ ...sampleFields(opts), year_2030: '', year_2032: '1980년으로 변경' });
  });
  vi.stubGlobal('fetch', mock);
  const res = await request({ ...validInput, year: 2028, depth: 'deep' });
  expect(res.body.data.quality).toMatchObject({
    attempts: 2, complete: false, repaired: false,
    checks: [{ chapter: '2030년', resolved: false }, { chapter: '2032년', resolved: false }],
  });
  expect(res.body.usage.inputTokens).toBeNull();
  expect(res.body.usage.repair).toEqual({ inputTokens: null, outputTokens: null });
  expect(res.body.data.yearReading.match(/계산표로 살펴볼 질문/g)).toHaveLength(2);
  expect(res.body.data.quality.annual).toEqual({ total: 5, written: 3, missing: ['2030', '2032'] });
  expect(JSON.stringify(res.body)).not.toMatch(/opaque server detail|1980년으로 변경/);
  expect(mock).toHaveBeenCalledTimes(2);
});
test.each([cases[20], cases[21], cases[22], cases[23]])(
  'keeps evidence and exercises stable across four voices for $birth without a personal prompt',
  async fixture => {
    process.env.OPENAI_API_KEY = 'test-key';
    const mock = vi.fn(async (_, opts) => responseFor(sampleFields(opts)));
    vi.stubGlobal('fetch', mock);
    const readings = [];
    const briefs = [];
    const inputs = [];
    const illustrations = [];
    for (const tone of ['direct', 'warm', 'objective', 'roast']) {
      const res = await request({ ...validInput, ...fixture, tone, depth: 'deep', year: 2027 });
      const data = res.body.data;
      const sent = JSON.parse(mock.mock.calls.at(-1)[1].body);
      const schema = sent.text.format.schema;
      if (tone === 'objective') {
        expect(schema.required).not.toContain('verdict');
        const metric = data.verdict.match(/비슷한 조건에서 (.+?)가 늘지 않으면/)[1];
        expect(data.overview).toContain(metric + '가 늘 수 있습니다.');
      }
      if (tone === 'roast') {
        expect(schema.required).toContain('personality');
        expect(schema.required).not.toContain('verdict');
        expect(data.verdict).toContain('[낮음]');
        expect(schema.required).not.toContain('friendRetort');
        expect(data.personality.split('\n\n')[0].split('\n')).toHaveLength(4);
        expect(data.personality.split('\n\n')[1]).toContain('personality');
      }
      expect(schema.required.filter(k => k.startsWith('year_'))).toEqual(
        ['year_2027', 'year_2028', 'year_2029', 'year_2030', 'year_2031']);
      expect(sent.input).not.toMatch(/"context"|"question"|"gender"|"birth"|"place"/);
      expect(data.quality).toMatchObject({ complete: true, attempts: 1, sources: { personal: false } });
      expect(data.yearReading).not.toContain('확인이 필요');
      expect(data.career).toContain('각각 20분');
      const { tone: requestedTone, ...facts } = JSON.parse(sent.input);
      expect(requestedTone).toBe(tone);
      inputs.push(JSON.stringify(facts));
      illustrations.push(sent.instructions.match(/turningPoint → .*? \/ (.+?) \d+자$/m)?.[1]);
      expect(data.careerOptions).toHaveLength(2);
      readings.push(JSON.stringify([data.evidence, data.careerOptions, data.moreCareers, data.career.split('\n').slice(0, -1)]));
      briefs.push(sent.instructions.split('\n').find(line => line.startsWith('verdict → ')) ?? data.verdict);
    }
    expect(new Set(briefs).size).toBe(4);
    expect(new Set(inputs).size).toBe(1);
    expect(new Set(illustrations).size).toBe(4);
    expect(new Set(readings).size).toBe(1);
    expect(mock).toHaveBeenCalledTimes(4);
  });

test('renders the calculated aspect once when the first response contains only the scene', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    const data = sampleFields(opts);
    data.skyAngle = '모임에서 발표를 맡으면 준비에 공을 들이지만 의견이 많아질수록 말이 짧아질 수 있습니다. [보통]';
    return responseFor(data);
  });
  vi.stubGlobal('fetch', mock);
  const input = { ...validInput, year: 2027, includeStars: true, place: seoul, depth: 'deep' };
  const res = await request(input);
  expect(res.body.data.quality.firstComplete).toBe(true);
  expect(res.body.data.cross.split(skyFacts({ ...validInput, year: 2027, place: seoul }).angles[0])).toHaveLength(2);
  expect(res.body.data.cross).toContain('모임에서 발표');
  expect(mock).toHaveBeenCalledTimes(1);
});

test('repairs a misplaced year and swapped aspect, preserving valid chapters and omitting personal input', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    const data = sampleFields(opts);
    if (!JSON.parse(JSON.parse(opts.body).input).repair) {
      data.year_2029 = '2028년과 비교하면 결과가 바뀝니다.';
      data.skyAngle = '엉뚱한 천체의 위치만 설명합니다.';
      data.overview = '[보통] 같은 기준을 지켜 봅니다.';
    }
    return responseFor(data);
  });
  vi.stubGlobal('fetch', mock);
  const res = await request({ ...validInput, year: 2027, includeStars: true, place: seoul, depth: 'deep' });
  const retry = JSON.parse(mock.mock.calls[1][1].body);
  expect(retry.text.format.schema.required.sort()).toEqual(['skyAngle', 'year_2029']);
  expect(retry.instructions).not.toMatch(/skyTurn|slots|시기별 대안/);
  expect(retry.instructions.match(/해마다 다른 선택/g)).toHaveLength(1);
  expect(JSON.parse(retry.input).years.map(y => y.label)).toEqual(['2029']);
  expect(retry.input).not.toMatch(/"structure"|"pillars"|"slots"|"months"|"context"/);
  expect(retry.input.length + retry.instructions.length).toBeLessThan(1600);
  expect(res.body.data.overview).toBe('[보통] 같은 기준을 지켜 봅니다.');
  expect(res.body.data.quality).toMatchObject({ complete: true, attempts: 2, annual: { written: 5 } });
  expect(res.body.data.quality.checks.every(x => x.resolved)).toBe(true);
});

test('repairs a single copied stage with just that slot and no other periods or birth details', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const mock = vi.fn(async (_, opts) => {
    const fields = sampleFields(opts);
    if (!JSON.parse(JSON.parse(opts.body).input).repair) fields.time0 = fields.overview;
    return responseFor(fields);
  });
  vi.stubGlobal('fetch', mock);
  const res = await request({ ...validInput, depth: 'deep', includeStars: true, place: seoul });
  expect(res.body.data.quality).toMatchObject({ repaired: true, complete: true, attempts: 2 });
  const retry = JSON.parse(mock.mock.calls[1][1].body);
  const prompt = JSON.parse(retry.input);
  expect(Object.keys(prompt.slots)).toEqual(['time0']);
  expect(prompt.slots.time0).toHaveProperty('god');
  expect(retry.instructions).not.toMatch(/해마다|직업 장|structureReading|skyAngle|도입 회수/);
  expect(retry.instructions).toContain('slots');
  expect(prompt.years).toEqual([]);
  expect(retry.input).not.toMatch(/"structure"|"pillars"|"sky"|"months"|"context"/);
  expect(retry.text.format.schema.required).toEqual(['time0']);
});

test('limits uncached AI calls per server instance', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const interpretation = {
    timing: '시기',
    comparison: '관점',
    verdict: '총평',
    overview: '전체 흐름',
    strengths: '강점',
    balance: '균형',
    guidance: '조언',
    limitation: '참고 정보',
  };
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      status: 'completed',
      model: 'gpt-5.4-mini',
      output: [{ content: [{ type: 'output_text', text: providerOutput(interpretation) }] }],
      usage: { input_tokens: 300, output_tokens: 200 },
    }),
  });
  vi.stubGlobal('fetch', fetchMock);

  for (const birth of ['2000-01-01', '2000-01-02', '2000-01-03', '2000-01-04', '2000-01-05']) {
    expect((await request({ ...validInput, birth })).statusCode).toBe(200);
  }
  // The previous sixth fixture lands in the exact minute of the January seasonal boundary.
  const boundary = await request({ ...validInput, birth: '2000-01-06' });
  expect(boundary.body.code).toBe('TIME_REQUIRED');
  const limited = await request({ ...validInput, birth: '2000-01-07' });
  expect(limited.statusCode).toBe(429);
  expect(limited.body.code).toBe('RATE_LIMITED');
  expect(fetchMock).toHaveBeenCalledTimes(5);
});

test('does not call OpenAI without configuration or valid birth data', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);

  const missingKey = await request();
  expect(missingKey.statusCode).toBe(503);

  process.env.OPENAI_API_KEY = 'test-key';
  const invalid = await request({ ...validInput, birth: '1986-02-30' });
  expect(invalid.statusCode).toBe(400);
  expect((await request({ ...validInput, timeUnknown: 'false' })).statusCode).toBe(400);
  expect((await request({ ...validInput, birth: '2024-02-04', timeUnknown: true })).body.code).toBe(
    'TIME_REQUIRED',
  );
  expect(fetchMock).not.toHaveBeenCalled();
});
