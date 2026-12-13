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
export const cities: Record<string, Place> = {
  서울: { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' },
  부산: { lat: 35.1796, lon: 129.0756, zone: 'Asia/Seoul' },
  대구: { lat: 35.8714, lon: 128.6014, zone: 'Asia/Seoul' },
  인천: { lat: 37.4563, lon: 126.7052, zone: 'Asia/Seoul' },
  광주: { lat: 35.1595, lon: 126.8526, zone: 'Asia/Seoul' },
  대전: { lat: 36.3504, lon: 127.3845, zone: 'Asia/Seoul' },
  울산: { lat: 35.5384, lon: 129.3114, zone: 'Asia/Seoul' },
  제주: { lat: 33.4996, lon: 126.5312, zone: 'Asia/Seoul' },
  수원: { lat: 37.2636, lon: 127.0286, zone: 'Asia/Seoul' },
  강릉: { lat: 37.7519, lon: 128.8761, zone: 'Asia/Seoul' },
  전주: { lat: 35.8242, lon: 127.148, zone: 'Asia/Seoul' },
  청주: { lat: 36.6424, lon: 127.489, zone: 'Asia/Seoul' },
  도쿄: { lat: 35.6762, lon: 139.6503, zone: 'Asia/Tokyo' },
  상하이: { lat: 31.2304, lon: 121.4737, zone: 'Asia/Shanghai' },
  뉴욕: { lat: 40.7128, lon: -74.006, zone: 'America/New_York' },
  로스앤젤레스: { lat: 34.0522, lon: -118.2437, zone: 'America/Los_Angeles' },
  런던: { lat: 51.5074, lon: -0.1278, zone: 'Europe/London' },
  파리: { lat: 48.8566, lon: 2.3522, zone: 'Europe/Paris' },
  시드니: { lat: -33.8688, lon: 151.2093, zone: 'Australia/Sydney' },
};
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
