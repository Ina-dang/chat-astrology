import { SajuPortrait } from './SajuPortrait';
import { ReadingFeedback } from './ReadingFeedback';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Footer, Headers, Sections, SharedButtons } from '@/components';
import { getApiEndpoint, requestErrorMessage } from '@/tools';
import { annualFortune, topics, currentYear, readingParagraph, type Topic, type Birth } from './chapters';
import { AnnualReading } from './AnnualReading';
import { SajuEvidence } from './SajuEvidence';
import { MasterKey, BalanceGuide, MarkerGuide } from './SajuGuide';
import { TimeReport, type Comparison } from './TimeReport';
import { ReadingGuide, Glossed, Term } from '@/components/reading/ReadingGuide';
const sajuStorageKey = 'saju.input.v1';
const interpretationStoragePrefix = 'saju.interpretation.v121';

type SajuInput = Birth;

interface Pillar {
  key: string;
  label: string;
  name: string;
  hanja: string;
  stem: { name: string; hanja: string; element: string; yinYang: string };
  branch: { name: string; hanja: string; element: string };
  tenGodStem: string;
  tenGodBranches: string[];
  hiddenStems: string[];
  hiddenElements: string[];
  twelveStage: string;
}

export interface SajuResult {
  comparison?: Comparison;
  uncertain: boolean;
  warnings: string[];
  structure: {
    strength: string;
    pattern: string;
    climate: string;
    roots: string[];
    indicators: string[];
    visible: string[];
    relations: string[];
    markers: string[];
    symbols?: { name: string; basis: string }[];
    nature?: { name: string; hanja: string; scene: string };
    formations?: string[];
    synthesis?: {
      primary: string | null;
      explanation: string;
      items: { element: string; role: string; reason: string }[];
    };
    choices?: {
      method: string;
      element: string | null;
      reason: string;
      roles: Record<string, string> | null;
      action: string | null;
    }[];
  };
  fortune: {
    direction: string | null;
    cycles: { from: string; gan: string; god: string; energy?: string; symbols?: string[] }[];
    years: Period[];
    lifetime: Period[];
    months: Period[];
    calendar?: (Period & { at: number; until: number })[][];
  };
  calendar: {
    apparent: string | null;
    dayCheck: string;
    requestedType: 'solar' | 'lunar';
    inputDate: string;
    birthTime: string | null;
    solarDate: string;
    lunarDate: string;
    lunarLeapMonth: boolean;
  };
  dayMaster: { name: string; hanja: string; yinYang: string; element: string };
  elements: Record<'목' | '화' | '토' | '금' | '수', number>;
  pillars: Pillar[];
  monthReading: { basis: string; reading: string; question: string };
  engine: { name: string; version: string; basis: string };
}

interface Period {
  energy?: string;
  symbols?: string[];
  label: string;
  gan: string;
  god: string;
  links: string[];
  cycle: string | null;
}
interface SajuInterpretation {
  feedbackTicket?: string;
  evidence?: Record<string, string[]>;
  cross?: string;
  personal?: string;
  quality?: {
    complete: boolean;
    repaired: boolean;
    characters: number;
    defaulted?: number;
    annual?: { total: number; written: number; missing: string[] };
    issues: string[];
    sources?: { personal: boolean; stars: boolean };
    attempts?: number;
    checks?: { chapter: string; reason: string; resolved: boolean }[];
  };
  personality?: string;
  foundation?: string;
  foundationOnly?: boolean;
  unknownTime?: string;
  practice?: string;
  reconcile?: string;
  lifeArc?: string;
  turningPoint?: string;
  career?: string;
  careerOptions?: {
    title: string;
    basis: string;
    god: string;
    fit: string;
    cost: string;
  }[];
  moreCareers?: string[];
  money?: string;
  love?: string;
  scene?: string;
  alternative?: string;
  experiment?: string;
  structureReading?: string;
  balanceReading?: string;
  yearReading?: string;
  verdict?: string;
  timing?: string;
  comparison?: string;
  overview: string;
  strengths: string;
  balance: string;
  guidance: string;
  limitation: string;
}

function readInput(value: unknown): SajuInput | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Partial<SajuInput>;
  if (!['solar', 'lunar'].includes(input.calendarType ?? '') ||
      typeof input.birth !== 'string' || typeof input.birthTime !== 'string' ||
      typeof input.timeUnknown !== 'boolean' || typeof input.leapMonth !== 'boolean') return null;
  // Only form fields can survive navigation. Consent and optional answers belong to this view.
  const allowed: (keyof Birth)[] = [
    'calendarType', 'birth', 'birthTime', 'timeUnknown', 'leapMonth', 'gender',
    'dayStart', 'solarTime', 'year', 'topic', 'tone', 'node',
  ];
  const clean = Object.fromEntries(allowed.filter((k) => input[k] !== undefined).map((k) => [k, input[k]])) as Birth;
  if (input.place) {
    const { lat, lon, zone } = input.place;
    clean.place = { lat, lon, zone };
  }
  if (input.window) clean.window = { before: input.window.before, after: input.window.after };
  return clean;
}

function readInterpretation(value: unknown): SajuInterpretation | null {
  if (!value || typeof value !== 'object') return null;
  const interpretation = value as Partial<SajuInterpretation>;
  return ['overview', 'strengths', 'balance', 'guidance', 'limitation'].every(
    (key) => typeof interpretation[key as keyof SajuInterpretation] === 'string',
  )
    ? (interpretation as SajuInterpretation)
    : null;
}

const chapterQuestions: Record<Topic, string> = {
  general: '타고난 기질이 일과 관계에서 어떻게 다르게 드러나는지 살핍니다.',
  newYear: '열두 절입월 가운데 흐름이 달라지는 구간을 짚어 봅니다.',
  money: '수입을 만드는 방식과 정작 손에 남는 몫을 나눠 살핍니다.',
  love: '끌리는 상대와 편안한 상대의 차이에서 반복되는 실수를 찾습니다.',
  career: '서로 다른 직업 두 가지를 살펴보고 20분씩 체험해 적성을 비교해요.',
  business: '독립과 동업 중 어디에서 책임과 보상이 엇갈리는지 봅니다.',
  personality: '칭찬과 지적을 받을 때 드러나는 모순을 살핍니다.',
  relationships: '친한 사이일수록 생략하기 쉬운 대화가 무엇인지 짚습니다.',
  marriage: '결혼 생활에서 미리 합의해야 할 돈과 돌봄의 경계를 봅니다.',
  study: '이해한 것과 시험장에서 꺼내 쓸 수 있는 것의 차이를 짚습니다.',
  cycles: '올해부터 5년의 흐름을 살핍니다. 대운은 출생 시각과 성별을 입력한 경우에만 비교합니다.',
  roast: '강점을 스스로 망치는 순간과 그 대가를 직설적으로 짚습니다.',
};

const SajuResultPage = () => {
  const location = useLocation();
  const [input] = useState(() => {
    let saved: unknown = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(sajuStorageKey) || 'null');
    } catch {
      /* invalid storage */
    }
    return readInput(location.state?.input) ?? readInput(saved);
  });
  const [topic, setTopic] = useState<Topic>(() =>
    input?.topic && Object.hasOwnProperty.call(topics, input.topic) ? input.topic : 'general',
  );
  const [tone, setTone] = useState('direct');
  const [depth, setDepth] = useState(location.state?.fromBook ? 'deep' : 'basic');
  const [includeStars, setIncludeStars] = useState(false);
  const [referenceYear, setReferenceYear] = useState(currentYear());
  const [context, setContext] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const personalized = consent && Object.values(context).some((v) => v.trim());
  const annual = annualFortune();
  const automatic = topic === 'newYear';
  const year = automatic ? annual.year : referenceYear;
  const topicLabel = automatic ? annual.label : topics[topic];
  const mode = topic === 'roast' ? 'roast' : tone;

  const [result, setResult] = useState<SajuResult | null>(null);
  const key = JSON.stringify([
    interpretationStoragePrefix,
    result?.pillars.map((p) => p.hanja),
    result?.fortune.direction,
    topic === 'general' ? result?.calendar.solarDate.slice(0, 4) : null,
    result?.fortune.cycles.map((c) => [c.from, c.gan]),
    year,
    topic,
    mode,
    depth,
    personalized ? context : null,
    includeStars,
    result?.structure.indicators,
  ]);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [interpretation, setInterpretation] = useState<SajuInterpretation | null>(null);
  const [interpretationError, setInterpretationError] = useState('');
  const [isInterpreting, setIsInterpreting] = useState(false);

  useEffect(() => {
    if (!input) return;
    const controller = new AbortController();
    setError('');

    axios
      .post(
        getApiEndpoint('saju/result'),
        year === (input.year ?? currentYear()) ? input : { ...input, year },
        { signal: controller.signal, timeout: 15000 },
      )
      .then(({ data: response }) => {
        if (response?.code !== 'OK' || !Array.isArray(response?.data?.pillars)) {
          throw new Error(response?.message || '명식을 계산하지 못했습니다.');
        }
        if (!controller.signal.aborted) setResult(response.data);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(requestErrorMessage(requestError, '명식을 계산하지 못했습니다.'));
        }
      });
    return () => controller.abort();
  }, [input, attempt, year]);

  useEffect(() => {
    setInterpretationError('');
    setInterpretation(null);
    if (
      personalized ||
      includeStars ||
      !result ||
      result.uncertain ||
      result.fortune.years[0].label !== String(year)
    )
      return;
    try {
      setInterpretation(readInterpretation(JSON.parse(sessionStorage.getItem(key) || 'null')));
    } catch {
      setInterpretation(null);
    }
  }, [result, key, year, personalized, includeStars]);

  const handleInterpretation = async () => {
    if (!input || !result || isInterpreting) return;
    setIsInterpreting(true);
    setInterpretationError('');

    try {
      const { data: response } = await axios.post(
        getApiEndpoint('saju/interpretation'),
        {
          ...input,
          topic,
          tone: mode,
          year,
          depth,
          ...(includeStars ? { includeStars: true } : {}),
          ...(personalized ? { context, consent: true } : {}),
        },
        { timeout: 53000 },
      );
      const nextInterpretation = readInterpretation(response?.data);
      if (response?.code !== 'OK' || !nextInterpretation) {
        throw new Error(response?.message || 'AI 해석을 생성하지 못했습니다.');
      }
      try {
        if (!personalized && !includeStars && nextInterpretation.quality?.complete !== false)
          sessionStorage.setItem(key, JSON.stringify(nextInterpretation));
      } catch {
        /* Keep the visible reading. */
      }
      setInterpretation(nextInterpretation);
    } catch (requestError: unknown) {
      setInterpretationError(requestErrorMessage(requestError, 'AI 해석을 생성하지 못했습니다.'));
    } finally {
      setIsInterpreting(false);
    }
  };

  const pillars = result ? [...result.pillars].reverse() : [];

  return (
    <main className="Pages SajuResultPage">
      <Headers title="사주 결과" />
      <Sections>
        {!input && <p role="alert">출생 정보가 없습니다. 먼저 정보를 입력해 주세요.</p>}
        {input && !result && !error && <p role="status">명식을 계산하고 있습니다.</p>}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button
              className="Button"
              type="button"
              onClick={() => {
                setResult(null);
                setAttempt((value) => value + 1);
              }}
            >
              다시 계산하기
            </button>
          </div>
        )}
        {result && !error && (
          <ReadingGuide subject="사주">
            <TimeReport data={result.comparison} />
            <div className="ChartOverview">
              {!result.uncertain && (
                <SajuPortrait
                  stem={result.dayMaster.name}
                  element={result.dayMaster.element}
                  month={pillars.find((p) => p.key === 'month')?.branch.hanja}
                />
              )}
              <div className="BirthInfo">
                <h2 className="ChartTitle">
                  {result.uncertain ? '시각 확인이 필요한 예시 명식' : '나의 명식'}
                </h2>
                <p className="BirthSummary">
                  {result.calendar.solarDate} 양력 ·{' '}
                  <span>
                    {result.calendar.lunarDate} 음력
                    {result.calendar.lunarLeapMonth ? ' 윤달' : ''}
                  </span>
                  {result.calendar.birthTime ? ` · ${result.calendar.birthTime}` : ' · 출생시간 모름'}
                </p>

                {result.uncertain &&
                  result.warnings.map((w) => (
                    <p className="ReadingQuestion" key={w}>
                      {w}
                    </p>
                  ))}
                <MasterKey result={result} />
                {!result.uncertain && result.warnings.length > 0 && (
                  <details className="ClockNote">
                    <summary>출생 시각에 따른 명식 차이</summary>
                    {result.warnings.map((w) => (
                      <p key={w}>{w}</p>
                    ))}
                  </details>
                )}
              </div>
            </div>
            <section className="AiInterpretation" aria-labelledby="ai-interpretation-title">
              <h3 id="ai-interpretation-title">나의 전집 · {topicLabel}</h3>
              {!result.uncertain &&
                result.fortune.years[0].label === String(year) &&
                (automatic ? (
                  <AnnualReading key={year} result={result} />
                ) : (
                  <p className="ReadingQuestion">
                    <strong>
                      {topic === 'general' ? '평생 흐름 · 0~100세' : `${year}~${year + 4}년 · 5년 흐름`}
                    </strong>
                    {chapterQuestions[topic]}
                  </p>
                ))}
              <div className="ReadingOptions">
                <label className="ChapterSelect">
                  다른 장 읽어보기
                  <select
                    disabled={isInterpreting}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as Topic)}
                  >
                    {Object.entries(topics).map(([code, text]) => (
                      <option key={code} value={code}>
                        {code === 'newYear' ? annual.label : text}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ChapterSelect">
                  해석 말투
                  <select
                    value={mode}
                    disabled={isInterpreting || topic === 'roast'}
                    onChange={(e) => setTone(e.target.value)}
                  >
                    <option value="direct">직설적인 해설</option>
                    <option value="warm">따뜻한 대화</option>
                    <option value="objective">객관적인 보고서</option>
                    <option value="roast">매운 독설 · 10/10</option>
                  </select>
                </label>
              </div>
            </section>
            <div className="ReadingDetails">
              <div className="EvidenceList">
                <h3>명식 자세히 보기</h3>
                <details>
                  <summary>사주팔자와 오행 구성</summary>
                  <p>년주·월주·일주·시주는 각각 태어난 해·달·날·시간을 가리켜요.</p>
                  <p>
                    표의 한 열이 한 기둥이에요. 위 글자는 <Term name="천간" />, 아래 글자는{' '}
                    <Term name="지지" />
                    라고 불러요.
                  </p>
                  <table className="PillarsTable">
                    <thead>
                      <tr>
                        {pillars.map((pillar) => (
                          <th className={pillar.key} key={pillar.key}>
                            {pillar.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {pillars.map((pillar) => (
                          <td className={pillar.key} key={pillar.key}>
                            <strong data-element={pillar.stem.element}>{pillar.stem.hanja}</strong>
                            <small>
                              {pillar.stem.name} · {pillar.stem.element}
                            </small>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        {pillars.map((pillar) => (
                          <td className={pillar.key} key={pillar.key}>
                            <strong data-element={pillar.branch.element}>{pillar.branch.hanja}</strong>
                            <small>
                              {pillar.branch.name} · {pillar.branch.element}
                            </small>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>

                  <div className="ElementBar" aria-hidden="true">
                    {Object.entries(result.elements).map(
                      ([element, count]) =>
                        count > 0 && <span key={element} data-element={element} style={{ flex: count }} />,
                    )}
                  </div>
                  <ul className="ElementList">
                    {Object.entries(result.elements).map(([element, count]) => (
                      <li key={element} data-element={element}>
                        <span>{element}</span>
                        <strong>{count}</strong>
                      </li>
                    ))}
                  </ul>
                  <p>
                    <Term name="오행" />은 표에 보이는 {pillars.length * 2}글자만 셌습니다. 지지 안에 숨은
                    천간(
                    <Term name="지장간" />
                    )은 따로 보므로, 숫자가 0이어도 그 기운이 없다고 단정하지 않습니다.
                  </p>
                </details>

                <details className="DayMaster">
                  <summary>일간과 태어난 달</summary>
                  <p>
                    {result.dayMaster.yinYang} · {result.dayMaster.element}
                  </p>
                  <p>
                    태어난 날의 위 글자인 일간이 풀이의 기준입니다. 다른 글자와 일간의 오행·음양 관계를
                    <Term name="십성" />
                    이라고 부릅니다.
                  </p>
                  <p>
                    <Glossed text={result.monthReading.basis} />
                  </p>
                  {!result.calendar.birthTime && (
                    <p>
                      출생시간을 몰라 정오 기준으로 계산하고 시주는 제외했습니다. 절기가 바뀌는 날에는 실제
                      시각에 따라 월주나 연주가 달라질 수 있습니다.
                    </p>
                  )}
                  {!result.uncertain && (
                    <>
                      <h4>생활에 비춰 보기</h4>
                      <p>
                        <Glossed text={result.monthReading.reading} />
                      </p>
                      <p className="ReadingQuestion">{result.monthReading.question}</p>
                    </>
                  )}
                </details>

                <details>
                  <summary>기둥별 근거와 지장간 보기</summary>
                  <p>
                    <Term name="지장간" />은 계산 엔진의 순서대로 표시합니다. <Term name="12운성" />은 일간과
                    지지의 관계를 생애 단계에 빗댄 이름입니다.
                  </p>
                  {pillars.map((pillar) => (
                    <article key={pillar.key}>
                      <h4>
                        {pillar.label} · {pillar.name}({pillar.hanja})
                      </h4>
                      <p>
                        천간 {pillar.stem.name}({pillar.stem.hanja}) · <Glossed text={pillar.tenGodStem} /> / 12운성{' '}
                        <Term name={pillar.twelveStage + ' (12운성)'}>{pillar.twelveStage}</Term>
                      </p>
                      <p>
                        지장간{' '}
                        {pillar.hiddenStems
                          .map((stem, i) => `${stem} ${pillar.tenGodBranches[i]}`)
                          .join(' · ')}
                      </p>
                    </article>
                  ))}
                </details>

                <BalanceGuide result={result} />
                <MarkerGuide key={result.structure.markers.join('|')} result={result} />
                <SajuEvidence key={topic + year} result={result} lifetime={topic === 'general'} />
                <details>
                  <summary>계산 기준</summary>
                  <p>
                    {result.engine.name} {result.engine.version} · {result.engine.basis}
                  </p>
                  <p>
                    AI 종합 해석은 전통 명리의 상징 체계를 바탕으로 한 참고 정보이며 전문가 상담을 대신하지
                    않습니다.
                  </p>
                </details>
              </div>
              <details className="SharePanel">
                <summary>결과 공유하기</summary>
                <SharedButtons
                  title="나답서 사주 요약"
                  text={[
                    `일간 ${result.dayMaster.name}(${result.dayMaster.hanja}) · ${result.dayMaster.yinYang} ${result.dayMaster.element}`,
                    `오행 ${Object.entries(result.elements)
                      .map(([element, count]) => `${element} ${count}`)
                      .join(' · ')}`,
                    !personalized && !includeStars && interpretation
                      ? `전체 흐름: ${interpretation.overview}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join('\n')}
                  url={new URL('/saju', window.location.origin).toString()}
                />
              </details>
            </div>
            <div className="ReadingAction" role="region" aria-labelledby="ai-interpretation-title">
              {!result.uncertain && (
                <div className="ReadingPanel">
                  <label>
                    해석 깊이 · 분량 선택{' '}
                    <select
                      disabled={isInterpreting}
                      value={depth}
                      onChange={(e) => setDepth(e.target.value)}
                    >
                      <option value="summary">요약 · 약 500자</option>
                      <option value="basic">기본 · 약 1,200~1,600자</option>
                      <option value="deep">심층 · 약 4,000~6,000자</option>
                      <option value="focus">초정밀 · 선택한 주제 집중 분석</option>
                    </select>
                  </label>
                  {!automatic && (
                    <label>
                      해석 기준 연도{' '}
                      <select
                        value={referenceYear}
                        disabled={isInterpreting}
                        onChange={(e) => setReferenceYear(Number(e.target.value))}
                      >
                        {Array.from({ length: 6 }, (_, i) => currentYear() + i).map((n) => (
                          <option key={n} value={n}>
                            {n}년
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {input?.place && !input.timeUnknown ? (
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={includeStars}
                          disabled={isInterpreting}
                          onChange={(e) => setIncludeStars(e.target.checked)}
                        />{' '}
                        별자리 함께 읽기 · AI 교차 해석
                      </label>
                      <p>
                        {location.state?.fromBook && !includeStars
                          ? '두 차트를 함께 읽으려면 위 항목을 선택해 주세요. '
                          : ''}
                        선택 후 해석을 요청하면 계산한 별자리, 하우스, 주요 각, 변곡일과 노드 방식도 OpenAI에
                        보내요. 시각 범위가 있으면 위치가 바뀐 항목과 변곡일은 제외해요.
                      </p>
                    </div>
                  ) : (
                    <p>별자리도 함께 읽으려면 출생지와 시각이 필요해요.</p>
                  )}
                  <details>
                    <summary>내 상황과 질문 더하기 · 선택</summary>
                    <p>
                      이름, 연락처, 생년월일 등 개인을 알아볼 정보는 적지 마세요. 동의한 경우에만 해석 요청과
                      함께 아래 내용을 OpenAI에 보내요. 맞춤 해석은 캐시와 공유 요약에서 제외해요.
                    </p>
                    {Object.entries({
                      work: '현재 하는 일',
                      relationship: '관계 상황',
                      interest: '관심사',
                      plans: '앞으로의 계획',
                      question: '궁금한 점',
                    }).map(([k, label]) => (
                      <label key={k}>
                        {label}
                        <textarea
                          disabled={isInterpreting}
                          autoComplete="off"
                          maxLength={k === 'question' ? 300 : 80}
                          rows={k === 'question' ? 3 : 1}
                          value={context[k] ?? ''}
                          onChange={(e) => setContext({ ...context, [k]: e.target.value })}
                        />
                      </label>
                    ))}
                    <label>
                      <input
                        type="checkbox"
                        disabled={isInterpreting}
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />{' '}
                      추가 입력을 이번 해석에 전송하는 데 동의합니다
                    </label>
                  </details>
                  <p>
                    {!personalized && '개인 상황과 질문을 보내지 않아요. '}
                    {personalized ? '입력한 상황 포함 · ' : ''}해석을 요청하면 명식, 운의 흐름과 해석 옵션을
                    OpenAI에 보내요. 출생 일시와 위치 원문은 계산 결과에서 제외해요. 필수 내용이 빠지거나
                    오류가 있으면 해당 부분만 한 번 더 요청할 수 있어요. 글자 수는 참고 기준이에요.
                  </p>
                </div>
              )}
              {result.uncertain && <p>시간 경계에서 명식을 확정하기 어려워 AI 해석을 보류합니다.</p>}
              {result.fortune.years[0].label !== String(year) && (
                <p role="status">운의 흐름을 계산하고 있습니다.</p>
              )}
              {!interpretation && !result.uncertain && result.fortune.years[0].label === String(year) && (
                <button
                  className="Button"
                  type="button"
                  disabled={isInterpreting}
                  aria-busy={isInterpreting}
                  onClick={handleInterpretation}
                >
                  {isInterpreting
                    ? '해석을 생성하고 있습니다'
                    : automatic
                      ? '더 깊이 읽기'
                      : topic === 'general'
                        ? 'AI 종합 해석 보기'
                        : 'AI ' + topicLabel + ' 읽기'}
                </button>
              )}
              {isInterpreting && <p role="status">명식의 흐름을 정리하고 있습니다.</p>}
              {interpretationError && <p role="alert">{interpretationError}</p>}
              {interpretation && (
                <div key={key} className="InterpretationResult">
                  {interpretation.quality && (
                    <div className="ReadingPanel">
                      {interpretation.quality.sources && (
                        <p>
                          사주{interpretation.quality.sources.stars && ' · 별자리'} ·{' '}
                          {interpretation.quality.sources.personal ? '입력한 상황 포함' : '개인 상황 미사용'}
                        </p>
                      )}
                      <p>
                        AI 본문 {interpretation.quality.characters.toLocaleString('ko-KR')}자 · 계산표와 시기
                        제목 제외 {interpretation.quality.repaired ? ' · 검토 후 보완함' : ''}
                      </p>
                      {interpretation.quality.annual && (
                        <p>
                          연도별 AI 해설 {interpretation.quality.annual.written}/{interpretation.quality.annual.total}개
                          {interpretation.quality.annual.missing.length > 0 &&
                            ' · ' + interpretation.quality.annual.missing.join('년, ') + '년은 계산표와 질문만 제공해요.'}
                        </p>
                      )}
                      <p>
                        <Glossed text="[보통]은 여러 단서가 겹친 해석, [낮음]은 조심스럽게 볼 가설이에요." />
                      </p>
                      {!!interpretation.quality.defaulted && (
                        <p>AI가 근거 수준을 표시하지 않은 {interpretation.quality.defaulted}개 항목은 낮음으로 표시했어요.</p>
                      )}
                      {interpretation.quality.checks && (
                        <details className="ReadingEvidence">
                          <summary>작성 과정과 점검 기록</summary>
                          <p>이 결과를 만들 때 AI에 {interpretation.quality.attempts}회 요청했어요.</p>
                          {!interpretation.quality.checks.length && <p>첫 답변에서 보완할 항목이 없었어요.</p>}
                          {interpretation.quality.checks.map((check, i) => (
                            <p key={i}>
                              {check.chapter} · {check.resolved ? '보완 완료' : '확인 필요'} · {check.reason}
                            </p>
                          ))}
                          <p>필수 항목과 일부 계산 오류를 점검해요. 해석이나 예측의 정확도를 보증하지 않아요.</p>
                        </details>
                      )}
                      {!interpretation.quality.complete && (
                        <details open>
                          <summary>일부 항목이 작성 기준에 미달했어요</summary>
                          {interpretation.quality.issues.map((issue) => (
                            <p key={issue}>{issue}</p>
                          ))}
                          <button disabled={isInterpreting} onClick={handleInterpretation}>
                            다시 해석 요청
                          </button>
                        </details>
                      )}
                    </div>
                  )}
                  <div className="Verdict" role="status" tabIndex={-1}>
                    <small>핵심 한마디</small>
                    <p>
                      <Glossed text={interpretation.verdict || interpretation.overview} />
                    </p>
                  </div>
                  {[
                    ['전체 흐름', interpretation.verdict ? interpretation.overview : null, 'overview'],
                    ['입력한 상황과 질문에 대한 답', interpretation.personal, 'personal'],
                    ['사주와 별자리 함께 읽기', interpretation.cross, 'cross'],
                    ['일간의 힘과 격국은 어떻게 읽었을까?', interpretation.foundation, 'foundation'],
                    ['태어난 시간을 모를 때 · 세 기둥으로 비교하기', interpretation.unknownTime, 'unknownTime'],
                    ['원국과 신살의 의미', interpretation.structureReading, 'structureReading'],
                    ['나에게 필요한 기운', interpretation.balanceReading, 'balanceReading'],
                    ['기준 연도부터 5년의 흐름', interpretation.yearReading, 'yearReading'],
                    ['성격과 반복되는 선택', interpretation.personality, 'personality'],
                    ['선택이 달라지는 순간', interpretation.turningPoint, 'turningPoint'],
                    ['처음 배우는 방식', interpretation.practice, 'practice'],
                    ['의견이 갈린 뒤', interpretation.reconcile, 'reconcile'],
                    ['일과 직업', interpretation.career, 'career'],
                    ['돈과 자원 관리', interpretation.money, 'money'],
                    ['연애와 가까운 관계', interpretation.love, 'love'],
                    [topicLabel + ' · 실제로 마주칠 장면', interpretation.scene],
                    [topicLabel + ' · 다른 해석과 선택지', interpretation.alternative],
                    [topicLabel + ' · 한 달 동안 해볼 일', interpretation.experiment],
                    ['강점', interpretation.strengths],
                    ['약점과 반복되는 패턴', interpretation.balance],
                    ['시기마다 바뀌는 역할', interpretation.lifeArc, 'lifeArc'],
                    ['시기별 변곡점 · 출생 연도 기준 나이', interpretation.timing, 'timing'],
                    [interpretation.personal ? '이번 주에 관찰할 점' : '생활 조언', interpretation.guidance],
                    ['관점과 이견', interpretation.comparison, 'comparison'],
                  ].map(
                    ([label, content, source]) =>
                      content && (
                        <details key={label}>
                          <summary>{label}</summary>
                          {source === 'foundation' && interpretation.evidence?.foundation?.length && (
                            <>
                              <section className="FoundationFacts">
                                <h4>명식에서 확인한 근거</h4>
                                <ul>
                                  {interpretation.evidence.foundation.map((fact, index) => (
                                    <li key={index}><Glossed text={fact} /></li>
                                  ))}
                                </ul>
                              </section>
                              {!interpretation.foundationOnly && <h4 className="FoundationMeaning">AI가 풀어 본 의미</h4>}
                            </>
                          )}
                          {content.split(/\n\s*\n/).map((part, i) => {
                            const [title, ...body] = part.split('\n');
                            if (source === 'career' && body.length && /^(첫 번째 길 · |두 번째 길 · |직접 비교해 보기$)/.test(title)) {
                              const job = interpretation.careerOptions?.find(option => title.endsWith(' · ' + option.title));
                              return (
                                <section key={i} className="CareerReading">
                                  <h4>{title}</h4>
                                  {job && (
                                    <>
                                      <dl>
                                        <dt>명리 근거</dt><dd><Glossed text={job.basis + ' · ' + job.god} /></dd>
                                        <dt>몰입 조건</dt><dd>{job.fit}</dd>
                                        <dt>소진 조건</dt><dd>{job.cost}</dd>
                                      </dl>
                                      <h5>적성 평가</h5>
                                    </>
                                  )}
                                  <p><Glossed text={readingParagraph(body.join('\n'), source)} /></p>
                                </section>
                              );
                            }
                            return (
                              <p key={i}>
                                {source === 'personal' ? part : <Glossed text={readingParagraph(part, source)} extra={source === 'cross' ? '별자리' : undefined} />}
                              </p>
                            );
                          })}
                          {source === 'career' && !!interpretation.moreCareers?.length && (
                            <section className="CareerOptions">
                              <h4>더 탐색해 볼 직업 {interpretation.moreCareers.length}가지</h4>
                              <ul aria-label="추가 직업">
                                {interpretation.moreCareers.map(title => <li key={title}>{title}</li>)}
                              </ul>
                            </section>
                          )}
                          {source && source !== 'foundation' && interpretation.evidence?.[source]?.length && (
                            <details className="ReadingEvidence">
                              <summary>이 장에 사용한 자료 보기</summary>
                              {interpretation.evidence[source].map((item, i) => (
                                <p key={i}>
                                  <Glossed text={item} extra={source === 'cross' ? '별자리' : undefined} />
                                </p>
                              ))}
                            </details>
                          )}
                        </details>
                      ),
                  )}
                  <details>
                    <summary>계산 근거와 해석의 한계</summary>
                    <p>
                      높음·보통·낮음은 명리 체계 안에서의 일관성입니다. 실제 사건이 일어날 확률을 뜻하지
                      않습니다.
                    </p>
                    <p>
                      [높음] 일간 {result.dayMaster.name}({result.dayMaster.hanja}) · 월지 본기{' '}
                      {result.pillars[1].tenGodBranches[0]} · 월간 {result.pillars[1].tenGodStem}
                    </p>
                    <p>
                      겉글자 ·{' '}
                      {Object.entries(result.elements)
                        .map(([e, n]) => e + ' ' + n)
                        .join(' / ')}
                    </p>
                    <p>
                      지장간의 오행 ·{' '}
                      {result.pillars.map((p) => p.label + ' ' + p.hiddenElements.join('·')).join(' / ')}
                    </p>
                    <p className="InterpretationNotice">
                      <Glossed text={interpretation.limitation} />
                    </p>
                  </details>
                  {interpretation.feedbackTicket && (
                    <ReadingFeedback key={interpretation.feedbackTicket} ticket={interpretation.feedbackTicket} />
                  )}
                </div>
              )}
            </div>
          </ReadingGuide>
        )}
        <div className="ReadingLinks">
          <Link className="OtherVolume" to="/book" state={{ input }}>
            나의 운명 종합서 · 사주와 별자리 비교 →
          </Link>
          <Link className="OtherVolume" to="/saju" state={{ input: input && { ...input, topic, year } }}>
            출생 정보 수정하기
          </Link>
          <Link className="OtherVolume" to="/horoscope" state={{ input }}>
            같은 정보로 별자리 읽기 →
          </Link>
        </div>
      </Sections>
      <Footer showCoffeeLink />
    </main>
  );
};

export { SajuResultPage };
