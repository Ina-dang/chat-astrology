import { useId, useState } from 'react';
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

export function BalanceGuide() {
  const { easy } = useReading();
  return (
    <details>
      <summary>{easy ? '나에게 필요한 기운을 찾는 법' : '용신 · 억부, 조후, 통관, 병약'}</summary>
      <p>
        <Term name="용신" />은 사주의 균형을 잡는 데 도움이 된다고 보는 기운이에요.
      </p>
      <p>무엇을 먼저 살피느냐에 따라 풀이가 달라져요. 아래는 방법을 설명하기 위한 예시예요.</p>
      {methods.map(([method, label, example]) => (
        <details className="BalanceMethod" key={method}>
          <summary>
            {method} <small>{label}</small>
          </summary>
          <p>{terms.사주[method]}</p>
          <p>{example}</p>
        </details>
      ))}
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
  return groups;
}

export function MarkerGuide({ result }: { result: SajuResult }) {
  const { easy } = useReading();
  const [selected, select] = useState('');
  const panel = useId();
  const groups = markerReasons(result);
  return (
    <details>
      <summary>{easy ? '내 사주의 상징 · 신살' : '보조 신살과 산출 근거'}</summary>
      <p>{terms.사주.신살} 특정 사건을 예고하는 것은 아니에요.</p>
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
    </details>
  );
}
