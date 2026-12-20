// The engine owns all names. Keep the registry server-side, including on repair.
const glyphs = '甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥冲沖刑合破害木火土金水';
const readings = Object.fromEntries([...glyphs].map((c, i) =>
  [c, '갑을병정무기경신임계자축인묘진사오미신유술해충충형합파해목화토금수'[i]]));
const terms = {
  比肩:'비견', 劫財:'겁재', 食神:'식신', 傷官:'상관', 正財:'정재', 偏財:'편재', 正官:'정관', 偏官:'편관',
  正印:'정인', 偏印:'편인', 用神:'용신', 喜神:'희신', 忌神:'기신', 日干:'일간', 月支:'월지', 日柱:'일주',
  月干:'월간', 本氣:'본기', 大運:'대운', 歲運:'세운', 通根:'통근', 透干:'투간', 格局:'격국', 三刑:'삼형',
  身强:'신강', 身強:'신강', 身弱:'신약', 合化:'합화', 天干:'천간', 地支:'지지', 藏干:'장간', 地藏干:'지장간',
};
const names = new RegExp(Object.keys(terms).sort((a,b) => b.length-a.length).join('|') + '|[' + glyphs + ']+', 'g');
export function koreanPair(pair) {
  return readings[pair[0]] + readings[pair[1]];
}
export function chartProse(text) {
  return text.replace(names, group => terms[group] ?? [...group].map(c => readings[c]).join(''));
}

export function chartFacts(chart) {
  const facts = {};
  for (const p of chart.pillars) {
    const pos = p.label[0];
    facts[pos + '주'] = p.name;
    facts[pos + '간'] = p.stem.name + p.stem.element;
    facts[pos + '지'] = p.branch.name + p.branch.element;
    facts[pos + '지본기'] = p.hiddenStems[0][0] + p.hiddenElements[0];
    facts[pos + '지십성'] = p.tenGodBranches[0];
    facts[pos + '간십성'] = p.tenGodStem;
  }
  return facts;
}

function topicParticle(term, ending) {
  const pair = ['은는','이가','을를','과와'].find(x => x.includes(ending));
  if (!pair) return '';
  return pair[(term.charCodeAt(term.length - 1) - 0xac00) % 28 ? 0 : 1];
}

export function normalizeClaim(text, facts) {
  return chartProse(text.normalize('NFC')).replace(/\{\{([가-힣]+)\}\}([은는이가을를과와]?)/g,
    (all, key, particle) => facts?.[key] ? facts[key] + topicParticle(facts[key], particle) : all);
}

const role = '(?:[년월일시]지(?:의)?(?:본기|중심글자|중심기운)|[년월일시][주간지])';
const value = '(?:[갑을병정무기경신임계자축인묘진사오미신유술해][목화토금수]|[갑을병정무기경신임계][자축인묘진사오미신유술해])';
const forward = new RegExp('(' + role + ')(?:이란|이|가|은|는|인|으로|:|·)?(' + value + ')', 'g');
const reverse = new RegExp('(' + value + ')(?:이|가|을|를|은|는)(' + role + ')(?=이|입|예|로|으로|이다|인|$)', 'g');
const denial = /^(?:이|가|은|는|도|라고|이라|로|으로)?(?:아니|아닌|아닙|아님|보지않|볼수없|잘못)/;
const correction = new RegExp('^(?:이|가|은|는)?(?:아니라|아닌|아니고|아니며)(' + value + ')');

function identityIssue(text, facts) {
  const compact = text.replace(/[\s「」‘’“”"'()]/g, '').replace(/태어난달의(?:아래글자)?/g, '월지의')
    .replace(/연([간주지])/g, '년$1').replace(/지(?:의)?(?:중심글자|중심기운|본기)/g,'지본기')
    .replace(/([년월일시]지)((?:는|가)?[자축인묘진사오미신유술해][목화토금수](?:이고|이며|로|,))그본기/g, '$1$2$1본기');
  for (const pattern of [forward, reverse]) {
    for (const m of compact.matchAll(pattern)) {
      const [key, actual] = pattern === forward ? [m[1], m[2]] : [m[2], m[1]];
      // 정인 is also the name of a ten god. Resolve pairs only in pillar positions.
      if (key.endsWith('주') !== /[자축인묘진사오미신유술해]$/.test(actual)) continue;
      const rest = compact.slice(m.index + m[0].length);
      if (denial.test(rest)) {
        if (facts[key] === actual) return key + ' 계산값을 부정하지 않는다';
        const replacement = rest.match(correction)?.[1];
        if (replacement && !key.endsWith('주') && /[목화토금수]$/.test(replacement) && replacement !== facts[key])
          return key + ' 정정한 이름도 계산값과 일치시킨다';
        continue;
      }
      if (!facts[key]) return '시각 미상인 기둥을 생성하지 않는다';
      if (facts[key] !== actual) return key + ' 표기는 ' + facts[key] + '만 사용하고 잘못된 전제로 쓴 해석도 고친다';
    }
  }
}

export function factIssue(key, text, summary) {
  if (key === 'personal') return;
  if (/(?:명칭은|이름으로는)[^.!?\n]{0,75}참조|(?:practice|reconcile)(?:After)?(?:에|의|에서|\s)/.test(text))
    return '내부 항목명과 표기 지시를 빼고 장면만 작성';
  if (/\{\{|\}\}|\p{Script=Han}/u.test(text)) return '등록되지 않은 참조나 한자 없이 쉬운 한국어로 작성';
  const { facts, structure } = summary;
  if (facts) {
    const issue = identityIssue(text, facts);
    if (issue) return issue;
    const symbols = new Set(summary.markerNames);
    for (const [marker] of text.matchAll(/(?:도화|역마|홍염|화개|겁|재|천|지|월|망신|장성|반안|육해|현침|백호대|괴강|원진|귀문관|양인)살|(?:천을|태극|문창|문곡|학당|천덕|월덕)귀인|공망|천라지망/g)) {
      if (!symbols.has(marker)) return '지정된 신살만 근거로 사용';
    }
    if (/삼형/.test(text) && !structure?.relations?.some(x=>x.endsWith('삼형')))
      return '원국에서 확인되지 않은 삼형을 제외';
    if (!/^(?:annual\d+|yearReading|time\d+|lifeArc)$/.test(key) && summary.years?.length) {
      const rows = summary.years;
      for (const [, label, name, unit] of text.matchAll(/(?:(\d{4})년(?:의|은|에는)?\s*)?([갑을병정무기경신임계][자축인묘진사오미신유술해])\s*(대운|세운)/g)) {
        const row = label ? rows.find(r => r.label === label) : rows[0];
        const pair = unit === '대운' ? row?.cycle : row?.gan;
        if (!pair || koreanPair(pair) !== name) return '기준 연도와 대운·세운을 구분하고 간지는 생략';
      }
    }
  }
  if (!structure) return;
  if (structure.strength) {
    for (const [, verdict] of text.matchAll(/(신강|신약)\s*(?:후보|입니다|이다|합니다|해요)(?!\s*(?:가|는)?\s*아)/g))
      if (!structure.strength.includes(verdict)) return '강약 판단 일치 필요 · ' + structure.strength;
  }
  if (structure.formations && /합화(?:가|는|로)?\s*(?:성립합니다|됩니다|되었|확정입니다|완성됩니다)/.test(text))
    return '합화는 검토나 유보로만 표현';
  if (structure.synthesis?.items) {
    for (const [, element, claim] of text.matchAll(/([목화토금수])(?:은|는|이|가)?\s*(용신|희신|기신)(?=입니다|이다| 후보)/g)) {
      const item = structure.synthesis.items.find(i => i.element === element);
      if (item && !item.role.includes(claim)) return '계산된 오행 역할만 사용하고 조건과 유보 유지';
    }
  }
}
