import { LunarUtil } from 'lunar-typescript';
const branches = '子丑寅卯辰巳午未申酉戌亥';
const stems = '甲乙丙丁戊己庚辛壬癸';
const trios = ['申子辰', '寅午戌', '亥卯未', '巳酉丑'];
const twelve = '겁살 재살 천살 지살 도화살 월살 망신살 장성살 반안살 역마살 육해살 화개살'.split(' ');
const natures =
  '해중금 노중화 대림목 노방토 검봉금 산두화 간하수 성두토 백랍금 양류목 천중수 옥상토 벽력화 송백목 장류수 사중금 산하화 평지목 벽상토 금박금 복등화 천하수 대역토 차천금 상자목 대계수 사중토 천상화 석류목 대해수'.split(
    ' ',
  );
const scenes =
  '바닷속의_금 화로의_불 깊은_숲 길가의_흙 칼끝의_쇠 산마루의_불 골짜기의_물 성벽의_흙 흰_밀랍_같은_금 버드나무 샘물 지붕의_흙 번개 소나무와_잣나무 끝없이_흐르는_물 모래_속_금 산_아래의_불 들판의_나무 벽의_흙 얇은_금박 등불 하늘의_강 큰길의_흙 비녀의_금 뽕나무 큰_시냇물 모래땅 햇빛 석류나무 넓은_바다'.split(
    ' ',
  );
export function nature(gan) {
  const i = Math.floor(LunarUtil.JIA_ZI.indexOf(gan) / 2);
  return { name: natures[i], hanja: LunarUtil.NAYIN[gan], scene: scenes[i].replaceAll('_', ' ') };
}
export function symbols(pillars, period) {
  const [year, month, day] = pillars.map((p) => p.hanja);
  const d = stems.indexOf(day[0]),
    m = branches.indexOf(month[1]);
  const hits = [];
  const add = (name, basis) => hits.push({ name, basis });
  const targets = period ? [{ label: '운', hanja: period }] : pillars;
  const empty = LunarUtil.XUN_KONG[Math.floor(LunarUtil.JIA_ZI.indexOf(day) / 10)];
  for (const { label, hanja: pair } of targets) {
    const [a, b] = pair;
    const where = ' → ' + label + ' ' + pair;
    for (const [base, source] of [
      [year, '년주'],
      [day, '일주'],
    ]) {
      if (source === label) continue;
      const group = trios.find((t) => t.includes(base[1]));
      const pos = (branches.indexOf(b) - branches.indexOf(group[0]) + 15) % 12;
      add(twelve[pos], source + ' ' + base[1] + ' (' + group + ' 묶음)' + where);
    }
    for (const [name, list] of Object.entries({
      천을귀인: '丑未 子申 亥酉 亥酉 丑未 子申 丑未 寅午 卯巳 卯巳'.split(' '),
      태극귀인: '子午 子午 卯酉 卯酉 辰戌丑未 辰戌丑未 寅亥 寅亥 巳申 巳申'.split(' '),
      문창귀인: '巳午申酉申酉亥子寅卯',
      문곡귀인: '亥子寅卯寅卯巳午申酉',
      학당귀인: '亥午寅酉寅酉巳子申卯',
      홍염살: '午申寅未辰辰戌酉子申',
    }))
      if (list[d].includes(b)) add(name, '일간 ' + day[0] + '의 대상 ' + list[d] + where);
    const virtue = '巳庚丁申壬辛亥甲癸寅丙乙'[m];
    if (pair.includes(virtue)) add('천덕귀인', '월지 ' + month[1] + '의 대상 ' + virtue + where);
    if (a === '壬丙甲庚'[trios.findIndex((t) => t.includes(month[1]))])
      add('월덕귀인', '월지 ' + month[1] + '의 대상 ' + a + where);
    if (empty.includes(b)) add('공망', '일주 ' + day + '의 빈 자리 ' + empty + where);
    if ('甲辰 乙未 丙戌 丁丑 戊辰 壬戌 癸丑'.split(' ').includes(pair))
      add('백호대살', '일곱 간지 중 하나' + where);
    if (label === '일주' && ['庚辰', '庚戌', '壬辰', '壬戌'].includes(pair))
      add('괴강살', '네 가지 일주 중 하나' + where);
    if ('甲辛'.includes(a) || '卯午申'.includes(b)) add('현침살', '甲·辛·卯·午·申 중 해당 글자' + where);
    for (const [name, pairs] of Object.entries({
      원진살: '子未 丑午 寅酉 卯申 辰亥 巳戌',
      귀문관살: '子酉 丑午 寅未 卯申 辰亥 巳戌',
      천라지망: '戌亥 辰巳',
    })) {
      for (const p of pillars) {
        if (!period && pillars.indexOf(p) >= pillars.indexOf(targets.find((x) => x.label === label)))
          continue;
        const x = p.hanja[1];
        if (pairs.split(' ').some((s) => s === x + b || s === b + x)) add(name, p.label + ' ' + x + where);
      }
    }
  }
  return hits;
}
export function periodSymbols(pillars, gan) {
  return {
    energy: '목목화화토토금금수수'[stems.indexOf(gan[0])],
    symbols: [...new Set(symbols(pillars, gan).map((s) => s.name))],
  };
}
