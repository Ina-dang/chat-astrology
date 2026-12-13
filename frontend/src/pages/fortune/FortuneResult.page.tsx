import axios from 'axios';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SharedButtons } from '@/components';
import { getApiEndpoint, requestErrorMessage } from '@/tools';

const FortuneResultPage = () => {
  const { search, state } = useLocation();
  const id = new URLSearchParams(search).get('id');
  if (!id || !/^\d+$/.test(id)) {
    return (
      <p className="FortuneNote" role="alert">
        유효하지 않은 포춘쿠키 링크입니다.
      </p>
    );
  }

  const drawn = state?.fortune;
  if (String(drawn?.id) === id && typeof drawn.message === 'string' && drawn.message.trim()) {
    return <FortuneMessage message={drawn.message} />;
  }

  return <SharedFortune key={id} id={id} />;
};

const FortuneMessage = ({ message }: { message: string }) => (
  <>
    <p role="status" className="FortuneNote FortuneMessage">
      {message}
    </p>
    <SharedButtons compact text={`오늘의 포춘쿠키: ${message}`} />
  </>
);

const SharedFortune = ({ id }: { id: string }) => {
  const [result, setResult] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [retryable, setRetryable] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setRetryable(false);
    axios
      .get(getApiEndpoint(`fortune/result/${id}`), { signal: controller.signal, timeout: 15000 })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const message = data?.data?.message;
        if (data?.code !== 'OK' || typeof message !== 'string' || !message.trim()) {
          throw new Error('INVALID_FORTUNE');
        }
        setResult(message);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setError('포춘쿠키 결과를 찾을 수 없습니다.');
          return;
        }
        setError(requestErrorMessage(err, '포춘쿠키 결과를 불러오지 못했습니다.'));
        setRetryable(true);
      });
    return () => controller.abort();
  }, [id, attempt]);

  if (result) return <FortuneMessage message={result} />;
  return (
    <>
      {error ? (
        <p className="FortuneNote" role="alert">
          {error}
        </p>
      ) : (
        <p className="FortuneNote" role="status">
          포춘쿠키 결과를 불러오고 있습니다.
        </p>
      )}
      {retryable && (
        <button className="Button" type="button" onClick={() => setAttempt((n) => n + 1)}>
          다시 시도하기
        </button>
      )}
    </>
  );
};

export { FortuneResultPage };
