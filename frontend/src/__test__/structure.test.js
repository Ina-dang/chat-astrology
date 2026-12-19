// @vitest-environment node
import { test, expect } from 'vitest';
import { calculateSaju } from '../../api/_tools.js';
import { nature, symbols } from '../../api/_symbols.js';
import { LunarUtil } from 'lunar-typescript';
import { terms } from '../components/reading/terms';
const input = { calendarType: 'solar', birth: '2000-01-01', birthTime: '05:00', timeUnknown: false };
test('all sixty combinations have names, scenes and defined markers', () => {
  const names = new Set();
  for (const hanja of LunarUtil.JIA_ZI) {
    const n = nature(hanja);
    expect(n.hanja && n.scene && n.name).toBeTruthy();
    names.add(n.name);
    const list = symbols(
      ['년주', '월주', '일주', '시주'].map((label, i) => ({ label, hanja: i === 0 ? '甲子' : hanja })),
    );
    for (const s of list) expect(terms.사주[s.name], s.name).toBeTruthy();
  }
  expect(names.size).toBe(30);
});
test('does not convert missing time into a recommendation', () => {
  const chart = calculateSaju({ ...input, timeUnknown: true });
  expect(chart.structure.choices.every((c) => !c.element)).toBe(true);
  const full = calculateSaju(input);
  expect(full.structure.choices[1].element).toBe('화');
  expect(new Set(Object.values(full.structure.choices[1].roles)).size).toBe(5);
  expect(chart.structure.synthesis.primary).toBeNull();
  expect(full.structure.synthesis.items).toHaveLength(5);
  expect(full.structure.indicators[0]).toMatch(/^절입 후 \d+일/);
});
