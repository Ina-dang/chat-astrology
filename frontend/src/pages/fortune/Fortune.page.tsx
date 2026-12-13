import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutlet } from 'react-router-dom';
import { Footer, Headers, Sections } from '@/components';
import { IMAGES } from '@/assets';
import { getApiEndpoint, requestErrorMessage } from '@/tools';

const FortuneDraw = () => {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const timer = useRef<number>();

  useEffect(
    () => () => {
      request.current?.abort();
      window.clearTimeout(timer.current);
    },
    [],
  );

  const handleGetFortune = async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    const start = performance.now();
    try {
      const { data } = await axios.get(getApiEndpoint('fortune/result'), {
        signal: controller.signal,
        timeout: 15000,
      });
      if (controller.signal.aborted) return;
      const { id, message } = data?.data ?? {};
      if (data?.code !== 'OK' || !Number.isSafeInteger(id) || id < 0) {
        throw new Error('INVALID_FORTUNE');
      }
      const reveal = () => navigate(`/fortune/result?id=${id}`, { state: { fortune: { id, message } } });
      // Count time spent waiting for the server toward the opening motion.
      const remaining = 480 - (performance.now() - start);
      if (remaining > 0 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        timer.current = window.setTimeout(reveal, remaining);
      } else {
        reveal();
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      request.current = null;
      setPending(false);
      setError(requestErrorMessage(err, '포춘쿠키를 열지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    }
  };

  return (
    <>
      {error ? (
        <p className="FortuneNote" role="alert">
          {error}
        </p>
      ) : (
        <p className="FortuneNote">
          쿠키를 톡 눌러
          <br />
          오늘의 한 문장을 만나보세요.
        </p>
      )}
      <button
        className="Button FortuneOpen"
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={handleGetFortune}
      >
        {pending ? '포춘쿠키를 여는 중…' : error ? '다시 시도하기' : '오늘의 운세 확인하기'}
      </button>
    </>
  );
};

const FortunePage = () => {
  const result = useOutlet();

  useEffect(() => {
    const script = document.createElement('script');
    script.src = '//t1.daumcdn.net/kas/static/ba.min.js';
    script.async = true;
    document.body.appendChild(script);
    return () => script.remove();
  }, []);

  return (
    <main className="Pages FortunePage">
      <Headers title="오늘의 포춘쿠키" />
      <Sections>
        <div className="FortuneScene">
          <div className="FortuneChapter" lang="en">
            Chapter III
          </div>
          <div className="FortuneCookie" aria-hidden="true">
            <img className="whole" src={IMAGES.FORTUNE1} alt="" />
            <img className="opened" src={IMAGES.FORTUNE2} alt="" />
          </div>
          <img className="FortuneOrnament" src="/images/library/flourish.svg" alt="" />
          {result || <FortuneDraw />}
        </div>
      </Sections>
      <Footer showCoffeeLink />
    </main>
  );
};

export { FortunePage };
