import './ReadingPanels.scss';
export type Comparison = {
  start: string;
  end: string;
  stable: string[];
  dates?: string[];
  changes: { at: string; key: string; from: string; to: string }[];
};
export function TimeReport({ data, stars = false }: { data?: Comparison; stars?: boolean }) {
  if (!data) return null;
  const changed = [...new Set(data.changes.map((c) => c.key))];
  return (
    <section className="ReadingPanel">
      <h3>출생시간에 따라 달라지는 것</h3>
      <p>
        {data.start} ~ {data.end} · 현지 시각 1분 간격
      </p>
      <p>
        <b>유지</b> {data.stable.join(' · ') || '없음'}
      </p>
      <p>
        <b>변화</b> {changed.join(' · ') || '없음'}
      </p>
      {stars && (
        <p>
          별자리와 하우스를 비교했어요. 각도는 계속 움직여 상승점·중천과 행성이 만나는 날도 달라질 수 있어요.
          아래 차트와 날짜는 입력 시각 기준이에요.
        </p>
      )}
      {!!data.dates?.length && <p>비교 시각별 첫 대운 시작일 · {data.dates.join(' / ')}</p>}
      {!!changed.length && (
        <details>
          <summary>바뀌는 시각 확인하기</summary>
          {data.changes.map((c) => (
            <p key={c.at + c.key}>
              {c.at} · {c.key} {c.from} → {c.to}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
