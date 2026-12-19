// @vitest-environment node
import { expect, test } from 'vitest';
import { transitReading } from '../api/_transitReadings.js';

test('each supported transit has its own text, including both returns', () => {
  const seen = new Set();
  for (const moving of ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'North Node']) {
    for (const target of ['Sun', 'Moon', 'ASC', 'MC', 'North Node', 'Saturn']) {
      if (target === 'Saturn' && moving !== 'Saturn') continue;
      const aspects = target === 'Saturn' ? ['Conjunction'] : ['Conjunction', 'Square', 'Opposition'];
      for (const aspect of aspects) {
        const text = transitReading(moving, target, aspect);
        expect(text).toMatch(/\S/);
        expect(seen.has(text)).toBe(false);
        seen.add(text);
      }
    }
  }
  expect(seen.size).toBe(91);
});
