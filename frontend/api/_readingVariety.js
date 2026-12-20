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
  비견: ['같은 목적지로 가는데 서로 다른 길을 고집하는 두 사람', '상대와 답이 다를 때 먼저 내밀 한마디'],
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
    opening: '첫 문장은 당장 손해 보는 행동 하나를 짚는 짧은 평서문. 그다음에 그 행동이 나오는 현장을 보여 준다.',
    ending: '반복하기 쉬운 실수와 그 대신 오늘 할 행동을 한 문장에 단호하게 담는다.',
    personality: '표정과 속마음이 갈리는 순간을 짧은 혼잣말로 잡고 그 대가를 바로 말한다.',
    comparison: '통하는 조건과 역효과가 나는 조건을 대조한 뒤 무엇을 멈출지 짚는다.',
    guidance: '지금 멈출 행동 하나와 바로 대신할 행동 하나를 제안한다.',
  },
  warm: {
    opening: '상대가 하고 싶었던 말을 먼저 짐작하는 조심스러운 질문으로 문을 연다. 망설일 만한 이유를 한 가지 짚어 준다.',
    ending: '자신을 다그치던 순간에 친구라면 건넸을 작은 제안을 부드러운 질문으로 쓴다.',
    personality: '겉으로 괜찮다고 할 때 삼켰을 법한 말 한마디를 인용하고, 그 마음을 살피는 질문을 건넨다.',
    comparison: '같은 상황을 두 사람이 어떻게 달리 받아들일지 각자의 목소리로 보여 준다.',
    guidance: '부담이 덜한 첫걸음을 함께 해 보자는 말로 마무리한다.',
  },
  objective: {
    opening: '관찰 가능한 행동 가설 하나와 그 가설이 틀릴 조건을 별도 문장으로 쓴다.',
    ending: '조건과 측정할 행동을 한 문장으로 연결한다. 비유, 인용, 감정 평가, 조언은 쓰지 않는다.',
    personality: '실제로 확인 가능한 행동의 빈도나 순서만 비교한다. 속마음, 성격 단정, 혼잣말, 대화체 금지.',
    comparison: '경쟁 가설 두 개와 이를 구분하는 관찰 기록, 가설을 기각할 반례를 구분한다.',
    guidance: '일주일간 기록할 한 가지 수치와 관찰 결과에 따라 해석을 바꿀 조건을 제시한다.',
  },
  roast: {
    opening: '그럴듯한 변명을 짧게 인용한다. 바로 다음 문장에서 그 핑계를 무너뜨리는 가상의 현장 증거로 웃긴다.',
    ending: '도입에서 한 변명을 뒤집어 사물 하나가 사람보다 더 솔직한 듯 묘사한다. 짧은 농담 한 줄로 끝내고 해설은 붙이지 않는다.',
    personality: '겉으로 내세운 명분과 속에서 이미 벌어진 일을 두 줄짜리 상황극으로 대비한다.',
    comparison: '본인이 붙인 멋있는 이름과 옆에서 보이는 행동을 대조한다. 그 장점이 진짜로 통하는 반례도 한 줄 덧붙인다.',
    guidance: '자기합리화에 쓸 시간을 줄이는 우스꽝스럽지만 해 볼 만한 규칙 하나를 제안한다.',
  },
};

export function narrative(summary) {
  const main = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const voice = voices[summary.tone] ?? voices.direct;
  const [opening, ending] = situations[main] ?? ['작은 선택이 필요한 순간', '그 선택의 대가'];
  const general = summary.topic === 'general' || summary.topic === 'roast';
  const scene = general ? opening : '선택한 주제에서 ' + yearFocus({ god: main }).title + '가 드러나는 순간';
  const objective = summary.tone === 'objective';
  return {
    ...voice,
    opening: voice.opening + ' 소재는 ‘' + scene + '’. ' +
      (objective ? '현장 묘사는 생략하고 두 선택을 관찰 변수로 바꾼다.' : '문구를 복사하지 말고 구체적인 가상 장면을 만든다.'),
    ending: voice.ending + ' 소재는 ‘' + (general ? ending : scene) +
      '’. 이 한 줄만 읽어도 이해되게 쓴다. 사주 용어와 상투적인 경고 서두는 생략한다.',
  };
}

// Give chapters their own settings so that one motif doesn't become a fictitious biography.
export function chapterSettings(summary) {
  if (summary.topic !== 'general') return {};
  const settings = {
    strengths: ['처음 온 사람을 맞이할 때', '동아리에서 도구가 부족할 때', '친구에게 새 기술을 가르칠 때'],
    balance: ['공동 주방에서 뒷정리를 나눌 때', '한정된 자리를 배정할 때', '여럿이 저녁 메뉴를 고를 때'],
    personality: ['취미 수업에서 낯선 피드백을 들을 때', '새 운동을 배울 때', '보드게임 규칙을 익힐 때'],
    comparison: ['책을 빌려주고 돌려받을 때', '오래 미뤄 둔 물건을 처분할 때', '같이 산 물건을 나눠 쓸 때'],
    money: ['시간과 재료비가 드는 부탁', '유료 구독의 실제 사용 횟수', '중고 물품의 수리비와 교체비'],
    love: ['연락이 늦었을 때', '보고 싶은 공연이 다를 때', '혼자 쉴 시간이 필요할 때'],
    guidance: ['새로운 아침 습관', '알림을 확인하는 시간', '낯선 일을 배울 때의 연습 방식'],
  };
  const index = Math.max(0, '甲乙丙丁戊己庚辛壬癸'.indexOf(summary.dayMaster?.hanja)) % 3;
  return Object.fromEntries(Object.entries(settings).map(([k, options]) => [k, options[index]]));
}
