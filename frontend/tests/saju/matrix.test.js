// @vitest-environment node
import { test, expect } from 'vitest';
import { calculateSaju } from '../../api/_tools.js';
import { chartFacts } from '../../api/_readingFacts.js';
import { skyFacts } from '../../api/_readingEvidence.js';
import { skySections } from '../../api/_readingChecks.js';
import { fieldPlan, review, selectPeriods, prepareDisplay, renderReading } from '../../api/_readingPlan.js';

const place = { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' };
// Ten consecutive days away from the seasonal boundary cover all ten stems.
// Compute each chart once. These responses use no network, provider key or personal information.
test('covers 1440 stem × month × hour/sky × voice combinations with injected errors', () => {
  const seen = new Set();
  for (let m = 1; m <= 12; m++) for (let d = 12; d < 22; d++) {
    const birth = '1990-' + String(m).padStart(2,'0') + '-' + d;
    for (const timeUnknown of [true,false]) {
      const input = { birth, birthTime: timeUnknown ? '' : '12:00', timeUnknown, calendarType:'solar',
        year: 2027, place, gender: d%2 ? 'male' : 'female' };
      const chart = calculateSaju(input);
      const facts = chartFacts(chart);
      const pillars = chart.pillars.map(p => ({ ...p, hidden:p.hiddenStems.map((h,i)=>[h,p.tenGodBranches[i]]) }));
      const slots = selectPeriods(chart.fortune, 'general');
      const markers = [...new Set(chart.structure.symbols.map(x=>x.name))].slice(0,4);
      const wrong = facts.월지본기 === '갑목' ? '정화' : '갑목';
      for (const sky of timeUnknown ? [null] : [null,skyFacts(input)]) {
        let baseline;
        for (const tone of ['direct','warm','roast','objective']) {
          const s = { facts, pillars, tone, sky, depth:'deep', topic:'general', slots, years:chart.fortune.years,
            dayMaster: chart.dayMaster, structure:chart.structure, markerNames:markers, timeKnown:!timeUnknown };
          seen.add([facts.일간, facts.월지, timeUnknown, !!sky, tone].join('/'));
          const fields = fieldPlan(s);
          expect(Object.values(fields).reduce((n,f)=>n+Number(f.match(/약 (\d+)자$/)[1]),0)).toBeLessThanOrEqual(6000);
          expect(!!fields.practice && !!fields.reconcile).toBe(!sky);
          if (!sky) {
            expect(fields.practice).toContain('일지 본기 ' + facts.일지십성);
            expect(fields.reconcile).toContain('년간 ' + facts.년간십성);
          }
          const sample = Object.fromEntries(Object.keys(fields).map(k=>[k,k+' 선택의 이유 [보통]']));
          if (!sky) Object.assign(sample, { practice:'처음 배우는 날', practiceAfter:'시범을 본 뒤', reconcile:'다시 만나는 날', reconcileAfter:'다음 달의 변화' });
          sample.foundation = '월지는 {{월지}}이고 월지 본기는 {{월지본기}}입니다. [보통]';
          sample.structureReading = [...markers, ...(chart.structure.relations.some(x=>x.endsWith('삼형')) ? ['삼형'] : [])].join(' ')+' 참고 [낮음]';
          if (sky) {
            sample.cross = '일간 '+facts.일간+' 월지 본기 '+facts.월지십성+' '+sky.positions.slice(0,2).join(' · ')+' [보통]';
            for (const [key,label] of Object.entries(skySections(sky)))
              sample[key] = (key === 'skyNode' ? label.split(' · ')[0] : label.split(' · ').at(-1))+' '+key+' 관찰 [낮음]';
          }
          const checked = review(sample, fields, s);
          const result = renderReading(prepareDisplay(checked,s), s, chart.pillars[1]);
          expect(checked.issues, birth + ' ' + tone).toEqual({});
          expect(result.foundation).toContain(facts.월지본기);
          expect(fields.foundationCase).toContain(facts.월지십성);
          expect(fields.foundationCase).toContain('반례');
          expect(result.foundation).toContain('foundationCase 선택');
          expect(result.foundationCase).toBeUndefined();
          expect(result.unknownTime !== undefined).toBe(timeUnknown);
          expect(result.practiceAfter).toBeUndefined();
          expect(result.reconcileAfter).toBeUndefined();
          if (!sky) {
            expect(result.practice).toContain('시범을 본 뒤');
            expect(result.reconcile).toContain('다음 달의 변화');
          }
          expect(new Set([...result.careerOptions.map(x=>x.title), ...result.moreCareers]).size).toBe(7);
          const stable = JSON.stringify([result.careerOptions, result.moreCareers, result.yearReading, result.timing, result.foundation]);
          baseline ??= stable;
          expect(stable).toBe(baseline);
          const bad = { personality:'월지의 본기는 '+wrong+'입니다.', money:'월지의 본기는 '+facts.월지+'로 봅니다.',
            overview:'미등록 文字', love:'월지는 '+facts.월지본기+'입니다.' };
          expect(Object.keys(review(bad,bad,s).clean)).toEqual([]);
        }
      }
    }
  }
  expect(seen.size).toBe(1440);
}, 120000);
