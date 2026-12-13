import { afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MainPage } from '../pages/common/Main.page';

afterEach(() => vi.unstubAllGlobals());

test.each([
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
