// Editorial examples, not a profession inferred from a chart. Use only chart features
// available without a birth hour, and keep the pair independent of tone and personal inputs.
const scenes = {
  비견: [
    ['독립 제작', '같은 의뢰를 두 사람이 각자 풀고 시안의 차이를 설명하는 일'],
    ['협동 프로젝트', '동등한 동료와 한 무대를 만들며 각자 맡을 부분을 나누는 일'],
  ],
  겁재: [
    ['협상과 유통', '판매자와 구매자의 요구가 다른 거래에서 새 조건을 제안하는 일'],
    ['지역과 공동체', '제한된 공간이나 예산을 여러 집단이 나눠 쓰도록 합의를 끌어내는 일'],
  ],
  식신: [
    ['제작과 실험', '재료나 공정을 한 가지씩 바꿔 손에 잡히는 시제품을 만드는 일'],
    ['실습과 코칭', '자신이 익힌 기술을 처음 하는 사람이 직접 해낼 때까지 가르치는 일'],
  ],
  상관: [
    ['공연과 미디어', '익숙한 이야기를 짧은 영상이나 소리로 뒤집어 관객 반응을 보는 일'],
    ['사용자 경험', '불편하다는 말 속에서 원인을 찾아 제품의 쓰임새를 바꾸는 일'],
  ],
  편재: [
    ['시장 개척', '아직 만나지 못한 생산자와 고객을 연결해 첫 거래를 만드는 일'],
    ['전시와 문화', '낯선 창작자와 장소를 엮어 관객이 찾는 행사를 만드는 일'],
  ],
  정재: [
    ['원가와 가격', '제품 하나가 만들어지는 데 드는 비용을 계산해 가격을 제안하는 일'],
    ['공간과 자재', '한정된 재료로 필요한 공간을 구현하고 남는 재료를 줄이는 일'],
  ],
  편관: [
    ['현장 대응', '공연 중 장비가 멈췄을 때 대체 수단을 찾아 무대를 이어 가는 일'],
    ['분석과 복구', '서비스 장애의 흔적에서 원인을 찾고 재발 여부를 시험하는 일'],
  ],
  정관: [
    ['공공 서비스', '복잡한 제도의 적용 조건을 시민이 이해하고 이용하게 돕는 일'],
    ['환경과 인증', '현장 조사로 환경 기준을 충족하는지 살피고 개선안을 제시하는 일'],
  ],
  편인: [
    ['탐사와 취재', '서로 맞지 않는 증언을 대조해 새로운 질문을 발굴하는 일'],
    ['연구와 관찰', '설명되지 않는 현상에 가설을 세우고 비교 실험을 설계하는 일'],
  ],
  정인: [
    ['교육과 학습', '학습자가 어디에서 막히는지 찾아 설명과 연습 순서를 바꾸는 일'],
    ['기록과 보존', '오래된 자료의 맥락을 복원해 사람들이 찾아 쓸 수 있게 만드는 일'],
  ],
};

export function careerScenes(summary) {
  const month = summary.pillars?.[1];
  const first = month?.hidden?.[0]?.[1];
  if (!scenes[first]) return [];
  const candidates = [
    ['월간', month.tenGodStem],
    ['일지 본기', summary.pillars[2]?.hidden?.[0]?.[1]],
    ['년간', summary.pillars[0]?.tenGodStem],
  ];
  const other = candidates.find(([, god]) => god !== first && scenes[god]);
  return [['월지 본기', first], other ?? ['월지 본기', first]].map(([basis, god], i) => {
    const [domain, task] = scenes[god][i];
    return { basis, god, domain, task };
  });
}

export function careerFields(summary) {
  const paths = careerScenes(summary);
  if (paths.length !== 2) return {};
  const describe = (i) => {
    const { basis, god, domain, task } = paths[i];
    return domain + ' 분야. ' + basis + ' ' + god + '에서 연상한 작업은 ' + task +
      '. 선택한 한 사람이 내놓을 결과물과 구체적인 행동을 보여 준다. ' +
      (i ? '첫 분야와 반대로 어떤 환경에서 지칠지 적는다.' : '어떤 환경에서 이 작업이 재미있을지 풀어 쓴다.') +
      ' 직업을 이미 안다고 쓰거나 직무 목록을 나열하지 않는다.';
  };
  return {
    careerTitle: paths[0].domain + ' 분야의 실제 직업명 한 개만',
    career: describe(0),
    careerOtherTitle: paths[1].domain + ' 분야에서 앞과 다른 실제 직업명 한 개만',
    careerOther: describe(1),
    careerTrial: paths.map((x) => x.domain + '에서 ' + x.task).join(' / ') +
      '. 돈이나 자격 없이 두 작업을 각각 20분 동안 흉내 내 볼 과제와, 어느 쪽이 더 끌리는지 가를 질문 한 가지. 결과를 단정하지 않는다.',
  };
}
