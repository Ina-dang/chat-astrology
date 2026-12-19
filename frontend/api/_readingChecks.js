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
const placement = new RegExp(
  '(' + point + ')(?:은|는|이|가|의)?\\s*(?:(양|황소|쌍둥이|게|사자|처녀|천칭|전갈|사수|염소|물병|물고기)자리)?(?:\\s*(\\d+)하우스)?',
  'g',
);
function skyIssue(text, sky) {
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

// Only use deterministic checks here. Never put a user's input into a repair reason or log.
export function sourceIssue(key, text, summary) {
  const { sky, context } = summary;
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
  if (/(?:상반기|하반기|\d+년|\d+월).{0,16}(?:지원|취업|이직|계약|이사)(?:을|를|은|는)?\s*(?:금지|보류|미루|미뤄|하세요|하지 마|해야|만 가능)|(?:합격|취업|결혼|수익|이직)(?:은|이|을|가)?\s*(?:확정|보장|반드시 성공)/.test(text))
    return '특정 시기로 기회를 제한하거나 결과를 보장하지 말고 실제 조건에 맞는 대안 제시';
}
