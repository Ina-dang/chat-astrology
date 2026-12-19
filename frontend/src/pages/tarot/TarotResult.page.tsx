import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Footer, Headers, Sections, SharedButtons } from '@/components';
import { getApiEndpoint } from '@/tools';
import { ReadingGuide, Term } from '@/components/reading/ReadingGuide';
import { useReading } from '@/components/reading/useReading';
import {
  cards,
  CardId,
  isReading,
  Orientation,
  positionNames,
  readReading,
  Reading,
  spreadPositions,
  spreadTitles,
} from './tarot';
import { CardCompanion } from './CardCompanion';

interface ResultCard {
  id: CardId;
  interpretation: string;
  scene: string;
  theme: string;
  keywords: string[];
  name: string;
  nameEn: string;
  orientation: Orientation;
  position: keyof typeof positionNames;
}

interface Result {
  cards: ResultCard[];
  summary: string | null;
  source: { deck: string; images: string; keywords: string };
  spread: Reading['spread'];
}

function CardReading({ card }: { card: ResultCard }) {
  const { easy } = useReading();
  const arcana = cards[card.id].arcana === 'major' ? '메이저 아르카나' : '마이너 아르카나';
  const title = (
    <h3>
      {positionNames[card.position]} · {card.name}
    </h3>
  );
  const description = (
    <>
      <p className="Keywords">
        <Term name={card.orientation === 'upright' ? '정방향' : '역방향'} /> · {card.keywords.join(' · ')}
      </p>
      {!easy && (
        <p>
          {card.nameEn} · <Term name={arcana} />
        </p>
      )}
      <p>{card.scene}</p>
      <p className="CardMeaning">{card.interpretation}</p>
    </>
  );
  return card.position === 'focus' ? (
    <section>
      {title}
      {description}
    </section>
  ) : (
    <details>
      <summary>{title}</summary>
      {description}
    </details>
  );
}

function SpreadGuide({ reading }: { reading: Reading }) {
  const { easy } = useReading();
  const directions = new Set(reading.selected.map((card) => card.orientation));
  return (
    <p className="SpreadGuide">
      {easy ? (
        <>
          {reading.spread === 'one'
            ? '한 장으로 지금의 핵심을 살펴봐요.'
            : reading.spread === 'three'
              ? '왼쪽부터 과거와 현재, 앞으로의 가능성을 읽어요.'
              : spreadTitles[reading.spread] + ' · 뽑은 순서대로 각 자리의 뜻을 따라가세요.'}
          <br />
          {directions.has('upright') && (
            <>
              똑바로 놓인 카드는 <Term name="정방향" />
            </>
          )}
          {directions.size === 2 && ', '}
          {directions.has('reversed') && (
            <>
              거꾸로 놓인 카드는 <Term name="역방향" />
            </>
          )}
          이에요.
        </>
      ) : (
        <>
          {spreadTitles[reading.spread]} <Term name="스프레드" /> · Rider–Waite–Smith
        </>
      )}
    </p>
  );
}

const TarotResultPage = () => {
  const location = useLocation();
  const [reading] = useState<Reading | null>(() => {
    const value = location.state?.reading ?? readReading();
    return isReading(value) && value.selected.length === spreadPositions[value.spread].length ? value : null;
  });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!reading) return;
    const controller = new AbortController();
    setError(false);
    setResult(null);

    axios
      .post(
        getApiEndpoint('tarot/result'),
        { spread: reading.spread, cards: reading.selected },
        { signal: controller.signal, timeout: 15000 },
      )
      .then(({ data: response }) => {
        const data = response?.data as Result | undefined;
        if (
          response?.code !== 'OK' ||
          data?.spread !== reading.spread ||
          data.cards?.length !== reading.selected.length ||
          !data.cards.every(
            (card, index) =>
              card.id === reading.selected[index].id &&
              card.orientation === reading.selected[index].orientation &&
              card.position === spreadPositions[reading.spread][index] &&
              [card.scene, card.theme, card.interpretation].every((s) => typeof s === 'string' && s.trim()),
          )
        ) {
          throw new Error('Invalid tarot response');
        }
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });

    return () => controller.abort();
  }, [reading, attempt]);

  return (
    <main className="Pages TarotResultPage">
      <Headers title="타로 풀이" />
      <Sections>
        {!reading ? (
          <p role="alert">선택한 카드가 없습니다. 먼저 리딩 방식을 고르고 카드를 선택해 주세요.</p>
        ) : (
          <ReadingGuide subject="타로">
            <div className="TarotSpread">
              <h2>선택한 카드의 이야기</h2>
              <SpreadGuide reading={reading} />
              <div className={`TarotSlots is-${reading.spread}`}>
                {reading.selected.map((selected, index) => {
                  const position = spreadPositions[reading.spread][index];
                  const direction = selected.orientation === 'upright' ? '정방향' : '역방향';
                  return (
                    <figure key={selected.id}>
                      <figcaption>{positionNames[position]}</figcaption>
                      <img
                        className={selected.orientation === 'reversed' ? 'is-reversed' : undefined}
                        src={cards[selected.id].image}
                        alt={`${cards[selected.id].name} ${direction}`}
                        decoding="async"
                        height="300"
                        width="200"
                      />
                      <p>
                        <Term name={cards[selected.id].name} /> <span>{direction}</span>
                      </p>
                    </figure>
                  );
                })}
              </div>
            </div>
            <div className="TarotReading">
              {!result && !error && <p role="status">선택한 카드의 풀이를 불러오고 있습니다.</p>}
              {error && (
                <div role="alert">
                  <p>풀이를 불러오지 못했습니다. 선택한 카드와 방향은 그대로 유지됩니다.</p>
                  <button type="button" className="Button" onClick={() => setAttempt((value) => value + 1)}>
                    같은 카드로 다시 시도
                  </button>
                </div>
              )}
              {result && (
                <>
                  {result.summary && (
                    <section className="SpreadReading">
                      <h3>
                        {reading.spread === 'three'
                          ? '세 장을 함께 읽으면'
                          : spreadTitles[reading.spread] + ' 함께 읽기'}
                      </h3>
                      <p>{result.summary}</p>
                    </section>
                  )}
                  {result.spread === 'one' && <CardReading card={result.cards[0]} />}
                  <SharedButtons
                    compact
                    label="풀이 나누기"
                    title="나답서 타로 리딩"
                    text={result.cards
                      .map(
                        (card) =>
                          `${positionNames[card.position]}: ${card.name} · ${card.orientation === 'upright' ? '정방향' : '역방향'} — ${card.theme}`,
                      )
                      .join('\n\n')}
                    url={new URL('/tarot', window.location.origin).toString()}
                  />
                  <CardCompanion reading={reading} cards={result.cards} />
                  {result.spread !== 'one' &&
                    result.cards.map((card) => <CardReading key={card.position} card={card} />)}
                  <details className="TarotSource">
                    <summary>카드 데이터 출처</summary>
                    <p>{result.source.deck}</p>
                    <p>키워드: {result.source.keywords}</p>
                    <p>이미지: {result.source.images}</p>
                    <p>
                      그림은 똑바로 세워 묘사했습니다. 역방향은 카드에 따라 지연, 지나침, 해소 등으로
                      읽습니다.
                    </p>
                    <Link to="/sources">해설 기준과 참고 문헌</Link>
                  </details>
                </>
              )}
            </div>
            <p className="TarotNote">
              앞으로의 흐름은 지금의 선택에 따라 달라질 수 있습니다. 타로는 자기 성찰을 위한 참고이며
              의료·법률·재정 판단을 대신하지 않습니다.
            </p>
          </ReadingGuide>
        )}
        <Link className="ReturnToDeck" to="/tarot">
          카드 선택으로 돌아가기
        </Link>
      </Sections>
      <Footer showCoffeeLink />
    </main>
  );
};

export { TarotResultPage };
