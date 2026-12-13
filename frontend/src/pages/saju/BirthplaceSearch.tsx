import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { searchCities } from './cities';

const mobileQuery = '(max-width: 720px), (pointer: coarse)';

type Props = {
  city: string;
  required: boolean;
  onSelect: (name: string) => void;
};

export function BirthplaceSearch({ city, required, onSelect }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const control = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const previous = useRef(city);
  const results = searchCities(draft);
  const selected = city === 'custom' ? '좌표 직접 입력' : city;
  const message = '검색 결과에서 출생지를 선택해 주세요.';

  // A phone keyboard can shrink only the visual viewport, leaving CSS vh unchanged.
  useEffect(() => {
    const field = control.current;
    if (!open || !field || !window.matchMedia) return;
    const mobile = window.matchMedia(mobileQuery);
    const viewport = window.visualViewport;
    let frame: number;

    function fitResults() {
      if (!field || !mobile.matches || document.activeElement !== input.current) return;
      const height = viewport?.height ?? window.innerHeight;
      field.style.setProperty('--place-viewport', `${height}px`);

      const rect = field.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const inputTop = rect.top - top;
      const overflow = rect.bottom - top - height + 16;
      // Do not push the input above the viewport when space is tight.
      const delta = Math.min(inputTop - 12, Math.max(0, overflow));
      if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: 'instant' });
    }

    function scheduleFit() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitResults);
    }
    const observer = new ResizeObserver(scheduleFit);
    observer.observe(field);
    scheduleFit();
    const target = viewport ?? window;
    target.addEventListener('resize', scheduleFit);
    mobile.addEventListener('change', scheduleFit);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      target.removeEventListener('resize', scheduleFit);
      mobile.removeEventListener('change', scheduleFit);
      field.style.removeProperty('--place-viewport');
    };
  }, [open]);

  function choose(name: string) {
    input.current?.setCustomValidity('');
    previous.current = name;
    onSelect(name);
    setDraft('');
    setOpen(false);
    setActive(-1);
  }

  function showList() {
    setOpen(true);
    setActive(-1);
    if (city) input.current?.select();
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      choose(previous.current);
    } else if (event.key === 'Enter' && open && (active >= 0 || draft)) {
      event.preventDefault();
      const match = active >= 0 ? results[active] : draft.trim() && results[0];
      if (match) {
        choose(match.name);
        if (window.matchMedia?.(mobileQuery).matches) input.current?.blur();
      }
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const next =
        event.key === 'ArrowDown'
          ? Math.min(active + 1, results.length - 1)
          : active < 0
            ? results.length - 1
            : Math.max(0, active - 1);
      if (results[next]) {
        setActive(next);
        requestAnimationFrame(() =>
          document.getElementById(id + '-' + next)?.scrollIntoView?.({ block: 'nearest' }),
        );
      }
    }
  }

  return (
    <div className="TimeField Birthplace">
      <div className="PlaceHeader">
        <label htmlFor={id}>출생지</label>
        <button type="button" onClick={() => choose('custom')}>
          좌표 직접 입력
        </button>
      </div>
      <div className="PlaceControl" ref={control}>
        <div className="PlaceInput">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" strokeLinecap="round" />
          </svg>
          <input
            id={id}
            ref={input}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? id + '-list' : undefined}
            aria-activedescendant={open && active >= 0 ? id + '-' + active : undefined}
            aria-describedby={id + '-hint'}
            autoComplete="off"
            spellCheck={false}
            required={required}
            placeholder="도시·지역 검색"
            enterKeyHint="search"
            value={draft || selected}
            onFocus={showList}
            onClick={showList}
            onBlur={() => setOpen(false)}
            onChange={(e) => {
              const text = e.target.value;
              e.target.setCustomValidity(text ? message : '');
              onSelect('');
              setDraft(text);
              setActive(-1);
              setOpen(true);
            }}
            onKeyDown={handleKey}
          />
          {(draft || city) && (
            <button
              type="button"
              className="PlaceClear"
              aria-label="출생지 지우기"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                choose('');
                input.current?.focus();
                setOpen(true);
              }}
            >
              ×
            </button>
          )}
        </div>
        {open && (
          <div className="PlaceMenu" onMouseDown={(event) => event.preventDefault()}>
            <div id={id + '-list'} role="listbox" aria-label="출생지 검색 결과" key={draft}>
              {results.map(({ name, english }, i) => (
                <div
                  role="option"
                  id={id + '-' + i}
                  key={name}
                  aria-selected={city === name}
                  data-active={active === i}
                  onClick={() => {
                    choose(name);
                    input.current?.blur();
                  }}
                >
                  <strong>{name}</strong>
                  <span>{english}</span>
                </div>
              ))}
            </div>
            {!results.length && (
              <p role="status">일치하는 지역이 없어요. 다른 이름을 검색하거나 좌표를 직접 입력해 주세요.</p>
            )}
          </div>
        )}
      </div>
      <span id={id + '-hint'} className="PlaceHint" role="status">
        {draft && !open ? message : !required && !city ? '선택하지 않으면 한국 현지 시각을 사용해요.' : ''}
      </span>
    </div>
  );
}
