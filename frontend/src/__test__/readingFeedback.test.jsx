import { afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import axios from 'axios';
import { ReadingFeedback } from '../pages/saju/ReadingFeedback';

afterEach(() => vi.restoreAllMocks());
test('collects only the selected rating and optional details and confirms a single submission', async () => {
  const user = userEvent.setup();
  const post = vi.spyOn(axios,'post').mockResolvedValue({data:{code:'OK'}});
  render(<ReadingFeedback ticket="opaque" />);
  expect(screen.getAllByRole('radio')).toHaveLength(4);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  await user.click(screen.getByLabelText('보통'));
  expect(screen.getAllByRole('checkbox')).toHaveLength(8);
  await user.click(screen.getByLabelText('용어가 어려워요'));
  await user.click(screen.getByLabelText('너무 짧아요'));
  await user.type(screen.getByRole('textbox'), '예시가 더 필요해요');
  expect(post).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button',{name:'의견 보내기'}));
  expect(screen.getByRole('status')).toHaveTextContent('의견을 받았어요');
  expect(post).toHaveBeenCalledTimes(1);
  expect(post.mock.calls[0][0]).toMatch(/saju\/feedback$/);
  expect(post.mock.calls[0][1]).toEqual({ticket:'opaque',rating:2,reasons:['terms','short'],comment:'예시가 더 필요해요'});
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
test('keeps the comment on failure and allows retry without writing feedback to session storage', async () => {
  const user = userEvent.setup();
  const post = vi.spyOn(axios,'post').mockRejectedValueOnce({isAxiosError:true,response:{data:{code:'PRIVATE_TEXT'}}})
    .mockResolvedValueOnce({data:{code:'OK'}});
  render(<ReadingFeedback ticket="opaque" />);
  await user.click(screen.getByLabelText('만족'));
  await user.type(screen.getByRole('textbox'),'private');
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('alert')).toHaveTextContent('연락처');
  expect(screen.getByRole('textbox')).toHaveValue('private');
  expect(JSON.stringify(sessionStorage)).not.toContain('private');
  await user.clear(screen.getByRole('textbox'));
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('status')).toBeVisible();
  expect(post.mock.calls[1][1]).toEqual({ticket:'opaque',rating:3,reasons:[],comment:''});
});
