import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import { Footer } from '@/components';

test('only shows the external coffee link when the page opts in', () => {
  const coffee = { name: /개발자에게 커피 한 잔 선물하기/ };
  const view = render(<MemoryRouter><Footer /></MemoryRouter>);
  expect(screen.queryByRole('link', coffee)).toBeNull();

  view.rerender(<MemoryRouter><Footer showCoffeeLink /></MemoryRouter>);
  const link = screen.getByRole('link', coffee);
  expect(link).toHaveAttribute('href', 'https://buymeacoffee.com/inadang');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.getByRole('link', { name: '개인정보·서비스 안내' })).toHaveAttribute('href', '/privacy');
  expect(screen.getByRole('link', { name: '계산·카드 출처' })).toHaveAttribute('href', '/sources');
});
