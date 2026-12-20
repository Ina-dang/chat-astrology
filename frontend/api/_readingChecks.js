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
const aspect = /사각|대립|삼각|육각|(?<![가-힣])합(?=각|이|은|의|을|과|으로|\s|[.,]|$)/g;
const bodyPoint = new RegExp('(?<![가-힣])(' + point + ')(?=은|는|이|가|의|과|와|을|를|에서|에|로|도|부터|까지|[^가-힣]|$)', 'g');

function aspectIssue(key, text, sky) {
  if (key !== 'skyAngle' && !key.startsWith('skyTurn')) return;
  const label = skySections(sky)[key]?.split(' · ').at(-1);
  if (!label) return '계산된 각도가 없는 항목은 제외';
  const [a, b, kind] = label.split(/·| → | /);
  const names = new Set([...text.matchAll(bodyPoint)].map(match => match[1]));
  const kinds = text.match(aspect) ?? [];
  // A standalone scene has no astronomical assertions. Its slot owns the full
  // calculated heading. If any sign is quoted, check the entire pair as before.
  if (!names.size && !kinds.length && !/천체|하우스|별자리|각도|행성|자리의|교점|도수|[°→]|달빛|달과|달의/.test(text) &&
      !new RegExp(point.replace('달|','')).test(text) &&
      text.replace(/\[(?:보통|낮음)\]|[^가-힣]/g,'').length >= 24) return;
  if ((key.startsWith('skyTurn') && a !== b && text.includes(b + ' → ' + a)) ||
      names.size !== (a === b ? 1 : 2) || !names.has(a) || !names.has(b) ||
      (a === b && !text.includes(label)) ||
      !kinds.includes(kind) || kinds.some(k => k !== kind))
    return label + '의 의미를 구체적인 상황으로만 설명. 이름·각도·제목은 서버가 표시';
}
// A compressed phrase may assign two different chart links to the same pair.
// Only expand from the calculated pairs. Never guess which other pair was meant.
export function clarifyStructure(text, relations, markers) {
  const pairs = relations.map(row => row.split(' ')).filter(([pair]) => /^[년월일시]주·[년월일시]주$/.test(pair));
  const bundled = /([연년월일시])[주간지]\s*[·와과]\s*([연년월일시])[주간지](?:의)?\s*(천간합|육합|합|충|형|파|해)\s*([과와·])\s*(천간합|육합|합|충|형|파|해)(?=[이가은는을를도\s.,]|$)/g;
  const clarified = text.replace(bundled, (_, left, right, first, join, second) => {
    const positions = [left, right].map(x => x === '연' ? '년' : x);
    const describe = kind => {
      const rows = pairs.filter(([, , label]) => kind === label || (kind === '합' && label?.endsWith('합')));
      const match = rows.find(([pair]) => positions.every(p => pair.includes(p + '주')));
      const row = match ?? (rows.length === 1 ? rows[0] : undefined);
      if (row) return row[0] + '의 ' + row[2];
      return rows.length ? '원국의 ' + kind : '확인이 필요한 ' + kind;
    };
    return describe(first) + (join === '·' ? '·' : join + ' ') + describe(second);
  });
  // A single shared confidence label must not overstate the marker reading.
  return markers.length && !clarified.includes('[낮음]') ? clarified.replaceAll('[보통]', '[낮음]') : clarified;
}

// A claimed root must belong to a calculated branch. Don't infer a position
// from a passing mention of a pillar earlier in the paragraph.
export function conflictsWithRoots(text, structure) {
  if (!structure?.roots || typeof structure.seasonSupport !== 'boolean') return false;
  const support = /월령(?:의)?\s*(?:도움(?:은|이|을)?\s*(?:있|받)|(?:이|은)?\s*(?:직접\s*)?돕)/;
  const noSupport = /월령(?:의)?\s*(?:도움(?:은|이|을)?\s*(?:없|받지 못)|(?:이|은)?\s*(?:직접\s*)?돕지 않)/;
  for (const sentence of text.split(/[.!?\n]/)) {
    const denied = noSupport.test(sentence);
    if (structure.seasonSupport ? denied : !denied && support.test(sentence)) return true;
    const claims = sentence.match(/(?:뿌리(?:는|가|를)?\s*(?:[연년월일시][지주](?:와|과|·|,|\s)*)+(?:의\s*지장간)?에|(?:[연년월일시][지주](?:와|과|·|,|\s)*)+에(?:도|서)?\s*(?:같은 기운의\s*)?(?:뿌리|통근))/g);
    if (!claims || /없|않|못|아니/.test(sentence)) continue;
    for (const claim of claims) {
      for (const [, pos] of claim.matchAll(/([연년월일시])[지주]/g))
        if (!structure.roots.includes(pos.replace('연', '년') + '주')) return true;
    }
  }
  return false;
}

const chapters = {
  foundation: '일간의 힘과 격국',
  foundationCase: '강약과 격국의 생활 사례',
  unknownTime: '세 기둥으로 비교하기',
  practice: '처음 배우는 방식', reconcile: '의견이 갈린 뒤',
  practiceAfter: '시범을 본 다음 날', reconcileAfter: '한 달 뒤의 합의',
  lifeArc: '시기마다 바뀌는 역할',
  careerOther: '직업 · 두 번째 분야',
  overview: '전체 흐름', strengths: '강점', balance: '약점', guidance: '생활 조언', verdict: '핵심 한마디',
  comparison: '관점과 이견', limitation: '해석의 한계', career: '직업', money: '재물', love: '관계',
  personality: '성격', turningPoint: '선택이 달라지는 순간', structureReading: '원국과 신살', balanceReading: '기운의 균형',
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
export function matchingPositions(text, sky) {
  const matches = new Set();
  for (const [, name, sign] of text.matchAll(placement)) {
    if (sign && sky.positions.some((row) => row.split(' ')[0] === name && row.split(' ')[1] === sign + '자리'))
      matches.add(name);
  }
  return matches.size;
}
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
  for (const [, label, god] of text.matchAll(/([연년월일시]주)(?:의|에|에는|는|가)?\s*(비견|겁재|식신|상관|정재|편재|정관|편관|정인|편인)(?![가-힣]*없)/g)) {
    const pillar = pillars?.find((p) => p.label === label.replace('연', '년'));
    if (pillar && pillar.tenGodStem !== god && !pillar.hidden.some(([, name]) => name === god))
      return '계산에 없는 기둥과 십성의 조합을 제외';
  }
}

const gods = '비견|겁재|식신|상관|정재|편재|정관|편관|정인|편인';
const stemCount = new RegExp('([연년월시]간)(?:의)?\\s*(' + gods + ')\\s*(두|세|[2-9])\\s*개(와|는|가|를|로)?', 'g');
export function clarifyStemCount(text, pillars) {
  return text.replace(stemCount, (all, label, god, count, suffix = '') => {
    const places = (pillars ?? []).filter(p => p.tenGodStem === god && /^[년월시]주$/.test(p.label))
      .map(p => p.label[0] + '간');
    const n = ({두:2, 세:3})[count] ?? Number(count);
    if (places.length !== n || !places.includes(label.replace('연','년'))) return all;
    const particle = god.endsWith('재') ? suffix : ({와:'과',는:'은',가:'이',를:'을',로:'으로'})[suffix] ?? suffix;
    return places.join('·') + '의 ' + god + particle;
  });
}
// A branch can contain several gods. Only a claim about its main hidden
// stem must match the first entry. A heavenly stem has one exact value.
const position = '([연년월일시][간지])(?:의)?\\s*(본기|중심\\s*(?:글자|기운)|지장간|천간|십성)?';
const positionedGod = new RegExp(position + '(?:의|은|는|이|가|에|:|·)?\\s*(' + gods + ')', 'g');
const invertedGod = new RegExp('(' + gods + ')(?:이|가|은|는|을|를)\\s*' + position +
  '(?=\\s*(?:입니다|이다|이에요|예요|이?라|으로|로\\s*(?:보|해석)|(?:이|가)?\\s*아(?:니|닙|님|닌)|[.!?]|$))', 'g');
const replacement = new RegExp('^(?:이|가)?\\s*아니(?:라|고|며)\\s*(' + gods + ')|^(?:이|가)?\\s*아닌\\s*(' + gods + ')');

function godClaimIssue(text, summary) {
  const prose = text.replace(/태어난\s*달의\s*(?:아래\s*글자(?:의)?\s*)?(?=본기|중심\s*(?:기운|글자))/g, '월지의 ');
  for (const pattern of [positionedGod, invertedGod]) {
    for (const match of prose.matchAll(pattern)) {
      const [label, detail, god] = pattern === positionedGod
        ? match.slice(1) : [match[2], match[3], match[1]];
      if (summary.timeKnown === false && label[0] === '시')
        return '시각이 없어 시주와 시지의 속성을 판단할 수 없음';
      const p = summary.pillars?.find(x => x.label === label[0].replace('연','년') + '주');
      if (!p || label === '일간') continue;
      const main = detail === '본기' || detail?.startsWith('중심');
      const stem = label[1] === '간';
      if ((stem && (main || detail === '지장간')) || (!stem && detail === '천간'))
        return '천간과 지지의 본기 위치를 구분';
      const expected = stem ? [p.tenGodStem] : (main ? p.hidden.slice(0,1) : p.hidden).map(([,name]) => name);
      const tail = prose.slice(match.index + match[0].length).trimStart();
      const denied = /^(?:이|가|은|는)?\s*아(?:니|닙|님|닌)/.test(tail) &&
        !/^(?:이|가)?\s*아니라는\s*(?:말|주장)은\s*(?:틀|잘못)/.test(tail);
      const alternate = tail.match(replacement);
      if (expected.includes(god) === denied || (alternate && !expected.includes(alternate[1] ?? alternate[2])))
        return main ? '본기는 해당 지지의 첫 번째 지장간에 표시된 십성만 사용'
          : '천간과 지장간의 십성을 섞지 말고 해당 위치의 계산값만 사용';
    }
  }
}
function chartIssue(text, summary) {
  if (text.match(stemCount)) return '같은 십성이 여러 천간에 있으면 각 위치를 계산값대로 구분';
  if (summary.timeKnown === false &&
      /시[주지](?:의|에|는|가|에는)?\s*(?:[갑을병정무기경신임계][목화토금수]|정관|편관|비견|겁재|식신|상관|정재|편재|정인|편인|통근|충·|형·)/.test(text))
    return '시각이 없어 시주와 시지의 속성을 판단할 수 없음';
  for (const [, stem] of text.matchAll(/일간(?:은|이|의)?\s*(갑목|을목|병화|정화|무토|기토|경금|신금|임수|계수)/g)) {
    if (summary.dayMaster && stem !== summary.dayMaster.name + summary.dayMaster.element)
      return '일간의 이름과 오행을 계산값에 맞춰 설명';
  }
  const issue = godClaimIssue(text,summary);
  if (issue) return issue;
  for (const [, element, n] of text.matchAll(/(?:겉글자|겉에 드러난|표면의)\s*(?:중\s*)?([목화토금수])(?:은|는|이|가)?\s*(\d+)개/g)) {
    if (summary.visibleElements && summary.visibleElements[element] !== Number(n))
      return '겉에 표시된 오행 수는 visibleElements의 값으로만 설명';
  }
  if (summary.structure?.strength && /(?:일간|원국|사주)(?:은|는|이|가)?\s*(?:매우\s*)?신[강약](?:한|하다|합니다|입니다|으로)/.test(text)) {
    const claim = text.match(/신[강약](?=한|하다|합니다|입니다|으로)/)?.[0];
    if (!summary.structure.strength.includes(claim)) return '강약 판정이나 판단 유보를 계산 결과와 동일하게 유지';
  }
}

export function yearClaim(text, row) {
  const claim = new RegExp('(세운|그해|이 해|올해)(?:의)?\\s*(천간|지지 본기|윗글자|아래 글자)?(?:은|는|이|가)?\\s*(' + gods + ')', 'g');
  for (const [, , part, name] of text.matchAll(claim)) {
    const expected = ['지지 본기', '아래 글자'].includes(part) ? row.branchGod : row.god;
    if (expected && expected !== name) return '세운의 윗글자와 지지 본기의 십성을 구분해 해당 해의 자료만 사용';
  }
  if (row.age < 19 && /연봉|이직|대출|창업|취업|부동산|결혼|배우자|재테크/.test(text))
    return '해당 연도에는 학교·가족·친구와의 경험을 중심으로 작성';
}

// Only use deterministic checks here. Never put a user's input into a repair reason or log.
export function sourceIssue(key, text, summary) {
  const { sky, context } = summary;
  if (summary.timeKnown === false && /(?:[갑을병정무기경신임계][자축인묘진사오미신유술해]|\d+세부터)\s*대운|대운(?:은|이)?\s*(?:순행|역행|\d+세)/.test(text))
    return '시각이 없어 대운의 방향·시작 나이·간지는 추정하지 않는다';
  if (key === 'lifeArc') {
    if (/\d+\s*(?:년|세)/.test(text)) return '시기별 숫자는 계산표에만 표시하고 단계마다 달라지는 역할을 설명';
    for (const [, stage, god] of text.matchAll(new RegExp('(성장기|청년기|중년기|후년기)(?:의|에는|는|에)?\\s*(' + gods + ')', 'g'))) {
      if (!summary.slots.some(row => row.stage === stage && row.god === god))
        return '각 단계에 지정한 십성만 사용';
    }
  }
  if (key === 'foundation' || key === 'foundationCase') {
    if (summary.structure?.formations?.[0]?.includes('전환 유보') &&
        /(?:합화|전환)(?:가|이|는|은)?\s*(?:멈추지 않|확실(?:하다|합니다|해요)|확정됐|계속 진행(?:된다|됩니다)|완료됐)/.test(text))
      return '합의 가능성은 있어도 실제 전환은 유보한 이유를 설명';
    if (/합화(?:가|는|로)?\s*(?:성립합니다|됩니다|되었|확정|완성)/.test(text))
      return '합화는 후보 또는 유보로만 설명하고 전환을 확정하지 말 것';
    const decision = summary.structure?.strength;
    if (decision && ([...text.matchAll(/(신[강약])\s*후보/g)].some(([, term]) => !decision.includes(term)) ||
        (decision.includes('후보') && /(?:강약|단독으로 버티는 힘)(?:은|는|을|를|의 판단은)?\s*(?:일단\s*)?(?:유보|보류)(?!하지 않)/.test(text))))
      return '계산된 강약 판단만 사용 · ' + decision;
    if (summary.structure?.pattern?.includes('투간 우선 후보 없음') &&
        /(?:실제\s*)?투간(?:은|이|의 후보는)\s*(?:월지 본기와 같|비견|겁재|식신|상관|정재|편재|정관|편관|정인|편인)/.test(text))
      return '월지에서 투간한 후보 없음. 월지 본기로만 설명';
  }
  if (key.startsWith('career') && /천직(?:입니다|이다|이에요)|(?:적성|진로)이\s*확정됩니다/.test(text))
    return '직업 적성을 확정하지 말고 가상의 작업과 체험으로 확인할 조건을 제시';
  const pillar = pillarIssue(text, summary.pillars) ?? chartIssue(text, summary);
  if (pillar) return pillar;
  const astro = key === 'cross' || key.startsWith('sky');
  if (astro && sky) {
    const issue = skyIssue(text, sky) ?? aspectIssue(key, text, sky);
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
