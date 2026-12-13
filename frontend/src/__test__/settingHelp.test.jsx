import { expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SajuPage } from '../pages/saju';

test('keeps node settings off the birth form', () => {
  render(
    <MemoryRouter>
      <SajuPage stars />
    </MemoryRouter>,
  );
  expect(screen.queryByText(/북교점/)).toBeNull();
  expect(screen.queryByRole('option', { name: '평균 노드' })).toBeNull();
});

test('explains gender without changing the selection', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <SajuPage />
    </MemoryRouter>,
  );
  const btn = screen.getByRole('button', { name: '성별 도움말' });
  const field = screen.getByRole('combobox', { name: '성별' });

  expect(Array.from(field.options, (option) => option.text)).toEqual(['선택 안 함', '여성', '남성']);
  expect(field).toHaveValue('unknown');
  const panel = document.getElementById(btn.getAttribute('aria-controls'));
  expect(panel).not.toBeVisible();
  expect(btn).toHaveAttribute('type', 'button');
  await user.selectOptions(field, 'female');
  await user.click(btn);
  expect(btn).toHaveAttribute('aria-expanded', 'true');
  expect(panel).toBeVisible();
  expect(panel).toHaveTextContent('출생 시각');
  await user.click(btn);
  expect(panel).not.toBeVisible();
  await user.keyboard('{Enter}{Escape}');
  expect(btn).toHaveAttribute('aria-expanded', 'false');
  expect(field).toHaveValue('female');
});
