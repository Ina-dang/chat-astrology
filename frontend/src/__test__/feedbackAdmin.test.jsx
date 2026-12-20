import { afterEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Component } from '../pages/admin/FeedbackAdmin';
import { FeedbackReport } from '../pages/admin/FeedbackReport';

const entry = {
  tone: 'warm', rating: 4, characters: 3500, timestamp: Date.parse('2026-12-18T14:59:00Z'),
  reasons: ['terms'], comment: '설명이 좋았어요', version: '120',
};
const later = { ...entry, timestamp: entry.timestamp + 60000, tone: 'roast', rating: 1,
  reasons: ['terms', 'long'], characters: 4500, comment: '<img src=x> 의견' };
const ok = (data) => ({ ok: true, json: async () => ({ expires: Date.now() + 60000, ...data }) });
const denied = { ok:false, status:401 };
afterEach(() => vi.unstubAllGlobals());

test('keeps feedback behind login, joins pages, displays raw text safely and hides it on logout', async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn().mockResolvedValueOnce(denied).mockResolvedValueOnce(denied)
    .mockResolvedValueOnce(ok({})).mockResolvedValueOnce(ok({rows:[entry],cursor:'next'}))
    .mockResolvedValueOnce(ok({rows:[later]})).mockResolvedValueOnce(ok({}));
  vi.stubGlobal('fetch', fetcher);
  render(<Component />);
  await user.type(await screen.findByLabelText('관리자 키'), 'bad');
  await user.click(screen.getByText('로그인'));
  expect(await screen.findByRole('alert')).toHaveTextContent('관리자 키');
  expect(screen.queryByText('총 응답')).toBeNull();
  await user.type(screen.getByLabelText('관리자 키'), 'test-password');
  await user.click(screen.getByText('로그인'));
  expect(await screen.findByText(later.comment)).toBeVisible();
  expect(document.querySelector('article img')).toBeNull();
  expect(screen.getByText('50%')).toBeVisible();
  expect(screen.getByText('4,000자')).toBeVisible();
  expect(document.querySelector('article')).toHaveTextContent(later.comment);
  expect(document.querySelector('.ReportRank')).toHaveTextContent('용어가 어려워요2건');
  expect(JSON.parse(fetcher.mock.calls[4][1].body)).toEqual({action:'read',cursor:'next'});
  expect(JSON.stringify([localStorage,sessionStorage])).not.toContain('test-password');
  await user.click(screen.getByText('로그아웃'));
  expect(await screen.findByLabelText('관리자 키')).toBeVisible();
  expect(screen.queryByText(entry.comment)).toBeNull();
});

test('filters inclusively by Korean calendar day and voice, resets pagination, handles no matches', async () => {
  const user = userEvent.setup();
  render(<FeedbackReport rows={[later,...Array(10).fill(entry)]} refresh={vi.fn()} busy={false} />);
  await user.click(screen.getByText('다음'));
  expect(screen.getByText('2 / 2')).toBeVisible();
  fireEvent.change(screen.getByLabelText('시작일'), { target:{value:'2026-12-19'} });
  expect(screen.getByText(later.comment)).toBeVisible();
  expect(screen.queryByText(entry.comment)).toBeNull();
  await user.selectOptions(screen.getByLabelText('말투'),'warm');
  expect(screen.getByText(/조건에 맞는 평가가 없습니다/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('종료일'), { target:{value:'2026-12-18'} });
  expect(screen.getByRole('alert')).toBeVisible();
  await user.click(screen.getByText('초기화'));
  expect(screen.getByText('1 / 2')).toBeVisible();
  fireEvent.change(screen.getByLabelText('종료일'), { target:{value:'2026-12-18'} });
  expect(screen.queryByText(later.comment)).toBeNull();
  expect(screen.getAllByText(entry.comment)).toHaveLength(10);
});

test('clears rendered feedback after expiry without persisting it', async () => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({
    ok:true, json:async () => ({ rows:[entry], expires:Date.now()+300 }),
  }));
  render(<Component />);
  expect(await screen.findByText(entry.comment)).toBeVisible();
  await waitFor(() => expect(screen.queryByText(entry.comment)).toBeNull());
  expect(screen.getByLabelText('관리자 키')).toBeVisible();
  expect(JSON.stringify([localStorage,sessionStorage])).not.toContain(entry.comment);
});
