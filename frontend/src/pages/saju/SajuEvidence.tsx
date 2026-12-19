import type { SajuResult } from './SajuResult.page';
import { Glossed, Term } from '@/components/reading/ReadingGuide';
import { useReading } from '@/components/reading/useReading';

type Periods = SajuResult['fortune']['years'];
function PeriodList({ rows, birth }: { rows: Periods; birth?: number }) {
  return (
    <>
      {rows.map((row) => (
        <p key={row.label}>
          <strong>
            {birth !== undefined && Number(row.label) - birth + '세 · '}
            {row.label}
            {!row.label.includes('절입') && '년'} · {row.gan} <Glossed text={row.god} />
          </strong>{' '}
          {row.cycle}
          <br />
          {row.links.join(' / ') || '별도 합충 단서 없음'}
        </p>
      ))}
    </>
  );
}

export function SajuEvidence({ result: r, lifetime }: { result: SajuResult; lifetime: boolean }) {
  const { easy } = useReading();
  const { structure: s, fortune: f, calendar: c } = r;
  const birth = Number(c.solarDate.slice(0, 4));
  const rows = lifetime ? f.lifetime : f.years;
  const start = Number(rows[0].label);
  const end = Number(rows[rows.length - 1].label);
  const cycles = f.cycles.filter(
    (d, i) =>
      Number(d.from.slice(0, 4)) <= end && (!f.cycles[i + 1] || f.cycles[i + 1].from > start + '-01-01'),
  );
  return (
    <>
      <details>
        <summary>{easy ? '내 기운의 강약과 글자 사이의 관계' : '원국 해부 · 강약, 합충과 학설 차이'}</summary>
        {easy && (
          <p>
            나를 나타내는 기운이 주변의 도움을 받아 강한 쪽을 <Term name="신강" />, 약한 쪽을{' '}
            <Term name="신약" />
            이라고 해요. 좋고 나쁨을 가르는 기준은 아니에요.
          </p>
        )}
        {!easy && (
          <>
            <p>{r.engine.basis}</p>
            <p>
              한국 음양력으로 대조한 현지 날짜의 일진 {c.dayCheck} · 선택 기준 일주 {r.pillars[2].hanja}
              {c.apparent && ' · 진태양시 ' + c.apparent}
            </p>
            <p>
              절입은 동일한 순간으로, 일주와 시주는 선택한 시계 기준으로 산출합니다. 자시의 시간은 선택한
              일간을 따릅니다.
            </p>
          </>
        )}
        <h4>{easy ? '계절과 주변 글자가 주는 도움' : '월령과 강약 단서'}</h4>
        <p>
          <Glossed text={s.pattern} />
        </p>
        <p>
          <Glossed text={s.indicators.join(' / ') + '. ' + s.strength + '.'} />
        </p>
        <p>
          이 서비스는 태어난 달이 나를 돕고, 주된 뿌리 또는 두 곳 이상의 뿌리가 있으며 돕는 겉글자가 세 개
          이상이면 강한 쪽으로 봐요. 달의 도움과 주된 뿌리가 없고 뿌리 한 곳 이하, 돕는 글자 두 개 이하면 약한
          쪽으로 봐요. 그 외에는 판단을 남겨 둬요.
        </p>
        <p>
          <Term name="통근" /> 후보 · {s.roots.join(', ') || '없음'}
        </p>
        <p>
          <Term name="투간" /> · {s.visible.join(' / ') || '없음'}
        </p>
        <p>
          {['합', '충', '형', '파', '해'].map((name) => (
            <Term key={name} name={name} />
          ))}{' '}
          · {s.relations.join(' / ') || '해당 조합 없음'}
        </p>
        <h4>해석이 갈리는 지점</h4>
        <p>
          <Term name="억부" />는 일간의 힘을, <Term name="조후" />는 계절 조건을, <Term name="통관" />은
          대립하는 오행 사이의 흐름을 봅니다. {s.climate}. 이 단서만으로 용신·희신·기신이나{' '}
          <Term name="격국" />의 성립을 단정하지 않습니다. 두 글자가 만나거나 세 글자가 모였을 때 계절과
          겉글자도 같은 기운을 지지하는지 봐요. 합화는 이들이 다른 기운으로 바뀐다고 보는 해석이에요.
        </p>
        {s.formations?.map((row) => (
          <p key={row}>{row}</p>
        ))}
      </details>
      <details>
        <summary>{lifetime ? '평생 운의 흐름 · 0~100세' : `5년의 흐름 · ${start}~${end}년`}</summary>
        {easy && (
          <p>
            10년씩 보는 큰 흐름을 <Term name="대운" />, 한 해의 흐름을 <Term name="세운" />, 한 달의 흐름을{' '}
            <Term name="월운" />
            이라고 해요.
          </p>
        )}
        {lifetime && <p>양력 출생 연도를 0세로 두고 해가 바뀔 때마다 한 살씩 더해요.</p>}
        <p>
          입춘부터 다음 입춘까지를 한 해로 봅니다. 십성은 일간 대비 각 운의 천간 기준입니다. 대운과의 관계는
          해당 연도 7월 1일 기준입니다.
        </p>
        {f.direction ? (
          <details>
            <summary>대운 · {f.direction}</summary>
            <p>
              양년 남성·음년 여성은 순행, 반대는 역행입니다. 출생 순간과 순행은 다음 절, 역행은 이전 절 사이의
              간격을 3일당 1년으로 환산합니다.
            </p>
            <ol>
              {!cycles.length && <li>이 기간에는 첫 대운이 아직 시작되지 않아요.</li>}
              {cycles.map((d) => (
                <li key={d.from}>
                  {d.from < start + '-01-01' ? '기간 시작 시 진행 중' : d.from + '부터'} · {d.gan} {d.god}
                </li>
              ))}
            </ol>
          </details>
        ) : (
          <p>출생 시각과 성별을 입력하면 대운도 볼 수 있어요.</p>
        )}
        {lifetime ? (
          Array.from({ length: 10 }, (_, i) => {
            const from = i * 10,
              to = i === 9 ? 100 : from + 9;
            return (
              <details key={from}>
                <summary>
                  {from}~{to}세 · {birth + from}~{birth + to}년
                </summary>
                <PeriodList rows={rows.slice(from, to + 1)} birth={birth} />
              </details>
            );
          })
        ) : (
          <PeriodList rows={rows} />
        )}
        <details>
          <summary>{f.years[0].label}년 월운 · 입춘부터 이듬해 1월까지</summary>
          <PeriodList rows={f.months} />
        </details>
      </details>
    </>
  );
}
