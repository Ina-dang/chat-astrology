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
};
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
