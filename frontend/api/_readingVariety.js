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

// These situations are writing prompts, never presented as known memories.
const situations = {
  비견: ['같은 초안에 서로 다른 색으로 수정을 끝낸 두 사람', '상대와 답이 다를 때 먼저 내밀 한마디'],
  겁재: ['여럿이 준비한 자리에서 마지막 한 사람의 이름이 빠진 순간', '공을 나누는 자리에서 무심코 한 선택'],
  식신: ['처음 만든 물건을 누군가 매일 쓰기 시작한 날', '완성품을 건네려다 한 군데가 더 눈에 밟히는 마음'],
  상관: ['다들 원래 그렇다고 넘기던 불편을 처음 입 밖에 내는 순간', '옳은 지적을 들을 귀까지 닫게 할 수 있는 말버릇'],
  편재: ['약속이 이미 잡힌 날에 더 재미있는 초대가 도착하는 순간', '새 초대에 답장을 쓰면서 잊기 쉬운 것'],
  정재: ['공짜라는 제안을 받고도 달력부터 들여다보는 순간', '공들인 시간과 남는 보람 사이의 차이'],
  편관: ['다들 멈춰 있는데 혼자 소매를 걷어 올린 순간', '누구도 부탁하지 않은 일까지 떠맡기 직전의 반응'],
  정관: ['약속을 지키려다가 예외가 꼭 필요한 사람을 만난 순간', '규칙이 지켜야 했던 사람을 되짚는 말'],
  편인: ['다들 지나친 작은 흔적을 발견해 질문이 하나 더 생긴 순간', '궁금증이 결정을 대신하기 직전의 핑계'],
  정인: ['어렵게 배운 것을 처음으로 누군가에게 설명하는 순간', '정성껏 알려 주다가 상대의 차례를 놓치는 장면'],
};

const voices = {
  direct: {
    opening: '현장의 동작 하나를 짧게 보여 준 뒤 그 선택의 대가를 직설적으로 짚는다.',
    ending: '가상의 대사 한 토막이나 눈에 보이는 행동으로 시작하고 예상 밖의 결과로 끝낸다.',
  },
  warm: {
    opening: '말하기 어려웠던 속마음을 짐작하는 조심스러운 질문으로 문을 연다.',
    ending: '자신을 다그치던 순간에 친구라면 건넸을 작은 제안을 부드러운 질문으로 쓴다.',
  },
  objective: {
    opening: '관찰할 수 있는 두 행동을 대비하고 어떤 선택이 가설을 뒷받침할지 설명한다.',
    ending: '조건과 관찰할 행동을 한 문장으로 연결한다. 비유나 감정 평가는 쓰지 않는다.',
  },
  roast: {
    opening: '본인이 내세울 핑계를 짧게 인용하고 바로 다음에 허를 찌르는 행동을 붙인다.',
    ending: '본인이 자랑하는 장점이 뒤집혀 발목을 잡는 대목을 건조한 농담 한 줄로 쓴다. 사람을 깎아내리지 않는다.',
  },
};

export function narrative(summary) {
  const main = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const voice = voices[summary.tone] ?? voices.direct;
  const [opening, ending] = situations[main] ?? ['작은 선택이 필요한 순간', '그 선택의 대가'];
  const general = summary.topic === 'general' || summary.topic === 'roast';
  const scene = general ? opening : '선택한 주제에서 ' + yearFocus({ god: main }).title + '가 드러나는 순간';
  return {
    opening: voice.opening + ' 소재는 ‘' + scene + '’. 이 문구를 복사하지 말고 물건이나 몸짓 하나를 새로 골라 가상의 장면을 만든다.',
    ending: voice.ending + ' 소재는 ‘' + (general ? ending : scene) +
      '’. 도입에서 쓴 물건이나 행동을 다른 의미로 한 번 더 살린다. 화면 맨 위에서 이 한 줄만 읽어도 이해되게 쓴다. 사주 용어와 상투적인 경고 서두는 생략한다.',
  };
}
