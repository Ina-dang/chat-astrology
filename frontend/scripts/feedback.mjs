import { get, list } from '@vercel/blob';

// Read-only operator command. There is no public endpoint to browse responses.
const ratings = ['아쉬움','보통','만족','아주 만족'];
const labels = { generic:'뻔함', mismatch:'성향 불일치', terms:'어려운 용어', boring:'재미 부족',
  long:'너무 김', short:'너무 짧음', tone:'어색한 말투', incorrect:'잘못된 정보' };
const tones = { direct:'직설', warm:'따뜻', objective:'객관', roast:'독설' };

export function summarize(rows) {
  const groups = new Map();
  const reasons = {};
  for (const row of rows) {
    const key = row.version + ' · ' + tones[row.tone];
    if (!groups.has(key)) groups.set(key, { 버전과말투:key, 응답:0, 글자수:0,
      ...Object.fromEntries(ratings.map(r => [r,0])) });
    const group = groups.get(key);
    group.응답++;
    group.글자수 += row.characters;
    group[ratings[row.rating-1]]++;
    for (const reason of row.reasons) {
      const label = labels[reason];
      reasons[label] = (reasons[label] ?? 0) + 1;
    }
  }
  return {
    groups: [...groups.values()].map(({글자수, ...group}) =>
      ({ ...group, 평균글자수:Math.round(글자수/group.응답) })),
    reasons,
  };
}

export async function report(showComments) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw Error('비공개 저장소 연결을 확인해 주세요.');
  const rows = [];
  let cursor;
  do {
    const page = await list({ prefix:'saju-feedback/', limit:100, cursor });
    for (const blob of page.blobs) {
      const data = await get(blob.pathname, { access:'private' });
      if (data) rows.push(await new Response(data.stream).json());
    }
    cursor = page.cursor;
  } while (cursor);
  const {groups, reasons} = summarize(rows);
  console.log('접수된 해석 평가', rows.length, '건');
  console.table(groups);
  console.table(reasons);
  if (showComments) {
    for (const row of rows.filter(r => r.comment))
      console.log(row.day, tones[row.tone], ratings[row.rating-1], JSON.stringify(row.comment));
  }
}
