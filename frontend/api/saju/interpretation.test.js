// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import handler from './interpretation.js';

const validInput = {
  calendarType: 'solar',
  birth: '1986-05-29',
  birthTime: '10:00',
  timeUnknown: false,
  leapMonth: false,
};

async function request(body = validInput) {
  const response = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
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

test('sends only calculated chart data and returns structured interpretation', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const interpretation = {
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
      output: [{ content: [{ type: 'output_text', text: JSON.stringify(interpretation) }] }],
      usage: { input_tokens: 300, output_tokens: 200 },
    }),
  });
  vi.stubGlobal('fetch', fetchMock);

  const response = await request();
  const openaiBody = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(fetchMock.mock.calls[0][1].headers['Accept-Encoding']).toBe('identity');

  expect(response.statusCode).toBe(200);
  expect(response.body.data).toEqual(interpretation);
  expect(response.body.usage).toEqual({
    model: 'gpt-5.4-mini', inputTokens: 300, outputTokens: 200, cached: false,
  });
  expect(openaiBody).toMatchObject({
    model: 'gpt-5.4-mini',
    store: false,
    max_output_tokens: 1200,
  });
  expect(openaiBody.reasoning).toBeUndefined();
  expect(openaiBody.input).toContain('丙寅');
  expect(openaiBody.input).not.toContain('1986-05-29');
  expect(JSON.parse(openaiBody.input).pillars[1].hidden[0]).toEqual(['병(丙)', '정재']);
  expect(openaiBody.input).not.toContain('10:00');

  const cached = await request();
  expect(cached.body.usage.cached).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each([
  ['gpt-5-mini', 'gpt-5.4-mini'],
  ['gpt-5-mini-2025-08-07', 'gpt-5.4-mini'],
  [' gpt-5.4-nano ', 'gpt-5.4-nano'],
])('handles model setting %s and logs only safe error details', async (setting, model) => {
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.OPENAI_MODEL = setting;
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const fetchMock = vi.fn().mockResolvedValue(Response.json({
    error: { code: 'model_not_found', message: 'private details' },
  }, { status: 404, headers: { 'x-request-id': 'req_test' } }));
  vi.stubGlobal('fetch', fetchMock);
  try {
    const response = await request();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe(model);
    expect(response.statusCode).toBe(502);
    expect(response.body.code).toBe('AI_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('private details');
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      event: 'saju_interpretation', status: 'provider_error', model,
      httpStatus: 404, code: 'model_not_found', requestId: 'req_test',
    });
  } finally {
    log.mockRestore();
  }
});

test('limits uncached AI calls per server instance', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const interpretation = {
    overview: '전체 흐름', strengths: '강점', balance: '균형', guidance: '조언', limitation: '참고 정보',
  };
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      status: 'completed', model: 'gpt-5.4-mini',
      output: [{ content: [{ type: 'output_text', text: JSON.stringify(interpretation) }] }],
      usage: { input_tokens: 300, output_tokens: 200 },
    }),
  });
  vi.stubGlobal('fetch', fetchMock);

  for (const birth of ['2000-01-01', '2000-01-02', '2000-01-03', '2000-01-04', '2000-01-05']) {
    expect((await request({ ...validInput, birth })).statusCode).toBe(200);
  }
  const limited = await request({ ...validInput, birth: '2000-01-06' });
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
  expect(fetchMock).not.toHaveBeenCalled();
});
