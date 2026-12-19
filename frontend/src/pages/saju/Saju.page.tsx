import { FormEvent, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { terms } from '@/components/reading/terms';
import { Footer, Headers, Sections } from '@/components';

import { BirthplaceSearch } from './BirthplaceSearch';
import { cities } from './cities';
import { annualFortune, currentYear, topics, savedBirth, type Topic, type Birth } from './chapters';

const storageKey = 'saju.input.v1';

function SettingHelp({ label, field, children }: { label: string; field: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panel = field + '-help';
  return (
    <>
      <div className="SettingHeading">
        <label htmlFor={field}>{label}</label>
        <button
          type="button"
          aria-label={label + ' 도움말'}
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(!open)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
          }}
        >
          <span aria-hidden="true">i</span>
        </button>
      </div>
      <div className="SettingHelp" id={panel} hidden={!open}>
        {children}
      </div>
    </>
  );
}

const SajuPage = ({ stars = false }: { stars?: boolean }) => {
  const location = useLocation();
  const [saved] = useState<Birth | null>(() => location.state?.input ?? savedBirth());
  const [y, m, d] = saved?.birth.split('-') ?? ['', '', ''];
  const [topic, setTopic] = useState<Topic>(saved?.topic ?? 'general');
  const annual = annualFortune();
  const automatic = !stars && topic === 'newYear';
  const [gender, setGender] = useState(saved?.gender ?? 'unknown');
  const [dayStart, setDayStart] = useState(saved?.dayStart ?? 0);
  const [solarTime, setSolarTime] = useState(saved?.solarTime ?? true);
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
  const [node, setNode] = useState(saved?.node ?? 'true');
  const [precision, setPrecision] = useState(saved?.window ? String(saved.window.before || 'range') : '0');
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const [end, setEnd] = useState(() =>
    saved?.birthTime && saved.window
      ? new Date((minutes(saved.birthTime) + saved.window.after) * 60000).toISOString().slice(11, 16)
      : '',
  );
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
    if (!timeUnknown && precision !== '0') {
      input.window =
        precision === 'range'
          ? { before: 0, after: (minutes(end) - minutes(birthTime) + 1440) % 1440 }
          : { before: Number(precision), after: Number(precision) };
    }
    if (stars || node === 'mean') input.node = node;
    if (!stars || saved) {
      if (dayStart) input.dayStart = dayStart;
      if (!timeUnknown && city) input.solarTime = solarTime;
      if (gender !== 'unknown') input.gender = gender;
      if (!stars && topic !== 'general') input.topic = topic;
    }
    if (automatic) input.year = annual.year;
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
                  {key === 'newYear' ? annual.label : label}
                </button>
              ))}
            </div>
          )}
          {automatic && (
            <p className="AnnualYear" role="status">
              {annual.year}년 {annual.label}
            </p>
          )}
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
                  max={currentYear()}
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
          {!timeUnknown && (
            <>
              <label className="TimeField">
                출생시간 정확도
                <select value={precision} onChange={(e) => setPrecision(e.target.value)}>
                  <option value="0">정확한 시각</option>
                  {[5, 15, 30, 60].map((n) => (
                    <option key={n} value={n}>
                      앞뒤 {n}분 비교
                    </option>
                  ))}
                  <option value="range">시간 범위 직접 지정</option>
                </select>
              </label>
              {precision === 'range' && (
                <>
                  <label className="TimeField">
                    범위 끝 시각
                    <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
                  </label>
                  <p className="FormGuide">
                    출생시간을 시작점으로 비교해요.{' '}
                    {end === birthTime
                      ? '서로 다른 시각을 입력해 주세요.'
                      : end < birthTime
                        ? '다음 날까지 비교해요.'
                        : ''}
                  </p>
                </>
              )}
              {stars && (
                <label className="TimeField">
                  달 궤도의 교차점 계산
                  <select value={node} onChange={(e) => setNode(e.target.value)}>
                    <option value="true">진 노드 · 순간 변화 반영</option>
                    <option value="mean">평균 노드 · 짧은 흔들림 제외</option>
                  </select>
                </label>
              )}
            </>
          )}
          <BirthplaceSearch city={city} onSelect={setCity} required={stars} />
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
                {cities[city].zone} · 지역 대표 좌표{' '}
                <span>
                  {cities[city].lat}, {cities[city].lon}
                </span>
              </p>
            )
          )}
          {!stars && (
            <>
              <div className="TimeField">
                <SettingHelp field="birth-gender" label="성별">
                  <p>
                    대운은 사주에서 10년 단위로 보는 운의 흐름이에요. 첫 대운의 시작 시기와 방향을 계산할 때
                    성별과 출생 시각을 써요.
                  </p>
                  <p>
                    출생 시각을 모르거나 성별을 입력하고 싶지 않다면 ‘선택 안 함’으로 두세요. 나머지 사주는
                    그대로 볼 수 있어요.
                  </p>
                </SettingHelp>
                <select id="birth-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="unknown">선택 안 함</option>
                  <option value="female">여성</option>
                  <option value="male">남성</option>
                </select>
              </div>
              <details>
                <summary>계산 방식 · 자시와 진태양시</summary>
                <p className="FormGuide">
                  자시는 {terms.사주.자시} 날짜를 바꾸는 기준에 따라 태어난 날의 두 글자(일주)가 달라질 수
                  있어요.
                </p>
                <p className="FormGuide">진태양시는 {terms.사주.진태양시}</p>
                <label className="TimeField">
                  일주가 바뀌는 시각
                  <select value={dayStart} onChange={(e) => setDayStart(Number(e.target.value))}>
                    <option value="0">자정 (00시)</option>
                    <option value="23">자시 시작 (23시)</option>
                  </select>
                </label>
                {!!city && !timeUnknown && (
                  <label>
                    <input
                      type="checkbox"
                      checked={solarTime}
                      onChange={(e) => setSolarTime(e.target.checked)}
                    />
                    출생지 기준 진태양시로 일주·시주 계산
                  </label>
                )}
              </details>
            </>
          )}

          <p className="FormGuide">
            태어난 곳의 현지 시간을 입력하세요. 당시 시간대와 서머타임은 자동으로 반영돼요. 음력은 한국 달력을
            기준으로 해요.
          </p>
          <button
            className="Button"
            type="submit"
            disabled={!timeUnknown && precision === 'range' && end === birthTime}
          >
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
