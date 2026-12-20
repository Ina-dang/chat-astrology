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

// Only fold equivalent Korean advice, never a bag of words. Preserve the order,
// object, conditions and numbers. Negative or contrastive sentences keep exact keys.
function adviceKey(text) {
  if (/않|없|못|하지마|금지|제외|안하|다만|대신|반면|아니/.test(text)) return text;
  if (!/(세요|시오|봅시다|해보기|바랍니다|좋습니다)$/.test(text)) return text;
  return text
    .replace(/일주일(?:간|동안)|7일(?:간|동안)/g, '7일동안')
    .replace(/시작(?:하기)?전에/g, '시작전에')
    .replace(/(?:우선순위|우선순서)를/g, '우선순위를')
    .replace(/(?:메모해|적어|기록해)(?:두세요|보세요|보십시오|보기)$/g, '기록하기')
    .replace(/(?:확인해|점검해|살펴)(?:보세요|보십시오|보기)$/g, '점검하기');
}

// Keep the first complete observation. Do not remove matching fragments inside a paragraph.
export function distinctSentences(text, seen) {
  if (!text) return text;
  const parts = text.split(/(?<=[.!?。])\s+|(?<=[.!?。][”’"])\s+|\n+/u);
  const kept = [];
  const added = new Set();
  for (const part of parts) {
    // Fold equivalent polite endings only. Keep numbers and negation intact.
    const original = normalize(part.replace(/^\s*\d+[.)]\s*/, ''));
    const key = adviceKey(original
      .replace(/(?:해보세요|해보십시오|해보시기바랍니다)$/, '해보기')
      .replace(/(?:합니다|해요)$/, '하다'));
    if (original.length >= 22 && (seen.has(key) || added.has(key))) continue;
    if (original.length >= 22) added.add(key);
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
  비견: '같은 목적지로 가는데 서로 다른 길을 고집하는 두 사람',
  겁재: '여럿이 준비한 자리에서 마지막 한 사람의 이름이 빠진 순간',
  식신: '처음 만든 물건을 누군가 매일 쓰기 시작한 날',
  상관: '다들 원래 그렇다고 넘기던 불편을 처음 입 밖에 내는 순간',
  편재: '약속이 이미 잡힌 날에 더 재미있는 초대가 도착하는 순간',
  정재: '공짜라는 제안을 받고도 달력부터 들여다보는 순간',
  편관: '다들 멈춰 있는데 혼자 소매를 걷어 올린 순간',
  정관: '약속을 지키려다가 예외가 꼭 필요한 사람을 만난 순간',
  편인: '다들 지나친 작은 흔적을 발견해 질문이 하나 더 생긴 순간',
  정인: '어렵게 배운 것을 처음으로 누군가에게 설명하는 순간',
};

// Editorial rotation only. Ignore time, free text and voice so the same chart
// can be compared across styles without changing its hypothetical setting.
function sceneIndex(summary, chapter, count) {
  const signs = summary.pillars?.slice(0, 3).map(p => p.hanja).join('') || summary.dayMaster?.hanja || '';
  let value = 17;
  for (const letter of chapter + signs) value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
  return (value >>> 0) % count;
}

const props = {
  비견: ['서로 다른 길을 가리키는 지도 두 장', '재탐색을 반복하는 내비게이션', '출발도 못 한 채 줄어드는 주차 시간'],
  겁재: ['이름이 잘린 단체 사진', '한 명 몫이 빠진 영수증', '마지막 줄이 지워진 감사 카드'],
  식신: ['닳아 버린 손잡이', '수선한 자국', '사용법이 빼곡한 포장지'],
  상관: ['돌아가지 않는 문고리', '거꾸로 붙은 안내판', '매번 걸리는 서랍'],
  정재: ['무료 체험 종료 알림', '왕복 세 시간짜리 초대권', '평일에만 쓰는 할인권'],
  편재: ['겹쳐 붙인 입장권', '동시에 뜬 일정 알림', '두 곳에 예약된 저녁 식탁'],
  정관: ['마감 직후 도착한 신청서', '비에 젖은 번호표', '글씨가 번진 입장권'],
  편관: ['아무도 잡지 않은 마이크', '넘어지려는 안내대', '혼자 들기 벅찬 상자'],
  정인: ['여백이 사라진 교재', '설명이 끝나지 않는 녹음 파일', '질문을 적어 둔 쪽지'],
  편인: ['책갈피 뒤에 숨은 메모', '한 칸 비어 있는 퍼즐', '사진 구석의 낯선 그림자'],
};

const voices = {
  direct: {
    opening: '대가가 눈에 보이는 동작으로 곧장 시작한다. 짧은 평서문 뒤에 그 선택을 한 이유를 짚는다.',
    ending: '손해의 이름부터 꺼내고 오늘 멈출 행동을 한 문장으로 못 박는다.',
    personality: '표정과 속마음이 갈리는 순간을 짧은 혼잣말로 잡고 그 대가를 바로 말한다.',
    comparison: '통하는 조건과 역효과가 나는 조건을 대조한 뒤 무엇을 멈출지 짚는다.',
    guidance: '지금 멈출 행동 하나와 바로 대신할 행동 하나를 제안한다.',
  },
  warm: {
    opening: '상대가 하고 싶었던 말을 먼저 짐작하는 조심스러운 질문으로 문을 연다. 망설일 만한 이유를 한 가지 짚어 준다.',
    ending: '친한 친구가 옆자리에서 조심스레 말을 거는 직접 인용 질문 하나로 끝낸다.',
    personality: '겉으로 괜찮다고 할 때 삼켰을 법한 말 한마디를 인용하고, 그 마음을 살피는 질문을 건넨다.',
    comparison: '같은 상황을 두 사람이 어떻게 달리 받아들일지 각자의 목소리로 보여 준다.',
    guidance: '부담이 덜한 첫걸음을 함께 해 보자는 말로 마무리한다.',
  },
  objective: {
    opening: '관찰 가능한 행동 가설 하나와 그 가설이 틀릴 조건을 별도 문장으로 쓴다.',
    ending: '측정할 지표를 주어로 삼아 어떤 결과면 첫 해석이 틀리는지 한 문장으로 쓴다.',
    personality: '실제로 확인 가능한 행동의 빈도나 순서만 비교한다. 속마음, 성격 단정, 혼잣말, 대화체 금지.',
    comparison: '경쟁 가설 두 개와 이를 구분하는 관찰 기록, 가설을 기각할 반례를 구분한다.',
    guidance: '일주일간 기록할 한 가지 수치와 관찰 결과에 따라 해석을 바꿀 조건을 제시한다.',
  },
  roast: {
    opening: '그럴듯한 변명을 한마디 인용하자마자 물건에 남은 증거로 반박한다. 그 고집 때문에 남이 치른 대가까지 짚는다.',
    ending: '도입의 물건이 주인을 고발하는 농담 한 방. 뻔뻔한 행동에 웃긴 별명을 붙여 한 문장으로 끝낸다.',
    personality: '가상 상황극. 입으로 자랑하는 장점과 손이 저지른 정반대의 행동을 대사 두 마디로 붙인다. 무대 지시와 해설 금지.',
    balance: '괜찮은 척 지킨 체면의 값이 누구에게 청구되는지 영수증처럼 까발린다. 웃기는 마지막 한마디로 끊는다.',
    comparison: '본인이 붙인 멋있는 이름과 옆에서 보이는 행동을 대조한다. 그 장점이 진짜로 통하는 반례도 한 줄 덧붙인다.',
    guidance: '자기합리화에 쓸 시간을 줄이는 우스꽝스럽지만 해 볼 만한 규칙 하나를 제안한다.',
  },
};

export function narrative(summary) {
  const main = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const voice = voices[summary.tone] ?? voices.direct;
  const opening = situations[main] ?? '작은 선택이 필요한 순간';
  const general = summary.topic === 'general' || summary.topic === 'roast';
  const objective = summary.tone === 'objective';
  const prop = props[main]?.[sceneIndex(summary, 'opening', 3)];
  const scene = general ? opening + (prop && !objective ? ' · ' + prop : '') : '선택한 주제 안에서 ' + yearFocus({ god: main }).title;
  return {
    ...voice,
    opening: voice.opening + ' 소재는 ‘' + scene + '’. ' +
      (objective ? '현장 묘사는 생략하고 두 선택을 관찰 변수로 바꾼다.' : '문구를 복사하지 말고 구체적인 가상 장면을 만든다.'),
    ending: voice.ending + ' 도입과 같은 ' + (main ?? '선택') + ' 주제. 첫마디를 옮기지 말고 독립된 일상어로 쓴다.',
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
    turningPoint: ['같이 준비하던 여행의 일정이 하루 줄었을 때', '연습 중이던 합주에 새 사람이 들어올 때', '모임 장소를 갑자기 바꿔야 할 때',
      '텃밭을 같이 돌보던 사람이 한 달간 자리를 비울 때', '벼룩시장 마감이 한 시간 빨라졌을 때', '소풍 당일 갑자기 비가 올 때',
      '함께 만들던 영상의 상영 시간이 절반이 될 때', '동네 달리기 모임에 초보자가 합류할 때', '예약한 연습실의 크기가 절반으로 줄었을 때'],
    money: ['시간과 재료비가 드는 부탁', '유료 구독의 실제 사용 횟수', '중고 물품의 수리비와 교체비'],
    love: ['연락이 늦었을 때', '보고 싶은 공연이 다를 때', '혼자 쉴 시간이 필요할 때'],
    guidance: ['새로운 아침 습관', '알림을 확인하는 시간', '낯선 일을 배울 때의 연습 방식'],
  };
  return Object.fromEntries(Object.entries(settings).map(([k, options]) => [k, options[sceneIndex(summary, k, options.length)]]));
}
