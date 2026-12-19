import { Temporal } from '@js-temporal/polyfill';
import KoreanCalendar from 'korean-lunar-calendar';
import astro from './_astronomy.cjs';
import { Solar } from 'lunar-typescript';

export { astro };
const keys = [
  'calendarType',
  'birth',
  'birthTime',
  'timeUnknown',
  'leapMonth',
  'place',
  'solarTime',
  'dayStart',
  'gender',
  'year',
  'topic',
  'tone',
  'node',
  'window',
  'timeline',
];
const topics = [
  'general',
  'personality',
  'newYear',
  'money',
  'love',
  'career',
  'business',
  'relationships',
  'roast',
  'cycles',
  'study',
  'marriage',
];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => [d.year, pad(d.month), pad(d.day)].join('-');
export const mod = (n, m = 360) => ((n % m) + m) % m;
export const wrap = (a) => mod(a + 180) - 180;
export function solarAt(date) {
  return Solar.fromYmdHms(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
  );
}
export function parseBirth(body, horoscope = false) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => !keys.includes(k))
  )
    throw Error('INVALID_INPUT');
  const {
    calendarType,
    birth,
    birthTime,
    timeUnknown,
    leapMonth = false,
    place,
    solarTime = !horoscope && !!place && !timeUnknown,
    dayStart = 0,
    gender = 'unknown',
    topic = 'general',
    tone = 'direct',
    node = 'true',
  } = body;
  const now = Temporal.Now.zonedDateTimeISO('Asia/Seoul');
  const year = body.year ?? now.year;
  if (
    !['solar', 'lunar'].includes(calendarType) ||
    typeof birth !== 'string' ||
    !/^\d{4}-\d\d-\d\d$/.test(birth) ||
    typeof timeUnknown !== 'boolean' ||
    (body.timeline !== undefined && typeof body.timeline !== 'boolean') ||
    typeof leapMonth !== 'boolean' ||
    typeof solarTime !== 'boolean' ||
    ![0, 23].includes(dayStart) ||
    !['unknown', 'male', 'female'].includes(gender) ||
    !topics.includes(topic) ||
    !['direct', 'roast', 'warm', 'objective'].includes(tone) ||
    !['mean', 'true'].includes(node) ||
    !Number.isInteger(year) ||
    year < now.year - 1 ||
    year > now.year + 5 ||
    (calendarType === 'solar' && leapMonth) ||
    (!timeUnknown && (typeof birthTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(birthTime))) ||
    (horoscope && (!place || timeUnknown)) ||
    (solarTime && (timeUnknown || !place))
  )
    throw Error('INVALID_INPUT');
  if (
    place !== undefined &&
    (!place ||
      !Number.isFinite(place.lat) ||
      Math.abs(place.lat) > 90 ||
      !Number.isFinite(place.lon) ||
      Math.abs(place.lon) > 180 ||
      typeof place.zone !== 'string' ||
      place.zone.length > 64 ||
      !/^(UTC|[A-Za-z_]+\/[A-Za-z_+0-9/-]+)$/.test(place.zone))
  )
    throw Error('INVALID_PLACE');
  const zone = place?.zone ?? 'Asia/Seoul';
  const [y, m, d] = birth.split('-').map(Number);
  const cal = new KoreanCalendar();
  if (
    y < 1900 ||
    !(calendarType === 'solar' ? cal.setSolarDate(y, m, d) : cal.setLunarDate(y, m, d, leapMonth))
  )
    throw Error('INVALID_DATE');
  const lunar = cal.getLunarCalendar();
  if (calendarType === 'lunar' && (lunar.intercalation !== leapMonth || ymd(lunar) !== birth))
    throw Error('INVALID_LEAP');
  const date = ymd(cal.getSolarCalendar());
  if (horoscope && year < Number(date.slice(0, 4))) throw Error('BEFORE_BIRTH');
  const civil = Temporal.PlainDateTime.from(date + 'T' + (timeUnknown ? '12:00' : birthTime));
  // Reject both missing and repeated wall-clock times at offset transitions.
  let local;
  try {
    local = civil.toZonedDateTime(zone, { disambiguation: 'reject' });
  } catch {
    throw Error('AMBIGUOUS_TIME');
  }
  if (date > now.withTimeZone(zone).toPlainDate().toString()) throw Error('FUTURE_BIRTH');
  const range = body.window;
  if (
    range !== undefined &&
    (timeUnknown ||
      !range ||
      Object.keys(range).length !== 2 ||
      ![range.before, range.after].every((n) => Number.isInteger(n) && n >= 0) ||
      range.before + range.after < 1 ||
      range.before + range.after > 1439)
  )
    throw Error('INVALID_INPUT');
  const instant = new Date(local.epochMilliseconds);
  // Apparent solar time from the local solar hour angle, unwrapped around the civil day.
  let corrected = null;
  if (place && !timeUnknown) {
    corrected = solarClock(instant, civil, place);
  }
  const clock = solarTime ? corrected : civil;
  return {
    instant,
    range,
    timeline: body.timeline,
    local,
    civil,
    clock,
    corrected,
    date,
    zone,
    year,
    gender,
    dayStart,
    topic,
    tone,
    node,
    place,
    timeUnknown,
    calendar: {
      requestedType: calendarType,
      inputDate: birth,
      birthTime: timeUnknown ? null : birthTime,
      solarDate: date,
      lunarDate: ymd(lunar),
      lunarLeapMonth: lunar.intercalation,
      zone,
      offset: local.offset,
      apparent: corrected?.toString({ smallestUnit: 'minute' }).replace('T', ' ') ?? null,
      solarTime,
      dayStart,
      dayCheck: cal.getChineseGapja().day.slice(0, 2),
    },
  };
}

export function solarClock(instant, civil, place) {
  const time = astro.MakeTime(instant);
  const sun = astro.EquatorFromVector(
    astro.RotateVector(astro.Rotation_EQJ_EQD(time), astro.GeoVector('Sun', time, true)),
  );
  const apparent = mod(180 + 15 * (astro.SiderealTime(time) - sun.ra) + place.lon);
  return civil.add({ minutes: Math.round(4 * wrap(apparent - 15 * civil.hour - civil.minute / 4)) });
}

// Scan wall-clock minutes, rejecting skipped and duplicated times even inside a range.
export function compareTimes(info, sample) {
  if (!info.range) return;
  const { before, after } = info.range;
  let previous, start, end;
  const changes = [],
    changed = new Set();
  for (let offset = -before; offset <= after; offset++) {
    const civil = info.civil.add({ minutes: offset });
    let local;
    try {
      local = civil.toZonedDateTime(info.zone, { disambiguation: 'reject' });
    } catch {
      throw Error('AMBIGUOUS_TIME');
    }
    const at = civil.toString({ smallestUnit: 'minute' }).replace('T', ' ');
    start ??= at;
    end = at;
    const next = sample(local, civil, offset);
    if (previous)
      for (const key of Object.keys(next)) {
        if (previous[key] === next[key]) continue;
        changed.add(key);
        changes.push({ at, key, from: previous[key], to: next[key] });
      }
    previous = next;
  }
  return { start, end, changes, stable: Object.keys(previous).filter((k) => !changed.has(k)) };
}
