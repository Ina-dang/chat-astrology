import axios from 'axios';
import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';
import { ReadingGuide, Glossed } from '@/components/reading/ReadingGuide';
import { getApiEndpoint, requestErrorMessage } from '@/tools';
import { savedBirth, currentYear, type Birth } from './chapters';
import type { SajuResult } from './SajuResult.page';
import type { Chart } from './HoroscopeResult';
import { compareCharts } from './compareCharts';
import './ReadingPanels.scss';

const questions: Record<string, string> = {
  직업: '일의 범위와 책임은 어디까지인가요?',
  돈: '이번 달 줄일 수 있는 고정 지출은 무엇인가요?',
  연애: '서로가 기대하는 만남의 빈도를 이야기했나요?',
  관계: '누구에게 도움을 요청하거나 거절할 때인가요?',
  이동: '환경이 달라져도 유지할 습관은 무엇인가요?',
  학습: '무엇을 배워 직접 써 볼 수 있을까요?',
};
const guides: Record<string, string> = {
  비견: '스스로 정할 기준',
  겁재: '함께 나눌 몫',
  식신: '반복해서 익힐 기술',
  상관: '새롭게 표현할 생각',
  정재: '꾸준히 관리할 자원',
  편재: '새로운 기회에 쓸 여유',
  정관: '지켜야 할 약속',
  편관: '부담을 나눌 방법',
  정인: '도움을 받아 배울 일',
  편인: '다른 각도로 볼 문제',
};
const names: Record<string, string> = {
  Sun: '태양',
  Moon: '달',
  ASC: '상승점',
  MC: '중천',
  'North Node': '북교점',
  Saturn: '토성',
  Jupiter: '목성',
  Uranus: '천왕성',
  Neptune: '해왕성',
  Pluto: '명왕성',
  Square: '사각',
  Opposition: '대립',
  Conjunction: '합',
};

function Timeline({ s, c }: { s: SajuResult; c: Chart }) {
  const [span, setSpan] = useState(5);
  const [index, select] = useState(0);
  const [month, choose] = useState(0);
  const [area, focus] = useState('직업');
  const { years, cycles, calendar, lifetime } = s.fortune;
  const format = new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: c.calendar.zone,
  });
  if (!calendar) return <p>월별 자료를 다시 불러와 주세요.</p>;
  const year = years[index],
    period = calendar[index][month];
  const turns = c.turns.filter((t) => t.at >= period.at && t.at < period.until);
  const date = (ms: number) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: c.calendar.zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(ms);
  const cycle = cycles.filter((x) => x.from <= date(period.at)).at(-1);
  const entering = cycles.find((x) => x.from > date(period.at) && x.from <= date(period.until - 1));
  return (
    <section className="ReadingPanel">
      <h3>해마다 달라지는 흐름</h3>
      <p>
        한 해는 봄이 시작되는 입춘부터 다음 입춘 직전까지예요. 날짜와 시각은 {c.calendar.zone} 기준이에요.
      </p>
      {[5, 10].map((n) => (
        <button
          key={n}
          aria-pressed={span === n}
          onClick={() => {
            setSpan(n);
            if (index >= n) select(0);
          }}
        >
          {n}년
        </button>
      ))}
      <details>
        <summary>평생 흐름과 대운 전환일</summary>
        {cycles.length ? (
          cycles.map((x) => (
            <p key={x.from}>
              {x.from}부터 {x.gan} 대운 · {guides[x.god]}
            </p>
          ))
        ) : (
          <p>대운을 보려면 사주 입력에서 성별과 시각을 선택해 주세요.</p>
        )}
        <p>출생 연도부터 해마다 한 살씩 더한 나이예요.</p>
        {lifetime.map((x, i) => (
          <p key={i}>
            {i}세 · {x.label}년 {x.gan} · {guides[x.god]}
          </p>
        ))}
      </details>
      <div role="group" aria-label="기준 연도">
        {years.slice(0, span).map((row, i) => (
          <button key={row.label} aria-pressed={index === i} onClick={() => select(i)}>
            {row.label} · {row.gan}
          </button>
        ))}
      </div>
      <h4>
        {year.label}년 · {guides[year.god]}
      </h4>
      <p>
        <Glossed text={year.god + ' · ' + (year.links.join(' / ') || '뚜렷한 글자 조합 없음')} />
      </p>
      <div role="group" aria-label="절입월">
        {calendar[index].map((x, i) => (
          <button key={x.at} aria-pressed={month === i} onClick={() => choose(i)}>
            {i === 11 ? '다음 1' : i + 2}월 · {x.label} (
            {c.turns.filter((t) => t.at >= x.at && t.at < x.until).length})
          </button>
        ))}
      </div>
      <p>괄호 안은 이 기간에 계산한 별자리 변곡점 수예요.</p>
      <article aria-live="polite">
        <h4>
          {period.label} · {period.gan} · {guides[period.god]}
        </h4>
        <p>
          {format.format(period.at)} ~ {format.format(period.until)} 직전
        </p>
        {cycle && (
          <p>
            이달 시작 대운 {cycle.gan} · {guides[cycle.god]}
          </p>
        )}
        {entering && (
          <p>
            {entering.from}부터 {entering.gan} 대운으로 바뀌어요.
          </p>
        )}
        <p>
          <Glossed text={period.god + ' · ' + (period.links.join(' / ') || '뚜렷한 글자 조합 없음')} />
        </p>
        <label>
          살펴볼 주제{' '}
          <select value={area} onChange={(e) => focus(e.target.value)}>
            {Object.keys(questions).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <p>
          {guides[period.god]}을 주제로 생각해 보세요. {questions[area]}
        </p>
        {c.comparison && (
          <p>
            입력한 첫 시각을 기준으로 계산한 예시예요. 특히 상승점과 중천에 연결된 날짜는 시각에 민감해요.
          </p>
        )}
        {!turns.length && <p>지정한 천체가 출생 차트와 합·사각·대립을 이루는 시점을 찾지 못했어요.</p>}
        {turns.map((t) => (
          <details key={t.at + t.moving + t.target}>
            <summary>
              {t.date} · {t.theme}
            </summary>
            <p>
              이동하는 {names[t.moving]} · 출생 차트의 {names[t.target]} · {names[t.aspect]}
            </p>
            <p>{t.reading}</p>
            <p>
              같은 각을 지나는 날 ·{' '}
              {c.turns
                .filter(
                  (x) =>
                    x.moving === t.moving &&
                    x.target === t.target &&
                    x.aspect === t.aspect &&
                    Math.abs(t.at - x.at) < 365 * 86400000,
                )
                .map((x) => x.date)
                .join(' / ')}
            </p>
          </details>
        ))}
        <p>
          행성이 뒤로 움직여 보이는 역행 등으로 같은 각을 여러 번 지날 수 있어요. 근사 계산이라 짧은 통과는
          누락될 수 있어요.
        </p>
      </article>
    </section>
  );
}

export function ReadingBook() {
  const location = useLocation();
  const [input] = useState<Birth | null>(() => location.state?.input ?? savedBirth());
  const [data, setData] = useState<{ s: SajuResult; c: Chart } | null>(null);
  const [attempt, retry] = useState(0),
    [error, fail] = useState('');
  const [filter, setFilter] = useState('전체');
  useEffect(() => {
    if (!input?.place || input.timeUnknown) return;
    const controller = new AbortController();
    const options = { signal: controller.signal, timeout: 35000 };
    const body = { ...input, year: currentYear(), timeline: true };
    fail('');
    Promise.all(['saju/result', 'horoscope'].map((url) => axios.post(getApiEndpoint(url), body, options)))
      .then(([a, b]) => {
        const s = a.data?.data,
          c = b.data?.data;
        if (!s?.fortune?.calendar || !c?.points) throw Error();
        if (!controller.signal.aborted) setData({ s, c });
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          fail(requestErrorMessage(err, '종합서를 만들 수 없어요. 입력 정보와 위치를 확인해 주세요.'));
      });
    return () => controller.abort();
  }, [input, attempt]);
  const rows = data ? compareCharts(data.s, data.c) : [];
  return (
    <main className="Pages SajuResultPage BookPage">
      <Headers title="나의 운명 종합서" />
      <Sections>
        <div className="ReadingPanel">
          <h2>사주와 별자리를 함께 읽기</h2>
          {!input?.place || input.timeUnknown ? (
            <p>
              비교하려면 사주 입력에서 출생 시각과 출생지를 알려 주세요. 현재 탭의 입력을 두 계산에 함께 써요.
            </p>
          ) : (
            <>
              <p>
                같은 출생 정보로 사주의 글자와 출생 차트의 별자리를 비교해요. 두 해석이 겹쳐도 예측이 더
                정확하다는 뜻은 아니에요.
              </p>
              {error ? (
                <p role="alert">
                  {error}
                  <button onClick={() => retry((n) => n + 1)}>다시 계산</button>
                </p>
              ) : !data ? (
                <p role="status">두 차트와 10년의 흐름을 계산하고 있어요.</p>
              ) : (
                <p>
                  {data.s.calendar.solarDate} · {data.c.calendar.birthTime} · {data.c.calendar.zone}
                </p>
              )}
            </>
          )}
          <Link to="/saju" state={{ input }}>
            출생 정보 입력·수정 →
          </Link>
        </div>
        {data && (
          <ReadingGuide subject="사주">
            <section className="ReadingPanel">
              <h3>생활 속 여덟 가지 주제</h3>
              <details>
                <summary>어떻게 비교했나요?</summary>
                <p>
                  주제마다 사주의 한 자리와 별자리 한 곳을 골라 비교한 나답서의 해석이에요. 사주는 십성을,
                  별자리는 불·흙·공기·물의 성질을 시도·기반·대화·감정으로 풀었어요. 같은 성질은 공통점, 시도와
                  감정 또는 기반과 대화는 다른 방향, 나머지는 보완으로 분류해요.
                </p>
              </details>
              {['전체', '공통점', '다른 방향', '서로 보완', '판단 유보'].map((x) => (
                <button key={x} aria-pressed={filter === x} onClick={() => setFilter(x)}>
                  {x} {rows.filter((row) => x === '전체' || row.kind === x).length}
                </button>
              ))}
              {rows
                .filter((r) => filter === '전체' || r.kind === filter)
                .map((r) => (
                  <article key={r.title}>
                    <h4>
                      {r.title} · {r.kind}
                    </h4>
                    <p>{r.reading}</p>
                    <p>
                      사주 · {r.source} <Glossed text={r.god} /> · {r.first}
                    </p>
                    <p>
                      별자리 · {r.star} · {r.second}
                    </p>
                    {r.kind !== '판단 유보' && <p>해볼 일 · {r.action}</p>}
                  </article>
                ))}
            </section>
            {data.s.uncertain ? (
              <p className="ReadingPanel">시간 범위 안에서 명식이 달라져 달력 해석을 보류해요.</p>
            ) : (
              <Timeline s={data.s} c={data.c} />
            )}
          </ReadingGuide>
        )}
        <div className="ReadingLinks">
          {data && !data.s.uncertain && (
            <Link className="OtherVolume" to="/saju/result" state={{ input, fromBook: true }}>
              AI로 두 차트 함께 읽기 · 옵션 확인 →
            </Link>
          )}
          <Link className="OtherVolume" to="/saju/result" state={{ input }}>
            사주 자세히
          </Link>
          <Link className="OtherVolume" to="/horoscope/result" state={{ input }}>
            별자리 자세히
          </Link>
          <Link className="OtherVolume" to="/tarot">
            타로와 함께 읽기
          </Link>
        </div>
      </Sections>
      <Footer />
    </main>
  );
}
