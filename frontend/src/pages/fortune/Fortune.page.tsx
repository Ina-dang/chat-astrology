import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';
import { IMAGES } from '@/assets';
import { getApiEndpoint, requestErrorMessage } from '@/tools';

/**
 * FortunePage 컴포넌트
 * 사용자가 버튼을 클릭하여 서버에서 오늘의 운세를 받아오는 페이지를 렌더링합니다.
 */
const FortunePage = () => {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    const script = document.createElement('script');
    script.src = '//t1.daumcdn.net/kas/static/ba.min.js';
    script.async = true;
    document.body.appendChild(script);

    return () => {
      request.current?.abort();
      window.clearTimeout(timer.current);
      document.body.removeChild(script);
    };
  }, []);

  const handleGetFortune = async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    try {
      const { data } = await axios.get(getApiEndpoint('fortune/result'), {
        signal: controller.signal, timeout: 15000,
      });
      if (controller.signal.aborted) return;
      const id = data?.data?.id;
      if (data?.code !== 'OK' || !Number.isSafeInteger(id) || id < 0) {
        throw new Error('INVALID_FORTUNE');
      }
      timer.current = window.setTimeout(() => navigate(`/fortune/result?id=${id}`), 1500);
    } catch (err) {
      if (controller.signal.aborted) return;
      request.current = null;
      setPending(false);
      setError(requestErrorMessage(err, '포춘쿠키를 열지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    }
  };
  return (
    <main className="Pages FortunePage">
      <Headers title={'오늘의 포춘쿠키'} />
      <Sections>
        <div className={pending ? 'FortuneCookie Active' : 'FortuneCookie'}>
          <img src={IMAGES.FORTUNE1} alt="포춘쿠키" />
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="Button" disabled={pending} aria-busy={pending} onClick={handleGetFortune}>
          <p>{pending ? '포춘쿠키를 여는 중…' : error ? '다시 시도하기' : '오늘의 운세 확인하기'}</p>
        </button>
      </Sections>
      <Footer />
    </main>
  );
};

export { FortunePage };
