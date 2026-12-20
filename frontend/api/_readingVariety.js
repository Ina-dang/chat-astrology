// Long copied passages are content omissions. A shared term or the same tone is not.
const normalize = (text) => text.normalize('NFC')
  .replace(/\[(?:보통|낮음)\]/g, '')
  .replace(/(?<=\d)\.(?=\d)/g, '점')
  .replace(/[^\p{L}\p{N}]/gu, '');

// These edits can reverse advice even when most five-character sequences match.
const qualifiers = (text) => (text.match(/\d+(?:\.\d+)?|않|없|못|금지|하지\s*마|아니|안\s+|이상|이하|미만|초과|반면|대신|다만|전에는|후에는/g) ?? []).join('|');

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
    const limits = qualifiers(text);
    for (const { grams: other, limits: prior } of previous) {
      if (prior !== limits) continue;
      const larger = Math.max(current.size, other.size);
      if (Math.min(current.size, other.size) < larger * 0.8) continue;
      let shared = 0;
      for (const gram of current) if (other.has(gram)) shared++;
      if (shared / larger >= 0.8) return true;
    }
    previous.push({ grams: current, limits });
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

function conclusionKey(text) {
  if (/않|없|못|아니|반면|대신|다만|금지/.test(text)) return text;
  return text
    .replace(/^(?:중요한것은|핵심은|중요한건)(.{15,})(?:이라는점입니다|이라는점이에요|이라는것입니다)$/, '$1')
    .replace(/^(?:다시말하면|다시말해|요컨대|즉|정리하자면|한마디로|결국|바꿔말하면|정리하면)/, '')
    .replace(/(?:역할분담을|각자의역할을|서로의역할을)(?=먼저정|우선정|정해)/g, '각자의역할을')
    .replace(/(?:결정하기전에|결정을내리기전에)/g, '결정전에')
    .replace(/(?:먼저|우선)(?=정하|정해|확인|살펴|비교|기록)/g, '먼저')
    .replace(/(?:하는편이좋습니다|하는게좋습니다|하는것이좋습니다|하는게좋아요)$/, '하는편이좋다')
    .replace(/(?:할필요가있습니다|할필요가있어요)$/, '할필요가있다');
}

// Remove only standalone directions to consult a table. Keep the confidence
// marker and never remove a substantive clause containing a qualification.
export function trimTableDirections(text) {
  const tag = text.match(/\s*\[(?:보통|낮음)\]$/)?.[0] ?? '';
  const prose = text.slice(0, text.length - tag.length);
  const parts = prose.split(/(?<=[.!?。])\s+/u);
  const direction = /^(?:이미 |위의? )?(?:계산표|표|근거표)(?:에 제시된 내용만 |에서만 |에서 |를 |만 |에 있으니 여기서는 )(?:참고하(?:면 됩니다|세요|십시오)|확인하세요|참고해 주세요|판단하고 여기서는 다시 단정하지 않는다|해석의 차이만 본다)[.!。]?$/;
  const labels = /^(?:(?:월령|도움|여부|뿌리|위치|투간|드러난|목록|자세한|세부|판정|근거|상세|의|와|과|[·, ]){1,40})(?:은|는) /;
  const kept = parts.filter(sentence => !direction.test(sentence.replace(labels, '')));
  return parts.length === kept.length ? text : kept.join(' ') + tag;
}

// Keep the first complete observation. Do not remove matching fragments inside a paragraph.
export function distinctSentences(text, seen) {
  if (!text) return text;
  const parts = text.split(/(?<=[.!?。])\s+|(?<=[.!?。][”’"])\s+|\n+/u);
  const kept = [];
  const added = new Set();
  for (const part of parts) {
    // Fold equivalent polite endings only. Keep numbers and negation intact.
    const original = normalize(part.replace(/^\s*\d+[.)]\s+/, ''));
    const key = adviceKey(conclusionKey(original)
      .replace(/(?:해보세요|해보십시오|해보시기바랍니다)$/, '해보기')
      .replace(/(?:합니다|해요)$/, '하다'));
    if (original.length >= 22 || key.length >= 15 && /기록하기|점검하기|하는편이좋다/.test(key)) {
      if (seen.has(key) || added.has(key)) continue;
      added.add(key);
    }
    kept.push(part);
  }
  if (!kept.length) return '';
  for (const key of added) seen.add(key);
  if (kept.length === parts.length) return text;
  // A repeated final sentence can carry the only confidence marker.
  const body = kept.join('\n').replace(/\n(?=\[(보통|낮음)\]$)/, ' ');
  const tag = text.match(/\[(보통|낮음)\]\s*$/)?.[0];
  return tag && !/\[(보통|낮음)\]/.test(body) ? body + ' ' + tag : body;
}

// Split long, uninterrupted prose at sentence boundaries only. Leave dialogue,
// numbers and existing line breaks alone. This never alters measured length.
export function warmParagraphs(text) {
  return text.split('\n').map(line => {
    if (line.length < 250 || /["“”‘’]/.test(line)) return line;
    const parts = line.split(/(?<=[.!?。]) +(?=[가-힣])/u);
    if (parts.length < 4) return line;
    const groups = Math.ceil(parts.length / 3);
    const result = [];
    for (let i = 0; i < groups; i++) {
      const start = Math.round(i * parts.length / groups);
      const end = Math.round((i + 1) * parts.length / groups);
      result.push(parts.slice(start, end).join(' '));
    }
    return result.join('\n\n');
  }).join('\n');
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

// Tone rotates the illustration only. No free text, clock or random state.
function sceneIndex(summary, chapter, count) {
  const signs = summary.pillars?.slice(0, 3).map(p => p.hanja).join('') || summary.dayMaster?.hanja || '';
  let value = 17;
  for (const letter of chapter + signs) value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
  const offset = ['direct', 'warm', 'objective', 'roast'].indexOf(summary.tone);
  return ((value >>> 0) + Math.max(0, offset)) % count;
}

// Keep the monthly theme stable while changing what the reader can observe.
const openings = {
  비견: ['둘이 따로 완성한 초대장이 동시에 발송됨', '공동 편집에서 자기 초안으로 되돌린 횟수'],
  겁재: ['공동 경품을 한 사람이 먼저 가져감', '공동 작업의 분담 시간과 발표 기회 차이'],
  식신: ['매일 쓰는 컵의 손잡이만 다시 빚음', '반복 연습 간격에 따른 손동작 오류'],
  상관: ['오래된 회의 순서를 뒤집자 끝나는 시간이 달라짐', '의견을 익명으로 받을 때의 수정 건수'],
  편재: ['빈 점포에 하루짜리 사진관을 제안함', '동시 진행 건수에 따른 마감 변화'],
  정재: ['새는 회비를 막으려 주문 단위를 바꿈', '정기 지출을 나눠 적은 뒤 남는 금액'],
  편관: ['공연 중 끊긴 소리를 손짓으로 대신함', '돌발 요청 전후의 대응 순서'],
  정관: ['권한 없이 최종 승인란을 넘겨받음', '담당자 지정 전후 누락 빈도'],
  편인: ['모두 지나친 오타 하나로 원본을 다시 찾음', '추가 검색 시간과 판단을 바꾼 근거 수'],
  정인: ['빌린 악보의 메모를 지우고 혼자 연주함', '설명을 들은 직후와 혼자 다시 할 때의 차이'],
};

// Illustrative hypotheses, never reported as measurements. The same indicator
// drives the opening, writing brief and falsification condition.
const observations = {
  비견: ['공동 편집에서 역할이 겹치면', '자기 초안으로 되돌리는 횟수', '익숙한 문장을 선호하는 습관과 편집권 충돌'],
  겁재: ['공동 작업의 공로를 한 사람만 인정받으면', '분담을 다시 협의하는 횟수', '기여를 인정받으려는 반응과 실제 업무량 차이'],
  식신: ['연습 간격이 길어지면', '손동작의 순서가 어긋나는 횟수', '익힌 동작을 떠올리는 단서 부족과 도구 변경'],
  상관: ['의견을 익명으로 받으면', '기존 규칙을 고치자는 제안 수', '반론 부담 감소와 참여자 구성 변화'],
  편재: ['동시에 맡은 일이 많아지면', '마감일을 다시 잡는 횟수', '작업 전환 비용과 외부 일정 변경'],
  정재: ['지출 항목을 따로 기록하면', '다시 검토하는 지출 건수', '작은 차이를 발견하기 쉬워진 효과와 거래량 변화'],
  편관: ['돌발 요청이 겹치면', '우선순위를 바꾸는 횟수', '빠른 수습을 위한 재배치와 요청자의 지시 변경'],
  정관: ['담당자가 불분명하면', '확인을 빠뜨리는 횟수', '서로 확인을 맡겼다고 보기 쉬운 이유와 전달 경로 누락'],
  편인: ['다른 출처를 더 찾아보면', '처음 판단을 수정한 횟수', '새 근거를 찾은 효과와 정보가 서로 충돌한 영향'],
  정인: ['설명을 들은 직후 혼자 다시 해 보면', '절차를 되짚는 횟수', '혼자 재현하며 빠진 단서를 찾는 과정과 설명의 모호함'],
};

export function isPlainDeep(summary) {
  return summary.topic === 'general' && summary.depth === 'deep' && !summary.context;
}

export function hasPractice(summary) {
  return summary.topic === 'general' && !summary.sky && summary.depth === 'deep' &&
    !!summary.pillars?.[2]?.hidden?.[0]?.[1] && !!summary.pillars?.[0]?.tenGodStem;
}

export function observation(summary) {
  if (summary.tone !== 'objective' || !isPlainDeep(summary)) return;
  const god = summary.pillars?.[1]?.hidden?.[0]?.[1];
  if (!observations[god]) return;
  const [condition, metric, causes] = observations[god];
  return {
    condition, metric, causes,
    hypothesis: condition + ' ' + metric + '가 늘 수 있습니다.',
    verdict: '비슷한 조건에서 ' + metric + '가 늘지 않으면 이 가설은 보류합니다. [낮음]',
  };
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

// Choose a different dilemma for each monthly sign. Concrete changes make the
// comparison testable without presenting a made-up event as the reader's past.
const dilemmas = {
  비견: ['둘이 찍은 사진 중 한 장만 전시할 때', '릴레이 순서가 바뀔 때', '나란히 만든 두 메뉴를 한 접시에 내야 할 때', '두 안무를 한 무대에 합칠 때'],
  겁재: ['같이 딴 상품권이 한 장만 올 때', '조별 발표자가 한 명으로 줄 때', '공동 구매 배송비가 두 배가 될 때', '공용 작업실 열쇠가 하나뿐일 때'],
  식신: ['반죽을 맡겼더니 빵의 모양이 달라질 때', '도자기를 구울 가마가 절반만 빌 때', '텃밭에 물을 주는 횟수를 줄일 때', '처음 만든 의자를 어린이도 쓰게 될 때'],
  상관: ['공연 직전 대사가 바뀔 때', '동네 게시판에 익명 글이 허용될 때', '오래된 축제에서 새 진행 순서를 시험할 때', '관객이 직접 결말을 고르게 될 때'],
  편재: ['빈 가게에 하루만 장터가 열릴 때', '두 작가의 협업 제안이 겹칠 때', '전시 직전에 더 큰 공간을 제안받을 때', '공동 판매에 새 참가자가 들어올 때'],
  정재: ['한 달치 재료를 살 공간이 줄 때', '단골 할인에 최소 주문량이 붙을 때', '정기 모임 회비가 오를 때', '대여 기간이 하루 짧아질 때'],
  편관: ['등산로 한쪽이 막혔을 때', '예약 인원이 갑자기 두 배로 늘 때', '출발 직전 인솔자가 빠질 때', '행사 시작 전에 조명이 꺼질 때'],
  정관: ['신청 마감 직후 빈자리가 생길 때', '투표 결과가 동점일 때', '다음 진행자가 정해지지 않았을 때', '대기 명단에 중복 신청이 발견될 때'],
  편인: ['지도에 없는 골목이 열릴 때', '수수께끼의 단서 하나가 사라질 때', '사진 복원 중 다른 날짜를 발견할 때', '예상과 반대인 실험 기록을 찾을 때'],
  정인: ['도서관 낭독회에 처음 온 사람이 질문할 때', '배운 기술을 그림으로만 전해야 할 때', '설명 시간을 절반으로 줄일 때', '함께 공부하던 사람이 가르치는 역할을 맡을 때'],
};

const punchlines = [
  '말로는 만장일치, 실제로는 혼자 투표한 모순',
  '자기 편의에만 적용되는 예외 조항',
  '본인이 만든 문제를 해결하고 스스로에게 주는 상장',
  '아무도 시키지 않은 일의 공로를 청구하는 장면',
  '변명을 접수했다가 증거 때문에 바로 반려하는 장면',
];

export const voices = {
  direct: {
    style: '직설적 존댓말. 대가부터 짧게, 추상어는 동작으로.',
    opening: '놓친 기회부터 밝히고 대신 한 행동과 이유를 보여준다.',
    ending: '도입의 두 선택 중 먼저 멈출 행동을 주어가 분명한 한 문장으로.',
    personality: '표정과 다른 혼잣말, 감추느라 치른 값.',
    comparison: '통할 때와 역효과가 날 때, 멈출 기준.',
    guidance: '오늘 멈출 행동과 대신할 행동 하나씩.',
  },
  warm: {
    style: '다정한 존댓말. 망설인 마음을 짚고 작은 행동을 묻는다. 공감은 한 번만, 문단당 세 문장 이내.',
    opening: '망설인 부탁을 짧은 대사로 꺼내고 그 말이 어려운 이유를 헤아린다.',
    ending: '친구가 옆자리에서 건네는 질문 한마디를 인용.',
    personality: '괜찮다며 삼킨 말 한마디를 인용하고 마음을 살피는 질문.',
    comparison: '같은 일을 달리 겪은 두 사람의 목소리.',
    guidance: '부담 적은 첫걸음을 함께 해 보자고 제안.',
  },
  objective: {
    style: '관찰 보고서체. 예측과 반례의 지표·방향 일치. 속마음·대사·비유·명령·수사 질문·가짜 관측치 금지.',
    opening: '관찰할 행동이 늘어나는 조건과 반례를 별도 문장으로.',
    ending: '도입의 행동명을 명시해 감소하면 기각하는 한 문장. 비교 방향 고정.',
    personality: '확인 가능한 행동의 빈도나 순서로만 비교.',
    comparison: '두 가설을 가르는 기록과 기각할 반례.',
    guidance: '일주일 기록할 지표 하나와 판단을 바꿀 조건.',
  },
  roast: {
    style: 'ROAST 10/10 친구 반말. 가상의 핑계로 남이 겪은 불편을 콕 찔러. 의인화·억지 비유·훈계·농담 해설·인격·외모·정체성·취약성 조롱 금지.',
    opening: '네 변명 한마디 → 물건에 남은 증거 → 뒤처리한 친구의 한 방.',
    ending: '도입에서 뒤처리한 친구가 변명 속 단어를 돌려주는 한 줄 농담. 대사만.',
    personality: '상황극 네 줄. 자랑 → 친구의 물증 → 말 바꾸기 → 친구가 첫 자랑의 단어로 반격. 화자명·해설 생략.',
    balance: '네가 핑계를 대다 스스로 들키는 순간을 한 줄로 쏴라.',
    comparison: '장점이 통할 반례부터. 그럴싸한 자기평가를 목격자의 한마디로 깨라.',
    guidance: '핑계 댈 때마다 네가 직접 뒤처리하는 웃긴 규칙 하나.',
  },
};

export function narrative(summary) {
  const main = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const voice = voices[summary.tone] ?? voices.direct;
  const opening = situations[main] ?? '작은 선택이 필요한 순간';
  const general = summary.topic === 'general' || summary.topic === 'roast';
  const objective = summary.tone === 'objective';
  const prop = props[main]?.[sceneIndex(summary, 'opening', 3)];
  const roast = summary.tone === 'roast';
  const scene = !general ? '선택한 주제 안에서 ' + yearFocus({ god: main }).title :
    roast ? prop ?? opening : summary.tone === 'warm' ? opening : openings[main]?.[objective ? 1 : 0] ?? opening;
  return {
    ...voice,
    openingScene: scene,
    ...(roast ? { balance: voice.balance + ' 소재 · ' + punchlines[sceneIndex(summary, 'excuse', punchlines.length)] } : {}),
    opening: voice.opening + ' ' + (main ?? '선택') + ' · ' + scene,
    ending: voice.ending + ' ' + (main ?? '선택') + '. 도입 복사 금지.',
  };
}

// Give chapters their own settings so that one motif doesn't become a fictitious biography.
// Editorial examples are displayed separately from the model's interpretation.
const exchanges = {
  비견: [
    ['난 딱 한 곡만 할게.', '근데 왜 예약창에 네 노래만 여섯 곡이야?', '분위기 끊길까 봐 그랬지.', '분위기는 살았는데 내 순서는 언제 와?', '친구 순서가 끊김', '예약', '선곡을 번갈아 맡김', '네가 예약한 건 노래 여섯 곡이랑 내 관객석 한 자리네.'],
    ['이번엔 네가 편집해 봐.', '근데 내 자막 다 어디 갔어?', '통일감은 있어야지.', '내 자막 다 지울 거면 왜 나한테 맡겼어?', '내 자막 다 지울 거면 왜 나한테 맡겼냐', '자막', '맡기기 전에 고칠 범위를 합의', '자막은 맡겼는데 결정권은 한 글자도 안 줬네.'],
  ],
  겁재: [
    ['오늘은 그냥 재미로 치자.', '그럼 점수는 왜 찍어 놨어?', '다음에 실력 얼마나 늘었나 보려고.', '근데 왜 네가 이긴 날만 찍었냐?', '네가 이긴 날 사진만 있음', '점수', '진 날 기록까지 같이 봄', '점수 안 따진다더니 질 때만 기록을 안 하네.'],
    ['선물은 우리 둘이 같이 주자.', '카드에 왜 네 이름만 써 있어?', '네가 직접 쓰는 게 좋을 것 같아서.', '어디다 써? 우표 위에?', '서명할 자리까지 다 썼음', '카드', '두 사람 이름부터 나란히 씀', '선물값은 반반인데 카드에 적힌 공로는 네가 다 챙겼네.'],
  ],
  식신: [
    ['국물 간만 보고 바로 먹자.', '아까부터 다섯 숟갈째잖아.', '식으면 맛이 또 달라져.', '그럼 이제 네 그릇으로 해. 내 건 바닥 보여.', '친구 국그릇이 비어 감', '국물', '간 볼 국물은 따로 덜어 둠', '국물 간이 맞을 때쯤엔 내 밥만 남겠네.'],
    ['쿠키는 몇 개만 구울게.', '오븐 또 돌아가는데?', '이번엔 좀 더 바삭하게 해 보려고.', '성공한 건 누구 주고 난 계속 연습용만 줘?', '친구는 실패작만 먹음', '쿠키', '잘 나온 첫 판부터 같이 먹음', '네 쿠키 실력은 느는데 왜 내 몫은 늘 연습용이냐?'],
  ],
  상관: [
    ['오늘은 진짜 조용히 볼게.', '근데 영화는 왜 또 멈췄어?', '아까랑 시계가 다르잖아.', '영화는 두 시간인데 우린 왜 네 시간째 보냐?', '영화보다 정지 화면을 오래 봄', '영화', '틀린 장면은 끝난 뒤에 얘기함', '영화 속 시계는 틀렸고 내 저녁 약속은 늦었어.'],
    ['난 의견 하나만 낼게.', '화이트보드 뒷면도 썼잖아.', '앞에 건 다 예시야.', '그럼 본론은 옆 강의실 가서 듣냐?', '아직 본론도 못 들음', '의견', '결론을 먼저 말하고 질문을 기다림', '의견 하나 듣자고 보드 지우개부터 사 와야겠네.'],
  ],
  편재: [
    ['오늘은 우리 둘이 밥 먹자.', '근데 왜 여덟 명으로 예약했어?', '근처에 아는 애들 좀 있어서.', '그럼 내 얘기는 단톡방에 올릴까?', '둘이 할 얘기는 또 미뤄짐', '예약', '누굴 더 부를지 먼저 물음', '둘만 아는 얘기 하자고 여덟 자리 예약한 거야?'],
    ['우리 가는 길에 잠깐만 들르자.', '벌써 세 번째 가게야.', '여기까지 왔는데 아깝잖아.', '우리가 가려던 데는 방금 문 닫았대.', '정작 가려던 곳은 문 닫음', '가게', '목적지 마감부터 확인함', '가는 길에 들른 가게만 다 가고 목적지만 못 갔네.'],
  ],
  정재: [
    ['배송비는 내가 아껴 볼게.', '근데 장바구니에 뭐가 이렇게 많아?', '조금만 더 담으면 무료야.', '삼천 원 아끼느라 이만 원 쓴 건 누군데?', '배송비보다 더 씀', '배송비', '추가 구매액과 배송비를 비교', '배송비는 공짜 맞아. 안 사도 될 걸 샀을 뿐이지.'],
    ['여기 커피가 훨씬 싸.', '우리 버스 두 번 갈아탔는데?', '한 잔에 천 원이나 아껴.', '그러네. 차비는 내가 냈으니까.', '차비는 친구가 냄', '커피', '둘의 왕복 차비까지 계산', '네 커피값 아낀 보람이 있네. 내 교통카드가 다 냈어.'],
  ],
  편관: [
    ['급한 것만 내가 할게.', '왜 내 짐까지 네가 싸고 있어?', '기다리느니 내가 하는 게 빨라.', '그래서 내 충전기 어디 뒀냐고 세 번째 묻잖아.', '내 물건 찾으려면 너한테 물어봐야 함', '짐', '각자 쓸 물건은 직접 챙김', '내 짐인데 왜 꺼낼 때마다 네 허락이 필요하냐?'],
    ['일단 다들 침착해.', '너 지금 신발 짝짝이야.', '늦을까 봐 바로 뛰어나왔지.', '그래서 지금 다 같이 네 신발 기다리잖아.', '다 같이 네 신발 기다림', '신발', '출발 전 잠깐 멈춰 확인', '다 같이 서두른 덕에 네 신발 갈아 신는 거 다 같이 봤다.'],
  ],
  정관: [
    ['딱 시간 맞춰 오면 돼.', '근데 왜 벌써 출석 불러?', '정시에 바로 출발하려고.', '나 정시에 왔는데 왜 벌써 미안하냐?', '제시간에 와도 지각 취급', '출석', '출발과 집합 시각을 따로 알림', '미리 출석 부를 거면 약속 시간도 미리 당겨 주지 그랬어.'],
    ['이번 모임은 편하게 하자.', '근데 이 설문은 뭐야?', '다들 뭐가 편한지 알아야지.', '그럼 일단 설문부터 없애 줘.', '참석보다 설문이 더 힘듦', '설문', '선택지를 두 개로 줄임', '설문 마지막에 이 모임 안 가도 되냐는 칸도 좀 넣어 줘.'],
  ],
  편인: [
    ['나 길 찾았어.', '근데 왜 또 골목으로 들어가?', '이쪽이 더 빠를 수도 있잖아.', '저 빵집 사장님이 이제 우리 보면 인사하셔.', '같은 빵집을 또 지남', '골목', '같은 길이면 큰길로 복귀', '골목 하나 줄이려다 동네 빵집 단골 됐네.'],
    ['이제 살 거 정했어.', '근데 후기는 왜 또 봐?', '별 하나 준 이유가 궁금해서.', '이제 안 봐도 돼. 방금 품절됐어.', '그사이 품절', '후기', '포기 못 할 조건부터 정함', '후기 다 읽고 나니까 살지 말지는 품절이 정해 줬네.'],
  ],
  정인: [
    ['모르면 나한테 물어봐.', '그래서 무슨 버튼 눌러?', '일단 원리부터 알아야 돼.', '나 지금 전원만 켜면 되거든?', '버튼 하나 묻고 수업 듣는 중', '버튼', '먼저 눌러 보여 주고 설명은 나중에', '버튼 하나 누르는 데 예습까지 해 와야 돼?'],
    ['딱 필요한 것만 보내 줄게.', '첨부 파일이 열두 개야.', '읽기 편하게 나눠 놨지.', '그럼 열세 번째로 목차 좀 보내 줘.', '난 목차부터 받아야겠는데', '파일', '딱 한 개를 먼저 읽도록 표시', '파일은 잘 나눴네. 읽을 순서는 내가 맞히는 거지?'],
  ],
};

const motives = {
  비견:'스스로 기준을 세움', 겁재:'성과를 나눌 때 경쟁심', 식신:'익힌 솜씨를 다듬음',
  상관:'어긋난 점을 바로잡음', 편재:'새 기회를 놓치기 싫어함', 정재:'작은 낭비도 줄이려 함',
  편관:'급할수록 먼저 수습함', 정관:'누구에게나 공평한 절차를 정함',
  편인:'다른 가능성을 더 살핌', 정인:'배운 걸 충분히 알려 주려 함',
};

export function dialogueScene(summary) {
  const god = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const choices = exchanges[god] ?? exchanges.비견;
  // Consecutive stem/branch pairs can share the same low bit. Mix more
  // than the parity of their character codes before choosing a variation.
  const bucket = sceneIndex(summary, 'banter', 997);
  const [claim, proof, excuse, retort, consequence, anchor, action, verdict] = choices[bucket % choices.length];
  return { lines: [claim, proof, excuse, retort], consequence, anchor, action, verdict, god, motive: motives[god] };
}

export function chapterSettings(summary) {
  if (summary.topic !== 'general') return {};
  const main = summary.pillars?.[1]?.hidden?.[0]?.[1];
  const settings = {
    ...(hasPractice(summary) && {
      practice: ['악보 읽기', '종이 모형 조립', '수채화 물 조절', '매듭 묶기'],
      reconcile: ['동네 모임의 소음 규칙', '합주실 정리 순서', '독서회 발언 시간', '공용 화단의 물 주기'],
    }),
    strengths: ['처음 온 사람을 맞이할 때', '동아리에서 도구가 부족할 때', '친구에게 새 기술을 가르칠 때', '분실물 주인을 찾을 때', '이삿짐 상자에 표시를 남길 때'],
    balance: ['공동 주방에서 뒷정리를 나눌 때', '한정된 자리를 배정할 때', '여럿이 저녁 메뉴를 고를 때', '같이 쓸 우산을 고를 때', '늦은 친구를 기다릴 때'],
    personality: ['취미 수업에서 낯선 피드백을 들을 때', '새 운동을 배울 때', '보드게임 규칙을 익힐 때', '노래방에서 첫 곡을 고를 때', '방 탈출 도중 힌트를 받을 때'],
    comparison: ['책을 빌려주고 돌려받을 때', '오래 미뤄 둔 물건을 처분할 때', '같이 산 물건을 나눠 쓸 때', '예약 취소로 한 자리가 빌 때'],
    turningPoint: dilemmas[main] ?? ['같이 준비하던 여행의 일정이 하루 줄었을 때', '모임 장소를 갑자기 바꿔야 할 때'],
    money: ['시간과 재료비가 드는 부탁', '유료 구독의 실제 사용 횟수', '중고 물품의 수리비와 교체비', '무료 시범과 추가 요청의 경계'],
    love: ['연락이 늦었을 때', '보고 싶은 공연이 다를 때', '혼자 쉴 시간이 필요할 때', '위로를 기대했는데 해결책이 돌아올 때'],
    guidance: ['새로운 아침 습관', '알림을 확인하는 시간', '낯선 일을 배울 때의 연습 방식', '주말 약속 사이의 여유 시간'],
  };
  return Object.fromEntries(Object.entries(settings).map(([k, options]) => [k, options[sceneIndex(summary, k, options.length)]]));
}
