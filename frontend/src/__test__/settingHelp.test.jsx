import { expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SajuPage } from '../pages/saju';

test.each([
  [false, '대운 계산용 성별', 'female', '출생 시각'],
  [true, '북교점 기준', 'true', '평균 노드'],
])('explains %s settings without changing the selection', async (stars, label, value, phrase) => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <SajuPage stars={stars} />
    </MemoryRouter>,
  );
  const btn = screen.getByRole('button', { name: label + ' 도움말' });
  const field = screen.getByRole('combobox', { name: label });
  const panel = document.getElementById(btn.getAttribute('aria-controls'));
  expect(panel).not.toBeVisible();
  expect(btn).toHaveAttribute('type', 'button');
  await user.selectOptions(field, value);
  await user.click(btn);
  expect(btn).toHaveAttribute('aria-expanded', 'true');
  expect(panel).toBeVisible();
  expect(panel).toHaveTextContent(phrase);
  await user.click(btn);
  expect(panel).not.toBeVisible();
  await user.keyboard('{Enter}{Escape}');
  expect(btn).toHaveAttribute('aria-expanded', 'false');
  expect(field).toHaveValue(value);
});
