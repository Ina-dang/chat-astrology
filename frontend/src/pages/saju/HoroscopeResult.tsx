import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';
import { getApiEndpoint, requestErrorMessage } from '@/tools';
import { currentYear, savedBirth, type Birth } from './chapters';

type Point = { name: string; lon: number; speed: number; ratio: number | null; house: number | null };
type Aspect = { a: string; b: string; name: string; orb: number; phase: string };
type Chart = {
  points: Point[];
  cusps: number[];
  aspects: Aspect[];
  day: boolean;
  node: string;
  year: number;
  calendar: { solarDate: string; birthTime: string; zone: string; offset: string };
  turns: {
    date: string;
    repeats: string[];
    moving: string;
    target: string;
    aspect: string;
    theme: string;
    reading: string;
  }[];
};
const signs =
  'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ');
const korean = '양 황소 쌍둥이 게 사자 처녀 천칭 전갈 사수 염소 물병 물고기'.split(' ');
const glyphs = '☉ ☽ ☿ ♀ ♂ ♃ ♄ ♅ ♆ ♇ ☊ ⚸ ⚷ ⊗ Vx'.split(' ');
const labels = [
  '태양',
  '달',
  '수성',
  '금성',
  '화성',
  '목성',
  '토성',
  '천왕성',
  '해왕성',
  '명왕성',
  '북교점',
  '릴리스',
  '키론',
  '포르투나',
  '버텍스',
  '상승점',
  '하강점',
  '중천',
  '천저',
];
const areas = [
  '자기표현',
  '돈과 가치',
  '학습과 대화',
  '가정과 뿌리',
  '창작과 즐거움',
  '일과 생활 습관',
  '파트너십',
  '공동 자원과 신뢰',
  '탐구와 여행',
  '직업과 평판',
  '모임과 비전',
  '휴식과 내면',
];
const approaches = [
  '먼저 행동하기',
  '꾸준히 유지하기',
  '묻고 연결하기',
  '돌보고 보호하기',
  '나를 드러내기',
  '세부를 다듬기',
  '서로 조율하기',
  '깊이 파고들기',
  '새로운 관점 찾기',
  '오래 갈 구조 만들기',
  '기존 규칙에 질문하기',
  '다른 사람의 감각에 공감하기',
];
const prompts = [
  '첫인상을 관리하느라 내 입장을 뒤늦게 말하고 있지는 않나요?',
  '남이 정한 가격과 내가 생각하는 내 시간의 가치는 얼마나 다른가요?',
  '최근 들은 말을 내 방식대로 해석하기 전에 되물어 본 적이 있나요?',
  '가족이 중요하게 여긴 규칙 중 지금도 내게 맞는 것은 무엇인가요?',
  '누가 알아주지 않아도 계속 만들고 싶은 것이 있나요?',
  '매번 의지로 버티는 일을 일상의 어느 순서에 넣을 수 있을까요?',
  '상대가 알아서 맞춰 주길 바라는 조건을 실제로 말한 적이 있나요?',
  '함께 쓰는 돈이나 시간에 대해 서로 다르게 이해한 약속이 있나요?',
  '내 확신을 뒤집을 수 있는 경험을 일부러 찾아본 적이 있나요?',
  '지금의 직함을 빼면 어떤 성과로 기억되고 싶나요?',
  '내가 속한 모임에서 남의 계획을 돕는 일과 내 제안을 꺼내는 일의 비중은 어떤가요?',
  '쉬고 싶을 때 일정을 비우는 대신 혼자 더 많은 일을 떠안지는 않나요?',
];
const pad = (n: number) => String(n).padStart(2, '0');
const arc = (x: number) => {
  const mins = Math.round(x * 60);
  return Math.floor(mins / 60) + '°' + pad(mins % 60) + '′';
};
const sign = (lon: number) => Math.floor(Math.round(lon * 60) / 1800) % 12;
const zodiac = (lon: number) => signs[sign(lon)] + ' ' + arc((Math.round(lon * 60) % 1800) / 60);
const ordinal = (i: number) => String(i) + (['th', 'st', 'nd', 'rd'][i] ?? 'th');
function speedLine(p: Point) {
  const s = Math.round(Math.abs(p.speed) * 3600);
  const ratio = p.ratio ?? 0;
  return (
    p.name +
    ': ' +
    (p.speed < 0 ? '−' : '') +
    Math.floor(s / 3600) +
    '°' +
    pad(Math.floor(s / 60) % 60) +
    '′' +
    pad(s % 60) +
    '″ (' +
    (p.speed < 0 ? 'Retrograde' : ratio > 1.15 ? 'Fast' : ratio < 0.85 ? 'Slow' : 'Average') +
    ', ' +
    ratio.toFixed(2) +
    '× avg speed)'
  );
}
function report(c: Chart) {
  const rows = c.aspects.map(
    (a) => a.a + ' ' + a.name + ' ' + a.b + ' (Orb: ' + arc(a.orb) + ', ' + a.phase + ')',
  );
  return [
    [
      '천체와 축',
      c.points.map(
        (p) =>
          p.name +
          ' in ' +
          zodiac(p.lon) +
          (p.house
            ? (p.speed < 0 && p.ratio !== null ? ', Retrograde' : '') + ', in ' + ordinal(p.house) + ' House'
            : ''),
      ),
    ],
    ['12 하우스', c.cusps.map((x, i) => ordinal(i + 1) + ' House in ' + zodiac(x))],
    ['행성 간 각', rows.filter((_, i) => c.points.slice(0, 10).some((p) => p.name === c.aspects[i].a))],
    ['축과 보조점의 각', rows.filter((_, i) => c.points.slice(10).some((p) => p.name === c.aspects[i].a))],
    ['일일 이동 속도', c.points.filter((p) => p.ratio !== null).map(speedLine)],
  ] as [string, string[]][];
}
function Wheel({ c }: { c: Chart }) {
  const asc = c.cusps[0];
  function xy(lon: number, r: number) {
    const a = ((180 + asc - lon) * Math.PI) / 180;
    return { x: 180 + r * Math.cos(a), y: 180 + r * Math.sin(a) };
  }
  const line = (a: number, b: number, r: number, s: number) => {
    const p = xy(a, r),
      q = xy(b, s);
    return <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
  };
  const nodes = c.points
    .slice(0, 13)
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.lon - b.lon);
  const drawn: { x: number; y: number }[] = [];
  return (
    <svg
      className="Wheel"
      viewBox="0 0 360 360"
      role="img"
      aria-label="출생 차트. 각 천체와 하우스의 수치는 아래 목차에 있습니다."
    >
      <g stroke="#967337" fill="none">
        {[176, 172, 143, 81, 61].map((r) => (
          <circle key={r} r={r} cx="180" cy="180" />
        ))}
        {Array.from({ length: 72 }, (_, i) => (
          <g key={i} strokeWidth={i % 6 === 0 ? 1 : 0.6}>
            {line(i * 5, i * 5, 172, i % 6 ? 168 : 143)}
          </g>
        ))}
        {c.cusps.map((n, i) => (
          <g key={i} stroke={i % 3 ? '#bda985' : '#513259'} strokeWidth={i % 3 ? 0.7 : 1.7}>
            {line(n, n, 61, 143)}
          </g>
        ))}
        {c.aspects
          .filter((a) => nodes.some((n) => n.name === a.a))
          .map((a) => (
            <g
              key={a.a + a.b}
              opacity=".55"
              strokeWidth=".8"
              stroke={['Square', 'Opposition'].includes(a.name) ? '#ab4a30' : '#28507a'}
            >
              {line(
                c.points.find((p) => p.name === a.a)!.lon,
                c.points.find((p) => p.name === a.b)!.lon,
                61,
                61,
              )}
            </g>
          ))}
      </g>
      <g textAnchor="middle" dominantBaseline="central" fill="#533962">
        {Array.from('♈♉♊♋♌♍♎♏♐♑♒♓').map((s, i) => (
          <text key={s} {...xy(i * 30 + 15, 156)} fontSize="16">
            {s}︎
          </text>
        ))}
        {c.cusps.map((x, i) => (
          <text key={i} {...xy(x + ((c.cusps[(i + 1) % 12] - x + 360) % 360) / 2, 71)} fontSize="11">
            {i + 1}
          </text>
        ))}
        {nodes.map((n) => {
          const pos =
            [130, 112, 94]
              .map((r) => xy(n.lon, r))
              .find((p) => drawn.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 16)) ?? xy(n.lon, 94);
          drawn.push(pos);
          return (
            <g key={n.name}>
              <title>{n.name + ' ' + zodiac(n.lon)}</title>
              <circle {...{ cx: xy(n.lon, 142).x, cy: xy(n.lon, 142).y }} r="2" />
              <text {...pos} fontSize="16">
                {glyphs[n.i]}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
type Turn = Chart['turns'][number];

function SkySummary({ c }: { c: Chart }) {
  const node = c.points[10];
  return (
    <>
      <div className="SkyOverview">
        <Wheel c={c} />
        <dl className="ChartKeys">
          {[0, 1, 15, 10].map((i) => {
            const p = c.points[i];
            return (
              <div key={p.name}>
                <dt>{labels[i]}</dt>
                <dd>
                  <strong>{korean[sign(p.lon)]}자리</strong>
                  <span>{arc((Math.round(p.lon * 60) % 1800) / 60)}</span>
                  {p.house && <small>{p.house}하우스</small>}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <div className="NorthNote">
        <small>북교점이 가리키는 방향</small>
        <h3>
          {areas[node.house! - 1]} · {approaches[sign(node.lon)]}
        </h3>
        <p>{prompts[node.house! - 1]}</p>
      </div>
      <details>
        <summary>태양과 달의 해석</summary>
        {[0, 1].map((i) => {
          const p = c.points[i];
          return (
            <article key={p.name}>
              <h4>
                {labels[i]} · {areas[p.house! - 1]}
              </h4>
              <p>
                {i ? '편안함을 느끼는 조건' : '주도적으로 선택하는 방식'}을 {korean[sign(p.lon)]}자리의 ‘
                {approaches[sign(p.lon)]}’와 연결해 읽습니다. {prompts[p.house! - 1]}
              </p>
            </article>
          );
        })}
      </details>
      <details>
        <summary>북교점과 하우스 축</summary>
        <p>
          {c.node === 'mean' ? '평균' : '진'} 북교점은 {korean[sign(node.lon)]}자리 {node.house}하우스에
          있습니다. ‘{areas[node.house! - 1]}’에서 새로 시도할 수 있는 일은 무엇인가요?
        </p>
        <dl className="AxisList">
          {c.points.slice(15).map((p, i) => (
            <div key={p.name}>
              <dt>
                {labels[i + 15]} · {p.name}
              </dt>
              <dd>
                {korean[sign(p.lon)]}자리 {arc((Math.round(p.lon * 60) % 1800) / 60)}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

function Transit({ t, chart }: { t: Turn; chart: Chart }) {
  const target = chart.points.find((p) => p.name === t.target)!;
  const area = target.house ? areas[target.house - 1] : target.name === 'MC' ? '직업과 평판' : '자기표현';
  return (
    <details className="Transit">
      <summary>
        <span>
          <time dateTime={t.date}>{t.date}</time>
          <strong>{t.theme}</strong>
          <span className="TransitArea">{area}</span>
        </span>
      </summary>
      <p className="Angle" lang="en">
        {t.moving} {t.aspect} {t.target}
      </p>
      <p>{t.reading}</p>
      {t.repeats.length > 0 && (
        <div className="RepeatDates">
          <span>같은 각을 다시 지나는 날</span>
          {t.repeats.map((date) => (
            <time dateTime={date} key={date}>
              {date}
            </time>
          ))}
        </div>
      )}
    </details>
  );
}

function Timeline({
  c,
  year,
  setYear,
  error,
}: {
  c: Chart;
  year: number;
  setYear: (year: number) => void;
  error: string;
}) {
  const [selected, setSelected] = useState(c.year);
  const turns = c.turns.filter((t) => t.date.startsWith(String(selected)));
  return (
    <div className="Timeline">
      <div className="PeriodHeader">
        <h3>인생의 변곡점</h3>
        <label>
          <select
            aria-label="변곡점 탐색 시작 연도"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {Array.from(
              { length: currentYear() + 6 - Number(c.calendar.solarDate.slice(0, 4)) },
              (_, i) => currentYear() + 5 - i,
            ).map((n) => (
              <option key={n} value={n}>
                {n}–{n + 4}
              </option>
            ))}
          </select>
        </label>
      </div>
      {c.year !== year ? (
        !error && <p role="status">선택한 시기를 계산하고 있습니다.</p>
      ) : (
        <>
          <div className="YearStrip" role="group" aria-label="변곡점 연도 선택">
            {Array.from({ length: 5 }, (_, i) => c.year + i).map((n) => (
              <button type="button" key={n} aria-pressed={selected === n} onClick={() => setSelected(n)}>
                {n}
              </button>
            ))}
          </div>
          <p className="Hint">출생지 기준의 예상 시점입니다. 실제 사건을 예측하지 않습니다.</p>
          <div className="Transits" aria-live="polite">
            {!turns.length && <p>{selected}년에 시작하는 변곡점이 없습니다.</p>}
            {turns.map((t) => (
              <Transit key={t.date + t.moving + t.target} t={t} chart={c} />
            ))}
          </div>
          <details>
            <summary>선정 기준과 한계</summary>
            <p>
              목성부터 명왕성 및 북교점을 7일 간격으로 탐색해 태양·달·ASC·MC·북교점과 0°, 90°, 180°를 통과하는
              시점과 토성 회귀를 좁힙니다.
            </p>
            <p>
              같은 천체가 같은 지점과 같은 각을 여러 번 이루면 첫 날짜에 묶습니다. 회귀·합·느린 행성을 우선해
              연간 최대 두 건을 표시합니다. 짧은 역행 구간이나 접점은 놓칠 수 있습니다.
            </p>
          </details>
        </>
      )}
    </div>
  );
}

const pageSize = 5;
function ChartRows({ title, rows, showLabels }: { title: string; rows: string[]; showLabels: boolean }) {
  const [page, setPage] = useState(0);
  const first = page * pageSize;
  const pages = Math.ceil(rows.length / pageSize);
  return (
    <details className="ChartRows">
      <summary>
        <span>{title}</span>
        <small>{rows.length}개</small>
      </summary>
      <div aria-live="polite">
        {rows.slice(first, first + pageSize).map((line, j) => {
          const parts = showLabels ? line.split(', ') : line.split(' (');
          return (
            <div className="ChartLine" key={line}>
              {showLabels && <b>{labels[first + j]}</b>}
              <div lang="en">
                <span>{parts[0].replace(/ House/g, '\u00a0House')}</span>
                {parts.length > 1 && (
                  <small>
                    {parts
                      .slice(1)
                      .join(' · ')
                      .replace(/\)$/, '')
                      .replace(/ House/g, '\u00a0House')}
                  </small>
                )}
              </div>
            </div>
          );
        })}
        {!rows.length && <p>해당하는 각이 없습니다.</p>}
      </div>
      {pages > 1 && (
        <div className="ChartPager">
          <button
            type="button"
            aria-label={title + ' 이전 페이지'}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            이전
          </button>
          <span role="status">
            {page + 1} / {pages}
          </span>
          <button
            type="button"
            aria-label={title + ' 다음 페이지'}
            disabled={page === pages - 1}
            onClick={() => setPage(page + 1)}
          >
            다음
          </button>
        </div>
      )}
    </details>
  );
}
function ChartRecord({ c }: { c: Chart }) {
  const [notice, setNotice] = useState('');
  const groups = report(c);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        groups.map(([, lines]) => lines.join('\n')).join('\n\n') +
          '\n\n이 차트를 분석해서 인생의 변곡점을 알려줘.',
      );
      setNotice('차트 원문과 질문을 복사했습니다.');
    } catch {
      setNotice('복사 권한을 확인해 주세요.');
    }
  };
  return (
    <div className="ChartRecord">
      {groups.map(([title, rows], i) => (
        <ChartRows key={title} title={title} rows={rows} showLabels={i === 0} />
      ))}
      <button className="Button" type="button" onClick={copy}>
        차트와 변곡점 질문 복사
      </button>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
export function HoroscopeResult() {
  const location = useLocation();
  const [input] = useState<Birth | null>(() => location.state?.input ?? savedBirth());
  const [year, setYear] = useState(input?.node && input.year ? input.year : currentYear());
  const [c, setChart] = useState<Chart | null>(null);
  const [error, setError] = useState('');
  const [retry, again] = useState(0);
  const [view, setView] = useState(0);
  useEffect(() => {
    if (!input?.place || input.timeUnknown) {
      setError('출생 시각과 위치를 먼저 입력해 주세요.');
      return;
    }
    const controller = new AbortController();
    setError('');
    axios
      .post(getApiEndpoint('horoscope'), { ...input, year }, { signal: controller.signal, timeout: 20000 })
      .then(({ data }) => {
        if (data?.code !== 'OK' || data.data?.cusps?.length !== 12) throw Error();
        if (!controller.signal.aborted) setChart(data.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(requestErrorMessage(e, '차트를 계산할 수 없습니다.'));
      });
    return () => controller.abort();
  }, [input, retry, year]);
  return (
    <main className="Pages SajuResultPage Stars">
      <Headers title="별자리 출생 차트" />
      <Sections>
        {!c && !error && <p role="status">태어난 순간의 하늘을 계산하고 있어요.</p>}
        {error && (
          <div role="alert">
            {error}
            {input?.place && !input.timeUnknown && (
              <button className="Button" onClick={() => again((v) => v + 1)}>
                다시 계산하기
              </button>
            )}
          </div>
        )}
        {c && (
          <>
            <div className="Edition">
              <span>IV · THE NATAL CHART</span>
              <h2>{korean[sign(c.points[0].lon)]}자리의 태양</h2>
              <p>
                <time>
                  {c.calendar.solarDate} · {c.calendar.birthTime}
                </time>{' '}
                <span className="Zone">· {c.calendar.zone}</span>
              </p>
            </div>
            <div className="ChartNav" role="group" aria-label="차트 목차">
              {['핵심 해석', '변곡점', '차트 원문'].map((label, i) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={view === i}
                  aria-controls="sky-page"
                  onClick={() => setView(i)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div id="sky-page">
              {view === 0 && <SkySummary c={c} />}
              {view === 1 && <Timeline key={c.year} c={c} year={year} setYear={setYear} error={error} />}
              {view === 2 && <ChartRecord c={c} />}
              <details>
                <summary>출생지와 계산 기준</summary>
                <p>
                  {c.calendar.zone} (UTC{c.calendar.offset}) · 위도 {input?.place?.lat}° · 경도{' '}
                  {input?.place?.lon}°
                </p>
                <p>
                  열대황도 · 지구 중심 · 플라시두스 · {c.node === 'mean' ? '평균' : '진'} 북교점 · 평균 달
                  원지점 릴리스. 속도는 하루 이동량이며 평균 배율은 참고값입니다. 각도와 시기는 계산 방식에
                  따라 차이가 납니다.
                </p>
                <p>포르투나는 {c.day ? '낮 · ASC + 달 − 태양' : '밤 · ASC + 태양 − 달'} 기준입니다.</p>
              </details>
            </div>
          </>
        )}
        <div className="ReadingLinks">
          <Link className="OtherVolume" to="/horoscope" state={{ input: input && { ...input, year } }}>
            출생 정보 수정하기
          </Link>
          <Link className="OtherVolume" to="/saju" state={{ input }}>
            같은 정보로 사주 읽기 →
          </Link>
        </div>
      </Sections>
      <Footer showCoffeeLink />
    </main>
  );
}
