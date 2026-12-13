import type { CSSProperties } from 'react';

const portraits: Record<string, [string, string, string, string]> = {
  갑: ['saju', '하늘을 여는 나무', 'A Tree', '#10493d'],
  을: ['bloom', '들판에 핀 꽃', 'A Wildflower', '#10493d'],
  병: ['sun', '아침을 여는 햇살', 'Sunlight', '#8a3725'],
  정: ['light', '밤을 밝히는 등불', 'A Lantern', '#8a3725'],
  무: ['mountain', '하늘에 닿은 산', 'A Mountain', '#705128'],
  기: ['field', '씨앗을 품은 들판', 'A Field', '#705128'],
  경: ['rock', '단단한 바위', 'A Rock', '#4e495d'],
  신: ['gem', '빛을 머금은 보석', 'A Jewel', '#4e495d'],
  임: ['sea', '달을 비추는 바다', 'The Sea', '#223e54'],
  계: ['rain', '내리는 비', 'Rain', '#223e54'],
};
const seasons = [
  ['寅卯辰', '봄', 'Spring'],
  ['巳午未', '여름', 'Summer'],
  ['申酉戌', '가을', 'Autumn'],
  ['亥子丑', '겨울', 'Winter'],
];

export function SajuPortrait({ stem, month, element }: { stem: string; month?: string; element: string }) {
  const season = seasons.find(([branches]) => month && branches.includes(month));
  const portrait = portraits[stem];
  if (!portrait || !season) return null;
  const [, ko, en] = season;
  const [image, subject, english, color] = portrait;
  const title =
    stem === '계' ? ko + '에 ' + subject : stem === '갑' ? ko + subject : ko + '의 ' + subject;
  return (
    <div className="SajuPortrait" style={{ '--accent': color } as CSSProperties}>
      <span>Chapter I 나의 사주</span>
      <img src={'/images/library/' + image + '.webp'} alt="" />
      <h2>{title}</h2>
      <em lang="en">{stem === '계' ? en + ' Rain' : english + ' in ' + en}</em>
      <p>
        {stem}
        {element} · {ko}
      </p>
    </div>
  );
}
