import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '@/components';
import { LibraryDictionary } from '@/components/reading/ReadingGuide';

const volumes = [
  {
    id: 'saju',
    number: 'I',
    title: '사주',
    spine: 'Saju',
    english: 'The Four Pillars',
    chapter: '나의 사주',
    intro: (
      <>
        태어난 날과 시각으로
        <br />
        나의 기질을 들여다봅니다.
      </>
    ),
    action: '사주 명식 보기',
  },
  {
    id: 'tarot',
    number: 'II',
    title: '타로',
    spine: 'Tarot',
    english: 'The Tarot',
    chapter: '나의 타로',
    intro: (
      <>
        마음에 품고 있던 질문 하나를
        <br />
        가만히 떠올려 보세요.
      </>
    ),
    action: '타로 카드 펼치기',
  },
  {
    id: 'fortune',
    number: 'III',
    title: '포춘쿠키',
    spine: 'Fortune',
    english: 'Fortune Cookie',
    chapter: '오늘의 포춘쿠키',
    intro: (
      <>
        바삭한 쿠키 안에
        <br />
        오늘의 한 문장이 기다립니다.
      </>
    ),
    action: '오늘의 포춘쿠키 열기',
  },
  {
    id: 'horoscope',
    number: 'IV',
    title: '별자리',
    spine: 'Stars',
    english: 'The Natal Chart',
    chapter: '별자리 출생 차트',
    intro: (
      <>
        태어난 순간의 하늘에서
        <br />
        한 해의 변곡점을 읽어봅니다.
      </>
    ),
    action: '출생 차트 보기',
  },
];

const Corners = () => (
  <div className="corners" aria-hidden="true">
    {[0, 1, 2, 3].map((index) => (
      <img src="/images/library/corner.svg" alt="" key={index} />
    ))}
  </div>
);
const flourish = <img className="fillet" src="/images/library/flourish.svg" alt="" />;

function ease(value: number) {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

// The book pivots around the left edge of its 104px spine. Center the
// projected 323px cover first, then shift the hinge for the two-page spread.
function pose(stage: HTMLElement, index: number, p: number) {
  const pull = ease(p / 0.21);
  const turn = ease((p - 0.18) / 0.345);
  const open = ease((p - 0.61) / 0.39);
  const wide = stage.classList.contains('wide');
  const zoom = 1 + (wide ? 0.055 : 0.015) * open;
  const radians = (turn * Math.PI) / 2;
  const dx =
    52 +
    (index - 1.5) * 91 * (1 - turn) -
    (52 * Math.cos(radians) + 161.5 * Math.sin(radians)) * zoom +
    (wide ? 161.5 : 0) * open;
  const { style } = stage;
  style.setProperty(
    '--position',
    `translate3d(${dx}px,${-14 * pull + 19 * turn}px,${136 * pull - 241 * turn}px) scale3d(${zoom},${zoom},${zoom}) rotateY(${-90 * turn}deg)`,
  );
  style.setProperty('--swing', `${-178 * open}deg`);
  style.setProperty('--boards', p > 0.18 ? 'visible' : 'hidden');
  style.setProperty('--others', String(1 - ease((p - 0.155) / 0.26)));
  style.setProperty('--mast', `translateY(${-10 * pull}px) scale(${1 - 0.12 * pull})`);
  style.setProperty('--prompt', String(1 - pull));
  style.setProperty('--shadow', String(turn));
  style.setProperty('--spread', String(1 + open * (wide ? 1 : 0.12)));
  style.setProperty('--light', String(0.56 + 0.44 * ease(open * 1.55)));
  style.setProperty('--back', String(ease((p - 0.8) / 0.2)));
}

export const MainPage = () => {
  const library = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'opening' | 'open' | 'closing'>('idle');
  const progress = useRef(0);
  const lastSpine = useRef<HTMLButtonElement | null>(null);
  const opened = phase === 'open';

  useLayoutEffect(() => {
    if (selected === null) document.documentElement.scrollTop = 0;
    const shelf = library.current!;
    const scene = stage.current!;
    const resize = () => {
      const compact = shelf.clientWidth >= 480 && shelf.clientHeight < 650;
      const scale = compact
        ? Math.min((shelf.clientWidth - 32) / 760, (shelf.clientHeight - 28) / 526, 1.1)
        : Math.min((shelf.clientWidth - 12) / 420, (shelf.clientHeight - 10) / 820, 1.27);
      scene.style.setProperty('--scale', String(scale));
      scene.classList.toggle('compact', compact);
      scene.classList.toggle('wide', !compact && shelf.clientWidth > 780 * scale);
      if (selected !== null) pose(scene, selected, progress.current);
    };
    resize();
    // Mobile browsers can update svh after the window resize event.
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(resize);
      observer.observe(shelf);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [selected]);

  useLayoutEffect(() => {
    const scene = stage.current!;
    if (selected === null) {
      lastSpine.current?.focus({ preventScroll: true });
      return;
    }
    if (phase === 'open') {
      scene.querySelector<HTMLAnchorElement>('.start')?.focus({ preventScroll: true });
      return;
    }
    const closing = phase === 'closing';
    const duration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 0
      : closing
        ? 950
        : 1750;
    const start = performance.now();
    let frame: number;
    const animate = (time: number) => {
      const fraction = duration ? Math.max(0, Math.min(1, (time - start) / duration)) : 1;
      progress.current = closing ? 1 - fraction : fraction;
      pose(scene, selected, progress.current);
      if (fraction < 1) frame = requestAnimationFrame(animate);
      else if (closing) {
        setSelected(null);
        setPhase('idle');
      } else setPhase('open');
    };
    animate(start);
    return () => cancelAnimationFrame(frame);
  }, [phase, selected]);

  useEffect(() => {
    if (!opened) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPhase('closing');
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [opened]);

  return (
    <main className="MainPage" id="main-content">
      <div className="frame">
        <Corners />
      </div>
      <div className="Library" ref={library}>
        <div className="stage" ref={stage}>
          <header className="mast">
            <div className="orn" aria-hidden="true">
              NADAPSEO
            </div>
            <h1 className="brand">나답서</h1>
            <div className="english" lang="en">
              The Book of Self
            </div>
          </header>
          <div className="cast" />
          <div className="shelf" />
          <nav className="scene" aria-label="나답서 전집">
            {volumes.map((v, i) => {
              const active = i === selected;
              return (
                <div key={v.id} className={`book ${v.id}${active ? ' active' : ''}`}>
                  <button
                    type="button"
                    className="spine cloth"
                    aria-label={v.title + ' 펼치기'}
                    aria-expanded={active}
                    disabled={selected !== null}
                    onClick={(event) => {
                      lastSpine.current = event.currentTarget;
                      setSelected(i);
                      setPhase('opening');
                    }}
                  >
                    <span className="trim">
                      <span className="num">{v.number}</span>
                      <img className="sig" alt="" src={`/images/library/${v.id}.svg`} />
                      <span className="vert">
                        {[...v.title].map((t) => (
                          <span key={t}>{t}</span>
                        ))}
                      </span>
                      {flourish}
                      <em>{v.spine}</em>
                      <img className="imprint" alt="" src="/images/library/imprint.svg" />
                    </span>
                  </button>
                  {active && (
                    <>
                      <div className="backboard cloth" />
                      <div className="face">
                        <div className="textblock">
                          <div className="side" />
                          <section className="paper" aria-hidden={!opened}>
                            <div className="cap">Chapter {v.number}</div>
                            <img
                              className="plate"
                              alt=""
                              src={
                                v.id === 'horoscope'
                                  ? '/images/library/atlas.svg'
                                  : `/images/library/${v.id}.webp`
                              }
                            />
                            <h2>{v.chapter}</h2>
                            <p>{v.intro}</p>
                            {opened && (
                              <Link
                                className="start"
                                to={'/' + v.id}
                                viewTransition={
                                  v.id === 'fortune' &&
                                  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
                                }
                              >
                                {v.action} →
                              </Link>
                            )}
                          </section>
                        </div>
                        <div className="leaf" aria-hidden="true">
                          <div className="cover cloth">
                            <Corners />
                            <div className="vol">VOL. {v.number}</div>
                            <strong>{v.title}</strong>
                            <img
                              className="plate"
                              src={
                                v.id === 'horoscope'
                                  ? '/images/library/horoscope.svg'
                                  : `/images/library/${v.id}-cover.webp`
                              }
                              alt=""
                            />
                            <div className="en">{v.english}</div>
                            {flourish}
                            <div className="small">나답서</div>
                          </div>
                          <div className="lining">
                            <div className="paper">
                              <div className="en">The Book of Self</div>
                              <img className="bouquet" alt="" src="/images/library/flowers.webp" />
                              <div className="small">나답서</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="prompt" aria-hidden={selected !== null}>
            오늘은 어떤 책을 펼쳐볼까요?{flourish}
          </div>
          <button type="button" className="close" disabled={!opened} onClick={() => setPhase('closing')}>
            ← 책장으로 돌아가기
          </button>
        </div>
      </div>
      <LibraryDictionary />
      <Link className="BookLink" to="/book">나의 운명 종합서 · 사주와 별자리 함께 읽기 →</Link>
      <Footer showCoffeeLink />
    </main>
  );
};
