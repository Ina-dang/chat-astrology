// Aggregate one row per scheduled request, including failures. Never count a
// cache hit or incomplete token accounting as a successful live benchmark.
export function readingMetrics(rows) {
  if (!rows.length) throw Error('EMPTY_SAMPLE');
  const n = rows.length;
  let first = 0, complete = 0, inRange = 0, tokens = 0, missing = 0;
  for (const row of rows) {
    const q = row?.data?.quality;
    const u = row?.usage;
    if (!u || u.cached !== false || !q || q.sources?.personal !== false ||
        ![u.inputTokens, u.outputTokens].every(v => Number.isSafeInteger(v) && v > 0)) {
      missing++;
      continue;
    }
    // The server totals include the repair. Never add usage.repair twice.
    tokens += u.inputTokens + u.outputTokens;
    if (!q.complete) continue;
    complete++;
    if (q.firstComplete && q.attempts === 1 && !q.repaired) first++;
    if (q.characters >= 4000 && q.characters <= 6000) inRange++;
  }
  return {
    n, first, complete, inRange, missing, firstRate: first / n,
    tokens: missing ? null : tokens,
    mean: missing ? null : tokens / n,
    meetsTargets: n >= 20 && complete === n && first * 100 >= 95 * n && tokens <= 6000 * n,
  };
}
