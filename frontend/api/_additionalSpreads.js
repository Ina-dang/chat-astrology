import { createRequire } from 'node:module';
const { positions, labels } = createRequire(import.meta.url)('../src/data/spreads.json');
export { positions, labels };
export function combinedReading(spread, cards) {
  const theme = cards.map((c) => '‘' + c.theme + '’');
  const [a, b, c, d, e, f, g, h, i, j] = theme;
  switch (spread) {
    case 'choice':
      return (
        '우선 ' +
        a +
        '을 기준으로 놓아 보세요. A에서는 ' +
        b +
        '을 얻기 위해 ' +
        c +
        '을 감수할 수 있는지, B에서는 ' +
        d +
        '을 위해 ' +
        e +
        '을 감당할 수 있는지 비교해 보세요. 어느 쪽의 부담을 줄일 방법이 더 구체적인가요?'
      );
    case 'relationship':
      return (
        '내가 바라는 ' +
        a +
        '과 상대에게 직접 물어볼 ' +
        b +
        '을 나눠 보세요. ' +
        c +
        '이 둘을 이어 준다면 ' +
        d +
        '이 거리를 만들 때는 ' +
        e +
        '을 주제로 대화를 시작해 보세요. 상대의 속마음은 직접 확인해야 해요.'
      );
    case 'career':
      return (
        '현재의 ' +
        a +
        '에서 활용할 강점은 ' +
        b +
        '이에요. ' +
        c +
        '에 막히면 ' +
        d +
        '을 이용해 ' +
        e +
        '을 작은 업무 하나에 먼저 적용해 보세요.'
      );
    case 'celtic':
      return (
        '현재의 ' +
        a +
        '과 마주한 과제 ' +
        b +
        '을 함께 보세요. 그 아래에는 ' +
        c +
        '과 최근의 ' +
        d +
        '이 있어요. 목표 ' +
        e +
        '와 가까운 흐름 ' +
        f +
        ' 사이의 차이를 살펴보세요. 내 태도 ' +
        g +
        '과 주변 여건 ' +
        h +
        '을 구분하면 기대나 걱정인 ' +
        i +
        '을 가능한 결말 ' +
        j +
        '과 혼동하지 않는 데 도움이 돼요.'
      );
    default:
      return null;
  }
}
