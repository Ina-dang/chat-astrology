import { clarifyStemCount, clarifyStructure, conflictsWithRoots, matchingPositions, skySections, sourceIssue, yearClaim } from './_readingChecks.js';
import { chapterSettings, dialogueScene, distinctSentences, narrative, observation, repeatedPassages, trimTableDirections, warmParagraphs, yearFocus } from './_readingVariety.js';
import { careerFields, careerScenes, trialQuestion } from './_careerScenes.js';
import { exploreCareers } from './_careerExploration.js';

import { chartProse, factIssue, koreanPair, normalizeClaim } from './_readingFacts.js';
export { koreanPair };
const rank = (r) =>
  r.links.filter((x) => / 충$| 합$|천간합$|육합$/.test(x)).length * 2 +
  r.links.length +
  (r.cycle?.trim().endsWith('대운') ? 0 : r.cycle ? 2 : 0);
const strongest = (rows) => [...rows].sort((a, b) => rank(b) - rank(a))[0];

// Reserve a slot per life stage and a separate one for the near future.
// Ranks count visible relationships, not likelihood or good/bad fortune.
export function selectPeriods(f, topic) {
  const birth = Number(f.lifetime[0].label);
  const selected = new Map();
  const add = (r, stage) => {
    if (!r || parseInt(r.label, 10) < birth || selected.has(r.label)) return;
    const age = parseInt(r.label, 10) - birth;
    selected.set(r.label, {
      ...r,
      stage,
      age,
      scope:
        age < 19
          ? '성장·학습·가족·또래 관계만'
          : age >= 65
            ? '일상·관계·경험 활용 중심'
            : '역할·생활·관계 중심',
    });
  };
  const pick = (rows, stage) =>
    add(strongest(rows.filter((r) => !selected.has(r.label) && parseInt(r.label, 10) >= birth)), stage);
  add(f.years[0], '기준 연도');
  if (topic === 'general') {
    pick(f.years.slice(1), '가까운 미래');
    for (const [start, end, stage] of [
      [7, 19, '성장기'],
      [19, 40, '청년기'],
      [40, 60, '중년기'],
      [60, 101, '후년기'],
    ]) {
      pick(f.lifetime.slice(start, end), stage);
    }
  } else {
    pick(f.years.slice(1, 3), '가까운 미래');
    pick(f.years.slice(3), '다음 흐름');
    if (topic === 'newYear') {
      for (let i = 0; i < 12; i += 4) pick(f.months.slice(i, i + 4), '절입월');
    }
  }
  return [...selected.values()].sort((a, b) => a.label.localeCompare(b.label, 'ko', { numeric: true }));
}
export const isLong = (depth) => ['deep', 'focus'].includes(depth);

// Compare one hypothesis across life stages, including stages already covered by an annual row.
export function arcStages(summary) {
  if (summary.topic !== 'general' || !isLong(summary.depth)) return [];
  const stages = summary.slots.filter(row => ['성장기', '청년기', '중년기', '후년기'].includes(row.stage) && row.god);
  if (stages.length < 3) return [];
  const middle = stages.slice(1, -1).find(row => row.god !== stages[0].god) ?? stages[1];
  return [stages[0], middle, stages.at(-1)];
}

// A shared ten-god theme is common across a lifetime. Give each stage a
// separate question so two rows with the same sign never share a brief.
const stageQuestions = {
  성장기: '친구와 규칙을 정하는 장면',
  청년기: '첫 시도에서 배울 점',
  중년기: '맡은 일 하나를 넘길 기준',
  후년기: '계속 즐길 활동을 고르는 기준',
  '기준 연도': '지금 확인할 신호',
  '가까운 미래': '준비해 둘 선택지',
  '다음 흐름': '중단을 고려할 조건',
};

// Keep calculated labels out of free text. A model can explain a choice but cannot change it.
const lenses = {
  억부용신: '내 힘을 덜거나 보태는 관점',
  조후용신: '계절의 온도와 습도를 맞추는 관점',
  통관용신: '부딪히는 두 기운을 잇는 관점',
  병약용신: '한쪽으로 몰린 기운을 줄이는 관점',
};
function balanceBasis(structure) {
  return [
    ...structure.choices.map(({ method, element, reason }) =>
      method + ' · ' + lenses[method] + ' → ' + (element ? element + ' 후보' : '판단 유보') + '\n' + reason,
    ),
    '종합 판단 · ' + structure.synthesis.items.map((x) => x.element + ' ' + x.role).join(' / '),
    structure.synthesis.explanation,
  ].join('\n\n');
}

const annualKey = (index) => index === 0 ? 'yearReading' : 'annual' + index;
// Use calendar years at the model boundary. Leave public keys unchanged.
export function providerFields(requested, summary, issues) {
  const names = new Map(summary.years.map((row, i) => [annualKey(i), 'year_' + row.label]));
  const keys = Object.keys(requested);
  const wire = k => names.get(k) ?? k;
  const rename = obj => Object.fromEntries(keys.map(k => [wire(k), obj[k]]));
  return {
    fields: rename(requested),
    repair: issues && rename(issues),
    restore: result => Object.fromEntries(keys.map(k => [k, result[wire(k)]])),
  };
}

function hasExchange(summary) {
  return summary.tone === 'roast' && summary.topic === 'general' &&
    summary.depth === 'deep' && !summary.context;
}
function matchingYear(summary, slot) {
  if (!isLong(summary.depth)) return -1;
  return summary.years?.findIndex((year) => year.label === slot.label) ?? -1;
}

function timingConflict(text, slot) {
  if ([...text.matchAll(/(\d{4})\s*년/g)].some(([, y]) => y !== slot.label?.slice(0, 4))) return true;
  if ([...text.matchAll(/(\d+)\s*세(?![대기])/g)].some(([, n]) => Number(n) !== slot.age)) return true;
  return slot.age < 19 && /이직|취업|직장|직무|연봉|투자|계약|대출|결혼|배우자|창업|부동산|재테크/.test(text);
}
export function annualBasis(row) {
  const cycle = row.cycle ? koreanPair(row.cycle) + ' 대운' : '대운 미적용';
  return row.label + '년 · ' + koreanPair(row.gan) + ' 세운 · ' + row.god +
    (row.branchGod ? ' / 지지 본기 ' + row.branchGod : '') + ' · ' + cycle;
}
function annualIssue(text, row) {
  if (!row) return;
  const issue = yearClaim(text, row);
  if (issue) return issue;
  if ([...text.matchAll(/(\d{4})\s*년/g)].some(([, label]) => label !== row.label))
    return row.label + '년 자료만 사용. 본문은 구체적인 행동으로 시작하고 연도 숫자는 모두 생략';
  for (const [, pair, unit] of text.matchAll(/([갑을병정무기경신임계][자축인묘진사오미신유술해])\s*(년|대운|세운)/g)) {
    const expected = unit === '대운' ? row.cycle : row.gan;
    if (!expected || koreanPair(expected) !== pair) return '해당 연도의 세운과 대운을 계산표에 맞춰 설명';
  }
  for (const [, pillar, relation] of text.matchAll(/([연년월일시]주)(?:의|와|에)?\s*([충형파해](?:·[충형파해])*)(?=[\s이가을를과와도은는.,]|까지|부터|$)/g)) {
    const matches = row.links.filter((x) => x.startsWith(pillar.replace('연', '년') + ' '));
    if (relation.split('·').some((term) => !matches.some((link) => link.endsWith(' ' + term))))
      return '해당 세운과 각 기둥의 관계를 그해 links에서만 확인하고 추측한 합충을 제외';
  }
}
// The precise transit, direction and date stay in skySections. Give the writer
// two distinct motivations, so it needn't reconstruct the calculated heading.
const skyRoles = {
  태양: '자기 목표', 달: '안도감', 수성: '말과 생각', 금성: '호감', 화성: '추진력',
  목성: '기회 확대', 토성: '책임과 한계', 천왕성: '예상 밖 변화', 해왕성: '상상과 기대',
  명왕성: '주도권 변화', 상승점: '첫인상', 중천: '사회적 역할', 북교점: '새로 배울 태도',
};
const dynamics = { 사각:'마찰', 대립:'양쪽의 줄다리기', 합:'겹침', 삼각:'자연스러운 협력', 육각:'시도하면 열릴 가능성' };
export function aspectScene(label) {
  const [a,b,kind] = label.split(' · ').at(-1).split(/·| → | /);
  if (!skyRoles[a] || !skyRoles[b] || !dynamics[kind]) throw Error('UNKNOWN_ASPECT');
  return (a === b ? '예전과 지금의 ' + skyRoles[a] : skyRoles[a] + ' → ' + skyRoles[b]) + ' · ' + dynamics[kind];
}

function patternBrief(summary) {
  const pattern = summary.structure?.pattern ?? '';
  if (pattern.includes('월지 충')) return '월지 충 때문에 격국 후보의 성립을 유보하는 이유';
  if (pattern.includes('투간 우선 후보 없음')) return '본기가 겉에 드러나지 않아 판단을 미루는 이유';
  if (pattern.includes('본기가 드러나')) return '본기가 겉에도 나타나 같은 해석에 힘이 실리는 이유';
  if (pattern.includes('성립 유보')) return '본기와 겉에 드러난 단서를 비교해 성립을 유보한 이유';
  return '격국 후보가 유리해지는 조건';
}

function foundationBrief(summary) {
  const inner = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const master = summary.dayMaster;
  const anchor = master && inner ? master.name + master.element + ' 일간 · 월지 본기 ' + inner : '일간과 월지 본기';
  const formation = summary.structure?.formations?.[0];
  const condition = formation
    ? (formation.includes('충 동반') ? '충 동반에 연결해 합화 유보를 설명. 끌리지만 한 방향으로 굳지 않는 사례.' :
      formation.includes('계절 불일치') ? '계절이 맞지 않아 합화를 유보한 이유.' :
        formation.includes('천간에 없음') ? '천간에 드러나지 않아 합화를 유보한 이유.' :
          '계절과 천간이 맞아 합화 검토 가능. 실제 전환은 미확정.')
    : '월지 본기만 보면 놓칠 일지의 단서와 비교.';
  if (summary.depth === 'deep' && summary.topic === 'general' && !summary.context && summary.structure?.roots) {
    const s = summary.structure;
    const season = s.seasonSupport ? '계절의 도움' : '계절의 직접 도움 부족';
    const rooted = summary.pillars?.filter(p => s.roots.includes(p.label)) ?? [];
    const roots = !s.roots.length ? '뿌리 없음' :
      !master || !rooted.length || rooted.some(p => !p.hiddenElements) ? '뿌리 있음' :
        rooted.some(p => p.hiddenElements[0] === master.element) ? '본기에 뿌리' : '지장간 안쪽에만 뿌리';
    const strength = summary.timeKnown === false ? '세 기둥만. 시주·강약 확정 금지.'
      : '강약(감당할 힘)과 격국(쓰는 방식)을 구분.';
    return anchor + '. ' + season + ' · ' + roots + '. 계절과 뿌리 중 무엇이 더 버팀목인지 쉽게 비교. ' +
      strength + ' ' + patternBrief(summary) + '. ' + condition;
  }
  return anchor + '에서 출발. ' + patternBrief(summary) +
    (summary.timeKnown === false ? '. 세 기둥으로 알 수 있는 범위만.' :
      '. 강약(감당할 힘)과 격국(쓰는 방식)이 한 사건에서 어떻게 맞물리다 부담으로 바뀌는지.') +
    ' ' + condition + ' 해석이 빗나갈 행동까지. 판정 목록 생략.';
}

// The task stays fixed across tones. Use a specific trade-off, not a second
// recital of the strength and formation labels in the evidence panel.
const tradeoffs = {
  비견: '두 사람이 공동 작품의 마지막 수정을 맡을 때, 각자 기준과 최종 결정권',
  겁재: '함께 딴 상을 나눌 때, 경쟁심과 기여의 인정',
  식신: '매번 잘 되던 요리를 손님 수가 늘어도 해낼 때, 숙련과 반복의 한계',
  상관: '오래된 관행을 공개적으로 지적할 때, 개선과 반발',
  편재: '갑자기 빈 가게에 하루 장터를 열 때, 기회 포착과 감당할 범위',
  정재: '모임 회비를 맡을 때, 꼼꼼함과 작은 예외의 비용',
  편관: '폭우로 야외 행사를 옮길 때, 빠른 수습과 책임 집중',
  정관: '대기 순번에 예외를 요청받을 때, 공정한 기준과 재량',
  편인: '설명서와 실제 조립 결과가 다를 때, 새 단서와 끝없는 추측',
  정인: '처음 길을 안내할 때, 익힌 지식과 현장 판단',
};
function foundationCase(summary) {
  const god = summary.pillars?.[1]?.hidden?.[0]?.[1];
  if (!tradeoffs[god]) return;
  return god + ' · ' + tradeoffs[god] +
    '. 같은 행동이 유리하다 부담되는 과정과 성향 대신 환경으로 설명할 반례. 앞 문단 요약 금지.';
}

export function fieldPlan(summary) {
  const voice = narrative(summary);
  const fields = {
    overview: voice.opening,
    strengths: '남들이 놓친 단서 → 알아챈 행동 → 상대의 다음 선택',
    balance: voice.balance ?? '좋은 의도가 역효과를 내는 순간과 미리 알아챌 신호',
    comparison: voice.comparison,
    guidance: summary.context
      ? '개인 일정과 의사결정 순서는 personal에서만 제시한다. 여기서는 누구나 할 수 있는 관찰 질문과 확인 방법만 쓴다.'
      : voice.guidance,
    verdict: voice.ending,
    limitation: '전통 해석의 검증 한계와 누락된 정보의 영향',
  };
  const probe = observation(summary);
  if (probe) {
    // Send causes only. The measured behavior and its direction are rendered once.
    fields.overview = probe.causes + '. 두 원인이 작용하는 과정과 둘을 구별할 비교 방법만. 명리 용어 생략.';
    delete fields.verdict;
  }
  if (hasExchange(summary)) {
    fields.overview = voice.openingScene + '. 네 변명을 직접 인용 → 그 말을 뒤집는 네 행동 → 친구가 떠안은 일. 시간은 말로 표현.';
    fields.balance = '네가 정한 규칙에 네가 먼저 걸린 순간. 당황한 행동으로 끝.';
    // The punchline belongs to the same authored scene. Do not regenerate
    // it independently, or include it in the model's character count.
    delete fields.verdict;
  }
  if (summary.topic === 'career') {
    const work = careerFields(summary);
    if (!isLong(summary.depth)) {
      for (const key of ['career', 'careerOther']) {
        if (work[key]) work[key] += ' · ' + (summary.depth === 'summary' ? '한 문장' : '두 문장') + '으로 압축';
      }
    }
    Object.assign(fields, work);
  }
  if (isLong(summary.depth)) {
    if (summary.topic === 'general') {
      fields.personality = voice.personality;
      if (hasExchange(summary)) {
        const scene = dialogueScene(summary);
        const basis = scene.motive ? '월지 본기 ' + scene.god + '(' + scene.motive + ') 명시. ' : '';
        fields.personality = '상황극 뒤 해석만. ' + basis + '‘' + scene.anchor + '’에서 네 의도 → 상대가 치른 값(' +
          scene.consequence + ') → 바꾼 뒤의 차이(' + scene.action + '). 이 버릇이 통할 때도 구분. 대사·상황 요약 금지.';
      }
      const daily = summary.pillars?.[2]?.hidden?.[0]?.[1];
      const yearly = summary.pillars?.[0]?.tenGodStem;
      if (!summary.sky && summary.depth === 'deep' && daily && yearly) {
        fields.practice = '일지 본기 ' + daily + '의 뜻에서 출발. 첫 실수 → 혼자 원인을 찾는 과정 → 고친 흔적. 손에 잡히는 물건으로 설명.';
        fields.practiceAfter = '같은 실수에 대한 시범을 본 다음 날. 그대로 따라 하면 놓치는 단서, 자신만의 방식이 역으로 방해가 될 때, 두 방법의 결과를 구별할 기준.';
        fields.reconcile = '년간 ' + yearly + '의 뜻에서 출발. 의견이 갈린 두 편이 다시 만나는 날. 누가 먼저 뭘 양보하고 누가 어떤 대가를 지는지.';
        fields.reconcileAfter = '두 편이 한 달 뒤 합의를 시험하는 장면. 양보의 값이 달라지는 계기와 합의가 깨질 반례. 앞 장면 요약 금지.';
      }
      if (summary.timeKnown === false && summary.depth === 'deep') {
        const monthStem = summary.pillars?.[1]?.tenGodStem;
        const pair = monthStem && daily ? '월간 ' + monthStem + ' · 일지 본기 ' + daily : '월간과 일지 본기';
        fields.unknownTime = pair + ' 각각의 뜻 → 같은 부탁을 지인과 낯선 이가 했을 때 달라질 대답과 후속 행동 → 두 가설을 가를 관찰 기준. 시주·강약·용신·대운 추정 금지.';
      }
      const arc = arcStages(summary);
      if (arc.length) {
        fields.lifeArc = arc.map(row => row.stage + ' ' + row.god).join(' → ') +
          '. 같은 재능을 배우고 쓰고 넘기는 세 장면. 십성이 바꾼 역할과 옛 방식의 한계. 숫자·조언 생략.';
      }
      const month = summary.pillars?.[1];
      const inner = month?.hidden?.[0]?.[1];
      if (inner && month.tenGodStem) {
        fields.turningPoint = '월지 본기 ' + inner + ' · 월간 ' + month.tenGodStem + '. ' +
          (inner === month.tenGodStem
            ? '같은 단서의 내적 기준과 겉행동을 구분. 확신 과장 금지.'
            : '둘의 갈등이나 보완.') +
          ' 조건 하나만 바꾼 전후의 선택·이득·비용과 환경만으로 설명되는 반례.';
      }
      Object.assign(fields, careerFields(summary));
      fields.career ??= '직업을 단정하지 말고 어떤 작업이 잘 맞을지 예시로 설명한다.';
      fields.money = '숙련이 보상으로 이어지는 과정과 대가를 놓칠 조건. 소득 추정 금지.';
      fields.love = ({
        objective: '두 의사소통 방식에 따른 반응과 구분 기준.',
        roast: '네 문자와 상대가 읽은 뜻. 말과 다른 다음 행동으로 끝.',
        warm: '서운함을 숨긴 대사와 같은 뜻을 솔직하게 건네는 대사 한 쌍. 듣는 쪽의 다른 해석까지.',
        direct: '한마디를 아껴 커지는 오해와 먼저 꺼낼 말. 누가 언제 말하는지 분명하게.',
      })[summary.tone] ?? '관계의 오해를 풀 두 가지 대화 방식.';
    } else {
      fields.scene = '선택한 주제에만 집중해서 상반된 두 장면의 조건·반응·대가를 대조';
      fields.alternative = '선택한 주제에서 전통 해석이 빗나갈 반례와 대안의 장단점';
      fields.experiment = '선택한 주제에 관한 4주간의 실천과 중단·수정할 기준을 주별로 제안';
    }
    fields.foundation = foundationBrief(summary);
    if (summary.topic === 'general' && summary.depth === 'deep' && !summary.context && summary.structure?.roots) {
      const example = foundationCase(summary);
      if (example) fields.foundationCase = example;
    }
    fields.structureReading =
      (summary.structure?.relations.length ? '계산된 원국 관계 하나를 풀고 ' : '없는 관계는 만들지 말고 ') +
      '강약과 격국은 생략한다. ' +
      (summary.structure?.relations.some((x) => x.endsWith('삼형')) ? '삼형이라는 단어와 의미를 포함. ' : '') +
      (summary.markerNames.length ? '각 이름과 쉬운 뜻을 빠짐없이 쓴다 · ' + summary.markerNames.join('·') : '신살은 생략한다.');
    fields.balanceReading =
      summary.timeKnown === false ? '세 기둥에서 엇갈리는 단서를 생활에서 구별할 방법. 균형 확정 금지.' :
        '종합 판단을 생활 습관에 적용. 부족할 때와 과할 때의 다른 징후, 조절 후 확인할 변화.';
    summary.years?.forEach((row, i) => {
      const { scene, secondary } = yearFocus(row);
      const focus = row.age < 19 ? '학교·가족·친구 관계에서만 ' + scene :
        row.age >= 65 ? '일상·취미·경험 나눔에서 ' + scene : scene;
      const packed = summary.depth === 'deep' && summary.topic === 'general' && !summary.context;
      fields[annualKey(i)] =
        (packed ? '' : row.god + ' · ') + focus + (secondary && row.branchGod !== row.god ? ' ↔ ' + secondary : '');
    });
  }
  for (const [key, setting] of Object.entries(chapterSettings(summary))) {
    if (key === 'personality' && hasExchange(summary)) continue;
    if (fields[key] && !(key === 'guidance' && summary.context)) fields[key] += ' / ' + setting;
  }
  if (summary.sky) {
    const master = summary.dayMaster;
    const god = summary.pillars?.[1]?.hidden?.[0]?.[1];
    const anchor = master && god
      ? '일간 ' + master.name + master.element + ', 월지 본기 ' + god
      : '계산된 원국의 중심 기운';
    const placements = summary.sky.positions.slice(0, 2).join(', ');
    fields.cross = '첫 문장에 「' + anchor + '」와 「' + placements +
      '」를 그대로 쓴다. 한 행동을 두 관점에서 읽고 공통점·차이·관찰 기준을 짚는다.';
    if (isLong(summary.depth)) {
      for (const [key, label] of Object.entries(skySections(summary.sky))) {
        fields[key] = key === 'skyNode'
          ? label + '에서 배움이나 관계의 과제 하나.'
          : aspectScene(label) + '. ' + (key === 'skyAngle'
            ? '행동과 반례.'
            : key.endsWith('0') ? '세운과 닮은 선택.' : '세운과 다른 선택이 나오는 조건.');
      }
    }
  }
  if (summary.context)
    fields.personal =
      '[입력한 상황]으로 시작해 사실과 해석을 구분한다. 질문에 한 가지 실행 순서로 답하고, 순서가 달라질 조건과 대안을 제시한다. 목표는 확정된 사실로 간주하지 않는다. 원문은 복사하지 마라';
  summary.slots.forEach((row, i) => {
    if (matchingYear(summary, row) >= 0) return;
    const question = stageQuestions[row.stage] ?? '이 구간에서 달라지는 선택 ' + (i + 1);
    fields['time' + i] = (row.age < 19 && row.stage !== '성장기' ? row.scope : question) +
      ' · ' + yearFocus(row).title;
  });
  if (isLong(summary.depth)) {
    const budgets = { verdict: 60, limitation: 120, foundation: 490, structureReading: 300, balanceReading: 260 };
    if (fields.turningPoint) budgets.turningPoint = 410;
    if (fields.lifeArc) budgets.lifeArc = summary.sky ? 330 : 430;
    if (fields.unknownTime) budgets.unknownTime = 400;
    if (!summary.sky) budgets.foundation = 540;
    if (fields.foundationCase) {
      budgets.foundation = 460;
      budgets.foundationCase = summary.tone === 'objective' || summary.tone === 'roast' ? 350 : 290;
    }
    if (fields.practice) Object.assign(budgets, { practice: 290, practiceAfter: 260, reconcile: 290, reconcileAfter: 260 });
    if (fields.careerOther) Object.assign(budgets, { career: 285, careerOther: 285 });
    summary.years?.forEach((_, i) => { budgets[annualKey(i)] = i ? 160 : 230; });
    if (summary.sky) {
      budgets.cross = 290;
      for (const key of Object.keys(skySections(summary.sky))) budgets[key] = 110;
    }
    if (summary.context) budgets.personal = 440;
    const directSky = summary.sky && summary.depth === 'deep' && summary.topic === 'general' && summary.tone === 'direct' && !summary.context;
    if (directSky) {
      fields.overview += ' 바로 보인 손해와 뒤늦게 드러난 이득을 나눠 설명.';
      if (fields.lifeArc) fields.lifeArc += ' 각 시기마다 실제 동작과 그 결과를 한 쌍씩.';
      if (fields.turningPoint) {
        fields.turningPoint += ' 전후 각각 세 문장. 같은 사람이 다르게 대응한 이유까지.';
      }
      fields.money += ' 거래 전후 네 문장.';
    } else if (summary.sky && summary.depth === 'deep' && summary.topic === 'general' && summary.context && ['direct','roast'].includes(summary.tone)) {
      if (!fields.foundationCase) fields.foundation += ' 반대 선택의 계기까지.';
      if (fields.turningPoint) fields.turningPoint += ' 전후 각각 세 문장.';
      fields.money += ' 거래 전후 네 문장.';
    }
    if (summary.tone === 'roast' && summary.topic === 'general') {
      if (hasExchange(summary) && fields.turningPoint) {
        fields.turningPoint += ' 전후 두 문단, 각각 세 문장. 어느 단서가 왜 선택을 바꿨는지.';
        fields.foundation += ' 근거가 강해지는 조건과 약해지는 조건을 다른 사례로 풀어.';
      }
      if (fields.turningPoint) fields.turningPoint += ' 끝에 네가 자초한 대가 한 방.';
      fields.money += ' 아꼈다고 우긴 값과 실제 잃은 걸 대조.';
    }
    for (const key of Object.keys(fields)) if (key.startsWith('time')) budgets[key] = summary.sky ? 110 : 155;
    // Reserve room for causal explanations. Scale only active chapters to fit
    // the same envelope even when the hour, stars or a career path are absent.
    const keys = Object.keys(fields);
    const deep = summary.depth === 'deep' && summary.topic === 'general';
    if (hasExchange(summary)) budgets.personality = 280;
    const flexible = keys.filter(k => !budgets[k]);
    const target = !deep ? 5500 : summary.context ? 5900 :
      ({roast:5250, direct:directSky ? 5900 : 5650, warm:5500}[summary.tone] ?? 5900);
    const fixed = keys.reduce((sum, k) => sum + (budgets[k] ?? 0), 0);
    const typical = Math.max(150, Math.round((target - fixed) / Math.max(1, flexible.length)));
    const scale = Math.min(1, target / (fixed + flexible.length * typical));
    for (const k of keys) fields[k] += ' · 약 ' + Math.round((budgets[k] ?? typical) * scale) + '자';
  }
  return fields;
}

export function shape(fields) {
  return {
    type: 'object',
    properties: Object.fromEntries(Object.keys(fields).map(key => [key, { type: 'string' }])),
    required: Object.keys(fields),
    additionalProperties: false,
  };
}

// Only expand unambiguous short forms in the chapter about calculated markers.
function expandMarkers(text, names) {
  const particles = { 는: '은', 가: '이', 를: '을', 와: '과', 로: '으로' };
  return text.replace(/(?<![가-힣])(역마|홍염|화개)(은|는|이|가|을|를|와|과|로|의|도)?(?![가-힣])/g,
    (match, term, suffix = '') => names.includes(term + '살') ? term + '살' + (particles[suffix] ?? suffix) : match);
}

function hasChartAnchor(text, summary) {
  const master = summary.dayMaster;
  const god = summary.pillars?.[1]?.hidden?.[0]?.[1];
  if (!master || !god) return false;
  const compact = text.replace(/[\s·,()“”‘’]/g, '');
  return compact.includes(master.name + master.element) && compact.includes(god) &&
    !/(일간|월지)(?:이?라는말|또는월지)/.test(compact);
}

export function review(value, fields, summary) {
  const seen = new Set();
  const repeated = repeatedPassages();
  let normalized = 0;
  const clean = {},
    issues = {},
    used = new Set();
  for (const key of Object.keys(fields)) {
    const raw =
      typeof value?.[key] === 'string' ? value[key].trim().replace(/\[\s*높음\s*\]/g, '[보통]') : '';
    let prose = key === 'personal' ? raw : clarifyStemCount(normalizeClaim(raw, summary.facts), summary.pillars)
      .replace(/(^|[.!?]\s+)두 번째 문단은 반대로 본다\.\s*/g, '$1')
      // Drop a copied notation instruction only at the start of a sentence.
      .replace(/(^|(?<=[.!?。])\s+)(?:명칭은|이름으로는)\s+[가-힣·\s]{1,65}참조(?:하면 됩니다[.]|하되,|하세요[.])\s*/g, '$1').trim();
    const probe = key === 'overview' && observation(summary);
    if (probe) prose = observationBody(prose, probe);
    if (prose !== raw) normalized++;
    const str = key === 'structureReading' ? expandMarkers(prose, summary.markerNames ?? []) :
      key === 'personal' ? raw : prose.replace(/\b(?:sky\.)?positions\b(?:의)?/gi, '별자리 목록')
        .replace(/\blinks\b(?:의)?/gi, '원국과의 관계').replace(/\s+\/\s+(?=[가-힣])/g, '\n\n');
    const slot = /^time\d+$/.test(key) ? summary.slots[Number(key.slice(4))] : null;
    const annual = /^(yearReading|annual\d+)$/.test(key)
      ? annualIssue(str, summary.years?.[key === 'yearReading' ? 0 : Number(key.slice(6))])
      : undefined;
    const source = str && (factIssue(key, str, summary) ?? sourceIssue(key, str, summary));
    if (!str.replace(/\[\s*(?:보통|낮음)\s*\]/g, '').trim() || /^이 (?:해|시기)의 해석은 확인이 필요/.test(str))
      issues[key] = '누락된 항목을 작성';
    else if (source) issues[key] = source;
    else if (key === 'overview' && hasExchange(summary) &&
      /(?:^|[.!?]\s+)(?:여기서\s+)?소품은\s|(?:주차|남은|제한)\s*시간[이은]?\s*\d{2,4}자|말과 다른 행동을 목격하는 장면이다/.test(str))
      issues[key] = '말과 행동이 어긋난 순간과 친구가 겪은 불편만 대화체로 작성. 연출 지시와 글자 수 제외';
    else if (probe && /(?:결론|가설|결과)[^.!?\n]{0,32}화면|화면(?:에|에서)\s*보이는 결과|가설 재진술|명리 용어 생략/.test(str))
      issues[key] = '행동의 이유와 다른 원인을 구별할 관찰법만 설명';
    else if ((key !== 'personal' || !summary.context) && /\[\s*입력한\s*상황\s*\]/.test(str))
      issues[key] = '개인 상황과 그 출처 표시를 제외하고 계산 근거와 가상 사례로만 작성';
    else if (/(억부|조후|통관|병약)(?:용신)?(?:은|는|이|가|으로|로|에서|\s|[·:：])/.test(str) &&
      summary.structure?.choices?.length)
      issues[key] = '학설별 판단은 계산표에만 표시. 학설 이름을 빼고 생활에서의 의미를 설명';
    else if (annual) issues[key] = annual;
    else if (
      summary.structure?.synthesis &&
      summary.structure.synthesis.items.some(
        (item) =>
          item.role === '조건부' &&
          new RegExp(item.element + '(?:은|는|을|를|이|가)?\\s*(?:주의 기운|기신)(?!이 아)').test(str),
      )
    )
      issues[key] = '종합 판단에서 조건부인 오행을 주의 기운이나 기신으로 분류하지 말 것';
    else if ((key === 'career' || key === 'careerOther') && summary.pillars &&
      careerScenes(summary).some((path, i) => i !== Number(key === 'careerOther') && str.includes(path.title)))
      issues[key] = '상대 분야의 직업과 섞지 말고 해당 직업 한 가지에 집중';
    else if (used.has(str)) issues[key] = '다른 항목과 겹치지 않게 구체적으로 다시 작성';
    else if (key !== 'personal' && /[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/.test(raw))
      issues[key] = '간지 표기는 서버에서 제공하므로 제외';
    else if (slot && timingConflict(str, slot))
      issues[key] = slot.scope + ' · 연도와 나이를 쓰지 말 것';
    else if (repeated(str)) issues[key] = '다른 장을 거의 그대로 반복한 본문을 이 장 고유의 장면으로 다시 작성';
    else {
      const body = key === 'foundation' || key === 'foundationCase' || key === 'balanceReading' ? trimTableDirections(str) : str;
      const distinct = distinctSentences(body, seen);
      if (!distinct.replace(/\[(보통|낮음)\]/g, '').trim()) {
        issues[key] = '다른 장에 없는 구체적인 장면과 판단을 제시';
        continue;
      }
      clean[key] = distinct;
      used.add(str);
    }
  }
  if (summary.sky && clean.cross) {
    if (
      matchingPositions(clean.cross, summary.sky) < Math.min(2, summary.sky.positions.length) ||
      !hasChartAnchor(clean.cross, summary)
    ) {
      issues.cross = '실제 일간 이름과 월지 본기 십성을 모두 넣고 별자리 두 배치와 비교';
      delete clean.cross;
    }
  }
  if (summary.context && clean.personal && !clean.personal.includes('[입력한 상황]'))
    issues.personal = '[입력한 상황]과 해석을 분리해 표시';
  if (isLong(summary.depth)) {
    const missing = summary.markerNames.filter((name) => !clean.structureReading?.includes(name));
    if (missing.length)
      issues.structureReading = '보조 상징의 한계를 설명하고 실제 이름 명시 · ' + missing.join(', ');
    if (
      clean.structureReading &&
      summary.structure.relations.some((x) => x.endsWith('삼형')) &&
      !clean.structureReading.includes('삼형')
    )
      issues.structureReading = '원국의 삼형 의미와 한계를 설명';
  }
  return { clean, issues, normalized, chars: Object.values(clean).join('').length };
}

export function qualityNotices(reviewed) {
  const notices = [];
  const keys = Object.keys(reviewed.issues);
  if (keys.some((k) => k.startsWith('time')))
    notices.push('일부 시기의 내용이 나이와 맞지 않거나 누락되어 제외했어요.');
  if (keys.some((k) => !k.startsWith('time')))
    notices.push('일부 주제의 해설이나 계산 근거가 부족해요. 아래의 계산 자료와 함께 확인해 주세요.');
  return notices;
}

// Apply conservative labels only after content checks. Display metadata never earns
// text-length credit and a missing label alone never triggers another model call.
export function prepareDisplay(checked, summary) {
  // Do not spend an extra call on a fact the engine can display directly.
  if (checked.clean.foundation && conflictsWithRoots(checked.clean.foundation, summary.structure)) {
    checked.chars -= checked.clean.foundation.length;
    delete checked.clean.foundation;
    checked.issues.foundation = '월령 또는 뿌리 위치가 계산표와 달라 서버 계산 근거만 표시';
  }
  if (checked.clean.foundationCase && (!checked.clean.foundation || conflictsWithRoots(checked.clean.foundationCase, summary.structure))) {
    checked.chars -= checked.clean.foundationCase.length;
    delete checked.clean.foundationCase;
    checked.issues.foundationCase = '계산 근거와 대조할 수 없는 적용 사례를 제외';
  }
  const clean = {};
  let defaulted = 0;
  for (const [key, text] of Object.entries(checked.clean)) {
    const normalized = text.replace(/\[\s*(보통|낮음)\s*\]/g, '[$1]');
    if (key === 'limitation' || /\[(?:보통|낮음)\]/.test(normalized)) {
      clean[key] = normalized;
    } else {
      clean[key] = key === 'personal' ? normalized + ' [낮음]' : '[낮음] ' + normalized;
      defaulted++;
    }
  }
  const missing = isLong(summary.depth)
    ? summary.years.filter((_, i) => !clean[annualKey(i)]).map(row => row.label)
    : [];
  return {
    clean,
    defaulted,
    annual: isLong(summary.depth)
      ? { total: summary.years.length, written: summary.years.length - missing.length, missing }
      : undefined,
  };
}

function annualFallback(row) {
  const setting = row.age < 19 ? '친구나 가족과 지낼 때' : row.age >= 65 ? '취미를 함께할 때' : '함께 일할 때';
  const { title, secondary } = yearFocus(row);
  return '이 해의 AI 해석은 확인이 필요합니다. 계산표로 살펴볼 질문 · ' +
    setting + ' ‘' + title + '’' + (secondary ? ' 또는 ‘' + secondary + '’' : '') +
    '에 해당하는 경험이 있다면 어떤 선택이 도움이 됐나요?';
}

// Validation sees the full text. Only collapse subjects derived from the exact
// server label, preserving the date, direction and remainder of the sentence.
function skyParagraph(key, label, body) {
  if (!body) return label + '\n이 항목의 해석은 확인이 필요합니다.';
  const name = key === 'skyNode' ? label.split(' · ')[0] : label.split(' · ').at(-1);
  const titles = ['「' + name + '」', name];
  if (key !== 'skyNode') {
    const [a, b, kind] = name.split(/·| → | /);
    for (const join of ['과 ', '와 ']) titles.push(a + join + b + '의 ' + kind);
  }
  for (const title of titles) {
    if (!body.startsWith(title)) continue;
    const rest = body.slice(title.length);
    if (/^[은는]\s+\S/.test(rest)) {
      const subject = key === 'skyNode' ? '이 배치는' : '이 각도는';
      return label + '\n' + subject + rest.slice(1);
    }
    if (!/^(?:[.:：]\s*|\s+)/.test(rest)) continue;
    const prose = rest.replace(/^[.:：]?\s*/, '');
    if (prose.replace(/\[(보통|낮음)\]/g, '').trim()) return label + '\n' + prose;
  }
  return label + '\n' + body;
}

function foundationProse(text, month) {
  if (month?.branch && month.hiddenStems?.[0] && month.hiddenElements?.[0]) {
    // A branch and its main hidden stem can share an element but have different names.
    const name = month.branch.name + month.branch.element;
    const main = month.hiddenStems[0][0] + month.hiddenElements[0];
    text = text.replace(/월지(?:의)? 본기(?:는|가) ([가-힣][목화토금수])(?=입니다|이다|이고|이며|예요|이에요)/g,
      (phrase, value) => value === name ? '월지는 ' + name + '이고 그 본기는 ' + main : phrase);
  }
  return chartProse(text);
}

// Exclude a restated hypothesis before counting the model's text. Never
// remove a different observation just because it shares the same condition.
function observationBody(text, probe) {
  const tag = text.match(/^\[(?:보통|낮음)\]\s*/)?.[0] ?? '';
  let body = text.slice(tag.length);
  if (body.startsWith(probe.hypothesis)) body = body.slice(probe.hypothesis.length).trim();
  // Only fold a restated subject when both the condition and the metric agree.
  body = body.replace(/^([^.!?\n]{1,85})가 늘 수 있다는 가설은,?\s+(?=[가-힣])/,
    (whole, subject) => {
      const normalized = subject.replace('공동 작업에서', '공동 편집에서').replace('겹칠 때', '겹치면')
        .replace('되돌아가는', '되돌리는').replace(/빈도$/, '횟수');
      return normalized === probe.condition + ' ' + probe.metric ? '그 이유는 ' : whole;
    });
  // A brief paraphrase may repeat the predicted increase. Keep the model's
  // reasons, exceptions, counterexamples and any different comparison.
  const echo = body.match(/^([^.!?\n]{1,100})\.\s+(?=[가-힣])/);
  if (echo && !/다만|반대로|때문|달리|반례|오히려|더라도|아니|않|없|감소|줄어|\d/.test(echo[1])) {
    const same = echo[1].replace('길어질수록','길어지면')
      .replace('순서를 놓치는 빈도','손동작의 순서가 어긋나는 횟수')
      .replace('손동작의 순서가 흐트러질 가능성이 커집니다','손동작의 순서가 어긋나는 횟수가 늘 수 있습니다')
      .replace('늘어날 수 있습니다','늘 수 있습니다');
    if (same + '.' === probe.hypothesis) body = body.slice(echo[0].length);
  }
  return tag + body;
}

export function formatOpening(data, summary) {
  if (summary.context || summary.topic !== 'general' || summary.depth !== 'deep') return;
  const probe = observation(summary);
  if (probe && data.overview) {
    const text = observationBody(data.overview, probe);
    const tag = text.match(/^\[(?:보통|낮음)\]\s*/)?.[0] ?? '';
    data.overview = tag + [probe.hypothesis, text.slice(tag.length)].filter(Boolean).join(' ');
    data.verdict = probe.verdict;
  }
  if (summary.tone === 'roast') {
    if (data.personality && hasExchange(summary)) {
      const { lines, verdict } = dialogueScene(summary);
      data.verdict = verdict + ' [낮음]';
      const exchange = lines.map(line => '“' + line + '”').join('\n');
      let analysis = data.personality.replace(/(^|\s)네는(?=\s)/g, '$1너는');
      for (const line of lines) {
        const prefix = [line, '“' + line + '”'].find(candidate => analysis.startsWith(candidate + ' '));
        if (prefix && analysis.slice(prefix.length).replace(/\[(낮음|보통)\]/g, '').trim().length > 20)
          analysis = analysis.slice(prefix.length).trim();
      }
      data.personality = exchange + '\n\n' + analysis;
    }
    if (data.overview) data.overview = data.overview
      .replace(/((?:녹음|음성|통화)[^.!?\n]{0,75}?)\d{2,4}자(?:쯤|가량) (?=끊)/g, '$1중간에 ');
  }
  if (summary.tone === 'direct' && /도입은 오늘 멈추/.test(data.verdict ?? '')) {
    const action = data.guidance?.match(/^오늘 멈출 행동은 [^.!?\n]{2,70}입니다\./)?.[0];
    if (action && data.guidance.slice(action.length).trim().length > 20) {
      data.verdict = action + ' [낮음]';
      data.guidance = data.guidance.slice(action.length).trim();
    }
  }
  if (data.verdict) {
    // Keep the actual utterance, including its confidence tag. Only drop
    // narrator wrappers or an isolated label matching the calculated god.
    if (summary.tone === 'roast') {
      const quote = data.verdict.match(/^(?:도입 물건[^“”\n]*|친구가\s*)?“([^“”\n]+)”(?:\s*하고 (?:친구가 )?(?:한마디 |툭 )?던진다\.)?\s*(\[(?:낮음|보통)\])$/);
      if (quote) data.verdict = '“' + quote[1] + '” ' + quote[2];
    }
    if (summary.tone === 'direct') data.verdict = data.verdict.replace(/^도입에서는\s+/, '');
    const god = summary.pillars?.[1]?.hidden?.[0]?.[1];
    data.verdict = data.verdict.replace(/([.!?”])\s+([가-힣]{2})\.\s+(?=\[(?:보통|낮음)\]$)/,
      (all, end, label) => label === god ? end + ' ' : all);
  }
}

export function renderReading(reviewed, summary, month) {
  const data = { ...reviewed.clean };
  if (summary.tone === 'warm' && summary.depth === 'deep' && summary.topic === 'general' && !summary.context) {
    // Timelines and career cards use blank lines as structural delimiters.
    for (const key of ['overview','strengths','balance','personality','comparison','guidance','love','money',
      'foundation','foundationCase','turningPoint','structureReading','balanceReading','lifeArc','unknownTime']) {
      if (data[key]) data[key] = warmParagraphs(data[key]);
    }
  }
  formatOpening(data, summary);
  for (const name of ['practice','reconcile']) {
    const next = name + 'After';
    if (data[next]) data[name] = [data[name], data[next]].filter(Boolean).join('\n\n');
    delete data[next];
  }
  if (data.foundation) data.foundation = foundationProse(
    [data.foundation, data.foundationCase].filter(Boolean).join('\n\n'), month);
  delete data.foundationCase;
  if (isLong(summary.depth) && !data.foundation && summary.structure?.foundation) {
    data.foundationOnly = true;
    data.foundation = 'AI 해석을 확인할 수 없어 계산 근거만 표시해요.';
  }
  if (data.structureReading)
    data.structureReading = chartProse(clarifyStructure(data.structureReading, summary.structure.relations, summary.markerNames));
  if (summary.tone === 'roast' && data.personality)
    data.personality = data.personality.replace(/(?:첫|두|세) 번째 (?:줄|문장)의 (?=명분|변명|핑계)/g, '');
  if (data.careerOther || data.career) {
    const paths = careerScenes(summary);
    if (paths.length) {
      data.careerOptions = paths.map(({ title, basis, god, fit, cost }) => ({ title, basis, god, fit, cost }));
      data.moreCareers = exploreCareers(summary, paths).map(p => p.title);
      data.career = [
        '두 분야는 적성을 직접 확인하기 위한 예시예요. 실제 직업이나 채용 가능성을 뜻하지 않아요.',
        ...paths.map(({ domain, title }, i) => {
          const part = i ? data.careerOther : data.career;
          return (i ? '두 번째 길 · ' : '첫 번째 길 · ') + domain + ' · ' + title + '\n' +
            (part || '이 분야의 해설은 확인이 필요합니다.');
        }),
        ['직접 비교해 보기', '각각 20분씩 해 보세요.',
          ...paths.map(({ title, trial }) => title + ' · ' + trial),
          trialQuestion(summary.tone)].join('\n'),
      ].filter(Boolean).join('\n\n');
    }
    delete data.careerOther;
  }
  if (summary.sky) {
    const parts = [data.cross || '사주와 별자리의 비교 근거가 부족해 이 문단은 제외했어요.'];
    if (summary.sky.range) parts.push('출생 시각에 따라 달라지는 위치, 각도와 변곡일은 제외했어요.');
    if (isLong(summary.depth)) {
      for (const [key, label] of Object.entries(skySections(summary.sky))) {
        parts.push(skyParagraph(key, label, data[key]));
        delete data[key];
      }
      if (summary.sky.turns.length) parts.push('날짜는 천체가 해당 각도를 이루는 때예요. 실제 사건의 예정일을 뜻하지 않아요.');
    }
    data.cross = parts.filter(Boolean).join('\n\n');
  }
  if (isLong(summary.depth)) {
    const basis = balanceBasis(summary.structure);
    data.balanceReading = basis + (data.balanceReading ? '\n\n생활에 적용하기\n' + data.balanceReading : '');
    if (summary.years?.length) {
      const rows = summary.years.map((row, i) => {
        const key = annualKey(i);
        const reading = data[key];
        delete data[key];
        return annualBasis(row) + '\n' + yearFocus(row).title + '\n' +
          (reading || annualFallback(row));
      });
      data.yearReading = rows.join('\n\n');
    }
  }
  const lines = summary.slots.map((r, i) => {
    const key = 'time' + i;
    const index = matchingYear(summary, r);
    const annual = index >= 0 ? reviewed.clean[annualKey(index)] : undefined;
    const reading = index < 0 ? data[key] : annual
      ? '5년 흐름에서 보기 · ' + yearFocus(summary.years[index]).title
      : 'AI 해석 미완료 · 5년 흐름의 계산표와 질문을 참고해 주세요.';
    delete data[key];
    const when = r.label.includes('절입') ? r.label : r.label + '년';
    const basis = [
      when,
      r.stage,
      r.age + '세',
      koreanPair(r.gan) + '(' + r.gan + ')',
      r.god,
      ...r.links,
      r.cycle?.trim(),
    ]
      .filter(Boolean)
      .join(' · ');
    return basis + '\n' + (reading || '이 시기의 해석은 확인이 필요합니다.');
  });
  data.timing = lines.join('\n\n');
  return data;
}
