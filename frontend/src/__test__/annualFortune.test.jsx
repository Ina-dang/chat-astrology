import { afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SajuPage } from '../pages/saju';
import { annualFortune } from '../pages/saju/chapters';

afterEach(() => vi.useRealTimers());

test.each([
  ['2026-10-31T14:59:59Z', '올해운세', 2026],
  ['2026-10-31T15:00:00Z', '신년운세', 2027],
  ['2026-12-31T15:00:00Z', '신년운세', 2027],
  ['2028-02-29T14:59:59Z', '신년운세', 2028],
  ['2028-02-29T15:00:00Z', '올해운세', 2028],
])('uses the Seoul calendar at %s', (stamp, label, year) => {
  expect(annualFortune(new Date(stamp))).toEqual({ label, year });
});

test.each([
  [1, '신년운세', 2026],
  [2, '신년운세', 2026],
  [6, '올해운세', 2026],
  [12, '신년운세', 2027],
])('selects an automatic year in month %s without a year selector', async (month, label, year) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.UTC(2026, month - 1, 12));
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <SajuPage />
    </MemoryRouter>,
  );
  const field = () => screen.queryByRole('combobox', { name: '운세 기준 연도' });
  expect(field()).toBeNull();
  await user.click(screen.getByRole('button', { name: label }));
  expect(field()).toBeNull();
  expect(screen.getByText(year + '년 ' + label)).toBeVisible();
  await user.click(screen.getByRole('button', { name: '재물운' }));
  expect(field()).toBeNull();
});
