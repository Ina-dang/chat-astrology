import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { FortunePage, FortuneResultPage } from '../pages/fortune';
import handler from '../../api/fortune/result/[id].js';

beforeEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, '', '/fortune/result');
});

const renderResult = () =>
  render(
    <MemoryRouter initialEntries={[window.location.pathname + window.location.search]}>
      <Routes>
        <Route path="/fortune" element={<FortunePage />}>
          <Route path="result" element={<FortuneResultPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

test('opening a cookie recovers after a network error and prevents duplicate draws', async () => {
  const get = vi
    .spyOn(axios, 'get')
    .mockRejectedValueOnce(new axios.AxiosError('Network Error', 'ERR_NETWORK'))
    .mockResolvedValueOnce({ data: { code: 'OK', data: { id: 1 } } });
  const view = render(
    <MemoryRouter>
      <FortunePage />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('button', { name: '오늘의 운세 확인하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('인터넷 연결');
  await userEvent.dblClick(screen.getByRole('button', { name: '다시 시도하기' }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('button', { name: /여는 중/ })).toBeDisabled();
  expect(get).toHaveBeenCalledTimes(2);
  view.unmount();
  expect(get.mock.calls[1][1].signal.aborted).toBe(true);
});

test('reveals the draw in place without fetching the message a second time', async () => {
  window.history.replaceState({}, '', '/fortune');
  const get = vi.spyOn(axios, 'get').mockResolvedValue({
    data: { code: 'OK', data: { id: 3, message: '오늘의 한 문장' } },
  });
  renderResult();
  const footer = screen.getByRole('navigation', { name: '서비스 안내' });
  expect(screen.queryByRole('group', { name: '결과 공유' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: '오늘의 운세 확인하기' }));
  expect(await screen.findByText('오늘의 한 문장')).toBeInTheDocument();
  expect(get).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('navigation', { name: '서비스 안내' })).toBe(footer);
  expect(screen.getByRole('group', { name: '결과 공유' })).toBeInTheDocument();
});

test('retries the original shared cookie after a timeout', async () => {
  window.history.replaceState({}, '', '/fortune/result?id=1');
  const get = vi
    .spyOn(axios, 'get')
    .mockRejectedValueOnce(new axios.AxiosError('timeout', 'ECONNABORTED'))
    .mockResolvedValueOnce({ data: { code: 'OK', data: { id: 1, message: '같은 쿠키' } } });
  renderResult();
  expect(await screen.findByRole('alert')).toHaveTextContent('응답 시간');
  await userEvent.click(screen.getByRole('button', { name: '다시 시도하기' }));
  expect(await screen.findByText('같은 쿠키')).toBeVisible();
  expect(get.mock.calls[1][0]).toEqual(get.mock.calls[0][0]);
});

test('a shared result URL reloads the fortune and copies its summary', async () => {
  window.history.replaceState({}, '', '/fortune/result?id=1');
  vi.stubGlobal('alert', vi.fn());
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  vi.spyOn(axios, 'get').mockResolvedValue({
    data: { code: 'OK', data: { id: 1, message: '공유된 포춘쿠키' } },
  });

  renderResult();

  expect(screen.getByRole('status')).toHaveTextContent('불러오고 있습니다');
  expect(await screen.findByText('공유된 포춘쿠키')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '결과 요약과 링크 복사' }));
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('오늘의 포춘쿠키: 공유된 포춘쿠키'));
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/fortune/result?id=1'));
});

test('invalid shared IDs are rejected by the page and API', async () => {
  window.history.replaceState({}, '', '/fortune/result?id=invalid');
  const get = vi.spyOn(axios, 'get');

  renderResult();

  expect(screen.getByRole('alert')).toHaveTextContent('유효하지 않은');
  expect(screen.queryByRole('button', { name: '결과 요약과 링크 복사' })).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalled();

  let statusCode = 200;
  let body;
  await handler(
    { query: { id: '999999' } },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json(value) {
        body = value;
        return this;
      },
      send(value) {
        body = value;
        return this;
      },
    },
  );
  expect(statusCode).toBe(404);
  expect(body.code).toBe('NOT_FOUND');
});
