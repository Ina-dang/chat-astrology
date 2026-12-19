import { balance } from './_balance.js';
import { symbols, nature, periodSymbols } from './_symbols.js';
import { fortuneDatas } from './_datas.js';
import { readCard, readSpread } from './_tarot.js';
import { positions as positionsBySpread, combinedReading } from './_additionalSpreads.js';
import { createRequire } from 'node:module';
import { LunarUtil, Solar } from 'lunar-typescript';
import { mod, parseBirth, solarAt, solarClock, compareTimes } from './_birth.js';

const tarotCards = createRequire(import.meta.url)('../src/data/tarot-cards.json');

const stems = {
  甲: ['갑', '목', '양'],
  乙: ['을', '목', '음'],
  丙: ['병', '화', '양'],
  丁: ['정', '화', '음'],
  戊: ['무', '토', '양'],
  己: ['기', '토', '음'],
  庚: ['경', '금', '양'],
  辛: ['신', '금', '음'],
  壬: ['임', '수', '양'],
  癸: ['계', '수', '음'],
};
const branches = {
  子: ['자', '수'],
  丑: ['축', '토'],
  寅: ['인', '목'],
  卯: ['묘', '목'],
  辰: ['진', '토'],
  巳: ['사', '화'],
  午: ['오', '화'],
  未: ['미', '토'],
  申: ['신', '금'],
  酉: ['유', '금'],
  戌: ['술', '토'],
  亥: ['해', '수'],
};
const tenGods = {
  正财: '정재',
  偏财: '편재',
  正官: '정관',
  七杀: '편관',
  正印: '정인',
  偏印: '편인',
  劫财: '겁재',
  比肩: '비견',
  伤官: '상관',
  食神: '식신',
  日主: '일간',
};
const twelveStages = {
  长生: '장생',
  沐浴: '목욕',
  冠带: '관대',
  临官: '건록',
  帝旺: '제왕',
  衰: '쇠',
  病: '병',
  死: '사',
  墓: '묘',
  绝: '절',
  胎: '태',
  养: '양',
};
const elementNames = { 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };
function translate(value, dictionary) {
  return dictionary[value] || value;
}

function createPillar(key, label, hanja, wuXing, stemTenGod, branchTenGods, twelveStage, hidden) {
  const stem = stems[hanja[0]];
  const branch = branches[hanja[1]];
  return {
    key,
    label,
    name: `${stem[0]}${branch[0]}`,
    hanja,
    stem: { name: stem[0], hanja: hanja[0], element: stem[1], yinYang: stem[2] },
    branch: { name: branch[0], hanja: hanja[1], element: branch[1] },
    tenGodStem: translate(stemTenGod, tenGods),
    tenGodBranches: branchTenGods.map((value) => translate(value, tenGods)),
    hiddenElements: hidden.map((symbol) => stems[symbol][1]),
    hiddenStems: hidden.map((symbol) => `${stems[symbol][0]}(${symbol})`),
    twelveStage: translate(twelveStage, twelveStages),
    elements: [...wuXing].map((value) => translate(value, elementNames)),
  };
}

const themes = {
  비견: ['스스로 정한 기준을 지키는 힘', '다른 사람의 의견과 달라도 지키고 싶은 기준은 무엇인가요?'],
  겁재: ['동료와 경쟁하며 자원을 나누는 일', '함께 일할 때 기여와 몫을 어떻게 정하고 있나요?'],
  식신: ['익힌 기술을 꾸준히 표현하는 일', '반복할수록 편안해지는 작업은 무엇인가요?'],
  상관: ['익숙한 방식에 질문을 던지는 힘', '불편했던 규칙을 바꾼다면 어떤 대안을 제시하겠어요?'],
  편재: ['여러 기회를 연결하고 자원을 움직이는 일', '새 제안에 쓸 시간은 어디에서 마련할 수 있을까요?'],
  정재: ['시간과 자원을 계획에 맞게 관리하는 일', '매일 들이는 시간에 비해 실제로 남는 성과는 무엇인가요?'],
  편관: ['압박 속에서 우선순위를 정하는 힘', '급한 요구 중 직접 책임져야 할 몫은 어디까지인가요?'],
  정관: ['합의한 기준에 따라 책임을 맡는 일', '지금 맡은 역할에서 서로 기대하는 바가 같은가요?'],
  편인: ['낯선 단서를 자기 방식으로 해석하는 힘', '새로운 가설을 작게 시험해 볼 방법은 무엇인가요?'],
  정인: ['배움과 도움을 받아 기반을 다지는 일', '최근에 받은 조언을 어디에 적용해 볼 수 있을까요?'],
};

function readMonth(pillars) {
  const [, month, day] = pillars;
  const main = month.tenGodBranches[0];
  const [theme, question] = themes[main];
  const visible = month.tenGodStem;
  const season = {
    寅: '봄',
    卯: '봄',
    辰: '봄',
    巳: '여름',
    午: '여름',
    未: '여름',
    申: '가을',
    酉: '가을',
    戌: '가을',
    亥: '겨울',
    子: '겨울',
    丑: '겨울',
  };
  const basis = `태어난 달의 아래 글자(월지)는 ${month.branch.name}(${month.branch.hanja})입니다. 절기상 ${season[month.branch.hanja]}에 속하며, 그 안의 중심 기운(본기)은 ${month.hiddenStems[0]}입니다. 일간 ${day.stem.name}(${day.stem.hanja}) 기준으로 본기의 십성은 ${main}, 위 글자(월간) ${month.stem.name}(${month.stem.hanja})의 십성은 ${visible}입니다.`;
  const reading =
    main === visible
      ? `월지의 본기와 월간의 십성이 모두 ${main}입니다. 두 곳에서 겹치는 주제는 ‘${theme}’입니다.`
      : `본기에서 읽는 주제는 ‘${theme}’입니다. 월간에서는 ‘${themes[visible][0]}’에 주목해 보세요.`;
  return { basis, reading, question };
}

const stemsOrder = '甲乙丙丁戊己庚辛壬癸';
const branchOrder = '子丑寅卯辰巳午未申酉戌亥';
const ganji = (n) => stemsOrder[mod(n, 10)] + branchOrder[mod(n, 12)];
function pillar(key, label, hanja, day) {
  const [gan, zhi] = hanja;
  const hidden = LunarUtil.ZHI_HIDE_GAN[zhi];
  const god = (s) => LunarUtil.SHI_SHEN[day + s];
  const stage = mod(
    LunarUtil.CHANG_SHENG_OFFSET[day] + (stemsOrder.indexOf(day) % 2 ? -1 : 1) * branchOrder.indexOf(zhi),
    12,
  );
  return createPillar(
    key,
    label,
    hanja,
    LunarUtil.WU_XING_GAN[gan] + LunarUtil.WU_XING_ZHI[zhi],
    key === 'day' ? '日主' : god(gan),
    hidden.map(god),
    LunarUtil.CHANG_SHENG[stage],
    hidden,
  );
}

// The engine's solar terms are on a fixed UTC+8 clock. Never use this clock for the local day/hour.
function seasonal(ms) {
  return solarAt(new Date(ms + 8 * 3600000))
    .getLunar()
    .getEightChar();
}
function localPillars(clock, dayStart) {
  const local = Solar.fromYmdHms(clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second);
  const day = local.getLunar().getEightChar();
  day.setSect(dayStart === 23 ? 1 : 2);
  const hour = mod(Math.floor((clock.hour + 1) / 2), 12);
  return [day.getDay(), stemsOrder[(day.getDayGanIndex() * 2 + hour) % 10] + branchOrder[hour]];
}
const pairs = {
  천간합: '甲己 乙庚 丙辛 丁壬 戊癸',
  육합: '子丑 寅亥 卯戌 辰酉 巳申 午未',
  충: '子午 丑未 寅申 卯酉 辰戌 巳亥',
  형: '子卯 寅巳 巳申 申寅 丑戌 戌未 未丑 辰辰 午午 酉酉 亥亥',
  파: '子酉 丑辰 寅亥 卯午 巳申 未戌',
  해: '子未 丑午 寅巳 卯辰 申亥 酉戌',
  원진: '子未 丑午 寅酉 卯申 辰亥 巳戌',
  귀문후보: '子酉 丑午 寅未 卯申 辰亥 巳戌',
};
function links(a, b) {
  return Object.entries(pairs).flatMap(([label, list]) => {
    const i = label === '천간합' ? 0 : 1;
    const x = a[i],
      y = b[i];
    return list.split(' ').some((pair) => pair === x + y || pair === y + x) ? [x + y + ' ' + label] : [];
  });
}
const trios = ['申子辰', '寅午戌', '亥卯未', '巳酉丑'];
function structure(pillars, days) {
  const day = pillars[2].stem,
    month = pillars[1];
  const relations = [],
    roots = [],
    visible = [],
    markers = [];
  const branchesHere = pillars.map((p) => p.branch.hanja);
  for (const [i, p] of pillars.entries()) {
    for (const q of pillars.slice(i + 1)) {
      for (const item of links(p.hanja, q.hanja)) relations.push(p.label + '·' + q.label + ' ' + item);
    }
    if (p.hiddenElements.includes(day.element)) roots.push(p.label);
    for (const h of p.hiddenStems)
      for (const q of pillars)
        if (q.key !== 'day' && q.stem.hanja === h[2])
          visible.push(p.label + ' 지장간 ' + h + ' → ' + q.label + ' 천간 ' + q.stem.hanja);
  }
  for (const t of trios) if ([...t].every((c) => branchesHere.includes(c))) relations.push(t + ' 삼합');
  for (const i of [0, 2]) {
    const group = trios.findIndex((t) => t.includes(branchesHere[i]));
    for (const [key, targets] of [
      ['도화', '酉卯子午'],
      ['역마', '寅申巳亥'],
      ['화개', '辰戌未丑'],
    ]) {
      if (branchesHere.some((b, k) => k !== i && b === targets[group]))
        markers.push(key + ' ' + targets[group] + '(' + pillars[i].label + ' 기준)');
    }
  }
  const hong = '午申寅未辰辰戌酉子申'[stemsOrder.indexOf(day.hanja)];
  if (branchesHere.includes(hong)) markers.push('홍염 ' + hong + '(일간 기준, 이설 있음)');
  return {
    relations,
    roots,
    visible,
    markers,
    symbols: symbols(pillars),
    nature: nature(pillars[2].hanja),
    ...balance(pillars, relations, days),
  };
}
function fortunes(info, eight, pillars) {
  const { year, gender, timeUnknown, local } = info;
  const yun = gender !== 'unknown' && !timeUnknown ? eight.getYun(gender === 'male' ? 1 : 0, 2) : null;
  const first = yun
    ? local.add({
        years: yun.getStartYear(),
        months: yun.getStartMonth(),
        days: yun.getStartDay(),
        hours: yun.getStartHour(),
      })
    : null;
  const cycles = yun
    ? yun
        .getDaYun(16)
        .slice(1)
        .map((d, i) => {
          const from = first.add({ years: 10 * i });
          const gan = d.getGanZhi();
          return {
            ...periodSymbols(pillars, gan),
            from: from.toPlainDate().toString(),
            gan,
            god: tenGods[LunarUtil.SHI_SHEN[pillars[2].hanja[0] + gan[0]]],
          };
        })
    : [];
  const describe = (gan, label, cycle) => ({
    label,
    gan,
    god: tenGods[LunarUtil.SHI_SHEN[pillars[2].hanja[0] + gan[0]]],
    links: pillars.flatMap((p) =>
      links(gan, p.hanja)
        .filter((item) => !item.includes('귀문'))
        .map((item) => p.label + ' ' + item),
    ),
    cycle: cycle
      ? cycle.gan +
        ' 대운 ' +
        links(gan, cycle.gan)
          .filter((item) => !item.includes('귀문'))
          .join(' · ')
      : null,
  });
  const annualPeriod = (y) => {
    const cycle = cycles.filter((c) => c.from <= y + '-07-01').at(-1);
    return describe(ganji(y - 4), String(y), cycle);
  };
  const birthYear = Number(info.date.slice(0, 4));
  const lifetime = Array.from({ length: 101 }, (_, age) => annualPeriod(birthYear + age));
  const years = Array.from(
    { length: info.timeline ? 10 : 5 },
    (_, i) => lifetime[year + i - birthYear] ?? annualPeriod(year + i),
  );
  for (const row of years) {
    const mainStem = LunarUtil.ZHI_HIDE_GAN[row.gan[1]][0];
    row.branchGod = tenGods[LunarUtil.SHI_SHEN[pillars[2].hanja[0] + mainStem]];
    row.age = Number(row.label) - birthYear;
    Object.assign(row, periodSymbols(pillars, row.gan));
  }
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = ((i + 1) % 12) + 1;
    return describe(
      Solar.fromYmd(year + (m === 1 ? 1 : 0), m, 15)
        .getLunar()
        .getEightChar()
        .getMonth(),
      (m === 1 ? year + 1 : year) + '년 ' + m + '월 절입',
    );
  });
  const calendar = info.timeline
    ? years.map(({ label }) => {
        const table = Solar.fromYmd(Number(label), 7, 1).getLunar().getJieQiTable();
        const boundaries = '立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪 XIAO_HAN LI_CHUN'
          .split(' ')
          .map((key) => Date.parse(table[key].toYmdHms().replace(' ', 'T') + '+08:00'));
        return boundaries.slice(0, 12).map((at, i) => {
          const gan = seasonal(at + 60000).getMonth();
          return {
            ...describe(gan, '입춘 경칩 청명 입하 망종 소서 입추 백로 한로 입동 대설 소한'.split(' ')[i]),
            at,
            until: boundaries[i + 1],
          };
        });
      })
    : undefined;
  return {
    direction: yun ? (yun.isForward() ? '순행' : '역행') : null,
    cycles,
    lifetime,
    years,
    months,
    calendar,
  };
}
function comparePillars(info) {
  const cache = new Map(),
    dates = [];
  let nextTerm = -Infinity,
    season;
  const result = compareTimes(info, (local, civil, offset) => {
    const ms = local.epochMilliseconds;
    if (ms >= nextTerm) {
      season = seasonal(ms);
      nextTerm = Date.parse(
        season.getLunar().getNextJie().getSolar().toYmdHms().replace(' ', 'T') + '+08:00',
      );
    }
    const clock = info.calendar.solarTime ? solarClock(new Date(ms), civil, info.place) : civil;
    const key = clock.toPlainDate().toString() + clock.hour;
    if (!cache.has(key)) cache.set(key, localPillars(clock, info.dayStart));
    const [day, time] = cache.get(key);
    const row = { 년주: season.getYear(), 월주: season.getMonth(), 일주: day, 시주: time };
    if (
      info.gender !== 'unknown' &&
      (offset === -info.range.before || offset === info.range.after || ms + 60000 >= nextTerm)
    ) {
      const yun = seasonal(ms).getYun(info.gender === 'male' ? 1 : 0, 2);
      dates.push(
        local
          .add({
            years: yun.getStartYear(),
            months: yun.getStartMonth(),
            days: yun.getStartDay(),
            hours: yun.getStartHour(),
          })
          .toPlainDate()
          .toString(),
      );
    }
    return row;
  });
  return result && { ...result, dates: [...new Set(dates)] };
}
function calculateSaju(body) {
  const info = parseBirth(body);
  const { instant, clock, civil, calendar, local, dayStart, timeUnknown, corrected } = info;
  const eight = seasonal(+instant);
  const [day, time] = localPillars(clock, dayStart);
  const pillars = [
    pillar('year', '년주', eight.getYear(), day[0]),
    pillar('month', '월주', eight.getMonth(), day[0]),
    pillar('day', '일주', day, day[0]),
  ];
  if (!timeUnknown) pillars.push(pillar('time', '시주', time, day[0]));
  const warnings = [];
  const start = seasonal(local.startOfDay().epochMilliseconds);
  const end = seasonal(local.startOfDay().add({ days: 1 }).epochMilliseconds - 1000);
  const boundary = start.getMonth() !== end.getMonth();
  let termMinute = false;
  if (boundary) {
    const term = start.getLunar().getNextJie().getSolar();
    const at = Date.parse(term.toYmdHms().replace(' ', 'T') + '+08:00');
    termMinute = Math.floor(at / 60000) === Math.floor(+instant / 60000);
    const localTerm = new Intl.DateTimeFormat('ko-KR', {
      timeZone: info.zone,
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
    }).format(at);
    warnings.push(
      '절입일 ' +
        localTerm +
        ' 전후 ' +
        start.getYear() +
        '·' +
        start.getMonth() +
        ' → ' +
        end.getYear() +
        '·' +
        end.getMonth() +
        (termMinute
          ? ' · 절입과 같은 분입니다. 초 단위 기록이 없어 아래 표는 후보입니다.'
          : timeUnknown
            ? ' · 정오 기준 예시입니다. 출생 시각이 필요합니다.'
            : ' · 경계 부근은 분 단위 오차에 유의하세요.'),
    );
  }
  if (!timeUnknown && clock.hour === 23)
    warnings.push(
      '23시 교체 시 ' +
        localPillars(clock, 23).join('·') +
        ' / 자정 교체 시 ' +
        localPillars(clock, 0).join('·') +
        ' (일주·시주)',
    );
  if (corrected && !timeUnknown) {
    const original = localPillars(civil, dayStart).join('·'),
      adjusted = localPillars(corrected, dayStart).join('·');
    if (original !== adjusted)
      warnings.push('일주·시주 비교 · 민간시 ' + original + ' / 진태양시 ' + adjusted);
  }
  const elements = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  pillars.flatMap((p) => p.elements).forEach((el) => elements[el]++);
  const [name, element, yinYang] = stems[day[0]];
  const comparison = comparePillars(info);
  const uncertain =
    !!comparison?.changes.length ||
    (boundary && timeUnknown) ||
    termMinute ||
    (timeUnknown && dayStart === 23);
  if (comparison?.changes.length)
    warnings.push('입력 범위 안에서 명식이 바뀌어요. 아래는 입력 시각 기준의 한 가지 예시예요.');
  if (timeUnknown && dayStart === 23)
    warnings.push('23시 교체 기준에서는 출생 시간이 없으면 일주를 확정할 수 없습니다. 정오 기준 예시입니다.');
  return {
    calendar,
    dayMaster: { name, hanja: day[0], element, yinYang },
    elements,
    pillars,
    warnings,
    uncertain,
    comparison,
    monthReading: readMonth(pillars),
    structure: structure(
      pillars,
      Math.floor(
        (+instant -
          Date.parse(eight.getLunar().getPrevJie().getSolar().toYmdHms().replace(' ', 'T') + '+08:00')) /
          86400000,
      ),
    ),
    fortune: fortunes(info, eight, pillars),
    engine: {
      name: 'lunar-typescript',
      version: '1.8.6',
      basis:
        '한국 음양력 변환 · 절입 순간 기준 연월주 · ' +
        info.zone +
        ' UTC' +
        calendar.offset +
        (calendar.solarTime ? ' · 진태양시' : ' · 민간시') +
        ' · ' +
        dayStart +
        '시 일주 교체',
    },
  };
}

async function handleSajuRequest(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ code: 'ERROR', message: 'POST 요청만 가능합니다.' });
  }
  const body = req.body;

  try {
    res.setHeader?.('Cache-Control', 'no-store');
    return res.json({ code: 'OK', message: '사주 명식을 계산했습니다.', data: calculateSaju(body) });
  } catch (error) {
    if (error.message === 'AMBIGUOUS_TIME')
      return res
        .status(400)
        .json({ code: 'ERROR', message: '출생지 시간대 또는 서머타임 전환으로 시각을 확정할 수 없습니다.' });
    return res.status(400).json({ code: 'ERROR', message: '지원하지 않거나 올바르지 않은 출생 정보입니다.' });
  }
}

async function handleTarotRequest(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ code: 'ERROR', message: 'POST 요청만 가능합니다.' });
  }

  const body = req.body;
  const positions = positionsBySpread[body?.spread];
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length !== 2 ||
    typeof body.spread !== 'string' ||
    !Array.isArray(positions) ||
    !Array.isArray(body.cards) ||
    body.cards.length !== positions.length ||
    !body.cards.every(
      (card) =>
        card &&
        typeof card === 'object' &&
        typeof card.id === 'string' &&
        Object.hasOwn(tarotCards, card.id) &&
        (card.orientation === 'upright' || card.orientation === 'reversed'),
    ) ||
    new Set(body.cards.map((card) => card.id)).size !== positions.length
  ) {
    return res
      .status(400)
      .json({ code: 'ERROR', message: '리딩 방식에 맞는 서로 다른 카드를 선택해 주세요.' });
  }

  const data = body.cards.map(({ id, orientation }, index) => {
    const card = tarotCards[id];
    const position = positions[index];
    const keywords = card[orientation];
    return {
      id,
      orientation,
      position,
      name: card.name,
      nameEn: card.nameEn,
      keywords,
      ...readCard(id, orientation, position),
    };
  });

  return res.json({
    code: 'OK',
    message: '타로카드 분석에 성공하였습니다',
    data: {
      spread: body.spread,
      cards: data,
      summary: body.spread === 'three' ? readSpread(data) : combinedReading(body.spread, data),
      source: {
        deck: 'Rider-Waite-Smith 78 cards',
        keywords: 'Fortune Platform (MIT)',
        images: 'Pamela Colman Smith · Wikimedia Commons',
      },
    },
  });
}

async function handleFortuneRequest(res) {
  const data = getRandomData(fortuneDatas);
  res.json({
    code: 'OK',
    message: '오늘의 포춘쿠키 조회에 성공하였습니다',
    data,
  });
}

async function handleGetFortuneRequest(id, res) {
  const parsedId = Number(id);
  const data = Number.isInteger(parsedId) ? fortuneDatas.find((item) => item.id === parsedId) : undefined;

  if (!data) {
    return res.status(404).json({
      code: 'NOT_FOUND',
      message: '포춘쿠키 결과를 찾을 수 없습니다.',
    });
  }

  res.json({
    code: 'OK',
    message: '오늘의 포춘쿠키 조회에 성공하였습니다',
    data,
  });
}

function getRandomData(datas) {
  const randomIndex = Math.floor(Math.random() * datas.length);
  return datas[randomIndex];
}
export {
  calculateSaju,
  handleSajuRequest,
  handleFortuneRequest,
  handleGetFortuneRequest,
  handleTarotRequest,
};
