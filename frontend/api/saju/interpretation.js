import { buildReadingPrompt, readingDepths } from '../_readingPrompt.js';
import { readingVersion, withFeedback } from '../_readingFeedback.js';
import { skyFacts, references } from '../_readingEvidence.js';
import { chartFacts } from '../_readingFacts.js';
import { checkHistory } from '../_readingChecks.js';
import {
  koreanPair,
  qualityNotices,
  selectPeriods,
  shape,
  review,
  renderReading,
  isLong,
  fieldPlan,
  providerFields,
  prepareDisplay,
} from '../_readingPlan.js';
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
  return !model || model === 'gpt-5-mini' || model === 'gpt-5-mini-2025-08-07' ? DEFAULT_MODEL : model;
}

// ponytail: Vercel 인스턴스별 메모리 제한이다. 분산 공격이 관측되면 외부 저장소 기반 제한으로 교체한다.
const rateLimits = (globalThis.__wolDamSajuRateLimits ??= new Map());
const interpretationCache = (globalThis.__wolDamSajuInterpretationCache ??= new Map());

function extractOutputText(response) {
  return response.output
    ?.flatMap((item) => item.content ?? [])
    .find((content) => content.type === 'output_text')?.text;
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
  const next =
    !current || current.resetAt <= now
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
  const { depth = 'basic', context, consent, includeStars = false, ...birth } = req.body ?? {};
  try {
    if (typeof depth !== 'string' || !Object.hasOwn(readingDepths, depth)) throw Error();
    if (
      context !== undefined &&
      (consent !== true ||
        !context ||
        typeof context !== 'object' ||
        Array.isArray(context) ||
        Object.entries(context).some(
          ([k, v]) =>
            !['work', 'relationship', 'interest', 'plans', 'question'].includes(k) ||
            typeof v !== 'string' ||
            v.length > (k === 'question' ? 300 : 80),
        ))
    )
      throw Error();
    if (
      birth.timeline !== undefined ||
      typeof includeStars !== 'boolean' ||
      (includeStars && (!birth.place || birth.timeUnknown))
    )
      throw Error();
    if (context && !Object.values(context).some((v) => v.trim())) throw Error();
    chart = calculateSaju(birth);
  } catch {
    return res.status(400).json({ code: 'ERROR', message: '출생 정보를 확인해 주세요.' });
  }

  if (chart.uncertain)
    return res.status(400).json({
      code: 'TIME_REQUIRED',
      message: '시각 경계에서 명식을 확정하기 어렵습니다. 계산 기준과 출생 시각을 확인해 주세요.',
    });
  let sky;
  if (includeStars) {
    try {
      sky = skyFacts(birth);
    } catch {
      return res.status(400).json({
        code: 'SKY_UNAVAILABLE',
        message:
          '안정적으로 비교할 별자리 위치가 없어요. 시각 범위를 확인하거나 별자리 함께 읽기를 해제해 주세요.',
      });
    }
  }
  const topic = req.body.topic ?? 'general';
  const baseYear = chart.fortune.years[0];
  const yearNames = [koreanPair(baseYear.gan)];
  if (baseYear.cycle) yearNames.push(koreanPair(baseYear.cycle));
  const markerNames = [
    ...new Set([
      ...chart.structure.markers.map((s) => s.split(' ')[0] + '살'),
      ...chart.structure.symbols.map((x) => x.name),
    ]),
  ].slice(0, 4);
  const chartSummary = {
    facts: chartFacts(chart),
    markerNames,
    yearNames,
    yearBasis: yearNames[0] + ' 세운 · ' + (yearNames[1] ? yearNames[1] + ' 대운' : '적용할 대운 없음'),
    depth,
    context: context ? Object.fromEntries(Object.entries(context).filter(([, v]) => v.trim())) : undefined,
    sky,
    topic,
    tone: topic === 'roast' ? 'roast' : (req.body.tone ?? 'direct'),
    year: chart.fortune.years[0].label,
    structure: {
      ...chart.structure,
      choices: chart.structure.choices.map(({ method, reason, element }) => ({ method, reason, element })),
    },
    direction: chart.fortune.direction,
    years: chart.fortune.years,
    slots: selectPeriods(chart.fortune, topic),
    months: topic === 'newYear' ? chart.fortune.months : undefined,
    timeKnown: Boolean(chart.calendar.birthTime),
    dayMaster: chart.dayMaster,
    visibleElements: chart.elements,
    onlyInHiddenStems: Object.keys(chart.elements).filter(
      (element) =>
        chart.elements[element] === 0 && chart.pillars.some((p) => p.hiddenElements.includes(element)),
    ),
    month: { basis: chart.monthReading.basis, reading: chart.monthReading.reading },
    pillars: chart.pillars.map((pillar) => ({
      label: pillar.label,
      hanja: pillar.hanja,
      tenGodStem: pillar.tenGodStem,
      hiddenElements: pillar.hiddenElements,
      hidden: pillar.hiddenStems.map((stem, i) => [stem, pillar.tenGodBranches[i]]),
    })),
  };
  const evidence = references(chartSummary);
  const fields = fieldPlan(chartSummary);
  const model = getModel();
  const cacheKey = createCacheKey({ model, chartSummary, fields, version: readingVersion });
  const cached = !context && readCache(cacheKey);
  if (cached) {
    console.info(
      JSON.stringify({
        event: 'saju_interpretation',
        status: 'cache_hit',
        durationMs: Date.now() - startedAt,
      }),
    );
    return res.json(withFeedback({ ...cached, usage: { ...cached.usage, cached: true } }, chartSummary.tone));
  }

  if (!takeRateLimit(req, res)) {
    console.warn(
      JSON.stringify({
        event: 'saju_interpretation',
        status: 'rate_limited',
        durationMs: Date.now() - startedAt,
      }),
    );
    return res.status(429).json({
      code: 'RATE_LIMITED',
      message: 'AI 해석은 한 시간에 5번까지 요청할 수 있습니다. 잠시 후 다시 시도해 주세요.',
    });
  }

  try {
    const calls = [];
    let attempts = 0;
    const generate = async (selection, issues) => {
      const { fields: requested, repair, restore } = providerFields(selection, chartSummary, issues);
      const long = isLong(depth);
      const { instructions, input } = buildReadingPrompt(chartSummary, requested, repair);
      attempts++;
      const openaiResponse = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
          // shortcut: the server may ignore identity; remove after the managed runtime is patched.
          'Accept-Encoding': 'identity',
        },
        signal: AbortSignal.timeout(Math.max(1, 49000 - (Date.now() - startedAt))),
        body: JSON.stringify({
          model,
          store: false,
          max_output_tokens: readingDepths[depth].maxTokens,
          instructions,
          input,
          text: {
            verbosity: long ? 'medium' : 'low',
            format: {
              type: 'json_schema',
              name: 'saju_interpretation',
              strict: true,
              schema: shape(requested),
            },
          },
        }),
      });

      if (!openaiResponse.ok) {
        if (repair) throw Error('REPAIR_FAILED');
        const detail = await openaiResponse.json().catch(() => null);
        const code = detail?.error?.code;
        console.error(
          JSON.stringify({
            event: 'saju_interpretation',
            status: 'provider_error',
            httpStatus: openaiResponse.status,
            code: typeof code === 'string' && /^[a-z_]{1,64}$/.test(code) ? code : 'unknown',
            requestId: openaiResponse.headers.get('x-request-id'),
            model,
          }),
        );
        const status = openaiResponse.status === 429 ? 429 : 502;
        const message =
          status === 429
            ? 'AI 해석 사용량이 많습니다. 잠시 후 다시 시도해 주세요.'
            : 'AI 해석을 생성하지 못했습니다.';
        res.status(status).json({ code: 'AI_ERROR', message });
        return null;
      }

      const response = await openaiResponse.json();
      calls.push(response);
      if (response.status !== 'completed') throw Error('INVALID_AI_RESPONSE');
      return restore(JSON.parse(extractOutputText(response) ?? '{}'));
    };
    const initial = await generate(fields);
    if (!initial) return;
    let checked = review(initial, fields, chartSummary);
    const normalizedFields = checked.normalized;
    const initialIssues = checked.issues;
    const fix = Object.keys(initialIssues);
    let repaired = false;
    if (fix.length && Date.now() - startedAt < 42500) {
      const subset = Object.fromEntries(fix.map((k) => [k, fields[k]]));
      try {
        const revision = await generate(subset, checked.issues);
        const updated = review(
          { ...checked.clean, ...Object.fromEntries(fix.map((k) => [k, revision[k]])) },
          fields,
          chartSummary,
        );
        const preservesValid = Object.keys(checked.clean).every(
          (key) => updated.clean[key] && (checked.issues[key] || !updated.issues[key]),
        );
        if (preservesValid && Object.keys(updated.issues).length < fix.length) {
          checked = updated;
          repaired = true;
        }
      } catch {
        /* Return only verified sections when recovery times out. */
      }
    }
    // Incomplete sections can still have text (e.g. missing markers). Never
    // publish that text as verified if the targeted repair could not fix it.
    for (const key of Object.keys(checked.issues)) {
      checked.chars -= checked.clean[key]?.length ?? 0;
      delete checked.clean[key];
    }
    const display = prepareDisplay(checked, chartSummary);
    const interpretation = renderReading(display, chartSummary, chart.pillars[1]);
    if (
      !['overview', 'strengths', 'balance', 'guidance', 'limitation', 'verdict', 'comparison'].every(
        (k) => interpretation[k],
      )
    )
      throw Error('INCOMPLETE_READING');
    const complete = Object.keys(checked.issues).length === 0;
    const quality = {
      complete,
      normalizedFields,
      firstComplete: attempts === 1 && complete,
      ...(isLong(depth) && { withinTarget: checked.chars >= 4000 && checked.chars <= 6000 }),
      repaired,
      characters: checked.chars,
      defaulted: display.defaulted,
      annual: display.annual,
      issues: qualityNotices(checked),
      attempts,
      checks: checkHistory({ ...initialIssues, ...checked.issues }, checked.issues, chartSummary),
      sources: { personal: Boolean(context), stars: includeStars },
    };
    const total = (key) =>
      calls.length === attempts && calls.every((x) => Number.isInteger(x.usage?.[key]))
        ? calls.reduce((sum, x) => sum + x.usage[key], 0)
        : null;
    const payload = {
      code: 'OK',
      message: 'AI 종합 해석을 생성했습니다.',
      data: { ...interpretation, quality, evidence },
      usage: {
        model: calls[0].model,
        inputTokens: total('input_tokens'),
        outputTokens: total('output_tokens'),
        ...(attempts > 1 && {
          repair: {
            inputTokens: calls[1]?.usage?.input_tokens ?? null,
            outputTokens: calls[1]?.usage?.output_tokens ?? null,
          },
        }),
        cached: false,
      },
    };
    if (complete && !context && !includeStars) writeCache(cacheKey, payload);
    console.info(
      JSON.stringify({
        event: 'saju_interpretation',
        status: 'ok',
        attempts,
        repaired,
        initialIssueCount: fix.length,
        // Only structural keys and counts, never generated text or chart data.
        initialIssueFields: fix,
        initialInputTokens: calls[0].usage?.input_tokens ?? null,
        initialOutputTokens: calls[0].usage?.output_tokens ?? null,
        repairTokens: payload.usage.repair && calls.length === 2 &&
          Number.isInteger(payload.usage.repair.inputTokens) && Number.isInteger(payload.usage.repair.outputTokens)
          ? payload.usage.repair.inputTokens + payload.usage.repair.outputTokens : attempts > 1 ? null : 0,
        normalizedFields,
        firstComplete: quality.firstComplete,
        characters: quality.characters,
        withinTarget: quality.withinTarget,
        remainingIssueCount: Object.keys(checked.issues).length,
        durationMs: Date.now() - startedAt,
        model: payload.usage.model,
        inputTokens: payload.usage.inputTokens,
        outputTokens: payload.usage.outputTokens,
      }),
    );
    return res.json(withFeedback(payload, chartSummary.tone));
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'saju_interpretation',
        status: error?.name === 'TimeoutError' ? 'timeout' : 'request_failed',
        model,
      }),
    );
    return res.status(502).json({ code: 'AI_ERROR', message: 'AI 해석을 생성하지 못했습니다.' });
  }
}
