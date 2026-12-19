import type { SajuResult } from './SajuResult.page';
import type { Chart } from './HoroscopeResult';

const signs = '양 황소 쌍둥이 게 사자 처녀 천칭 전갈 사수 염소 물병 물고기'.split(' ');
const approach = ['먼저 시도하기', '기반 다지기', '대화로 조율하기', '느낌을 살피기'];
const modes: Record<string, number> = {
  비견: 0,
  겁재: 0,
  상관: 2,
  식신: 2,
  정재: 1,
  편재: 0,
  정관: 1,
  편관: 0,
  정인: 3,
  편인: 3,
};
const topics = [
  ['성격', 'Sun', '태양', '새로운 일을 시작할 때', '시작 전에 꼭 필요한 조건 하나를 적어 보세요.'],
  ['감정', 'Moon', '달', '마음이 복잡할 때', '오늘 느낀 감정과 실제로 있었던 일을 나눠 적어 보세요.'],
  ['일과 직업', 'MC', '중천', '역할을 선택할 때', '관심 있는 역할을 하루만 작게 시험해 보세요.'],
  [
    '돈과 자원',
    'Jupiter',
    '목성',
    '기회를 넓히고 싶을 때',
    '새로 쓸 시간과 이미 약속한 시간을 비교해 보세요.',
  ],
  ['연애', 'Venus', '금성', '친밀감을 표현할 때', '서로 편안한 연락 빈도를 한 번 물어보세요.'],
  ['학습', 'Mercury', '수성', '새로운 정보를 만날 때', '배운 내용을 세 문장으로 설명해 보세요.'],
  ['이동과 변화', 'Mars', '화성', '환경을 바꿀 때', '바꾸기 전에 새 동선을 하루 체험해 보세요.'],
  [
    '삶의 방향',
    'North Node',
    '북교점',
    '다음 목표를 정할 때',
    '다음 달에도 지속할 수 있는 작은 목표를 골라 보세요.',
  ],
];
export function compareCharts(s: SajuResult, c: Chart) {
  const [, month, day, time] = s.pillars;
  const signals: [string, string][] = [
    ['월지 본기', month.tenGodBranches[0]],
    ['일지 본기', day.tenGodBranches[0]],
    ['월간', month.tenGodStem],
    ['시간', time?.tenGodStem],
    ['일지 본기', day.tenGodBranches[0]],
    ['월지 본기', month.tenGodBranches[0]],
    ['시지 본기', time?.tenGodBranches[0]],
    ['월간', month.tenGodStem],
  ];
  return topics.map(([title, point, label, when, action], i) => {
    const [source, god] = signals[i];
    const p = c.points.find((v) => v.name === point);
    const sign = p ? Math.floor(p.lon / 30) : -1;
    const a = modes[god],
      b = sign % 4;
    const uncertain =
      s.uncertain || !p || a === undefined || c.comparison?.changes.some((x) => x.key === label);
    const kind = uncertain ? '판단 유보' : a === b ? '공통점' : a + b === 3 ? '다른 방향' : '서로 보완';
    const reading = uncertain
      ? '입력 범위에서 달라지거나 빠진 단서가 있어 해석을 보류해요.'
      : when +
        ', ' +
        (a === b
          ? '두 풀이 모두 ‘' + approach[a] + '’에 주목해요.'
          : kind === '다른 방향'
            ? '‘' + approach[a] + '’와 ‘' + approach[b] + '’ 중 지금 더 필요한 쪽을 골라 보세요.'
            : '‘' + approach[a] + '’ 뒤에 ‘' + approach[b] + '’를 더해 보세요.');
    return {
      title,
      kind,
      reading,
      action,
      source,
      god,
      star:
        label + ' · ' + (p ? signs[sign] + '자리' + (p.house ? ' ' + p.house + '하우스' : '') : '자료 없음'),
      first: approach[a],
      second: approach[b],
    };
  });
}
