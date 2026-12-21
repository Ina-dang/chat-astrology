import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import html from '../../index.html?raw';
import { KakaoShareButton } from '../components/features/KakaoShareButton';
import { MainPage } from '../pages/common/Main.page';

test('the share card describes the current bookshelf and Kakao uses the same image', () => {
  const source = new DOMParser().parseFromString(html, 'text/html');
  const image = source.querySelector('meta[property="og:image"]');
  const alt = source.querySelector('meta[property="og:image:alt"]').content;
  expect(new URL(image.content).protocol).toBe('https:');
  expect(source.querySelector('meta[name="twitter:image"]').content).toBe(image.content);
  expect(source.querySelector('meta[name="twitter:image:alt"]').content).toBe(alt);

  const sendDefault = vi.fn();
  document.head.append(image);
  vi.stubGlobal('Kakao', { isInitialized: () => true, Share: { sendDefault } });
  try {
    const { container } = render(
      <MemoryRouter>
        <MainPage />
        <KakaoShareButton title="나답서" text="공유" url="https://chat-astrology.vercel.app/" />
      </MemoryRouter>,
    );
    const titles = Array.from(container.querySelectorAll('.spine .vert'), node => node.textContent);
    expect(titles).toHaveLength(4);
    expect(alt).toContain(titles.join(', '));
    fireEvent.click(screen.getByLabelText('카카오톡으로 결과 공유'));
    expect(sendDefault.mock.calls[0][0].content.imageUrl).toBe(image.content);
  } finally {
    image.remove();
    vi.unstubAllGlobals();
  }
});
