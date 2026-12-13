import { calculateSaju } from '../_tools.js';
import { createHash } from 'node:crypto';

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT = 5;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_LIMIT = 100;
const DEFAULT_MODEL = 'gpt-5.4-mini';

function getModel() {
  const model = process.env.OPENAI_MODEL?.trim();
  // Existing deployments may still pin the retired alias or its snapshot.
  return !model || model === 'gpt-5-mini' || model === 'gpt-5-mini-2025-08-07'
    ? DEFAULT_MODEL
    : model;
}

// ponytail: Vercel 인스턴스별 메모리 제한이다. 분산 공격이 관측되면 외부 저장소 기반 제한으로 교체한다.
const rateLimits = globalThis.__wolDamSajuRateLimits ??= new Map();
const interpretationCache = globalThis.__wolDamSajuInterpretationCache ??= new Map();

const schema = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    strengths: { type: 'string' },
    balance: { type: 'string' },
    guidance: { type: 'string' },
    limitation: { type: 'string' },
  },
  required: ['overview', 'strengths', 'balance', 'guidance', 'limitation'],
  additionalProperties: false,
};

function extractOutputText(response) {
  return response.output
    ?.flatMap((item) => item.content ?? [])
    .find((content) => content.type === 'output_text')?.text;
}

function isInterpretation(value) {
  return value && typeof value === 'object' &&
    ['overview', 'strengths', 'balance', 'guidance', 'limitation']
      .every((key) => typeof value[key] === 'string' && value[key].trim());
}

function getClientKey(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  return String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
}

function takeRateLimit(req, res) {
  const now = Date.now();
  const key = getClientKey(req);
  const current = rateLimits.get(key);
  const next = !current || current.resetAt <= now
    ? { count: 1, resetAt: now + RATE_WINDOW_MS }
    : { ...current, count: current.count + 1 };

  if (next.count > RATE_LIMIT) {
    res.setHeader('Retry-After', Math.ceil((next.resetAt - now) / 1000));
    return false;
  }

  rateLimits.set(key, next);
  if (rateLimits.size > 500) {
    for (const [storedKey, value] of rateLimits) {
      if (value.resetAt <= now) rateLimits.delete(storedKey);
    }
  }
  return true;
}

function createCacheKey(chartSummary) {
  return createHash('sha256').update(JSON.stringify(chartSummary)).digest('hex');
}

function readCache(key) {
  const cached = interpretationCache.get(key);
  if (!cached || cached.expiresAt <= Date.now()) {
    interpretationCache.delete(key);
    return null;
  }
  return cached.value;
}

function writeCache(key, value) {
  if (interpretationCache.size >= CACHE_LIMIT) {
    interpretationCache.delete(interpretationCache.keys().next().value);
  }
  interpretationCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export default async function handler(req, res) {
  const startedAt = Date.now();
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ code: 'ERROR', message: 'POST 요청만 가능합니다.' });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ code: 'NOT_CONFIGURED', message: 'AI 해석 설정이 필요합니다.' });
  }

  let chart;
  try {
    chart = calculateSaju(req.body ?? {});
  } catch {
    return res.status(400).json({ code: 'ERROR', message: '출생 정보를 확인해 주세요.' });
  }

  const chartSummary = {
    timeKnown: Boolean(chart.calendar.birthTime),
    dayMaster: chart.dayMaster,
    elements: chart.elements,
    month: chart.monthReading,
    pillars: chart.pillars.map((pillar) => ({
      label: pillar.label,
      hanja: pillar.hanja,
      tenGodStem: pillar.tenGodStem,
      hidden: pillar.hiddenStems.map((stem, i) => [stem, pillar.tenGodBranches[i]]),
    })),
  };
  const model = getModel();
  const cacheKey = createCacheKey({ model, chartSummary });
  const cached = readCache(cacheKey);
  if (cached) {
    console.info(JSON.stringify({ event: 'saju_interpretation', status: 'cache_hit', durationMs: Date.now() - startedAt }));
    return res.json({ ...cached, usage: { ...cached.usage, cached: true } });
  }

  if (!takeRateLimit(req, res)) {
    console.warn(JSON.stringify({ event: 'saju_interpretation', status: 'rate_limited', durationMs: Date.now() - startedAt }));
    return res.status(429).json({
      code: 'RATE_LIMITED',
      message: 'AI 해석은 한 시간에 5번까지 요청할 수 있습니다. 잠시 후 다시 시도해 주세요.',
    });
  }

  try {
    const openaiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
        // shortcut: the server may ignore identity; remove after the managed runtime is patched.
        'Accept-Encoding': 'identity',
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 1200,
        instructions: [
          '당신은 전통 명리학의 상징 체계를 설명하는 한국어 해설자다.',
          '명식에서 확인되는 사실과 상징 해석을 구분한다. hidden은 지장간과 십성의 쌍이다.',
          'overview는 일간과 월지 본기·월간의 관계를 한 상황에 연결한다. strengths는 다른 기둥 하나와 그 십성을 근거로 구체적인 예를 든다.',
          'balance는 겉글자 오행 수치와 지장간을 구별한다. 개수만으로 결핍·강약·보완법을 단정하지 않는다.',
          'guidance는 앞선 예에서 시도할 작은 행동 하나를 제안한다. 신강·신약, 격국, 용신, 대운, 세운은 판정하지 않는다.',
          '미래를 단정하거나 의료·법률·투자 결정을 지시하지 않는다.',
          '각 항목은 쉬운 존댓말로 2~3문장만 작성하고 서로 같은 말을 반복하지 않는다.',
          '출생시간이 없으면 시주가 제외되어 해석 범위가 좁다는 점을 limitation에 밝힌다.',
          '사주는 과학적 예측이 아닌 전통적 해석이라는 점을 limitation에 포함한다.',
        ].join(' '),
        input: JSON.stringify(chartSummary),
        text: {
          verbosity: 'low',
          format: {
            type: 'json_schema',
            name: 'saju_interpretation',
            strict: true,
            schema,
          },
        },
      }),
    });

    if (!openaiResponse.ok) {
      const detail = await openaiResponse.json().catch(() => null);
      const code = detail?.error?.code;
      console.error(JSON.stringify({
        event: 'saju_interpretation',
        status: 'provider_error',
        httpStatus: openaiResponse.status,
        code: typeof code === 'string' && /^[a-z_]{1,64}$/.test(code) ? code : 'unknown',
        requestId: openaiResponse.headers.get('x-request-id'),
        model,
      }));
      const status = openaiResponse.status === 429 ? 429 : 502;
      const message = status === 429
        ? 'AI 해석 사용량이 많습니다. 잠시 후 다시 시도해 주세요.'
        : 'AI 해석을 생성하지 못했습니다.';
      return res.status(status).json({ code: 'AI_ERROR', message });
    }

    const response = await openaiResponse.json();
    const outputText = extractOutputText(response);
    const interpretation = outputText ? JSON.parse(outputText) : null;
    if (response.status !== 'completed' || !isInterpretation(interpretation)) {
      throw new Error('INVALID_AI_RESPONSE');
    }

    const payload = {
      code: 'OK',
      message: 'AI 종합 해석을 생성했습니다.',
      data: interpretation,
      usage: {
        model: response.model,
        inputTokens: response.usage?.input_tokens ?? null,
        outputTokens: response.usage?.output_tokens ?? null,
        cached: false,
      },
    };
    writeCache(cacheKey, payload);
    console.info(JSON.stringify({
      event: 'saju_interpretation',
      status: 'ok',
      durationMs: Date.now() - startedAt,
      model: payload.usage.model,
      inputTokens: payload.usage.inputTokens,
      outputTokens: payload.usage.outputTokens,
    }));
    return res.json(payload);
  } catch (error) {
    console.error(JSON.stringify({
      event: 'saju_interpretation',
      status: error?.name === 'TimeoutError' ? 'timeout' : 'request_failed',
      model,
    }));
    return res.status(502).json({ code: 'AI_ERROR', message: 'AI 해석을 생성하지 못했습니다.' });
  }
}
