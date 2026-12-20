import { useState } from 'react';
import { options, ratings } from '@/pages/saju/feedbackLabels';

const tones: Record<string, string> = { warm: '따뜻', direct: '직설', objective: '객관', roast: '독설' };
const reasons = Object.fromEntries(options);
const pageSize = 10;
const koreanDate = (value: number) => new Date(value + 9 * 3600000).toISOString().slice(0, 10);

export type Entry = {
  timestamp: number;
  tone: string;
  version: string;
  characters: number;
  rating: number;
  reasons: string[];
  comment: string;
};

function satisfaction(entries: Entry[]) {
  return entries.length ? Math.round(100 * entries.filter(item => item.rating >= 3).length / entries.length) : null;
}

type ReportProps = { rows: Entry[]; refresh: () => void; busy: boolean };

export function FeedbackReport({ rows, refresh, busy }: ReportProps) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [tone, setTone] = useState('');
  const [page, setPage] = useState(0);
  const invalid = Boolean(start && end && end < start);
  const selected = rows.filter(entry => {
    const day = koreanDate(entry.timestamp);
    return (!start || day >= start) && (!end || day <= end) && (!tone || entry.tone === tone);
  });
  const count = selected.length;
  const rate = satisfaction(selected);
  const average = count ? Math.round(selected.reduce((n, row) => n + row.characters, 0) / count) : null;
  const ranked = options.map(([code, label]) => ({
    label, total: selected.filter(row => row.reasons.includes(code)).length,
  })).filter(item => item.total).sort((a, b) => b.total - a.total);
  const pages = Math.ceil(count / pageSize);
  const current = Math.max(0, Math.min(page, pages - 1));
  const offset = current * pageSize;

  return (
    <>
      <div className="ReportTitle">
        <h1>해석 피드백</h1>
        <button type="button" disabled={busy} onClick={refresh}>새로고침</button>
      </div>
      <div className="ReportFilters" onChange={() => setPage(0)}>
        <label>시작일<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>종료일<input type="date" value={end} onChange={e => setEnd(e.target.value)} /></label>
        <label>말투<select value={tone} onChange={e => setTone(e.target.value)}>
          <option value="">모든 말투</option>
          {Object.entries(tones).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <button type="button" onClick={() => { setStart(''); setEnd(''); setTone(''); setPage(0); }}>초기화</button>
      </div>
      {invalid ? <p role="alert">종료일을 시작일과 같거나 더 늦게 설정해 주세요.</p> : (
        <>
          <dl>
            <div><dt>총 응답</dt><dd>{count}건</dd></div>
            <div><dt>만족도</dt><dd>{rate === null ? '—' : rate + '%'}</dd></div>
            <div><dt>직접 쓴 의견</dt><dd>{selected.filter(r => r.comment).length}건</dd></div>
            <div><dt>평균 해석 분량</dt><dd>{average === null ? '—' : average.toLocaleString('ko-KR') + '자'}</dd></div>
          </dl>
          <p className="ReportHint">접수일은 한국 시간 기준입니다. 만족도는 전체 응답 중 ‘만족’과 ‘아주 만족’의 비율입니다.</p>
          {!count ? <div className="ReportEmpty">{rows.length ? '선택한 조건에 맞는 평가가 없습니다.' : '아직 접수된 평가가 없습니다.'}</div> : (
            <>
              <div className="ReportCharts">
                <section>
                  <h2>말투별 만족도</h2>
                  {Object.entries(tones).filter(([id]) => !tone || id === tone).map(([id, name]) => {
                    const group = selected.filter(r => r.tone === id);
                    const percent = satisfaction(group);
                    return <div className="ReportBar" key={id}>
                      <span>{name} · {group.length}건</span>
                      <progress aria-label={name + ' 만족도'} max={100} value={percent ?? 0} />
                      <b>{percent === null ? '—' : percent + '%'}</b>
                    </div>;
                  })}
                  <p>{ratings.map((label, i) => <span key={label}>{label} {selected.filter(r => r.rating === i + 1).length}건</span>)}</p>
                </section>
                <section>
                  <h2>아쉬운 점 <small>복수 선택</small></h2>
                  {!ranked.length && <p>선택된 항목이 없습니다.</p>}
                  {ranked.map(({ label, total }) => <div className="ReportRank" key={label}>
                    <span>{label}</span><b>{total}건</b>
                  </div>)}
                </section>
              </div>
              <section className="ReportEntries">
                <h2>평가와 의견 <small>최근 접수순</small></h2>
                {selected.slice(offset, offset + pageSize).map((row, index) => (
                  <article key={offset + index}>
                    <div>
                      <b data-positive={row.rating >= 3}>{ratings[row.rating - 1]}</b>
                      <span>{tones[row.tone]} · v{row.version} · {row.characters.toLocaleString('ko-KR')}자</span>
                      <time>{koreanDate(row.timestamp)}</time>
                    </div>
                    {row.comment && <p dir="auto">{row.comment}</p>}
                    {!!row.reasons.length && <small>{row.reasons.map(code => reasons[code]).join(' · ')}</small>}
                  </article>
                ))}
                {pages > 1 && <nav aria-label="평가 페이지">
                  <button disabled={!current} onClick={() => setPage(current - 1)}>이전</button>
                  <span>{current + 1} / {pages}</span>
                  <button disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>다음</button>
                </nav>}
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
