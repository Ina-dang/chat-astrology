import { createRequire } from 'node:module';
import { astro as A, mod, wrap, parseBirth, compareTimes } from './_birth.js';
import { transitReading } from './_transitReadings.js';
const vectors = createRequire(import.meta.url)('./_chiron.json');
const rad = Math.PI / 180;
const sin = (x) => Math.sin(x * rad),
  cos = (x) => Math.cos(x * rad),
  tan = (x) => Math.tan(x * rad);
const angle = (y, x) => mod(Math.atan2(y, x) / rad);
const planets = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
];
const markers = ['North Node', 'Lilith', 'Chiron'];
const means = [
  0.985647, 13.1764, 1.3833, 1.2, 0.524, 0.0831, 0.0335, 0.0117, 0.006, 0.004, 0.05295, 0.1114, 0.0194,
];
const aspects = [
  [0, 'Conjunction', 8],
  [60, 'Sextile', 5],
  [90, 'Square', 8],
  [120, 'Trine', 8],
  [180, 'Opposition', 8],
];
const longitude = (body, t) => A.Ecliptic(A.GeoVector(body, t, true)).elon;
const onEquator = (ra, e) => angle(sin(ra), cos(ra) * cos(e));

// Trisect each semi-arc in right ascension, iterating for the cusp's own declination.
export function houses(t, lat, lon) {
  const e = A.e_tilt(t).tobl,
    ra = mod(A.SiderealTime(t) * 15 + lon);
  const MC = onEquator(ra, e);
  const ASC = angle(cos(ra), -sin(ra) * cos(e) - tan(lat) * sin(e));
  let Vertex = angle(sin(lat) * cos(ra), cos(lat) * sin(e) - sin(lat) * sin(ra) * cos(e));
  if (-sin(ra) * cos(Vertex) + cos(ra) * sin(Vertex) * cos(e) > 0) Vertex = mod(Vertex + 180);
  if (Math.abs(lat) >= 90 - e) throw Error('POLAR');
  const cusps = Array(12);
  cusps[0] = ASC;
  cusps[9] = MC;
  for (const [i, base, fraction] of [
    [10, 0, 1 / 3],
    [11, 0, 2 / 3],
    [1, 180, -2 / 3],
    [2, 180, -1 / 3],
  ]) {
    let x = onEquator(ra + base + 90 * fraction, e);
    for (let n = 0; n < 100; n++) {
      const dec = Math.asin(sin(e) * sin(x));
      const semi = Math.acos(-tan(lat) * Math.tan(dec)) / rad;
      const next = onEquator(ra + base + fraction * (base ? 180 - semi : semi), e);
      if (Math.abs(wrap(next - x)) < 1e-8) {
        cusps[i] = next;
        break;
      }
      x = next;
    }
    if (!Number.isFinite(cusps[i])) throw Error('POLAR');
  }
  for (const i of [9, 10, 11, 0, 1, 2]) cusps[(i + 6) % 12] = mod(cusps[i] + 180);
  return { cusps, ASC, MC, Vertex };
}
function houseOf(x, cusps) {
  return 1 + cusps.findIndex((start, i) => mod(x - start) < mod(cusps[(i + 1) % 12] - start));
}

// Six-point interpolation of JPL Horizons vectors, with one light-time iteration.
function chiron(t) {
  const earth = A.HelioVector('Earth', t);
  let v;
  for (const delay of [false, true]) {
    const u = (t.tt + 2451545 - 2414989.5 - (delay ? v.Length() / 173.14463 : 0)) / 30;
    const start = Math.max(0, Math.min(vectors.length - 6, Math.floor(u) - 2));
    if (u < 0 || u > vectors.length - 1) throw Error('EPHEMERIS_RANGE');
    const xyz = [-earth.x, -earth.y, -earth.z];
    for (let i = start; i < start + 6; i++) {
      let w = 1;
      for (let j = start; j < start + 6; j++) if (i !== j) w *= (u - j) / (i - j);
      for (let k = 0; k < 3; k++) xyz[k] += w * vectors[i][k];
    }
    v = new A.Vector(...xyz, t);
  }
  return A.Ecliptic(v).elon;
}
function nodeAt(t, kind) {
  if (kind === 'true') {
    const s = A.GeoMoonState(t);
    const rot = A.Rotation_EQJ_ECT(t);
    const p = A.RotateVector(rot, new A.Vector(s.x, s.y, s.z, t));
    const v = A.RotateVector(rot, new A.Vector(s.vx, s.vy, s.vz, t));
    return angle(p.y * v.z - p.z * v.y, p.x * v.z - p.z * v.x);
  }
  const T = t.tt / 36525;
  return mod(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + T ** 3 / 467441 + A.e_tilt(t).dpsi / 3600);
}
function lilith(t) {
  // Mean lunar apogee projected from the inclined orbital plane.
  const T = t.tt / 36525,
    n = nodeAt(t, 'mean');
  const a = 83.3532465 + 4069.0137287 * T - 0.01032 * T * T - T ** 3 / 80053 + 180 + A.e_tilt(t).dpsi / 3600;
  return mod(n + angle(sin(a - n) * cos(5.1454), cos(a - n)));
}
function positions(t, place, node) {
  const { cusps, ASC, MC, Vertex } = houses(t, place.lat, place.lon);
  const p = Object.fromEntries(planets.map((name) => [name, longitude(name, t)]));
  const day = houseOf(p.Sun, cusps) >= 7;
  return {
    cusps,
    day,
    values: {
      ...p,
      'North Node': nodeAt(t, node),
      Lilith: lilith(t),
      Chiron: chiron(t),
      Fortune: mod(ASC + (day ? 1 : -1) * (p.Moon - p.Sun)),
      Vertex,
      ASC,
      DSC: mod(ASC + 180),
      MC,
      IC: mod(MC + 180),
    },
  };
}
function relations(points) {
  const rows = [];
  for (const [i, a] of points.entries()) {
    for (const [j, b] of points.entries()) {
      if (i === j || (i < 10 ? j <= i || j >= 10 : j >= i)) continue;
      if (i >= 15 && j >= 15) continue;
      const delta = wrap(b.lon - a.lon);
      for (const [exact, name, orb] of aspects) {
        const diff = Math.abs(delta) - exact;
        const limit = i >= 10 && j >= 2 ? 5 : orb + ((i < 2 || j < 2) && exact !== 60 ? 2 : 0);
        if (Math.abs(diff) > limit) continue;
        const rate = b.speed - a.speed;
        rows.push({
          a: a.name,
          b: b.name,
          name,
          orb: Math.abs(diff),
          phase:
            Math.abs(diff) < 1 / 3600
              ? 'Exact'
              : Math.abs(rate) < 1e-7
                ? 'Stationary'
                : diff * Math.sign(delta) * rate < 0
                  ? 'Applying'
                  : 'Separating',
        });
      }
    }
  }
  return rows;
}
const themes = {
  Jupiter: '확장',
  Saturn: '책임과 재정비',
  Uranus: '독립과 실험',
  Neptune: '이상과 경계',
  Pluto: '권한과 집착',
  'North Node': '방향 전환',
};
const targets = ['Sun', 'Moon', 'ASC', 'MC', 'North Node', 'Saturn'];
function transits(values, kind, start, zone, birth, extended = false) {
  const hits = [];
  const first = Math.max(+birth + 60000, Date.UTC(start, 0, 1) - 86400000),
    end = Date.UTC(start + 1, 0, 1) + 86400000;
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  for (const moving of Object.keys(themes)) {
    const at = (ms) => {
      const t = A.MakeTime(new Date(ms));
      return moving === 'North Node' ? nodeAt(t, kind) : longitude(moving, t);
    };
    let left = first,
      a = at(left);
    while (left < end) {
      const right = Math.min(end, left + 7 * 86400000),
        b = at(right);
      for (const target of targets) {
        if (target === 'Saturn' && moving !== 'Saturn') continue;
        for (const deg of [0, 90, 180, 270]) {
          if (target === 'Saturn' && deg !== 0) continue;
          const x = values[target] + deg,
            d = wrap(a - x),
            f = wrap(b - x);
          if (d * f > 0 || Math.abs(f - d) > 180) continue;
          let l = left,
            r = right;
          for (let i = 0; i < 14; i++) {
            const mid = (l + r) / 2;
            if (wrap(at(mid) - x) * d <= 0) r = mid;
            else l = mid;
          }
          const date = format.format(new Date((l + r) / 2));
          if (Number(date.slice(0, 4)) !== start) continue;
          const aspect = deg === 0 ? 'Conjunction' : deg === 180 ? 'Opposition' : 'Square';
          const returning = moving === target && deg === 0;
          const score =
            (returning ? 9 : 0) +
            (deg === 0 ? 3 : deg === 180 ? 2 : 1) +
            (moving === 'Jupiter' ? 0 : moving === 'North Node' ? 1 : 3);
          hits.push({
            at: Math.round((l + r) / 2),
            date,
            moving,
            target,
            aspect,
            score,
            theme: returning
              ? moving === 'Saturn'
                ? '토성 회귀 · 책임의 재정비'
                : '북교점 회귀 · 방향 재점검'
              : themes[moving],
            reading: transitReading(moving, target, aspect),
          });
        }
      }
      left = right;
      a = b;
    }
  }
  if (extended) return hits.sort((a, b) => a.at - b.at);
  // Group repeated passes within this local calendar year.
  const groups = new Map();
  for (const hit of hits) {
    const key = [hit.moving, hit.target, hit.aspect].join(':');
    const previous = groups.get(key);
    if (previous) {
      if (hit.date !== previous.date && !previous.repeats.includes(hit.date)) previous.repeats.push(hit.date);
    } else groups.set(key, { ...hit, repeats: [] });
  }
  return [...groups.values()]
    .sort((a, b) => b.score - a.score || a.date.localeCompare(b.date))
    .slice(0, 2)
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function natal(body) {
  const info = parseBirth(body, true);
  const { instant, place, node, year, zone, calendar } = info;
  const comparison = compareTimes(info, (local) => {
    const { values, cusps } = positions(A.MakeTime(new Date(local.epochMilliseconds)), place, node);
    const signs = '양 황소 쌍둥이 게 사자 처녀 천칭 전갈 사수 염소 물병 물고기'.split(' ');
    const names =
      '태양 달 수성 금성 화성 목성 토성 천왕성 해왕성 명왕성 북교점 릴리스 키론 포르투나 버텍스 상승점 하강점 중천 천저'.split(
        ' ',
      );
    return Object.fromEntries(
      Object.values(values).map((v, i) => [
        names[i],
        signs[Math.floor(mod(v) / 30)] + '자리' + (i < 15 ? ' · ' + houseOf(v, cusps) + '하우스' : ''),
      ]),
    );
  });
  const t = A.MakeTime(instant),
    step = 1 / 1440;
  const { values, cusps, day } = positions(t, place, node);
  const before = positions(t.AddDays(-step), place, node),
    after = positions(t.AddDays(step), place, node);
  const points = Object.entries(values).map(([name, lon], i) => {
    const speed = wrap(after.values[name] - before.values[name]) / (2 * step);
    return {
      name,
      lon,
      speed,
      ratio: i < planets.length + markers.length ? Math.abs(speed) / means[i] : null,
      house: i < 15 ? houseOf(lon, cusps) : null,
    };
  });
  return {
    points,
    comparison,
    cusps,
    day,
    node,
    year,
    calendar,
    aspects: relations(points),
    turns: Array.from({ length: info.timeline ? 11 : 5 }, (_, i) =>
      transits(values, node, year + i, zone, instant, info.timeline),
    ).flat(),
  };
}
