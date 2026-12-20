import { natal } from './_stars.js';
import { annualBasis, arcStages } from './_readingPlan.js';
import { careerScenes } from './_careerScenes.js';

const signs = '양 황소 쌍둥이 게 사자 처녀 천칭 전갈 사수 염소 물병 물고기'.split(' ');
const names = {
  Sun: '태양',
  Moon: '달',
  ASC: '상승점',
  MC: '중천',
  Mercury: '수성',
  Venus: '금성',
  Mars: '화성',
  Saturn: '토성',
  Jupiter: '목성',
  Uranus: '천왕성',
  Pluto: '명왕성',
  Neptune: '해왕성',
  'North Node': '북교점',
};
const aspects = { Square: '사각', Opposition: '대립', Conjunction: '합', Trine: '삼각', Sextile: '육각' };
const inputs = {
  work: '현재 하는 일',
  interest: '관심사',
  relationship: '관계 상황',
  plans: '계획',
  question: '질문',
};

// Omit exact positions, birth metadata, local coordinates and time-sensitive placements.
export function skyFacts(birth) {
  const c = natal(birth);
  const changed = [...new Set(c.comparison?.changes.map((x) => x.key))].filter((x) =>
    Object.values(names).includes(x),
  );
  const stable = (name) => names[name] && !changed.includes(names[name]);
  const positions = c.points
    .filter((p) => stable(p.name))
    .map(
      (p) =>
        names[p.name] +
        ' ' +
        signs[Math.floor(p.lon / 30)] +
        '자리' +
        (p.house ? ' ' + p.house + '하우스' : ''),
    );
  if (!positions.length) throw Error('NO_STABLE_POINTS');
  const angles = c.comparison
    ? []
    : c.aspects
        .filter((a) => stable(a.a) && stable(a.b))
        .sort((a, b) => a.orb - b.orb)
        .slice(0, 4)
        .map((a) => names[a.a] + '·' + names[a.b] + ' ' + aspects[a.name]);
  const turns = c.comparison
    ? []
    : c.turns
        .filter((t) => t.date.startsWith(String(c.year)) && stable(t.target))
        .map(
          (t) =>
            [t.date, ...t.repeats].join(' / ') +
            ' · ' +
            names[t.moving] +
            ' → ' +
            names[t.target] +
            ' ' +
            aspects[t.aspect],
        );
  return {
    positions,
    angles,
    turns,
    changed,
    node: c.node === 'true' ? '진 노드' : '평균 노드',
    range: !!c.comparison,
  };
}

// These are server-selected references, never claims that the model verified an event.
export function references(summary) {
  const { structure: s, yearBasis, years, context, sky, pillars } = summary;
  const core =
    '일간 ' +
    summary.dayMaster.name +
    summary.dayMaster.element +
    ' · 월지 본기 ' +
    pillars[1].hidden[0][1] +
    ' · 월간 ' +
    pillars[1].tenGodStem;
  const evidence = {
    overview: [core, s.strength, s.pattern],
    foundation: [...s.foundation, ...s.formations],
    structureReading: [
      s.strength,
      ...s.indicators,
      ...s.relations,
      ...s.symbols.filter((x) => summary.markerNames.includes(x.name)).map((x) => x.name + ' · ' + x.basis),
    ],
    balanceReading: [
      ...s.choices.map((c) => c.method + ' · ' + (c.element ?? '유보') + ' · ' + c.reason),
      s.synthesis.explanation,
      ...s.synthesis.items.map((x) => x.element + ' · ' + x.role + ' · ' + x.reason),
    ],
    yearReading: [
      '각 해의 대운은 7월 1일 기준이에요.',
      ...years.map((row) => [annualBasis(row), ...row.links, row.cycle?.trim()].filter(Boolean).join(' · ')),
    ],
    personality: [core, s.strength],
    ...(!sky && summary.depth === 'deep' && summary.topic === 'general' && {
      practice: ['일지 본기 · 태어난 날의 아래 글자에 담긴 중심 단서 · ' + pillars[2].hidden[0][1]],
      reconcile: ['년간 · 태어난 해의 위 글자 · ' + pillars[0].tenGodStem],
    }),
    turningPoint: [
      '월지 본기 · 태어난 달의 아래 글자에 담긴 중심 단서 · ' + pillars[1].hidden[0][1],
      '월간 · 태어난 달의 위 글자에서 읽는 단서 · ' + pillars[1].tenGodStem,
    ],
    career: [
      ...careerScenes(summary).map((p) => p.basis + ' ' + p.god + '에서 떠올린 ' + p.domain + ' · ' + p.task),
      '추가 직업은 연·월·일 세 기둥의 단서와 서로 다른 업무 환경을 고려해 골랐어요. 순서가 적성 순위를 뜻하지 않아요.',
    ],
    money: pillars.map((p) => p.label + ' · ' + [p.tenGodStem, ...p.hidden.map((x) => x[1])].join(' / ')),
    love: ['일지 본기 ' + pillars[2].hidden[0][1], ...s.relations.filter((x) => x.includes('일주'))],
    comparison: [s.climate, s.pattern, s.synthesis.explanation],
    lifeArc: [
      '각 시기에서 고른 한 해의 단서예요. 그 시기 전체를 대표하거나 실제 경험을 뜻하지 않아요.',
      ...arcStages(summary).map(row => row.stage + ' · ' + annualBasis(row)),
    ],
    timing: [
      '출생 연도와의 차이로 나이를 표시해요. 각 구간에서 원국과의 글자 관계가 많은 시기를 우선해서 골랐어요. 대운은 그해 7월 1일 기준이에요.',
    ],
  };
  if (!summary.timeKnown && summary.depth === 'deep' && summary.topic === 'general')
    evidence.unknownTime = [core, '일지 본기 · ' + pillars[2].hidden[0][1],
      '시주가 없어 전체 강약·용신·대운은 유보해요. 아래 비교는 세 기둥의 단서만 사용해요.'];
  if (context)
    evidence.personal = [
      '사용자가 직접 입력한 항목 · ' +
        Object.keys(context)
          .map((k) => inputs[k])
          .join(', '),
      core,
      yearBasis,
    ];
  if (sky)
    evidence.cross = [
      core,
      sky.node,
      ...sky.positions,
      ...sky.angles,
      ...sky.turns,
      ...(sky.range ? ['시각 범위가 있어 각도와 변곡일은 제외했어요.'] : []),
      ...(sky.changed.length ? ['위치가 달라져 제외 · ' + sky.changed.join('·')] : []),
    ];
  return evidence;
}
