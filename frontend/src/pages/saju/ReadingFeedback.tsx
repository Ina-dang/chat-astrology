import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { getApiEndpoint } from '@/tools';

const ratings = ['아쉬움', '보통', '만족', '아주 만족'];
const options = [
  ['generic', '뻔한 이야기예요'], ['mismatch', '제 성향과 달라요'],
  ['terms', '용어가 어려워요'], ['boring', '읽는 재미가 부족해요'],
  ['long', '너무 길어요'], ['short', '너무 짧아요'],
  ['tone', '말투가 어색해요'], ['incorrect', '잘못된 정보가 있어요'],
];

export function ReadingFeedback({ ticket }: { ticket: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rating || state !== 'idle') return;
    const reasons = new FormData(event.currentTarget).getAll('reason');
    setError('');
    setState('sending');
    try {
      const response = await axios.post(getApiEndpoint('saju/feedback'),
        { ticket, rating, reasons, comment: comment.trim() }, { timeout: 12000 });
      if (response.data?.code !== 'OK') throw Error();
      setComment('');
      setState('done');
    } catch (err) {
      const code = axios.isAxiosError(err) && err.response?.data?.code;
      setError(code === 'PRIVATE_TEXT' ? '날짜, 연락처, 링크 등은 지우고 다시 보내 주세요.' :
        code === 'INVALID' ? '이 해석에 대한 의견을 받을 수 없어요. 해석 후 24시간 안에 보내 주세요.' :
          '의견을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      setState('idle');
    }
  }

  if (state === 'done') return (
    <div className="ReadingFeedback" role="status">
      <strong>의견을 받았어요</strong>
      <p>남겨 주신 의견은 다음 해석을 개선할 때 참고할게요.</p>
    </div>
  );
  return (
    <form className="ReadingFeedback" aria-label="해석 평가" onSubmit={submit} autoComplete="off">
      <fieldset disabled={state === 'sending'}>
        <legend>이번 해석은 어떠셨나요?</legend>
        <div className="FeedbackRatings">
          {ratings.map((label, i) => (
            <label key={label}>
              <input type="radio" name="rating" checked={rating === i + 1}
                onChange={() => setRating(i + 1)} required />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {rating > 0 && (
        <>
          <fieldset disabled={state === 'sending'}>
            <legend>아쉬운 점이 있다면 골라 주세요 <small>선택 · 여러 개 가능</small></legend>
            <div className="FeedbackReasons">
              {options.map(([value, label]) => (
                <label key={value}><input type="checkbox" name="reason" value={value} />{label}</label>
              ))}
            </div>
            <label className="FeedbackNote">
              <span>더 전하고 싶은 말 <small>선택</small></span>
              <textarea maxLength={300} value={comment} rows={3} onChange={e => setComment(e.target.value)}
                placeholder="출생 정보, 이름, 연락처, 개인 사정은 적지 마세요." />
            </label>
            <small className="FeedbackCount">{comment.length} / 300자</small>
          </fieldset>
          <p>평가와 의견, 말투·해석 버전·글자 수·접수일을 서비스 개선을 위해 90~91일간 비공개로 보관해요. 출생 정보와 해석 본문은 첨부하지 않아요.</p>
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={state === 'sending'}>{state === 'sending' ? '보내는 중…' : '의견 보내기'}</button>
        </>
      )}
    </form>
  );
}
