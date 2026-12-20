// @vitest-environment node
import { expect, test } from 'vitest';
import { readingComparison, readingMetrics } from '../../scripts/readingMetrics.mjs';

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
test('separates short, long and unmeasured completions from first pass and tokens', () => {
  const rows = [3999, 4000, 6000, 6001, null].map((n, i) => {
    const r = row();
    r.data.quality.characters = n;
    return {...r, tone: i % 2 ? 'objective' : 'roast'};
  });
  expect(readingMetrics([...rows,null])).toMatchObject({
    n:6, first:5, inRange:2, missing:1, missingLength:1,
    characters:{n:4,mean:5000,min:3999,max:6001,short:1,long:1},
    toneLengths:{roast:{n:2,sd:1000.5,short:1},objective:{n:2,long:1},direct:null},
  });
});
test('reports per-tone costs including repairs and withholds incomplete averages', () => {
  const rows = [row(), row(2), row()].map((r,i) => ({...r, tone:i===2 ? 'warm' : 'roast'}));
  rows[0].usage.outputTokens += 10;
  rows[2].usage.cached = true;
  expect(readingMetrics(rows).toneTokens).toEqual({
    roast:{n:2,mean:6005,over:1}, warm:null, direct:null, objective:null,
  });
});
test('keeps prior cases, new cases and tone budgets visible when the aggregate passes', () => {
  const tones = ['direct','warm','objective','roast'];
  const panel = Array.from({length:36},(_,i) => ({...row(i===0?2:1),tone:tones[i%4]}));
  const report = () => readingComparison(panel.slice(0,20), panel.slice(20));
  expect(report()).toMatchObject({
    previous:{first:19},fresh:{first:16},combined:{n:36,first:35,mean:6000},
    tones:{direct:{first:8,n:9}},meetsPanelTargets:true,
  });
  panel[0].usage.inputTokens--;
  panel[1].usage.inputTokens++;
  expect(report().combined.meetsTargets).toBe(true);
  expect(report().meetsPanelTargets).toBe(false);
  panel[1].usage.inputTokens--;
  panel[2].data.quality.characters=3999;
  panel[3].data.quality.characters=6001;
  expect(report().meetsPanelTargets).toBe(false);
  panel[25]=null;
  expect(report().fresh).toMatchObject({n:16,first:15,missing:1,mean:null});
});
