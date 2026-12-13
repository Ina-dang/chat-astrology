import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';

import { cities, topics, savedBirth, currentYear, type Topic, type Birth } from './chapters';

const storageKey = 'saju.input.v1';

const SajuPage = ({ stars = false }: { stars?: boolean }) => {
  const location = useLocation();
  const [saved] = useState<Birth | null>(() => location.state?.input ?? savedBirth());
  const [y, m, d] = saved?.birth.split('-') ?? ['', '', ''];
  const today = currentYear();
  const [year, setYear] = useState(
    saved?.year &&
      Boolean(saved.node) === stars &&
      saved.year >= (stars ? 1900 : today - 1) &&
      saved.year <= today + 5
      ? saved.year
      : today,
  );
  const [topic, setTopic] = useState<Topic>(saved?.topic ?? 'general');
  const [gender, setGender] = useState(saved?.gender ?? 'unknown');
  const [dayStart, setDayStart] = useState(saved?.dayStart ?? 0);
  const [solarTime, setSolarTime] = useState(!!saved?.solarTime);
  const [node, setNode] = useState(saved?.node ?? 'mean');
  const [city, setCity] = useState(() =>
    saved?.place
      ? (Object.keys(cities).find(
          (k) =>
            cities[k].lat === saved.place?.lat &&
            cities[k].lon === saved.place.lon &&
            cities[k].zone === saved.place.zone,
        ) ?? 'custom')
      : '',
  );
  const [lat, setLat] = useState(String(saved?.place?.lat ?? ''));
  const [lon, setLon] = useState(String(saved?.place?.lon ?? ''));
  const [zone, setZone] = useState(saved?.place?.zone ?? 'Asia/Seoul');
  const navigate = useNavigate();
  const [calendarType, setCalendarType] = useState<'solar' | 'lunar'>(saved?.calendarType ?? 'solar');
  const [birth, setBirth] = useState({ year: y, month: m, day: d });
  const [birthTime, setBirthTime] = useState(saved?.birthTime ?? '');
  const [timeUnknown, setTimeUnknown] = useState(!stars && !!saved?.timeUnknown);
  const [leapMonth, setLeapMonth] = useState(!!saved?.leapMonth);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { year: birthYear, month, day } = birth;
    if (!birthYear || !month || !day || (!timeUnknown && !birthTime)) return;
    const input: Birth = {
      calendarType,
      birth: `${birthYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`,
      birthTime: timeUnknown ? '' : birthTime,
      timeUnknown,
      leapMonth: calendarType === 'lunar' && leapMonth,
    };
    if (city)
      input.place =
        city === 'custom' ? { lat: Number(lat), lon: Number(lon), zone: zone.trim() } : cities[city];
    if (stars) input.node = node;
    else {
      if (dayStart) input.dayStart = dayStart;
      if (!timeUnknown && solarTime && city) input.solarTime = true;
      if (gender !== 'unknown') input.gender = gender;
      if (topic !== 'general') input.topic = topic;
    }
    if (year !== today) input.year = year;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(input));
    } catch {
      /* Navigation state still carries this entry. */
    }
    navigate(stars ? '/horoscope/result' : '/saju/result', { state: { input } });
  };

  const updateBirth = (key: keyof typeof birth) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setBirth((previous) => ({ ...previous, [key]: event.target.value }));
  };

  return (
    <main className={stars ? 'Pages SajuPage Stars' : 'Pages SajuPage'}>
      <Headers title={stars ? '별자리 출생 차트' : '사주 정보 입력'} />
      <Sections>
        <form onSubmit={submit}>
          <div className="Edition">
            <span>{stars ? 'IV · THE NATAL CHART' : 'I · THE FOUR PILLARS'}</span>
            <h2>{stars ? '태어난 순간의 하늘' : '어떤 운세가 궁금하세요?'}</h2>
          </div>
          {!stars && (
            <div className="Chapters" aria-label="운세 목차" role="group">
              {Object.entries(topics).map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={topic === key}
                  onClick={() => setTopic(key as Topic)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <label className="TimeField">
            {stars ? '변곡점 탐색 시작 연도' : '운세 기준 연도'}
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: stars ? today - 1900 + 6 : 7 }, (_, i) =>
                stars ? today + 5 - i : today + i - 1,
              ).map((n) => (
                <option key={n} value={n}>
                  {n}년
                </option>
              ))}
            </select>
          </label>
          <h3>태어난 때를 알려 주세요</h3>
          <fieldset>
            <legend>달력 기준</legend>
            <label>
              <input
                type="radio"
                name="calendar"
                value="solar"
                checked={calendarType === 'solar'}
                onChange={() => {
                  setCalendarType('solar');
                  setLeapMonth(false);
                }}
              />{' '}
              양력
            </label>
            <label>
              <input
                type="radio"
                name="calendar"
                value="lunar"
                checked={calendarType === 'lunar'}
                onChange={() => setCalendarType('lunar')}
              />{' '}
              음력
            </label>
          </fieldset>

          <fieldset>
            <legend>{calendarType === 'solar' ? '양력' : '음력'} 생년월일</legend>
            <div className="BirthDateFields">
              <label>
                년
                <input
                  aria-label="태어난 해"
                  type="number"
                  min="1900"
                  max={today}
                  value={birth.year}
                  onChange={updateBirth('year')}
                  required
                />
              </label>
              <label>
                월
                <input
                  aria-label="태어난 달"
                  type="number"
                  min="1"
                  max="12"
                  value={birth.month}
                  onChange={updateBirth('month')}
                  required
                />
              </label>
              <label>
                일
                <input
                  aria-label="태어난 날"
                  type="number"
                  min="1"
                  max="31"
                  value={birth.day}
                  onChange={updateBirth('day')}
                  required
                />
              </label>
            </div>
            {calendarType === 'lunar' && (
              <label>
                <input
                  type="checkbox"
                  checked={leapMonth}
                  onChange={(event) => setLeapMonth(event.target.checked)}
                />{' '}
                윤달
              </label>
            )}
          </fieldset>

          <label className="TimeField">
            출생시간
            <input
              type="time"
              value={birthTime}
              onChange={(event) => setBirthTime(event.target.value)}
              disabled={timeUnknown}
              required={!timeUnknown}
            />
          </label>
          {!stars && (
            <label>
              <input
                type="checkbox"
                checked={timeUnknown}
                onChange={(event) => setTimeUnknown(event.target.checked)}
              />{' '}
              출생시간을 모릅니다
            </label>
          )}
          <label className="TimeField">
            출생지
            <select required={stars} value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">{stars ? '출생 도시 선택' : '한국 현지 시각'}</option>
              {Object.keys(cities).map((k) => (
                <option key={k}>{k}</option>
              ))}
              <option value="custom">다른 지역 · 직접 입력</option>
            </select>
          </label>
          {city === 'custom' ? (
            <fieldset>
              <legend>출생지 좌표와 시간대</legend>
              <label className="TimeField">
                위도 (남쪽은 음수)
                <input
                  type="number"
                  required
                  min="-90"
                  max="90"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                />
              </label>
              <label className="TimeField">
                경도 (서쪽은 음수)
                <input
                  type="number"
                  required
                  min="-180"
                  max="180"
                  step="any"
                  value={lon}
                  onChange={(e) => setLon(e.target.value)}
                />
              </label>
              <label className="TimeField">
                IANA 시간대
                <input
                  required
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="Asia/Seoul"
                />
              </label>
            </fieldset>
          ) : (
            city && (
              <p className="FormGuide">
                {cities[city].zone} · 도시 중심 좌표{' '}
                <span>
                  {cities[city].lat}, {cities[city].lon}
                </span>
              </p>
            )
          )}
          {stars ? (
            <label className="TimeField">
              북교점 기준
              <select value={node} onChange={(e) => setNode(e.target.value)}>
                <option value="mean">평균 노드</option>
                <option value="true">진 노드</option>
              </select>
            </label>
          ) : (
            <>
              <label className="TimeField">
                대운 기산용 성별
                <select value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="unknown">대운 제외</option>
                  <option value="male">남성</option>
                  <option value="female">여성</option>
                </select>
              </label>
              <details>
                <summary>계산 방식 · 자시와 진태양시</summary>
                <label className="TimeField">
                  일주가 바뀌는 시각
                  <select value={dayStart} onChange={(e) => setDayStart(Number(e.target.value))}>
                    <option value="0">자정 (00시)</option>
                    <option value="23">자시 시작 (23시)</option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    disabled={!city || timeUnknown}
                    checked={!!city && !timeUnknown && solarTime}
                    onChange={(e) => setSolarTime(e.target.checked)}
                  />
                  진태양시로 일주·시주 계산
                </label>
                <p>진태양시는 출생지와 시간이 모두 필요해요. 절기는 같은 순간을 기준으로 합니다.</p>
              </details>
            </>
          )}

          <p className="FormGuide">
            태어난 곳의 당시 시계 시각을 입력하세요. 시간대와 서머타임 이력을 적용합니다. 음력은 한국 달력
            기준입니다.
          </p>
          <button className="Button" type="submit">
            {stars ? '출생 차트 펼치기' : '명식 계산하기'}
          </button>
          <Link className="OtherVolume" to={stars ? '/saju' : '/horoscope'}>
            {stars ? '사주 전집으로' : '별자리 출생 차트로'} →
          </Link>
        </form>
      </Sections>
      <Footer />
    </main>
  );
};

export { SajuPage };
