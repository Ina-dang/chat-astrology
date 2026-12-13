import { natal } from './_stars.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST')
    return res.status(405).json({ code: 'ERROR', message: 'POST 요청만 가능합니다.' });
  try {
    return res.json({ code: 'OK', data: natal(req.body) });
  } catch (e) {
    const message =
      e.message === 'BEFORE_BIRTH'
        ? '탐색 시작 연도를 양력 출생 연도 이후로 선택해 주세요.'
        : e.message === 'POLAR'
          ? '이 위도에서는 플라시두스 하우스를 안정적으로 계산할 수 없습니다.'
          : e.message === 'AMBIGUOUS_TIME'
            ? '시간대 전환으로 중복되거나 존재하지 않는 시각입니다. 출생 기록을 확인해 주세요.'
            : '생년월일과 출생 시각, 출생지, 시간대를 확인해 주세요.';
    return res.status(400).json({ code: 'ERROR', message });
  }
}
