// Aggregate one row per scheduled request, including failures. Never count a
// cache hit or incomplete token accounting as a successful live benchmark.
function lengths(values) {
  if (!values.length) return null;
  const mean = values.reduce((sum, n) => sum + n, 0) / values.length;
  const variance = values.reduce((sum, n) => sum + (n - mean) ** 2, 0) / values.length;
  return {
    n: values.length, mean, sd: Math.sqrt(variance),
    min: Math.min(...values), max: Math.max(...values),
    short: values.filter(n => n < 4000).length,
    long: values.filter(n => n > 6000).length,
  };
}

export function readingMetrics(rows) {
  if (!rows.length) throw Error('EMPTY_SAMPLE');
  const n = rows.length;
  const sizes = [];
  const byTone = new Map(['direct','warm','objective','roast'].map(tone => [tone, []]));
  const budgets = new Map([...byTone.keys()].map(tone => [tone, { n:0, tokens:0, over:0, missing:0 }]));
  let first = 0, complete = 0, inRange = 0, tokens = 0, missing = 0;
  for (const row of rows) {
    const budget = budgets.get(row?.tone);
    if (budget) budget.n++;
    const q = row?.data?.quality;
    const u = row?.usage;
    if (!u || u.cached !== false || !q || q.sources?.personal !== false ||
        ![u.inputTokens, u.outputTokens].every(v => Number.isSafeInteger(v) && v > 0)) {
      missing++;
      if (budget) budget.missing++;
      continue;
    }
    // The server totals include the repair. Never add usage.repair twice.
    const used = u.inputTokens + u.outputTokens;
    tokens += used;
    if (budget) {
      budget.tokens += used;
      if (used > 6000) budget.over++;
    }
    if (!q.complete) continue;
    complete++;
    if (q.firstComplete && q.attempts === 1 && !q.repaired) first++;
    if (Number.isSafeInteger(q.characters) && q.characters > 0) {
      sizes.push(q.characters);
      byTone.get(row.tone)?.push(q.characters);
      if (q.characters >= 4000 && q.characters <= 6000) inRange++;
    }
  }
  return {
    n, first, complete, inRange, missing, firstRate: first / n,
    characters: lengths(sizes), missingLength: complete - sizes.length,
    toneLengths: Object.fromEntries([...byTone].map(([tone, list]) => [tone, lengths(list)])),
    toneTokens: Object.fromEntries([...budgets].map(([tone, b]) => [tone, b.n && !b.missing
      ? {n:b.n, mean:b.tokens/b.n, over:b.over} : null])),
    tokens: missing ? null : tokens,
    mean: missing ? null : tokens / n,
    meetsTargets: n >= 20 && complete === n && first * 100 >= 95 * n && tokens <= 6000 * n,
  };
}

// Keep the historical panel separate from new cases. Never drop an
// unsuccessful request when computing the rates for a cohort or voice.
export function readingComparison(previousCases, newCases) {
  const rows = [...previousCases, ...newCases];
  const combined = readingMetrics(rows);
  const voices = Object.keys(combined.toneTokens);
  const tones = Object.fromEntries(voices.map(tone => {
    const subset = rows.filter(r => r?.tone === tone);
    if (!subset.length) return [tone, null];
    const {n, first, complete, inRange, mean, missing} = readingMetrics(subset);
    return [tone, {n, first, complete, inRange, mean, missing}];
  }));
  const balanced = voices.every(t => tones[t]?.n * voices.length === rows.length);
  return {
    combined, tones, previous:readingMetrics(previousCases), fresh:readingMetrics(newCases),
    meetsPanelTargets: combined.meetsTargets && balanced && combined.inRange * 100 >= 95 * rows.length &&
      voices.every(t => tones[t].mean !== null && tones[t].mean <= 6000),
  };
}
