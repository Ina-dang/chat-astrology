import { getQuestion } from './privateQuestion';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiEndpoint } from '@/tools';
import { savedBirth, currentYear } from '@/pages/saju/chapters';
import type { SajuResult } from '@/pages/saju/SajuResult.page';
import type { Chart } from '@/pages/saju/HoroscopeResult';
import { compareCharts } from '@/pages/saju/compareCharts';
import { inquiries, type Reading } from './tarot';
import '@/pages/saju/ReadingPanels.scss';

const suits: Record<string, string> = {
  CUPS: '느낌을 살피기',
  PENTACLES: '기반 다지기',
  WANDS: '먼저 시도하기',
  SWORDS: '대화로 조율하기',
};
const prompt = {
  general: '오늘 내 선택을 바꿀 만한 단서는 무엇인가요?',
  career: '내가 바꿀 수 있는 업무 조건 한 가지는 무엇인가요?',
  relationship: '추측하고 있는 부분을 어떤 말로 물어볼까요?',
  money: '시간과 비용을 어디까지 쓸 수 있나요?',
  study: '배운 내용을 어떤 방식으로 시험해 볼까요?',
  change: '돌이킬 수 있는 작은 시도는 무엇인가요?',
};
const topics = { general: 0, career: 2, relationship: 4, money: 3, study: 5, change: 6 };
export function CardCompanion({
  reading,
  cards,
}: {
  reading: Reading;
  cards: { id: string; theme: string }[];
}) {
  const [birth] = useState(savedBirth);
  const [pair, setPair] = useState<{ s: SajuResult; c?: Chart }>();
  const [error, fail] = useState(false);
  const inquiry =
    reading.inquiry ??
    (reading.spread === 'career'
      ? 'career'
      : reading.spread === 'relationship'
        ? 'relationship'
        : reading.spread === 'choice'
          ? 'change'
          : 'general');
  const question = getQuestion(reading);
  const anchor = cards.find((card) => suits[card.id.split('_')[0]]);
  const signal = anchor && suits[anchor.id.split('_')[0]];
  useEffect(() => {
    if (!birth || !reading.combine) return;
    const controller = new AbortController();
    const get = (path: string) =>
      axios
        .post(
          getApiEndpoint(path),
          { ...birth, year: currentYear() },
          { signal: controller.signal, timeout: 22000 },
        )
        .then((r) => r.data.data);
    Promise.all([get('saju/result'), birth.place && !birth.timeUnknown ? get('horoscope') : undefined])
      .then(([s, c]) => {
        if (!s?.pillars) throw Error();
        if (!controller.signal.aborted) setPair({ s, c });
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [birth, reading.combine]);
  const row = pair?.c ? compareCharts(pair.s, pair.c)[topics[inquiry]] : null;
  return (
    <aside className="ReadingPanel">
      <h3>{inquiries[inquiry]} · 질문으로 돌아가기</h3>
      {question && <p>{question}</p>}
      <p>
        첫 카드의 ‘{cards[0].theme}’
        {cards.length > 1 ? '과 마지막 카드의 ‘' + cards[cards.length - 1].theme + '’' : ''}에 비추어 생각해
        보세요. {prompt[inquiry]}
      </p>
      {reading.combine && (
        <>
          <h4>출생 정보와 함께 읽기</h4>
          {error || !birth ? (
            <p>출생 정보를 확인하고 다시 시도해 주세요.</p>
          ) : !pair ? (
            <p role="status">출생 차트를 계산하고 있어요.</p>
          ) : pair.s.uncertain ? (
            <p>출생시간에 따라 명식이 달라져 비교를 보류해요.</p>
          ) : (
            <>
              <p>사주 · {pair.s.monthReading.reading}</p>
              {row && row.kind !== '판단 유보' && signal && anchor && (
                <p>
                  처음 나온 숫자·인물 카드 ‘{anchor.theme}’의 무늬를 ‘{signal}’로 읽었어요.{' '}
                  {row.first === signal && row.second === signal
                    ? '사주와 별자리 모두 같은 주제를 짚어요.'
                    : row.first === signal
                      ? '사주의 주제와 겹쳐요. 별자리의 ‘' + row.second + '’도 살펴보세요.'
                      : row.second === signal
                        ? '별자리와 같은 방향이에요. 사주의 ‘' + row.first + '’도 살펴보세요.'
                        : '두 차트와 다른 관점이니 지금 상황에 맞는지 살펴보세요.'}
                </p>
              )}
              {row && (
                <p>
                  별자리 · {row.star} / 사주 · {row.source} {row.god} · {row.kind}
                  <br />
                  {row.reading}
                </p>
              )}
              <p>
                카드가 던진 질문과 함께 해볼 일 ·{' '}
                {row && row.kind !== '판단 유보' ? row.action : pair.s.monthReading.question}
              </p>
              <Link to="/book" state={{ input: birth }}>
                종합서에서 더 살펴보기 →
              </Link>
            </>
          )}
        </>
      )}
    </aside>
  );
}
