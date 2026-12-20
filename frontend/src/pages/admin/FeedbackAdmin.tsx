import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { FeedbackReport, type Entry } from './FeedbackReport';
import './FeedbackAdmin.scss';

async function request(action: string, signal: AbortSignal, args = {}) {
  const response = await fetch('/api/admin/feedback', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...args }), signal,
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export function Component() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [expires, setExpires] = useState(0);
  const active = useRef<AbortController>();
  const channel = useRef<BroadcastChannel>();

  const lock = useCallback((message = '') => {
    active.current?.abort();
    setRows(null);
    setBusy(false);
    setExpires(0);
    setError(message);
  }, []);

  const load = useCallback(async (action: 'login' | 'read' | 'logout', password?: string) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    setError('');
    try {
      if (action === 'logout') {
        setRows(null);
        await request('logout', signal);
        lock();
        channel.current?.postMessage('logout');
        return;
      }
      if (action === 'login') {
        const loginResult = await request('login', signal, { password });
        if (signal.aborted) return;
        setExpires(loginResult.expires);
      }
      const entries: Entry[] = [];
      let cursor: string | undefined;
      let until: number;
      do {
        const result = await request('read', signal, { cursor });
        entries.push(...result.rows);
        cursor = result.cursor;
        until = result.expires;
      } while (cursor);
      if (signal.aborted) return;
      if (!Number.isFinite(until) || until <= Date.now()) return lock('로그인 시간이 지났습니다.');
      setExpires(until);
      setRows(entries.sort((a, b) => b.timestamp - a.timestamp));
    } catch (err) {
      if (signal.aborted) return;
      if (err instanceof Error && err.message === '401') {
        lock(action === 'login' ? '관리자 키를 확인해 주세요.' : '');
      } else if (action === 'logout') {
        setError('로그아웃을 완료하지 못했습니다. 다시 시도해 주세요.');
      } else {
        setError('의견을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }, [lock]);

  useEffect(() => {
    const previous = document.title;
    document.title = '해석 피드백 · 나답서 관리자';
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('feedback-admin');
      channel.current.onmessage = () => lock();
    }
    const hide = () => lock();
    const show = (event: PageTransitionEvent) => { if (event.persisted) void load('read'); };
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    void load('read');
    return () => {
      active.current?.abort();
      document.title = previous;
      channel.current?.close();
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
    };
  }, [load, lock]);

  useEffect(() => {
    if (!expires) return;
    const expire = () => lock('로그인 시간이 지났습니다.');
    const onVisible = () => {
      if (Date.now() >= expires) expire();
    };
    const timeout = window.setTimeout(expire, expires - Date.now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [expires, lock]);

  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password')).trim();
    event.currentTarget.reset();
    void load('login', password);
  }

  return (
    <main id="main-content" className="FeedbackAdmin" aria-busy={busy}>
      <header>
        <div><img src="/images/library/mark.svg" width="32" height="32" alt="" />나답서 <span>관리자</span></div>
        {expires > 0 && <button type="button" onClick={() => load('logout')}>로그아웃</button>}
      </header>
      {error && <div role="alert">{error}</div>}
      {error && !busy && !rows && <button type="button" onClick={() => load('read')}>다시 조회</button>}
      {busy && <p role="status">확인하고 있어요…</p>}
      {rows ? <FeedbackReport rows={rows} refresh={() => load('read')} busy={busy} /> :
        !busy && !expires && (
          <form method="post" onSubmit={login}>
            <span>나답서 운영자 전용</span>
            <h1>해석 피드백</h1>
            <p>사용자가 남긴 평가와 의견을 확인하려면 로그인해 주세요.</p>
            <input type="hidden" name="username" value="admin" autoComplete="username" />
            <label>관리자 키
              <input type="password" autoComplete="current-password" name="password" required maxLength={128} />
            </label>
            <button type="submit">로그인</button>
            <small>로그인 후 1시간이 지나면 자동으로 로그아웃됩니다.</small>
          </form>
        )}
    </main>
  );
}
