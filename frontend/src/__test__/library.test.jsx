import { afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MainPage } from '../pages/common/Main.page';

afterEach(() => vi.unstubAllGlobals());

test('an open volume follows the settled shelf size after rotation', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  let resize;
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect = disconnect;
  });
  const view = render(<MemoryRouter><MainPage /></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: '사주 펼치기' }));
  const shelf = view.container.querySelector('.Library');
  const stage = shelf.querySelector('.stage');
  Object.defineProperties(shelf, {
    clientWidth: { value: 844 },
    clientHeight: { value: 788, configurable: true },
  });
  resize();
  expect(stage).toHaveClass('wide');
  Object.defineProperty(shelf, 'clientHeight', { value: 390 });
  resize();
  expect(stage).toHaveClass('compact');
  expect(stage).not.toHaveClass('wide');
  expect(screen.getByRole('link', { name: /사주 명식 보기/ })).toHaveFocus();
  disconnect.mockClear();
  view.unmount();
  expect(disconnect).toHaveBeenCalled();
});

test.each([
  ['별자리', '출생 차트 보기', '/horoscope'],
  ['사주', '사주 명식 보기', '/saju'],
  ['타로', '타로 카드 펼치기', '/tarot'],
  ['포춘쿠키', '오늘의 포춘쿠키 열기', '/fortune'],
])('opens and closes the %s volume with reduced motion', async (name, action, href) => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const user = userEvent.setup();
  render(<MemoryRouter><MainPage /></MemoryRouter>);
  const spine = screen.getByRole('button', { name: name + ' 펼치기' });
  await user.click(spine);
  const link = screen.getByRole('link', { name: new RegExp(action) });
  expect(link).toHaveAttribute('href', href);
  expect(link).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(spine).toHaveFocus();
  expect(spine).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('link', { name: new RegExp(action) })).not.toBeInTheDocument();
});
