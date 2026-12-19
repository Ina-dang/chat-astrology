// Long copied passages are content omissions. A shared term or the same tone is not.
const normalize = (text) => text.normalize('NFC')
  .replace(/\[(?:보통|낮음)\]/g, '')
  .replace(/[^\p{L}\p{N}]/gu, '');

function fingerprint(text) {
  const value = normalize(text);
  const grams = new Set();
  for (let i = 0; i + 5 <= value.length; i++) grams.add(value.slice(i, i + 5));
  return grams;
}

export function repeatedPassages() {
  const previous = [];
  return (text) => {
    const current = fingerprint(text);
    if (current.size < 40) return false;
    for (const other of previous) {
      const larger = Math.max(current.size, other.size);
      if (Math.min(current.size, other.size) < larger * 0.8) continue;
      let shared = 0;
      for (const gram of current) if (other.has(gram)) shared++;
      if (shared / larger >= 0.8) return true;
    }
    previous.push(current);
    return false;
  };
}

// Keep the first complete observation. Do not remove matching fragments inside a paragraph.
export function distinctSentences(text, seen) {
  if (!text) return text;
  const parts = text.split(/(?<=[.!?。])\s+|\n+/u);
  const kept = [];
  const added = new Set();
  for (const part of parts) {
    const key = normalize(part.replace(/^\s*\d+[.)]\s*/, ''));
    if (key.length >= 22 && (seen.has(key) || added.has(key))) continue;
    if (key.length >= 22) added.add(key);
    kept.push(part);
  }
  if (!kept.length) return '';
  for (const key of added) seen.add(key);
  return kept.length === parts.length ? text : kept.join('\n');
}

const themes = {
  비견: ['내 방식과 동료의 방식', '같은 일을 각자 해 본 뒤 결과를 비교'],
  겁재: ['함께 쓴 자원과 각자의 몫', '같이 맡은 일에서 들인 시간과 얻은 것을 비교'],
  식신: ['배운 기술을 쓸모로 바꾸기', '익힌 것을 다른 사람이 실제로 써 보게 하는 장면'],
  상관: ['익숙한 방법을 바꾸는 제안', '불편한 점을 말할 때 상대가 받아들이는 방식'],
  편재: ['새로운 기회와 감당할 범위', '두 제안 중 하나를 고를 때 포기하는 것'],
  정재: ['꾸준히 쌓이는 성과와 비용', '반복해서 얻는 보상과 숨은 비용의 차이'],
  편관: ['갑작스러운 부담에 대응하기', '무리한 부탁을 받았을 때 도움을 구하는 장면'],
  정관: ['맡은 역할과 결정 권한', '공식적으로 맡은 책임에 어떤 권한이 필요한지'],
  편인: ['다른 관점으로 다시 배우기', '낯선 방법을 어디까지 시험하고 실행으로 옮길지'],
  정인: ['도움을 받아 내 것으로 만들기', '받은 설명을 내 말로 다시 전하는 장면'],
};

export function yearFocus(row) {
  const [title, scene] = themes[row.god] ?? ['생활의 변화', '바뀐 조건을 확인하는 장면'];
  const secondary = themes[row.branchGod]?.[0];
  return { title, scene, secondary };
}

export function writingFocus(summary) {
  const month = summary.pillars?.[1];
  const branch = month?.hidden?.[0]?.[1];
  const main = themes[branch];
  const stem = themes[month?.tenGodStem];
  const scene = main?.[1] ?? '서로 다른 선택을 해야 하는 장면';
  const contrast = stem && stem !== main ? stem[0] : '같은 방식이 통하지 않는 순간';
  return {
    career: '월지 본기에서 떠올린 과제인 ‘' + scene + '’을 실제로 보여 주는 작업으로 시작한다. ' +
      '‘' + contrast + '’도 함께 살핀다. 성격을 직업으로 단정하거나 직무 목록을 나열하지 않는다.',
    verdict: '‘' + scene + '’에서 생길 수 있는 모순을 포착해 한 문장으로 말한다. ' +
      '상투적 서두 없이 그 순간에 할 법한 말이나 행동으로 곧장 시작한다.',
  };
}
