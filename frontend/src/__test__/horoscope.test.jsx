import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { currentYear } from '../pages/saju/chapters';
import { SajuPage } from '../pages/saju';
import { HoroscopeResult } from '../pages/saju/HoroscopeResult';

beforeEach(() => sessionStorage.clear());

test('hides the year picker in both books', () => {
  for (const stars of [true, false]) {
    const { unmount } = render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/', state: { input: { birth: '1993-07-07', year: 1993, node: 'mean' } } },
        ]}
      >
        <SajuPage stars={stars} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('combobox', { name: /기준 연도|탐색 시작/ })).toBeNull();
    unmount();
  }
});
test('opens a compact chart, uses the current five years, and copies all pages of the original', async () => {
  const user = userEvent.setup();
  const year = currentYear();
  const input = {
    year: year - 1,
    node: 'mean',
    birth: '1993-07-07',
    birthTime: '19:35',
    calendarType: 'solar',
    timeUnknown: false,
    place: { lat: 37.5, lon: 127, zone: 'Asia/Seoul' },
  };
  const names = [
    'Sun',
    'Moon',
    'Mercury',
    'Venus',
    'Mars',
    'Jupiter',
    'Saturn',
    'Uranus',
    'Neptune',
    'Pluto',
    'North Node',
    'Lilith',
    'Chiron',
    'Fortune',
    'Vertex',
    'ASC',
    'DSC',
    'MC',
    'IC',
  ];
  const data = {
    calendar: {
      solarDate: input.birth,
      birthTime: input.birthTime,
      zone: input.place.zone,
      offset: '+09:00',
    },
    day: true,
    node: 'true',
    year,
    cusps: Array.from({ length: 12 }, (_, i) => i * 30),
    points: names.map((name, i) => ({
      name,
      lon: i * 18,
      house: i < 15 ? (i % 12) + 1 : null,
      speed: 1,
      ratio: i < 13 ? 1 : null,
    })),
    aspects: [],
    turns: [
      {
        date: `${year}-03-04`,
        moving: 'Saturn',
        aspect: 'Square',
        target: 'MC',
        theme: '재정비',
        reading: '역할을 점검해 보세요.',
        repeats: [`${year}-09-10`],
      },
    ],
  };
  const post = vi.spyOn(axios, 'post').mockImplementation(async (_, body) => ({
    data: { code: 'OK', data: body.year === year ? data : { ...data, year: body.year, turns: [] } },
  }));
  render(
    <MemoryRouter initialEntries={[{ pathname: '/horoscope/result', state: { input } }]}>
      <HoroscopeResult />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('button', { name: '핵심 해석' })).toHaveAttribute('aria-pressed', 'true');
  expect(document.querySelectorAll('details[open]')).toHaveLength(0);
  const help = screen.getByText('북교점(North Node)이란?');
  const explanation = screen.getByText(/남쪽에서 북쪽으로/);
  expect(explanation).not.toBeVisible();
  await user.click(help);
  expect(explanation).toBeVisible();
  await user.click(help);
  expect(explanation).not.toBeVisible();
  await user.click(screen.getByRole('button', { name: '변곡점' }));
  expect(screen.getByText('역할을 점검해 보세요.')).not.toBeVisible();
  await user.click(screen.getByText('재정비'));
  expect(screen.getByRole('button', {name: '사각 뜻 보기'})).toBeVisible();
  await user.click(screen.getByRole('button', {name: '전문 풀이'}));
  expect(screen.getByText('Saturn Square MC')).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
  expect(screen.getByText(`${year}-09-10`)).toBeVisible();
  expect(screen.queryByRole('combobox', { name: /기준 연도/ })).toBeNull();
  expect(post.mock.calls[0][1]).toMatchObject({ year, node: 'true' });
  await user.click(screen.getByText('출생지와 계산 기준'));
  expect(screen.getByText(/북교점\(진 노드\)/)).toBeVisible();
  await user.click(screen.getByText('출생지와 계산 기준'));
  expect(screen.getByText(year + 4 + '년')).toBeVisible();
  expect(screen.queryByText(year + 5 + '년')).toBeNull();
  await user.click(screen.getByRole('button', { name: '차트 원문' }));
  expect(document.querySelectorAll('details[open]')).toHaveLength(0);
  await user.click(screen.getByText('천체와 축'));
  expect(screen.getByText('태양')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '천체와 축 다음 페이지' }));
  expect(screen.getByText('목성')).toBeVisible();
  expect(screen.queryByText('태양')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '차트와 변곡점 질문 복사' }));
  const copy = await navigator.clipboard.readText();
  expect(copy).toContain('Sun in Aries');
  expect(copy).toContain('IC in Aquarius');
  expect(copy).toContain(`${year}~${year + 4}년의 주요 변곡점`);
});
