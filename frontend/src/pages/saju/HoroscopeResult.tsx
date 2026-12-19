import axios from 'axios';
import { TimeReport, type Comparison } from './TimeReport';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';
import { getApiEndpoint, requestErrorMessage } from '@/tools';
import { ReadingGuide, Term } from '@/components/reading/ReadingGuide';
import { useReading } from '@/components/reading/useReading';
import { aliases } from '@/components/reading/terms';
import { currentYear, savedBirth, type Birth } from './chapters';

type Point = {
  name: string;
  lon: number;
  speed: number;
  ratio: number | null;
  house: number | null;
};
type Aspect = { a: string; b: string; name: string; orb: number; phase: string };
export type Chart = {
  comparison?: Comparison;
  points: Point[];
  cusps: number[];
  aspects: Aspect[];
  day: boolean;
  node: string;
  year: number;
  calendar: { solarDate: string; birthTime: string; zone: string; offset: string };
  turns: {
    at:number;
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
type Guide = { kind: 'point' | 'house'; index: number };
const pointGuides: Record<number, [string, string]> = {
  0: [
    '태양 · 내가 중요하게 여기는 것',
    '흔히 말하는 ‘내 별자리’는 태어난 순간 태양이 있던 별자리예요. 점성술에서는 스스로 선택하고 이뤄 가고 싶은 목표를 살필 때 태양을 먼저 봐요. 태양이 놓인 하우스는 그 목표를 어디에서 드러내고 싶은지 읽는 단서예요.',
  ],
  1: [
    '달 · 마음이 편해지는 조건',
    '달은 생각보다 먼저 나오는 감정과 익숙한 반응을 상징해요. 겉으로 원하는 것과 막상 마음이 놓이는 조건이 다를 때, 태양과 달을 함께 보면 두 가지를 나누어 생각해 볼 수 있어요.',
  ],
  15: [
    '상승점 · 세상을 만나는 방식',
    '태어난 순간 출생지의 동쪽 지평선에 떠오르던 황도의 지점이에요. 이 차트에서 1하우스가 시작되는 자리라서, 낯선 상황에 처음 반응하는 방식이나 첫인상을 읽을 때 봐요.',
  ],
  10: [
    '북교점 · 새롭게 시도할 방향',
    '달이 태양의 겉보기 경로를 남쪽에서 북쪽으로 가로지르는 지점이에요. 점성술에서는 익숙한 방식에서 한 걸음 더 나아갈 방향을 생각할 때 봐요. 북교점이 위치한 하우스는 그 시도를 해 볼 생활 영역이에요.',
  ],
};
const houseGuides = [
  '처음 만난 사람에게 나를 소개하는 방식과 낯선 일에 뛰어들 때의 태도를 살펴봐요.',
  '내가 직접 벌고 관리하는 돈과 소유물, 시간과 재능에 매기는 가치를 다뤄요.',
  '가까운 사람과 말을 주고받는 습관, 일상에서 정보를 익히고 전달하는 방식을 봐요.',
  '가족과 집에서 익힌 생활 방식, 나에게 안정을 주는 공간과 소속감을 다뤄요.',
  '놀이와 창작, 연애처럼 마음이 끌려서 자발적으로 몰입하는 활동을 살펴봐요.',
  '매일 반복하는 업무와 돌봄, 생활 리듬을 유지하기 위해 만드는 습관을 봐요.',
  '연인과 동업자처럼 일대일로 맺는 관계에서 서로의 기대를 조율하는 방식을 다뤄요.',
  '함께 관리하는 돈과 책임, 깊은 관계에서 신뢰와 경계를 정하는 방식을 살펴봐요.',
  '여행이나 깊이 있는 공부, 다른 문화와의 만남을 통해 세상을 보는 관점이 어떻게 넓어지는지 봐요.',
  '사회에서 맡고 싶은 역할과 직업적 목표, 다른 사람에게 어떤 일로 기억되고 싶은지 살펴봐요.',
  '친구나 동료와 맺는 연결, 공동체에서 함께 이루고 싶은 미래를 다뤄요.',
  '혼자 쉬는 시간과 쉽게 말로 옮기지 못하는 마음, 무심코 반복하는 습관을 돌아봐요.',
];

function ChartGuide({
  c,
  guide,
  choose,
  close,
}: {
  c: Chart;
  guide: Guide;
  choose: (guide: Guide) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const { kind, index } = guide;
  const house = kind === 'house';
  const p = c.points[index];
  const members = c.points.flatMap((body, i) => (body.house === index + 1 ? [labels[i]] : []));
  return (
    <dialog
      className="ChartGuide"
      ref={ref}
      aria-labelledby="guide-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="GuidePaper">
        <button type="button" className="GuideClose" aria-label="설명 닫기" onClick={close}>
          ×
        </button>
        <div aria-live="polite" aria-atomic="true">
          <h3 id="guide-title">{house ? `${index + 1}하우스 · ${areas[index]}` : pointGuides[index][0]}</h3>
          <p>{house ? houseGuides[index] : pointGuides[index][1]}</p>
          {house ? (
            <>
              <p className="GuidePlacement">
                시작점 · {korean[sign(c.cusps[index])]}자리 {arc(c.cusps[index] % 30)}
                <br />
                {members.length
                  ? '천체와 지점 · ' + members.join(', ')
                  : '이곳에 천체나 지점이 없어도 시작점의 별자리로 읽을 수 있어요.'}
              </p>
              <p>{prompts[index]}</p>
            </>
          ) : (
            <p className="GuidePlacement">
              내 차트 · {korean[sign(p.lon)]}자리 {arc(p.lon % 30)} · {p.house ?? 1}하우스
              <br />
              {approaches[sign(p.lon)]} · {areas[(p.house ?? 1) - 1]}
            </p>
          )}
        </div>
        <div className="GuideActions">
          {house ? (
            <>
              <button type="button" onClick={() => choose({ kind: 'house', index: (index + 11) % 12 })}>
                ← 이전 하우스
              </button>
              <button type="button" onClick={() => choose({ kind: 'house', index: (index + 1) % 12 })}>
                다음 하우스 →
              </button>
            </>
          ) : (
            <button type="button" onClick={() => choose({ kind: 'house', index: (p.house ?? 1) - 1 })}>
              {p.house ?? 1}하우스 알아보기 →
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
function Wheel({ c, select }: { c: Chart; select: (i: number) => void }) {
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
    <svg viewBox="0 0 360 360" role="group" aria-label="출생 차트 하우스 선택">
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
      {c.cusps.map((start, i) => {
        const end = c.cusps[(i + 1) % 12];
        const a = xy(start, 61),
          b = xy(start, 143),
          d = xy(end, 143),
          e = xy(end, 61);
        return (
          <path
            key={i}
            className="HouseSector"
            role="button"
            tabIndex={0}
            aria-label={`${i + 1}하우스 · ${areas[i]} 설명`}
            aria-haspopup="dialog"
            d={`M${a.x},${a.y} L${b.x},${b.y} A143 143 0 0 0 ${d.x},${d.y} L${e.x},${e.y} A61 61 0 0 1 ${a.x},${a.y} Z`}
            onClick={() => select(i)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                select(i);
              }
            }}
          />
        );
      })}
    </svg>
  );
}
type Turn = Chart['turns'][number];

function SkySummary({ c }: { c: Chart }) {
  const { easy } = useReading();
  const [guide, choose] = useState<Guide | null>(null);
  const select = (index: number) => choose({ kind: 'house', index });
  const node = c.points[10];
  return (
    <>
      <div className="SkyOverview">
        <figure className="Wheel">
          <Wheel c={c} select={select} />
          <figcaption>
            {easy && (
              <>
                일이나 관계처럼 삶의 영역을 나타내는 열두 구역을 <Term name="하우스" />
                라고 해요.{' '}
              </>
            )}
            숫자나 부채꼴을 눌러 하우스의 뜻을 살펴보세요.
          </figcaption>
        </figure>
        {guide && <ChartGuide c={c} guide={guide} choose={choose} close={() => choose(null)} />}
        <dl className="ChartKeys">
          {[0, 1, 15, 10].map((i) => {
            const p = c.points[i];
            return (
              <div key={p.name}>
                <dt>
                  {labels[i]}
                  {!easy && (i === 15 ? ' · ASC' : i === 10 ? ' · ☊' : '')}
                  <button
                    type="button"
                    className="ChartInfo"
                    aria-label={labels[i] + ' 설명'}
                    aria-haspopup="dialog"
                    onClick={() => choose({ kind: 'point', index: i })}
                  >
                    <span aria-hidden="true">i</span>
                  </button>
                </dt>
                <dd>
                  <strong>{korean[sign(p.lon)]}자리</strong>
                  <span>{arc((Math.round(p.lon * 60) % 1800) / 60)}</span>
                  {p.house && (
                    <small>
                      <button
                        type="button"
                        className="HouseLink"
                        aria-haspopup="dialog"
                        onClick={() => select(p.house! - 1)}
                      >
                        {p.house}하우스
                      </button>
                    </small>
                  )}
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
        <summary>북교점(North Node)이란?</summary>
        <p>
          하늘에서 태양이 지나가는 길을 황도라고 해요. 달이 황도를 남쪽에서 북쪽으로 가로지르는 지점이
          북교점이에요.
        </p>
        <p>
          점성술에서는 북교점을 익숙한 습관에서 벗어나 새롭게 시도해 볼 방향으로 읽어요. 위 카드에서 하우스는
          ‘어떤 생활 영역에서’, 별자리는 ‘어떤 방식으로’를 뜻해요.
        </p>
      </details>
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
                {i ? '편안함을 느끼는 조건' : '주도적으로 선택하는 방식'}을 {korean[sign(p.lon)]}
                자리의 ‘{approaches[sign(p.lon)]}’와 연결해 읽습니다. {prompts[p.house! - 1]}
              </p>
            </article>
          );
        })}
      </details>
      <details>
        <summary>북교점과 하우스 축</summary>
        <p>
          {c.node === 'mean' ? '평균' : '진'} 북교점은 {korean[sign(node.lon)]}자리 {node.house}
          하우스에 있습니다. ‘{areas[node.house! - 1]}’에서 새로 시도할 수 있는 일은 무엇인가요?
        </p>
        <dl className="AxisList">
          {c.points.slice(15).map((p, i) => (
            <div key={p.name}>
              <dt>
                <Term name={labels[i + 15]} /> · {p.name}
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
  const { easy } = useReading();
  const name = (point: string) => labels[chart.points.findIndex((p) => p.name === point)] ?? point;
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
      {easy ? (
        <p>
          이동 중인 <Term name={name(t.moving)} /> · <Term name={aliases.별자리[t.aspect] ?? t.aspect} /> ·
          태어날 때의 <Term name={name(t.target)} />
        </p>
      ) : (
        <p className="Angle" lang="en">
          {t.moving} {t.aspect} {t.target}
        </p>
      )}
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

function Timeline({ c }: { c: Chart }) {
  const { easy } = useReading();
  const { year, turns } = c;
  return (
    <div className="Timeline">
      <div className="PeriodHeader">
        <h3>
          5년의 변곡점 · {year}~{year + 4}년
        </h3>
      </div>
      <p className="Hint">
        {easy && (
          <>
            움직이는 천체와 출생 차트를 비교하는 <Term name="트랜짓" />
            으로 살펴본 시기예요.{' '}
          </>
        )}
        날짜는 출생지 현지 시간 기준입니다. 천체의 위치로 계산한 시점이며 실제 사건을 예측하지 않습니다.
      </p>
      <div className="Transits" aria-live="polite">
        {Array.from({ length: 5 }, (_, i) => {
          const y = year + i;
          const hits = turns.filter((t) => t.date.startsWith(y + '-'));
          return (
            <details key={y} open={i === 0}>
              <summary>{y}년</summary>
              {!hits.length && <p>선정 기준에 맞는 변곡점이 없어요.</p>}
              {hits.map((t) => (
                <Transit key={t.date + t.moving + t.target + t.aspect} t={t} chart={c} />
              ))}
            </details>
          );
        })}
      </div>
      <details>
        <summary>선정 기준과 한계</summary>
        <p>
          목성부터 명왕성까지의 행성과 북교점 위치를 7일 간격으로 살핍니다. 출생 차트의 태양·달·상승점(ASC)·
          중천점(MC)·북교점과 0°, 90°, 180°를 이루는 때와 토성이 출생 당시 자리로 돌아오는 때를 찾습니다.
        </p>
        <p>
          같은 해에 같은 각도가 반복되면 첫 날짜에 묶습니다. 회귀와 합(0°), 느리게 움직이는 행성을 우선해 한
          해에 최대 두 건을 보여줍니다. 짧은 역행이나 각도가 잠깐 맞닿는 경우는 놓칠 수 있습니다.
        </p>
      </details>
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
  const { easy } = useReading();
  const [notice, setNotice] = useState('');
  const groups = report(c);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        groups.map(([, lines]) => lines.join('\n')).join('\n\n') +
          `\n\n이 차트의 핵심 성향과 ${c.year}~${c.year + 4}년의 주요 변곡점을 해석해 줘.`,
      );
      setNotice('차트 원문과 질문을 복사했습니다.');
    } catch {
      setNotice('복사 권한을 확인해 주세요.');
    }
  };
  return (
    <div className="ChartRecord">
      {easy && (
        <p>
          원문에서 천체 사이의 각을 <Term name="애스펙트" />, 기준 각도와의 차이를 <Term name="오브" />
          라고 해요.
        </p>
      )}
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
  const year = currentYear();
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
      .post(
        getApiEndpoint('horoscope'),
        { ...input, year, node: input.node ?? 'true' },
        { signal: controller.signal, timeout: 20000 },
      )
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
          <ReadingGuide subject="별자리">
            <TimeReport data={c.comparison} stars />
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
              {view === 1 && <Timeline c={c} />}
              {view === 2 && <ChartRecord c={c} />}
              <details>
                <summary>출생지와 계산 기준</summary>
                <p>
                  {c.calendar.zone} (UTC{c.calendar.offset}) · 위도 {input?.place?.lat}° · 경도{' '}
                  {input?.place?.lon}°
                </p>
                <p>
                  열대황도 · 지구 중심 · 플라시두스 · 북교점(
                  {c.node === 'mean' ? '평균 노드' : '진 노드'}) · 평균 달 원지점 릴리스. 속도는 하루
                  이동량이며 평균 배율은 참고값입니다. 각도와 시기는 계산 방식에 따라 차이가 납니다.
                </p>
                <p>포르투나는 {c.day ? '낮 · ASC + 달 − 태양' : '밤 · ASC + 태양 − 달'} 기준입니다.</p>
              </details>
            </div>
          </ReadingGuide>
        )}
        <div className="ReadingLinks">
          <Link className="OtherVolume" to="/book" state={{input}}>나의 운명 종합서 · 사주와 별자리 비교 →</Link>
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
