import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ReadingGuide, Glossed, LibraryDictionary } from '../components/reading/ReadingGuide';
import { aliases, terms } from '../components/reading/terms';
import { BalanceGuide, MarkerGuide } from '../pages/saju/SajuGuide';
import { calculateSaju } from '../../api/_tools.js';

beforeEach(() => sessionStorage.clear());
beforeAll(() => {
  // jsdom does not implement the native modal lifecycle.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterAll(() => {
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});

test('the glossary resolves aliases in the selected subject and supports keyboard access', async () => {
  const user = userEvent.setup();
  const page = render(
    <ReadingGuide subject="사주">
      <Glossed text="신강한 일간은 일간과 일간지, 조후용신을 살펴요." />
    </ReadingGuide>,
  );
  expect(screen.getAllByRole('button', { name: '일간 뜻 보기' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: '신강 뜻 보기' })).toBeVisible();
  screen.getByRole('button', { name: '조후용신 뜻 보기' }).focus();
  await user.keyboard('{Enter}');
  const dialog = within(screen.getByRole('dialog', { name: '조후용신' }));
  expect(dialog.getByText(terms.사주.조후용신)).toBeVisible();
  await user.click(dialog.getByText('다른 용어 찾기'));
  await user.click(dialog.getByText('별자리'));
  await user.type(dialog.getByRole('searchbox'), 'asc');
  await user.click(dialog.getByText('상승점'));
  expect(dialog.getByText(terms.별자리.상승점)).toBeVisible();
  await user.click(dialog.getByLabelText('용어 풀이 닫기'));
  expect(screen.queryByRole('dialog')).toBeNull();
  await user.click(screen.getByText('전문 풀이'));
  expect(screen.queryByRole('button', { name: '신강 뜻 보기' })).toBeNull();
  page.unmount();
  render(<ReadingGuide subject="타로">test</ReadingGuide>);
  expect(screen.getByText('전문 풀이')).toHaveAttribute('aria-pressed', 'true');
});

test('explains confidence and day stems, and restores original signs in expert mode', async () => {
  const user = userEvent.setup();
  render(<ReadingGuide subject="사주">
    <Glossed text="[낮음] 일간 기토와 월지 未, 정미(丁未)" />
  </ReadingGuide>);
  expect(screen.getByRole('button', { name: '월지 뜻 보기' }).parentElement).toHaveTextContent(/월지 미, 정미$/);
  expect(screen.getByRole('button', { name: '기토 뜻 보기' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: '[낮음] 뜻 보기' }));
  expect(screen.getByText(terms.사주['[낮음]'])).toBeVisible();
  await user.click(screen.getByLabelText('용어 풀이 닫기'));
  await user.click(screen.getByText('전문 풀이'));
  expect(screen.getByText(/월지 미\(未\), 정미\(丁未\)/)).toBeVisible();
});

test('shows each real marker once and identifies the matching pillar without asserting a prediction', async () => {
  const result = calculateSaju({
    calendarType: 'solar',
    birth: '1993-07-07',
    birthTime: '19:45',
    timeUnknown: false,
  });
  const user = userEvent.setup();
  render(
    <ReadingGuide subject="사주">
      <MarkerGuide result={result} />
      <BalanceGuide />
    </ReadingGuide>,
  );
  await user.click(screen.getByText('내 사주의 상징 · 신살'));
  expect(screen.queryByText('역마살')).toBeNull();
  const marker = screen.getByRole('button', { name: '화개살' });
  await user.click(marker);
  expect(screen.getByText(terms.사주.화개살)).toBeVisible();
  await user.click(screen.getByText('내 사주에 왜 있나요?'));
  expect(screen.getByText(/태어난 해의 아래 글자 유.*태어난 날의 아래 글자가 축/)).toBeVisible();
  await user.click(marker);
  expect(marker).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByText('나에게 필요한 기운을 찾는 법'));
  for (const method of ['억부용신', '조후용신', '통관용신', '병약용신']) {
    await user.click(screen.getByText(method));
    expect(screen.getByText(terms.사주[method])).toBeVisible();
  }
});

test('mixed chapters open the correct dictionary and keep expert mode plain', async () => {
  const user = userEvent.setup();
  render(<ReadingGuide subject="사주">
    <Glossed extra="별자리" text="축술미 삼형과 북교점은 11하우스에서 읽어요. 통근과 편인, 진 노드." />
  </ReadingGuide>);
  for (const [term, subject, key] of [['삼형', '사주', '삼형'], ['북교점', '별자리', '북교점'],
    ['축술미', '사주', '축미술'], ['하우스', '별자리', '하우스'], ['진 노드', '별자리', '진 노드']]) {
    await user.click(screen.getByRole('button', { name: term + ' 뜻 보기' }));
    expect(screen.getByText(terms[subject][key])).toBeVisible();
    await user.click(screen.getByLabelText('용어 풀이 닫기'));
  }
  await user.click(screen.getByText('전문 풀이'));
  expect(screen.queryByRole('button', { name: /뜻 보기/ })).toBeNull();
});
test('every alternate spelling points to a definition within its subject', () => {
  for (const [subject, list] of Object.entries(aliases)) {
    for (const name of Object.values(list)) expect(terms[subject][name]).toBeTruthy();
  }
});

test('the library can look up tarot cards in English without birth data', async () => {
  const user = userEvent.setup();
  render(<LibraryDictionary />);
  await user.click(screen.getByText(/타로 용어 사전/));
  await user.click(screen.getByText('타로'));
  await user.type(screen.getByRole('searchbox'), 'the fool');
  await user.click(screen.getByText('광대'));
  expect(screen.getByText(/The Fool/)).toHaveTextContent(/정방향.*역방향/);
  await user.click(screen.getByRole('button', { name: '용어 풀이 닫기' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
