// Labels and dates are attached by the server, even if one paragraph fails validation.
export function skySections(sky) {
  const sections = {};
  const node = sky.positions.find((x) => x.startsWith('북교점 '));
  if (node) sections.skyNode = node + ' · ' + sky.node;
  if (sky.range) return sections;
  if (sky.angles[0]) sections.skyAngle = sky.angles[0];
  sky.turns.slice(0, 2).forEach((turn, i) => {
    sections['skyTurn' + i] = turn;
  });
  return sections;
}

const point = '태양|달|수성|금성|화성|목성|토성|천왕성|해왕성|명왕성|상승점|중천|북교점';
const chapters = {
  overview: '전체 흐름', strengths: '강점', balance: '약점', guidance: '생활 조언', verdict: '핵심 한마디',
  comparison: '관점과 이견', limitation: '해석의 한계', career: '직업', money: '재물', love: '관계',
  personality: '성격', structureReading: '원국과 신살', balanceReading: '기운의 균형',
  cross: '사주와 별자리', skyNode: '북교점', skyAngle: '출생 차트의 각도', personal: '개인 질문',
  scene: '실제 장면', alternative: '다른 선택지', experiment: '한 달 실천',
};

export function checkHistory(initial, remaining, summary) {
  return Object.entries(initial).map(([key, reason]) => {
    let chapter = chapters[key];
    if (key.startsWith('time')) chapter = summary.slots[Number(key.slice(4))].stage;
    if (key.startsWith('skyTurn')) chapter = '별자리 변곡일 ' + (Number(key.slice(7)) + 1);
    if (key === 'yearReading' || key.startsWith('annual'))
      chapter = summary.years[key === 'yearReading' ? 0 : Number(key.slice(6))].label + '년';
    return { chapter, reason, resolved: !remaining[key] };
  });
}
const placement = new RegExp(
  '(' + point + ')(?:은|는|이|가|의)?\\s*(?:(양|황소|쌍둥이|게|사자|처녀|천칭|전갈|사수|염소|물병|물고기)자리)?(?:\\s*(\\d+)하우스)?',
  'g',
);
function skyIssue(text, sky) {
  if (/(?:원국|사주)(?:의|에서의|에서|에 있는)?\s*(?:상승점|중천|북교점|태양|달의 위치|하우스)/.test(text))
    return '상승점 등은 출생 차트의 근거로 표시하고 사주에서는 실제 일간과 십성을 사용';
  if (/\d{4}[-./]\d|\d+\s*월\s*\d+\s*일/.test(text) || (sky.range && /\d+\s*월/.test(text)))
    return '날짜와 월은 서버만 표시한다. 행동과 확인 방법만 설명';
  for (const [, name, sign, house] of text.matchAll(placement)) {
    if (!sign && !house) continue;
    const row = sky.positions.find((p) => p.startsWith(name + ' '));
    if (!row || (sign && row.split(' ')[1] !== sign + '자리') ||
        (house && row.split(' ')[2] !== house + '하우스'))
      return '계산된 천체·별자리·하우스만 사용하고 시각에 따라 변하는 위치는 제외';
  }
  if (sky.changed.some((p) => text.includes(p) && (p !== '달' || /(?:^|\s)달(?:은|이|의|\s)/.test(text))))
    return '시각에 따라 달라지는 천체를 제외하고 확정된 위치만 비교';
}

function pillarIssue(text, pillars) {
  if (/(?:월간|시간|연간|년간)(?:은|이|과|\s[갑을병정무기경신임계][목화토금수])?(?:에서|에|으로)\s*(?:동시에\s*)?(?:뿌리를 얻|통근)/.test(text))
    return '통근은 아래 글자에서만 살피고 윗글자의 도움과 구별';
  const placement = /(비견|겁재|식신|상관|정재|편재|정관|편관|정인|편인)(?:이|가|은|는|의)?\s*(?:기운이?\s*)?([연년월일시]주)에\s*(?:섞|있|놓|들|자리|나타)/g;
  for (const [, god, label] of text.matchAll(placement)) {
    const pillar = pillars?.find((p) => p.label === label.replace('연', '년'));
    if (pillar && pillar.tenGodStem !== god && !pillar.hidden.some(([, name]) => name === god))
      return '해당 기둥의 윗글자와 숨은 글자에 없는 십성을 제외';
  }
}

// Only use deterministic checks here. Never put a user's input into a repair reason or log.
export function sourceIssue(key, text, summary) {
  const { sky, context } = summary;
  const pillar = pillarIssue(text, summary.pillars);
  if (pillar) return pillar;
  const astro = key === 'cross' || key.startsWith('sky');
  if (astro && sky) {
    const issue = skyIssue(text, sky);
    if (issue) return issue;
  } else if (/북교점|상승점|중천점|\d+\s*하우스|출생 차트|점성술상/.test(text)) {
    return '사주 장에 별자리 해석을 섞지 말고 명식에서만 근거를 찾기';
  }
  if (key !== 'personal') {
    if (/입력하신|제공하신|말씀하신|현재 (?:직업|직장|연봉|거주지|전공)은/.test(text))
      return '개인의 실제 사정이나 현재 상태를 추정하지 말고 가상의 예시로 설명';
    if (context) {
      const tokens = Object.values(context).flatMap((v) => v.match(/[가-힣A-Za-z0-9,]{5,}/g) ?? []);
      if (tokens.some((token) => text.includes(token)))
        return '개인 입력을 인용하지 말고 계산 근거에서 출발한 새 사례를 제시';
    }
  }
  if (/(?:상반기|하반기|\d+년|\d+월).{0,16}(?:지원|취업|이직|계약|이사)(?:을|를|은|는)?\s*(?:금지|보류|미루|미뤄|하세요|하지 마|해야|만 가능)|(?:합격|취업|결혼|수익|이직)(?:은|이|을|가)?\s*(?:확정|보장|반드시 성공)(?!되면|된|될|되지|이 아니)/.test(text))
    return '특정 시기로 기회를 제한하거나 결과를 보장하지 말고 실제 조건에 맞는 대안 제시';
}
