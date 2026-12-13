import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SajuPage } from '../pages/saju';
import { cities, searchCities } from '../pages/saju/cities';

beforeEach(() => sessionStorage.clear());

function setup(stars = false) {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <SajuPage stars={stars} />
    </MemoryRouter>,
  );
  return { user, input: screen.getByRole('combobox', { name: '출생지' }) };
}

test('searches Korean, initials and English and resolves each saved coordinate uniquely', () => {
  const places = searchCities('');
  expect(new Set(places.map((p) => p.name)).size).toBe(places.length);
  expect(new Set(Object.values(cities).map((p) => JSON.stringify(p))).size).toBe(places.length);
  for (const { lat, lon, zone } of Object.values(cities)) {
    expect(Math.abs(lat)).toBeLessThanOrEqual(90);
    expect(Math.abs(lon)).toBeLessThanOrEqual(180);
    expect(() => new Intl.DateTimeFormat('ko', { timeZone: zone })).not.toThrow();
  }
  expect(searchCities('ㅅㅇ')[0].name).toBe('서울');
  expect(searchCities('경기도 성남시')[0].name).toBe('경기 성남시');
  expect(searchCities('서울특별시 강남구')[0].name).toBe('서울 강남구');
  expect(searchCities('경기도 수원시')[0].name).toBe('수원');
  expect(searchCities('서울시 강남구')[0].name).toBe('서울 강남구');
  expect(searchCities('  .')).toEqual([]);
  expect(searchCities('LA')[0].name).toBe('로스앤젤레스');
  expect(searchCities('new YORK')[0].name).toBe('뉴욕');
});

test('distinguishes namesakes and prevents stale or unmatched locations on the optional form', async () => {
  const { user, input } = setup();
  expect(input).toBeValid();
  await user.type(input, '광주');
  expect(screen.getByRole('option', { name: /광주광역시/ })).toBeVisible();
  await user.click(screen.getByRole('option', { name: /경기 광주시/ }));
  expect(input).toHaveValue('경기 광주시');
  expect(screen.getByText(/37.40329/)).toBeVisible();
  await user.click(screen.getByText(/계산 방식 · 자시/));
  expect(screen.getByRole('checkbox', { name: /진태양시/ })).toBeChecked();
  await user.type(input, '없는도시');
  expect(screen.getByText(/일치하는 지역이 없어요/)).toBeVisible();
  expect(screen.queryByText(/37.40329/)).not.toBeInTheDocument();
  expect(input).toBeInvalid();
  await user.keyboard('{Escape}');
  expect(input).toHaveValue('경기 광주시');
  expect(input).toBeValid();
  await user.click(screen.getByRole('button', { name: '출생지 지우기' }));
  expect(input).toBeValid();
  expect(screen.getByText(/선택하지 않으면 한국 현지 시각/)).toBeVisible();
});

test('requires a location for a chart, supports keyboard choice and manual entry', async () => {
  const { user, input } = setup(true);
  expect(input).toBeInvalid();
  await user.type(input, 'New York');
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  expect(input).toHaveAttribute('aria-expanded', 'true');
  await user.keyboard('{ArrowDown}{Enter}');
  expect(input).toHaveValue('뉴욕');
  expect(screen.getByText(/America\/New_York/)).toBeVisible();
  expect(input).toBeValid();
  await user.click(screen.getByRole('button', { name: '좌표 직접 입력' }));
  expect(screen.getByLabelText('IANA 시간대')).toBeRequired();
  await user.click(screen.getByRole('button', { name: '출생지 지우기' }));
  expect(input).toBeInvalid();
});

test('adapts to the on-screen keyboard and dismisses it after selection', async () => {
  const viewport = Object.assign(new EventTarget(), { height: 600, offsetTop: 0 });
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('matchMedia', () => media);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('scrollBy', vi.fn());
  try {
    const { user, input } = setup(true);
    const control = input.closest('.PlaceControl');
    await user.type(input, '뉴욕');
    const height = () => control.style.getPropertyValue('--place-viewport');
    await waitFor(() => expect(height()).toBe('600px'));
    viewport.height = 280;
    viewport.dispatchEvent(new Event('resize'));
    await waitFor(() => expect(height()).toBe('280px'));
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(input).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(input).not.toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(height()).toBe('');
    expect(screen.getByText(/America\/New_York/)).toBeVisible();
  } finally {
    vi.unstubAllGlobals();
  }
});
