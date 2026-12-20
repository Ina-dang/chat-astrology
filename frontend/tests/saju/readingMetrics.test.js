// @vitest-environment node
import { expect, test } from 'vitest';
import { readingMetrics } from '../../scripts/readingMetrics.mjs';

const row = (attempts = 1) => ({
  data:{quality:{complete:true,firstComplete:attempts===1,attempts,repaired:attempts>1,characters:4500,sources:{personal:false}}},
  usage:{cached:false,inputTokens:2700,outputTokens:3300,...(attempts>1 && {repair:{inputTokens:450,outputTokens:150}})},
});

test('uses unrounded averages, counts one repair once and keeps all scheduled cases', () => {
  const rows = [...Array.from({length:19},()=>row()),row(2)];
  expect(readingMetrics(rows)).toMatchObject({first:19, mean:6000, tokens:120000, meetsTargets:true});
  expect(readingMetrics(rows.slice(0,7)).meetsTargets).toBe(false);
  rows[0].usage.inputTokens++;
  expect(readingMetrics(rows).meetsTargets).toBe(false);
  rows[0]=row(2);
  expect(readingMetrics(rows)).toMatchObject({first:18, meetsTargets:false});
});
test('cache hits, missing responses, personal input and missing token totals fail closed', () => {
  const batch = [null, row(), row(), row()];
  batch[1].usage.cached = true;
  batch[2].usage.outputTokens = null;
  batch[3].data.quality.sources.personal = true;
  expect(readingMetrics(batch)).toMatchObject({n:4, missing:4, first:0, mean:null, meetsTargets:false});
});
