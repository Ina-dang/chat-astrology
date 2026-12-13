import type { SajuResult } from './SajuResult.page';

export function SajuEvidence({ result: r }: { result: SajuResult }) {
  const { structure: s, fortune: f, calendar: c } = r;
  return (
    <>
      <details>
        <summary>원국 해부 · 강약, 합충과 학설 차이</summary>
        <p>{r.engine.basis}</p>
        <p>
          한국 음양력으로 대조한 현지 날짜의 일진 {c.dayCheck} · 선택 기준 일주 {r.pillars[2].hanja}
          {c.apparent && ' · 진태양시 ' + c.apparent}
        </p>
        <p>
          절입은 동일한 순간으로, 일주와 시주는 선택한 시계 기준으로 산출합니다. 자시의 시간은 선택한 일간을
          따릅니다.
        </p>
        <h4>월령과 강약 단서</h4>
        <p>{s.pattern}</p>
        <p>
          {s.indicators.join(' / ')}. {s.strength}.
        </p>
        <p>
          월령이 돕는지, 같은 오행이 지장간에 있는지, 다른 천간에서 둘 이상이 돕는지 살핍니다. 세 단서가 모두
          같은 방향일 때만 기울기를 표시하는 나답서의 간이 기준입니다.
        </p>
        <p>통근 후보 · {s.roots.join(', ') || '없음'}</p>
        <p>투간 · {s.visible.join(' / ') || '없음'}</p>
        <p>합·충·형·파·해 · {s.relations.join(' / ') || '해당 조합 없음'}</p>
        <h4>해석이 갈리는 지점</h4>
        <p>
          억부는 일간의 힘을, 조후는 계절 조건을, 통관은 대립하는 오행 사이의 흐름을 봅니다. {s.climate}. 이
          단서만으로 용신·희신·기신이나 격국의 성립을 단정하지 않습니다.
        </p>
        <p>
          보조 신살 · {s.markers.join(' / ') || '해당 조합 없음'}. 도화를 인기, 역마를 이사로 바로 연결하는
          식의 통설은 근거가 약합니다. 합은 합화와 다르며 형은 글자 쌍만 대조합니다.
        </p>
      </details>
      <details>
        <summary>{f.years[0].label}년부터의 대운·세운·월운</summary>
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
              {f.cycles.slice(0, 12).map((d) => (
                <li key={d.from}>
                  {d.from}부터 · {d.gan} {d.god}
                </li>
              ))}
            </ol>
          </details>
        ) : (
          <p>출생 시각과 대운 기산용 성별이 모두 있어야 대운을 표시합니다.</p>
        )}
        {[f.years, f.months].map((rows, i) => (
          <details key={i}>
            <summary>{i ? '절입월 · 2월부터 이듬해 1월까지' : '세운 · 10년'}</summary>
            {rows.map((row) => (
              <p key={row.label}>
                <strong>
                  {row.label} · {row.gan} {row.god}
                </strong>{' '}
                {row.cycle}
                <br />
                {row.links.join(' / ') || '별도 합충 단서 없음'}
              </p>
            ))}
          </details>
        ))}
      </details>
    </>
  );
}
