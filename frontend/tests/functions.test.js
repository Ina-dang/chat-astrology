// @vitest-environment node
import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

test('keeps tests out of Vercel routes and checks the project function budget', () => {
  const files = readdirSync(new URL('../api/', import.meta.url), { recursive: true })
    .map((file) => file.replaceAll('\\', '/'));
  const routes = files.filter((path) =>
    !path.split('/').some((part) => part.startsWith('_') || part.startsWith('.')) &&
    /\.(?:js|cjs|mjs|ts|py|go|rb)$/.test(path) && !path.endsWith('.d.ts'),
  );
  expect(files.filter((path) => /\.(test|spec)\./.test(path))).toEqual([]);
  expect(routes).toContain('saju/interpretation.js');
  expect(routes, routes.join(', ')).toHaveLength(new Set(routes).size);
  expect(routes.length, routes.join(', ')).toBeLessThanOrEqual(12);
});
