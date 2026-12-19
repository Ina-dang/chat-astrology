const stems = '甲乙丙丁戊己庚辛壬癸',
  branches = '子丑寅卯辰巳午未申酉戌亥';
export function koreanPair(pair) {
  return (
    '갑을병정무기경신임계'[stems.indexOf(pair[0])] + '자축인묘진사오미신유술해'[branches.indexOf(pair[1])]
  );
}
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
export function fieldPlan(summary) {
  const fields = {
    overview: '전체 흐름과 반례',
    strengths: '강점과 활용 장면',
    balance: '약점과 반복되는 패턴',
    comparison: '관점별 근거와 유보 사유',
    guidance: '이번 주 실천과 확인 기준',
    verdict: '핵심 한 문장',
    limitation: '불확실성과 검증 한계',
  };
  if (isLong(summary.depth)) {
    if (summary.topic === 'general') {
      fields.personality = '성격 · 결정 방식과 압박을 받을 때의 차이, 반대로 행동할 수 있는 조건';
      fields.career = '직업 · 조직과 독립 업무, 협업과 실무 중 강점이 드러날 환경과 작업 사례';
      fields.money = '재물 · 정당한 보상으로 이어지는 과정과 놓치기 쉬운 시간·비용, 검증할 지표';
      fields.love =
        '연애 · 끌림과 편안함, 서로의 경계와 갈등을 조율하는 실제 대화 예시. 관계 상태를 추정하지 마라';
    } else {
      fields.scene = '선택한 주제에만 집중해서 상반된 두 장면의 조건·반응·대가를 대조';
      fields.alternative = '선택한 주제에서 전통 해석이 빗나갈 반례와 대안의 장단점';
      fields.experiment = '선택한 주제에 관한 4주간의 실천과 중단·수정할 기준을 주별로 제안';
    }
    fields.structureReading =
      '강약과 뿌리, 격국, 합충과 삼형이 있다면 그 의미. 신살은 보조 상징으로만, 아래에 적힌 이름과 적용 한계를 설명. ' +
      summary.markerNames.join('·');
    fields.balanceReading =
      '억부·조후·통관·병약 각각의 후보 오행을 명시한다. element가 없으면 해당 방식은 유보라고 쓴다. 종합 판단은 synthesis.items의 오행별 역할을 그대로 사용한다. 조건부를 주의 기운 또는 기신으로 바꾸지 않는다. 상충과 생활 적용을 설명한다.';
    fields.yearReading =
      '기준 연도의 세운과 7월 기준 대운의 이름을 한글로 명시하고 구체적인 생활 장면으로 풀어 쓴다. ' +
      summary.yearBasis;
  }
  if (summary.sky)
    fields.cross =
      '사주와 별자리 교차 해석 · 두 관점의 실제 근거, 겹치는 주제와 달라지는 해석, 적용의 한계. 별자리 이름을 한글로 포함';
  if (summary.context)
    fields.personal =
      '[입력한 상황]으로 시작해 제공된 상황에 맞는 구체적인 답과 대안, 확인할 한 가지. 입력 원문은 복사하지 마라';
  summary.slots.forEach((row, i) => {
    fields['time' + i] =
      row.stage + ' · ' + row.label + ' · ' + row.scope + ' · 해당 나이에 가능한 행동 하나와 관찰할 기준';
  });
  return fields;
}

export function shape(fields) {
  return {
    type: 'object',
    properties: Object.fromEntries(
      Object.entries(fields).map(([key, description]) => [key, { type: 'string', description }]),
    ),
    required: Object.keys(fields),
    additionalProperties: false,
  };
}

export function review(value, fields, summary) {
  const clean = {},
    issues = {},
    used = new Set();
  for (const key of Object.keys(fields)) {
    const str =
      typeof value?.[key] === 'string' ? value[key].trim().replace(/\[\s*높음\s*\]/g, '[보통]') : '';
    const slot = /^time\d+$/.test(key) ? summary.slots[Number(key.slice(4))] : null;
    if (!str) issues[key] = '누락된 항목을 작성';
    else if ((key !== 'personal' || !summary.context) && /\[\s*입력한\s*상황\s*\]/.test(str))
      issues[key] = '개인 상황과 그 출처 표시를 제외하고 계산 근거와 가상 사례로만 작성';
    else if (
      key === 'balanceReading' &&
      summary.structure.synthesis.items.some(
        (item) =>
          item.role === '조건부' &&
          new RegExp(item.element + '(?:은|는|을|를|이|가)?\\s*(?:주의 기운|기신)(?!이 아)').test(str),
      )
    )
      issues[key] = '종합 판단에서 조건부인 오행을 주의 기운이나 기신으로 분류하지 말 것';
    else if (used.has(str)) issues[key] = '다른 항목과 겹치지 않게 구체적으로 다시 작성';
    else if (/[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/.test(str))
      issues[key] = '간지 표기는 서버에서 제공하므로 제외';
    else if (
      slot &&
      (/\d{4}년|\d+세/.test(str) ||
        (slot.age < 19 && /이직|취업|직장|직무|연봉|투자|계약|대출|결혼|배우자|창업|부동산|재테크/.test(str)))
    )
      issues[key] = slot.scope + ' · 연도와 나이를 쓰지 말 것';
    else {
      clean[key] = str;
      used.add(str);
    }
  }
  const chars = Object.values(clean).join('').length;
  if (summary.sky && clean.cross) {
    const anchors = summary.sky.positions.filter((p) => clean.cross.includes(p.split(' ')[0]));
    if (
      anchors.length < Math.min(2, summary.sky.positions.length) ||
      !/(일간|월지|월령|기운|사주|원국|비견|십성)/.test(clean.cross)
    )
      issues.cross = '원국 근거와 제공한 별자리 위치 두 곳의 천체 이름을 함께 명시';
  }
  if (summary.context && clean.personal && !clean.personal.includes('[입력한 상황]'))
    issues.personal = '[입력한 상황]과 해석을 분리해 표시';
  if (isLong(summary.depth)) {
    const missing = summary.markerNames.filter((name) => !clean.structureReading?.includes(name));
    if (missing.length)
      issues.structureReading = '보조 상징의 한계를 설명하고 실제 이름 명시 · ' + missing.join(', ');
    if (clean.yearReading && summary.yearNames.some((x) => !clean.yearReading.includes(x)))
      issues.yearReading = '다음 이름을 한글로 명시 · ' + summary.yearBasis;
    const expected = summary.structure.choices;
    if (clean.balanceReading && expected.some((c) => !clean.balanceReading.includes(c.method.slice(0, 2))))
      issues.balanceReading = '억부·조후·통관·병약 네 가지를 각각 명시';
    if (
      clean.structureReading &&
      summary.structure.relations.some((x) => x.endsWith('삼형')) &&
      !clean.structureReading.includes('삼형')
    )
      issues.structureReading = '원국의 삼형 의미와 한계를 설명';
    if (chars < 4000 || chars > 6000) {
      const expand = chars < 4000;
      const keys = Object.keys(clean).filter(
        (k) => !k.startsWith('time') && !['verdict', 'limitation'].includes(k),
      );
      const missingCount = Object.keys(fields).length - Object.keys(clean).length;
      const target = 4900 - chars - Math.min(3600, missingCount * 320);
      if (!keys.length || (expand && target <= 0)) return { clean, issues, chars };
      const chosen = keys
        .sort(
          (a, b) =>
            Number(!!issues[b]) - Number(!!issues[a]) ||
            (expand ? clean[a].length - clean[b].length : clean[b].length - clean[a].length),
        )
        .slice(0, Math.min(keys.length, Math.ceil(Math.abs(target) / 320) + 1));
      const delta = Math.round(target / chosen.length);
      for (const k of chosen)
        issues[k] =
          (issues[k] ? issues[k] + ' · ' : '') +
          (expand ? '구체적인 사례와 반례로 확장' : '중복을 줄여 요약') +
          ' · 목표 ' +
          Math.max(140, clean[k].length + delta) +
          '자';
    }
  }
  return { clean, issues, chars };
}

export function qualityNotices(reviewed, summary) {
  const notices = [];
  if (isLong(summary.depth) && (reviewed.chars < 4000 || reviewed.chars > 6000))
    notices.push('심층 본문이 목표 분량인 4,000~6,000자를 벗어났어요.');
  const keys = Object.keys(reviewed.issues).filter(
    (k) =>
      !reviewed.issues[k].startsWith('구체적인 사례와 반례로 확장') &&
      !reviewed.issues[k].startsWith('중복을 줄여 요약'),
  );
  if (keys.some((k) => k.startsWith('time')))
    notices.push('일부 시기의 내용이 나이와 맞지 않거나 누락되어 제외했어요.');
  if (keys.some((k) => !k.startsWith('time')))
    notices.push('일부 주제의 해설이나 계산 근거가 부족해요. 아래의 계산 자료와 함께 확인해 주세요.');
  return notices;
}
export function renderReading(reviewed, summary) {
  const data = { ...reviewed.clean };
  const lines = summary.slots.map((r, i) => {
    const key = 'time' + i;
    const reading = data[key];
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
