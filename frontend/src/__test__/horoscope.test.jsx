import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { HoroscopeResult } from '../pages/saju/HoroscopeResult';

beforeEach(() => sessionStorage.clear());

test('opens a compact chart, filters transits by year, and copies all pages of the original', async () => {
  const user = userEvent.setup();
  const input = {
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
    node: 'mean',
    year: 2026,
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
        date: '2026-03-04',
        moving: 'Saturn',
        aspect: 'Square',
        target: 'MC',
        theme: '재정비',
        reading: '역할을 점검해 보세요.',
        repeats: ['2026-09-10'],
      },
    ],
  };
  vi.spyOn(axios, 'post').mockResolvedValue({ data: { code: 'OK', data } });
  render(
    <MemoryRouter initialEntries={[{ pathname: '/horoscope/result', state: { input } }]}>
      <HoroscopeResult />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('button', { name: '핵심 해석' })).toHaveAttribute('aria-pressed', 'true');
  expect(document.querySelectorAll('details[open]')).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: '변곡점' }));
  expect(screen.getByText('역할을 점검해 보세요.')).not.toBeVisible();
  await user.click(screen.getByText('재정비'));
  expect(screen.getByText('2026-09-10')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '2027' }));
  expect(screen.queryByText('재정비')).not.toBeInTheDocument();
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
  expect(copy).toContain('인생의 변곡점');
});
