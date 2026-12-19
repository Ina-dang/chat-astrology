import { type CSSProperties, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';
import {
  cards,
  CardId,
  createReading,
  positionNames,
  readReading,
  saveReading,
  Spread,
  spreadPositions,
  spreadTitles,
  inquiries,
} from './tarot';
import { rememberQuestion } from './privateQuestion';
import { savedBirth } from '@/pages/saju/chapters';
import '@/pages/saju/ReadingPanels.scss';

const TarotPage = () => {
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const [saved] = useState(savedBirth);
  const [reading, setReading] = useState(() => readReading() ?? createReading());
  const [simpleMode, setSimpleMode] = useState(() => sessionStorage.getItem('tarot.simple.v1') === 'true');
  const positions = spreadPositions[reading.spread];
  const count = positions.length;

  useEffect(() => saveReading(reading), [reading]);
  useEffect(() => sessionStorage.setItem('tarot.simple.v1', String(simpleMode)), [simpleMode]);

  const selectCard = (id: CardId) => {
    setReading((previous) => {
      if (previous.selected.some((card) => card.id === id) || previous.selected.length === count) {
        return previous;
      }
      const orientation = Math.random() < 0.5 ? 'upright' : 'reversed';
      return { ...previous, selected: [...previous.selected, { id, orientation }] };
    });
  };

  const changeSpread = (spread: Spread) =>
    setReading({
      ...createReading(spread),
      inquiry:
        spread === 'career'
          ? 'career'
          : spread === 'relationship'
            ? 'relationship'
            : spread === 'choice'
              ? 'change'
              : reading.inquiry,
      combine: reading.combine,
    });

  return (
    <main className="Pages TarotPage">
      <Headers title="타로카드" />
      <Sections>
        <h2>카드를 어떻게 읽을까요?</h2>
        <fieldset className="SpreadPicker">
          <legend>카드 수</legend>
          <label>
            <input type="radio" checked={reading.spread === 'one'} onChange={() => changeSpread('one')} />한
            장 · 지금의 핵심
          </label>
          <label>
            <input type="radio" checked={reading.spread === 'three'} onChange={() => changeSpread('three')} />
            세 장 · 과거 / 현재 / 흐름
          </label>
          {(Object.keys(spreadTitles) as Spread[]).slice(2).map((id) => (
            <label key={id}>
              <input type="radio" checked={reading.spread === id} onChange={() => changeSpread(id)} />
              {spreadTitles[id]}
            </label>
          ))}
        </fieldset>
        <div className="ReadingPanel">
          <label>
            질문 주제{' '}
            <select
              value={reading.inquiry ?? 'general'}
              onChange={(e) => setReading({ ...reading, inquiry: e.target.value as keyof typeof inquiries })}
            >
              {Object.entries(inquiries).map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            내 질문 · 선택
            <textarea
              maxLength={240}
              autoComplete="off"
              placeholder={reading.spread === 'choice' ? 'A와 B를 각각 정해 주세요.' : '무엇을 알고 싶나요?'}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <p>
            질문은 이 탭에서만 보여 드려요. 새로고침하면 질문은 사라져요. 결과에서 선택한 주제에 맞는 질문을
            제안해요.
          </p>
          {saved ? (
            <label>
              <input
                type="checkbox"
                checked={!!reading.combine}
                onChange={(e) => setReading({ ...reading, combine: e.target.checked })}
              />{' '}
              이 탭의 출생 정보로 사주{saved.place && !saved.timeUnknown ? '와 별자리' : ''}도 함께 계산하기
            </label>
          ) : (
            <p>사주 입력을 먼저 마치면 두 풀이를 함께 볼 수 있어요.</p>
          )}
        </div>
        <p role="status">
          {reading.selected.length} / {count}장 선택됨
        </p>
        <div className={`TarotSlots is-${reading.spread}`}>
          {positions.map((position, index) => {
            const selected = reading.selected[index];
            return (
              <figure key={position}>
                <figcaption>{positionNames[position]}</figcaption>
                {selected ? (
                  <>
                    <img
                      className={selected.orientation === 'reversed' ? 'is-reversed' : undefined}
                      src={cards[selected.id].image}
                      alt={`${cards[selected.id].name} ${selected.orientation === 'upright' ? '정방향' : '역방향'}`}
                      decoding="async"
                      height="180"
                      width="120"
                    />
                    <p>
                      {cards[selected.id].name} · {selected.orientation === 'upright' ? '정방향' : '역방향'}
                    </p>
                  </>
                ) : (
                  <div className="EmptyCard">{index + 1}번째 카드</div>
                )}
              </figure>
            );
          })}
        </div>
        <label className="ModeToggle">
          <input
            type="checkbox"
            checked={simpleMode}
            onChange={(event) => setSimpleMode(event.target.checked)}
          />
          카드를 겹치지 않고 보기
        </label>
        <p id="deck-help">
          {simpleMode ? '전체 카드를 격자로 보고 고르세요.' : '펼친 카드를 좌우로 넘겨 골라 주세요.'} 선택한
          카드와 방향은 결과까지 유지됩니다.
        </p>
        <div
          className={`TarotDeck${simpleMode ? ' is-simple' : ''}`}
          role="group"
          aria-label="78장 타로카드 덱"
          aria-describedby="deck-help"
        >
          {reading.deck.map((id, index) => {
            const selected = reading.selected.some((card) => card.id === id);
            return (
              <button
                key={id}
                type="button"
                className="card"
                style={
                  { '--card-index': index, '--card-tilt': `${((index % 5) - 2) * 0.7}deg` } as CSSProperties
                }
                aria-label={`${index + 1}번째 카드 선택`}
                aria-pressed={selected}
                disabled={selected || reading.selected.length === count}
                onClick={() => selectCard(id)}
              >
                <img
                  src="/images/library/card-back.svg"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  height="120"
                  width="80"
                />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="Button"
          disabled={reading.selected.length !== count}
          onClick={() =>
            navigate('/tarot/result', {
              state: { reading: { ...reading, questionId: rememberQuestion(question) } },
            })
          }
        >
          풀이 보기
        </button>
        <button
          type="button"
          className="Button"
          onClick={() => {
            setReading(createReading(reading.spread));
            setQuestion('');
          }}
        >
          새 리딩 시작
        </button>
      </Sections>
      <Footer />
    </main>
  );
};

export { TarotPage };
