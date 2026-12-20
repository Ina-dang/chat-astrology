import { afterEach, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { SajuResultPage } from '../pages/saju';
import { readingParagraph } from '../pages/saju/chapters';
import { calculateSaju } from '../../api/_tools.js';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});
test('keeps dialogue breaks, distinct labels and user quotes while folding repeated labels', () => {
  const reply = '첫마디 [보통]\n두 번째 [보통]\n반격 [보통]';
  expect(readingParagraph(reply, 'personality')).toBe('첫마디\n두 번째\n반격 [보통]');
  expect(readingParagraph(reply, 'personal')).toBe(reply);
  expect(readingParagraph('첫 문장 [보통]. 다음 문장 [보통].', 'practice')).toBe('첫 문장. 다음 문장. [보통]');
  const mixed = '근거 [보통] 가설 [낮음]';
  expect(readingParagraph(mixed)).toBe(mixed);
  expect(readingParagraph('「월지 본기 비견」와 「달」', 'cross')).toBe('「월지 본기 비견」과 「달」');
  expect(readingParagraph('「월지 본기 편재」과 「달」', 'cross')).toBe('「월지 본기 편재」와 「달」');
});

test('excludes stale consent and unsubmitted answers from ordinary readings', async () => {
  const input = {
    birth: '2003-03-14', birthTime: '11:02', calendarType: 'solar', timeUnknown: false,
    leapMonth: false, context: { question: 'stale' }, consent: true, includeStars: true,
  };
  const mock = vi.spyOn(axios, 'post').mockImplementation(async (url, body) => ({
    data: { code: 'OK', data: url.endsWith('/result') ? calculateSaju(body) : {} },
  }));
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={[{ pathname: '/saju/result', state: { input } }]}>
    <SajuResultPage />
  </MemoryRouter>);
  await user.click(await screen.findByText(/내 상황과 질문 더하기/));
  await user.type(screen.getByLabelText('궁금한 점'), 'private');
  await user.click(screen.getByRole('button', { name: 'AI 종합 해석 보기' }));
  expect(mock.mock.calls.at(-1)[0]).toMatch(/interpretation$/);
  for (const [, body] of mock.mock.calls)
    expect(JSON.stringify(body)).not.toMatch(/stale|private|context|consent|includeStars/);
});
test('renders AI chapters with evidence and keeps optional combined and private readings out of storage', async () => {
  const input = {
    birth: '2003-03-14',
    birthTime: '11:02',
    calendarType: 'solar',
    timeUnknown: false,
    leapMonth: false,
    place: { lat: 37.5, lon: 127, zone: 'Asia/Seoul' },
  };
  const mock = vi.spyOn(axios, 'post').mockImplementation(async (url, body) => {
    const data = url.endsWith('/result')
      ? calculateSaju(body)
      : {
          overview: '요약문',
          feedbackTicket: 'test-ticket',
          verdict: '결론',
          foundation: '월령의 도움과 뿌리 위치',
          lifeArc: '배웠던 놀이를 나중에 가르쳐 보는 이야기',
          turningPoint: '같은 장면에서 조건이 바뀌어요.',
          strengths: '강점 본문',
          balance: '약점',
          guidance: '생활',
          limitation: '제약',
          career: '첫 번째 길 · 독립 제작\n업무 장면\n\n두 번째 길 · 전시와 문화\n관객을 만나요.\n\n직접 비교해 보기\n작은 예시',
          careerOptions: ['독립 제작','전시와 문화'].map(title=>({ title, basis:'월간', god:'정재', fit:'안정적인 일정', cost:'잦은 변경' })),
          moreCareers: ['편집자','음악감독','회계사','원예기술자','철도 및 지하철기관사'],
          cross: '두 차트 해석',
          personal: '[입력한 상황]에 맞춘 답변',
          quality: {
            complete: true, characters: 4532, repaired: true, issues: [], attempts: 2,
            defaulted: 2, annual: { written: 5, total: 5, missing: [] },
            sources: { stars: true, personal: true },
            checks: [{ chapter: '2030년', reason: '누락된 항목을 작성', resolved: true }],
          },
          evidence: { foundation: ['태어난 달의 중심 글자'], cross: ['달의 위치를 확인한 자료'] },
        };
    return { data: { code: 'OK', data } };
  });
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[{ pathname: '/saju/result', state: { input, fromBook: true } }]}>
      <SajuResultPage />
    </MemoryRouter>,
  );
  const stars = await screen.findByRole('checkbox', { name: /별자리 함께 읽기/ });
  expect(stars).not.toBeChecked();
  await user.click(stars);
  await user.click(screen.getByText(/내 상황과 질문 더하기/));
  await user.type(screen.getByLabelText('궁금한 점'), 'private text');
  await user.click(screen.getByRole('checkbox', { name: /전송하는 데 동의/ }));
  await user.click(screen.getByRole('button', { name: 'AI 종합 해석 보기' }));
  expect(mock.mock.calls.at(-1)[1]).toMatchObject({
    depth: 'deep',
    includeStars: true,
    consent: true,
    context: { question: 'private text' },
  });
  const section = await screen.findByText('사주와 별자리 함께 읽기');
  await user.click(section);
  const inside = within(section.parentElement);
  await user.click(inside.getByText('이 장에 사용한 자료 보기'));
  expect(inside.getByText('달의 위치를 확인한 자료')).toBeVisible();
  expect(screen.getByText(/검토 후 보완함/)).toBeVisible();
  expect(screen.getByText(/연도별 AI 해설 5\/5개/)).toBeVisible();
  expect(screen.getByText(/2개 항목은 낮음으로/)).toBeVisible();
  await user.click(screen.getByText('작성 과정과 점검 기록'));
  expect(screen.getByText(/2030년 · 보완 완료/)).toBeVisible();
  expect(screen.getByText(/사주 · 별자리 · 입력한 상황 포함/)).toBeVisible();
  expect(screen.getByText(/AI에 2회 요청/)).toBeVisible();
  await user.click(screen.getByText('일간의 힘과 격국은 어떻게 읽었을까?'));
  const foundation = screen.getByText('일간의 힘과 격국은 어떻게 읽었을까?').parentElement;
  expect(foundation.querySelector('p')).toBeVisible();
  expect(foundation).toHaveTextContent('월령의 도움과 뿌리 위치');
  expect(within(foundation).getByRole('heading', { name: '명식에서 확인한 근거' })).toBeVisible();
  expect(within(foundation).getByRole('heading', { name: 'AI가 풀어 본 의미' })).toBeVisible();
  expect(within(foundation).getAllByText('태어난 달의 중심 글자')).toHaveLength(1);
  await user.click(screen.getByText('시기마다 바뀌는 역할'));
  expect(screen.getByText('배웠던 놀이를 나중에 가르쳐 보는 이야기')).toBeVisible();
  await user.click(screen.getByText('선택이 달라지는 순간'));
  expect(screen.getByText('같은 장면에서 조건이 바뀌어요.')).toBeVisible();
  await user.click(screen.getByText('일과 직업'));
  expect(screen.getByText('업무 장면')).toBeVisible();
  const calls = mock.mock.calls.length;
  const extra = screen.getByRole('list',{name:'추가 직업'});
  expect(within(extra).getAllByRole('listitem')).toHaveLength(5);
  expect(within(extra).getByText('편집자')).toBeVisible();
  for (const label of ['명리 근거','몰입 조건','소진 조건','적성 평가'])
    expect(screen.getAllByText(label)).toHaveLength(2);
  expect(mock).toHaveBeenCalledTimes(calls);
  for (const name of ['첫 번째 길 · 독립 제작', '두 번째 길 · 전시와 문화', '직접 비교해 보기'])
    expect(screen.getByRole('heading', { name })).toBeVisible();
  expect(JSON.stringify(sessionStorage)).not.toMatch(/private text|요약문|두 차트 해석/);
  expect(screen.getByRole('form', {name:'해석 평가'})).toBeVisible();
  expect(JSON.stringify(sessionStorage)).not.toContain('test-ticket');
}, 12000);
