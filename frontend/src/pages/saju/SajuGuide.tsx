import { useId, useState } from 'react';
import { SharedButtons } from '@/components';
import { Term } from '@/components/reading/ReadingGuide';
import { useReading } from '@/components/reading/useReading';
import { aliases, terms } from '@/components/reading/terms';
import type { SajuResult } from './SajuResult.page';

export function MasterKey({ result }: { result: SajuResult }) {
  const { easy } = useReading();
  const { dayMaster: day, pillars } = result;
  if (!easy) {
    return (
      <div className="MasterKey">
        <strong>
          {day.name}({day.hanja})
        </strong>
        <span>
          일간 {day.name} · 월지 본기 {pillars[1].tenGodBranches[0]} · 월간 {pillars[1].tenGodStem}
        </span>
      </div>
    );
  }
  return (
    <div className="DayKey">
      <strong aria-hidden="true">{day.hanja}</strong>
      <div>
        <h3>
          <small>{result.uncertain ? '예시' : '나를 나타내는 글자'}</small>
          <Term name="일간" /> {day.name}({day.hanja})
        </h3>
        <p>{terms.사주.일간}</p>
      </div>
    </div>
  );
}

const methods = [
  [
    '억부용신',
    '힘의 균형',
    '예를 들어 나를 돕는 기운이 이미 많다면, 그 힘을 밖으로 쓸 수 있게 하는 기운을 살펴요.',
  ],
  ['조후용신', '계절의 영향', '예를 들어 덥고 메마른 여름이라면 열을 식히고 습기를 더할 물을 살펴요.'],
  [
    '통관용신',
    '두 기운의 연결',
    '예를 들어 물과 불이 맞설 때, 물을 받아 자라고 불을 피우는 나무가 둘을 이어 줄 수 있다고 봐요.',
  ],
  [
    '병약용신',
    '불균형의 원인',
    '여기서 병과 약은 불균형의 원인과 해결책을 빗댄 말이에요. 건강을 판단하는 용어가 아니에요.',
  ],
];

export function BalanceGuide({ result }: { result?: SajuResult }) {
  const { easy } = useReading();
  const synthesis = result?.uncertain ? undefined : result?.structure.synthesis;
  const choices = result?.uncertain ? undefined : result?.structure.choices;
  const candidates = choices?.map((c) => c.element).filter(Boolean) ?? [];
  const year = result?.fortune.years[0];
  const cycle = result?.fortune.cycles.filter((c) => c.from <= year?.label + '-07-01').at(-1);
  return (
    <details>
      <summary>{easy ? '나에게 필요한 기운을 찾는 법' : '용신 · 억부, 조후, 통관, 병약'}</summary>
      <p>
        <Term name="용신" />은 사주의 균형을 잡는 데 도움이 된다고 보는 기운이에요.
      </p>
      <p>
        무엇을 먼저 살피느냐에 따라 풀이가 달라져요.{' '}
        {choices
          ? candidates.length
            ? new Set(candidates).size > 1
              ? '이번 명식은 관점마다 후보가 달라요. 각 방법의 근거를 비교해 보세요.'
              : '제시된 후보는 ' + candidates[0] + '이에요.'
            : '시각이나 판단 근거가 부족해 후보를 정하지 않았어요.'
          : '아래는 방법을 설명하기 위한 예시예요.'}
      </p>
      {synthesis && (
        <div className="ReadingPanel">
          <h4>먼저 살펴볼 기운 · {synthesis.primary ?? '판단 유보'}</h4>
          <p>{synthesis.explanation}</p>
          {synthesis.items.map((item) => (
            <p key={item.element}>
              <strong>
                {item.element} · {item.role}
              </strong>{' '}
              {item.reason}
            </p>
          ))}
          <p>
            나답서의 비교 기준이에요. 한 가지 관점에서 도움이 되더라도 전체 균형과 충돌하면 따로 표시해요.
          </p>
        </div>
      )}
      {methods.map(([method, label, example]) => {
        const c = choices?.find((x) => x.method === method);
        const role = (el?: string) => synthesis?.items.find((x) => x.element === el)?.role ?? '유보';
        return (
          <details className="BalanceMethod" key={method}>
            <summary>
              {method} <small>{label}</small>
            </summary>
            <p>{terms.사주[method]}</p>
            <p>{example}</p>
            {c && (
              <>
                <h4>내 명식 · {c.element ?? '판단 유보'}</h4>
                <p>내 결과 · {c.reason}</p>
                {c.roles && (
                  <>
                    {synthesis && year?.energy && (
                      <p>
                        {year.label}년 윗글자 {year.gan[0]} (종합 판단) · {year.energy}({role(year.energy)}){' '}
                        {cycle?.energy &&
                          ' / 7월 1일 기준 대운 ' +
                            cycle.gan +
                            ' · ' +
                            cycle.energy +
                            '(' +
                            role(cycle.energy) +
                            ')'}
                      </p>
                    )}
                    <p>{c.action}</p>
                  </>
                )}
              </>
            )}
          </details>
        );
      })}
      <details>
        <summary>없는 오행을 채우면 될까요?</summary>
        <p>
          겉에 보이지 않아도 아래 글자 속에 숨어 있을 수 있어요. 같은 기운을 더하는 게 도움이 되는지는 계절과
          다른 글자까지 보고 판단해요.
        </p>
      </details>
      <p>
        <Term name="희신" />은 균형을 돕고, <Term name="기신" />은 불균형을 키울 수 있다고 보는 기운이에요.
      </p>
    </details>
  );
}

const pillarNames: Record<string, string> = {
  year: '태어난 해',
  month: '태어난 달',
  day: '태어난 날',
  time: '태어난 시간',
};

// The engine can find the same marker from both the year and the day.
function markerReasons({ structure, pillars }: SajuResult) {
  const groups = new Map<string, string[]>();
  for (const marker of structure.markers) {
    const [, short, target, source] = /^(\S+) (\S)\((년주|일주|일간) 기준/.exec(marker) ?? ['', marker];
    const name = aliases.사주[short] ?? short;
    const reasons = groups.get(name) ?? [];
    const base = pillars.find((p) => p.label === source);
    const matches = pillars.filter((p) => p !== base && p.branch.hanja === target);
    if (matches.length && (base || source === '일간')) {
      const from = base
        ? pillarNames[base.key] + '의 아래 글자 ' + base.branch.name + '(' + base.branch.hanja + ')'
        : '나를 나타내는 글자 ' + pillars[2].stem.name + '(' + pillars[2].stem.hanja + ')';
      const where = matches.map((p) => pillarNames[p.key]).join('·');
      reasons.push(
        from +
          ' 기준으로 볼 때, ' +
          where +
          '의 아래 글자가 ' +
          matches[0].branch.name +
          '(' +
          target +
          ')여서 이 조합에 해당해요.',
      );
    } else {
      reasons.push(marker);
    }
    groups.set(name, reasons);
  }
  for (const { name, basis } of structure.symbols ?? []) {
    if (['화개살', '역마살', '도화살', '홍염살'].includes(name) && groups.has(name)) continue;
    groups.set(name, [...(groups.get(name) ?? []), basis]);
  }
  return groups;
}

export function MarkerGuide({ result }: { result: SajuResult }) {
  const { easy } = useReading();
  const [selected, select] = useState('');
  const panel = useId();
  const groups = markerReasons(result);
  const { nature } = result.structure;
  const year = result.fortune.years[0];
  const cycle = result.fortune.cycles.filter((c) => c.from <= year.label + '-07-01').at(-1);
  return (
    <details>
      <summary>{easy ? '내 사주의 상징 · 신살' : '보조 신살과 산출 근거'}</summary>
      <p>{terms.사주.신살} 특정 사건을 예고하는 것은 아니에요.</p>
      <p>
        십이신살은 태어난 해와 날 각각에서 다른 기둥을 대조해요. 년살은 도화살로 표시해요. 괴강은 일주 네
        종류, 백호는 모든 기둥, 현침은 글자 한 개부터 봐요. 학파에 따라 달라질 수 있어요.
      </p>
      {!groups.size ? (
        <p>현재 살펴보는 신살 중 해당하는 조합이 없어요.</p>
      ) : (
        <>
          <div className="MarkerNames" role="group" aria-label="뜻이 궁금한 신살 선택">
            {[...groups.keys()].map((name) => (
              <button
                key={name}
                type="button"
                aria-expanded={selected === name}
                aria-controls={panel}
                onClick={() => select(name === selected ? '' : name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div id={panel} aria-live="polite">
            {selected && (
              <div className="MarkerMeaning" key={selected}>
                <h4>{selected}</h4>
                <p>{terms.사주[selected] ?? '이 조합의 상세 풀이는 아직 준비 중이에요.'}</p>
                {year.symbols?.includes(selected) && (
                  <p>
                    {year.label}년 {year.gan}에도 같은 상징이 보여요.
                  </p>
                )}
                {cycle?.symbols?.includes(selected) && (
                  <p>해당 연도 7월 기준 대운 {cycle.gan}에도 같은 상징이 보여요.</p>
                )}
                <details>
                  <summary>내 사주에 왜 있나요?</summary>
                  {groups.get(selected)?.map((reason) => (
                    <p key={reason}>{reason}</p>
                  ))}
                  {selected === '홍염살' && <p>홍염살을 정하는 방법은 학파에 따라 달라요.</p>}
                </details>
              </div>
            )}
          </div>
          {!easy && <p>{result.structure.markers.join(' / ')}</p>}
        </>
      )}
      {nature && !result.uncertain && (
        <details className="ReadingPanel">
          <summary>나를 닮은 자연 · {nature.name}</summary>
          <p>
            <Term name="납음오행" /> · 일주 {result.pillars[2].hanja}에 붙은 이름은 {nature.name}(
            {nature.hanja})이에요.
          </p>
          <img
            loading="lazy"
            alt=""
            src={
              '/images/library/' +
              ({ 금: 'gem', 수: 'sea', 목: 'bloom', 화: 'sun', 토: 'field' }[nature.name.slice(-1)] ??
                'mountain') +
              '.webp'
            }
          />
          <h4>상상으로 쓴 전생 이야기</h4>
          <p>
            옛날 당신은 길을 잃은 이들에게 지도를 그려 주는 사람이었어요. 지도 한가운데 늘 ‘{nature.scene}’
            그림을 남겼지요. 그 그림을 본 사람들은 잠시 걸음을 멈추고, 자신이 정말 가고 싶은 곳을
            떠올렸답니다.
          </p>
          <SharedButtons
            title="나를 닮은 자연"
            text={nature.name + ' · ' + nature.scene}
            url={new URL('/saju', window.location.origin).toString()}
          />
        </details>
      )}
    </details>
  );
}
