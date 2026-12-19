const order = '목화토금수';
const next = (x, n = 1) => order[(order.indexOf(x) + n + 5) % 5];
const actions = {
  목: '작게 시작해요. 일은 시제품을 만들고, 관계에서는 먼저 제안하고, 공부할 때는 새 질문을 적어요.',
  화: '밖으로 표현해요. 일의 중간 결과를 보여 주고, 감정을 말로 전하고, 배운 내용을 설명해 봐요.',
  토: '반복할 기반을 만들어요. 업무 시간을 정하고, 약속을 기록하고, 짧은 복습을 매일 이어 가요.',
  금: '덜어낼 기준을 세워요. 업무 우선순위를 정하고, 거절할 일을 구분하고, 오답을 분류해요.',
  수: '정보를 모아요. 사례를 찾아보고, 상대의 말을 끝까지 듣고, 공부 뒤에 생각을 정리해요.',
};
const combos = [
  ['천간합', '甲己 乙庚 丙辛 丁壬 戊癸', '토금수목화'],
  ['육합', '子丑 寅亥 卯戌 辰酉 巳申 午未', '토목화금수토'],
  ['삼합', '申子辰 寅午戌 亥卯未 巳酉丑', '수화목금'],
  ['방합', '寅卯辰 巳午未 申酉戌 亥子丑', '목화금수'],
  ['삼형', '寅巳申 丑戌未', ''],
];
export function balance(pillars, relations, days) {
  const self = pillars[2].stem.element,
    month = pillars[1],
    climate = month.branch.hanja;
  const all = pillars.flatMap((p) => p.elements);
  const count = (x) => all.filter((v) => x === v).length;
  const ordered = [...order].sort((a, b) => count(b) - count(a));
  const roots = pillars.filter((p) => p.hiddenElements.includes(self));
  const main = roots.some((p) => p.hiddenElements[0] === self);
  const support = (x) => [self, next(self, -1)].includes(x);
  const backing = all.filter(support).length - 1;
  const season = support(month.hiddenElements[0]);
  const drain = count(next(self)),
    control = count(next(self, -2)),
    wealth = count(next(self, 2));
  const incomplete = pillars.length !== 4;
  // A conservative product rule. No percentages or probability of events.
  const strong = season && (main || roots.length >= 2) && backing >= 3;
  const weak = !season && !main && roots.length <= 1 && backing <= 2;
  const verdict = incomplete
    ? '시주 미상 · 강약 유보'
    : strong
      ? '신강 후보'
      : weak
        ? '신약 후보'
        : '계절과 주변 지지가 엇갈려 강약 유보';
  const indicators = [
    '절입 후 ' + days + '일 경과 · 월령 본기 ' + month.tenGodBranches[0] + (season ? ' 생조' : ' 비생조'),
    '일간 외 도움 ' +
      backing +
      '개 · 표현으로 쓰는 힘 ' +
      drain +
      '개 · 관리할 대상 ' +
      wealth +
      '개 · 나를 제어하는 힘 ' +
      control +
      '개',
    ...roots.map(
      (p) =>
        p.label +
        ' ' +
        (p.hiddenElements[0] === self ? '본기에 직접 통근' : '숨은 부기운에 통근') +
        (p === month ? ' · 계절과 겹침' : ''),
    ),
  ];
  const branches = pillars.map((p) => p.branch.hanja);
  const stems = pillars.map((p) => p.stem.hanja);
  const formations = [];
  for (const [label, groups, targets] of combos) {
    groups.split(' ').forEach((group, i) => {
      const letters = label === '천간합' ? stems : branches;
      if (![...group].every((c) => letters.includes(c))) return;
      if (['삼형', '방합'].includes(label)) relations.push(group + ' ' + label);
      const el = targets[i];
      if (!el) return;
      const conflict = relations.some(
        (r) => r.endsWith(' 충') && pillars.some((p, j) => group.includes(letters[j]) && r.includes(p.label)),
      );
      const supportSeason = month.hiddenElements[0] === el;
      const exposed = pillars.some((p) => p.stem.element === el);
      formations.push(
        group +
          ' ' +
          label +
          ' → ' +
          el +
          ' 후보 · ' +
          (supportSeason ? '계절 일치' : '계절 불일치') +
          ' · ' +
          (exposed ? '천간에 나타남' : '천간에 없음') +
          (conflict ? ' · 충 동반' : '') +
          (supportSeason && exposed && !conflict ? ' · 합화 검토' : ' · 전환 유보'),
      );
    });
  }
  const exposed = month.hiddenStems.findIndex((h) =>
    pillars.some((p) => p.key !== 'day' && p.stem.hanja === h[2]),
  );
  const special =
    backing === 0 && !roots.length
      ? '종격 검토 · 돕는 겉글자와 뿌리 없음'
      : count(self) >= 6
        ? '전왕격 검토 · 같은 기운이 여섯 글자 이상'
        : '특수격 단서 부족';
  const pattern =
    '월지 본기 기준 ' +
    month.tenGodBranches[0] +
    ' 중심 / 투간 우선 ' +
    (exposed < 0 ? '후보 없음' : month.tenGodBranches[exposed] + ' 중심') +
    ' · ' +
    (relations.some((r) => r.includes('월주') && r.endsWith(' 충'))
      ? '월지 충으로 파격 검토'
      : exposed === 0
        ? '본기가 드러나 성격 검토'
        : '성립 유보') +
    ' · ' +
    (incomplete ? '특수격 유보' : special);
  const winter = '亥子丑'.includes(climate),
    summer = '巳午未'.includes(climate);
  const dry = branches.filter((c) => '巳午未戌'.includes(c)).length;
  const wet = branches.filter((c) => '亥子丑辰'.includes(c)).length;
  const weather =
    (winter ? '겨울' : summer ? '여름' : '환절기') + ' · 건조한 글자 ' + dry + '개 / 습한 글자 ' + wet + '개';
  const bridge = ordered.find((x) => count(x) >= 2 && count(next(x, 2)) >= 2 && count(next(x)) <= 1);
  const excess = count(ordered[0]) >= 4 ? ordered[0] : null;
  const choices = [
    [
      '억부용신',
      strong ? next(self) : weak ? next(self, -1) : null,
      verdict + (strong ? ' · 표현으로 힘을 덜어내요.' : weak ? ' · 나를 생하는 힘을 보태요.' : ''),
    ],
    [
      '조후용신',
      winter || wet - dry >= 2 ? '화' : summer || dry - wet >= 2 ? '수' : null,
      weather + ' · 한겨울과 한여름에는 온도를 먼저 봐요.',
    ],
    [
      '통관용신',
      bridge ? next(bridge) : null,
      bridge
        ? bridge + ' → ' + next(bridge) + ' → ' + next(bridge, 2) + ' 순서로 두 기운을 이어 봐요.'
        : '서로 제어하는 두 기운이 각각 두 개 이상이고 연결 기운이 약할 때만 골라요.',
    ],
    [
      '병약용신',
      excess ? next(excess, -2) : null,
      excess
        ? excess + ' 기운이 ' + count(excess) + '개라 이를 제어할 기운을 검토해요.'
        : '겉에 같은 기운이 네 개 이상 몰리지 않았어요.',
    ],
  ].map(([method, candidate, reason]) => {
    const el = incomplete ? null : candidate;
    return {
      method,
      reason,
      element: el,
      roles: el
        ? { 용신: el, 희신: next(el, -1), 기신: next(el, -2), 구신: next(el, 2), 한신: next(el) }
        : null,
      action: el ? actions[el] : null,
    };
  });
  return { strength: verdict, indicators, pattern, climate: weather, formations, choices };
}
