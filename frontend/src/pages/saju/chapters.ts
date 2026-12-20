export const topics = {
  general: '종합 사주',
  newYear: '신년운세',
  money: '재물운',
  love: '애정운',
  career: '직업·이직운',
  business: '사업운',
  personality: '성격',
  relationships: '인간관계',
  marriage: '결혼운',
  study: '학업·시험운',
  cycles: '대운·세운',
  roast: '매운 독설',
};
export type Topic = keyof typeof topics;
export type Place = { lat: number; lon: number; zone: string };
export type Birth = {
  calendarType: 'solar' | 'lunar';
  birth: string;
  birthTime: string;
  leapMonth: boolean;
  timeUnknown: boolean;
  place?: Place;
  gender?: string;
  dayStart?: number;
  solarTime?: boolean;
  year?: number;
  topic?: Topic;
  tone?: string;
  node?: string;
  window?: { before: number; after: number };
};
export function annualFortune(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const newYear = month >= 11 || month <= 2;
  return { year: month >= 11 ? year + 1 : year, label: newYear ? '신년운세' : '올해운세' };
}

export const currentYear = () =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(new Date()));
export function savedBirth(): Birth | null {
  try {
    const data = JSON.parse(sessionStorage.getItem('saju.input.v1') || 'null');
    return typeof data?.birth === 'string' &&
      typeof data.birthTime === 'string' &&
      ['solar', 'lunar'].includes(data.calendarType)
      ? data
      : null;
  } catch {
    return null;
  }
}

// Work on one displayed paragraph only. Keep the original model text for
// verification and never merge judgments across chapters or confidence levels.
export function readingParagraph(text: string, source?: string | null) {
  if (source === 'personal') return text;
  const prose = source === 'cross'
    ? text.replace(/(월지 본기 [가-힣]+)(」?)[와과](?= 「)/g, (_, name: string, end: string) =>
        name + end + ((name.charCodeAt(name.length - 1) - 0xac00) % 28 ? '과' : '와'))
    : text;
  const labels = prose.match(/\[(?:보통|낮음)\]/g);
  if (!labels || labels.length < 2 || new Set(labels).size !== 1 || !/\[(보통|낮음)\][.!?]?$/.test(prose)) return prose;
  return prose.replace(/[ \t]*\[(?:보통|낮음)\][ \t]*/g, ' ').replace(/ +([.,!?])/g, '$1')
    .replace(/ *\n */g, '\n').trim() + ' ' + labels[0];
}
