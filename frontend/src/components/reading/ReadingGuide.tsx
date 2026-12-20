import { useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Guide, useReading } from './useReading';
import { aliases, terms, type Subject } from './terms';
import './ReadingGuide.scss';

const storageKey = 'nadapseo.reading.mode';

export function LibraryDictionary() {
  const [open, setOpen] = useState(false);
  return (
    <div className="GuideBar LibraryDictionary">
      <button type="button" className="GuideBook" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        사주 · 별자리 · 타로 용어 사전
      </button>
      {open && <Dictionary subject="사주" initial="" close={() => setOpen(false)} />}
    </div>
  );
}

function Dictionary({ subject, initial, close }: { subject: Subject; initial: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [category, select] = useState(subject);
  const [word, show] = useState(initial);
  const [query, search] = useState('');
  const normalize = (s: string) => s.toLowerCase().replace(/\s/g, '');
  const matches = (s: string) => normalize(s).includes(normalize(query));
  const matchingAliases = new Set(
    Object.entries(aliases[category])
      .filter(([alias]) => matches(alias))
      .map(([, key]) => key),
  );
  const entries = Object.entries(terms[category]).filter(
    ([name]) => matches(name) || matchingAliases.has(name),
  );

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      className="ReadingDictionary"
      ref={ref}
      aria-labelledby={title}
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div className="DictionaryPaper">
        <div className="DictionaryTitle">
          <h3 id={title}>{word || '용어 사전'}</h3>
          <button type="button" onClick={close} aria-label="용어 풀이 닫기">
            ×
          </button>
        </div>
        {word ? (
          <>
            <p>{terms[category][word]}</p>
            <button type="button" className="BrowseTerms" onClick={() => show('')}>
              다른 용어 찾기
            </button>
          </>
        ) : (
          <>
            <div className="GuideTabs" role="group" aria-label="사전 분야">
              {(Object.keys(terms) as Subject[]).map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={category === name}
                  onClick={() => {
                    select(name);
                    search('');
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="용어 검색"
              placeholder="궁금한 용어를 입력하세요"
              value={query}
              onChange={(event) => search(event.target.value)}
            />
            <div className="DictionaryList" key={category + query}>
              {entries.map(([name, text]) => (
                <details key={name}>
                  <summary>{name}</summary>
                  <p>{text}</p>
                </details>
              ))}
              {!entries.length && <p role="status">이 분야에 일치하는 용어가 없어요.</p>}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

export function ReadingGuide({ subject, children }: { subject: Subject; children: ReactNode }) {
  const [easy, setEasy] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey) !== 'expert';
    } catch {
      return true;
    }
  });
  const [entry, setEntry] = useState<{ subject: Subject; word: string } | null>(null);
  const explain = (word: string, category: Subject = subject) => setEntry({ subject: category, word });

  function change(next: boolean) {
    setEasy(next);
    try {
      sessionStorage.setItem(storageKey, next ? 'easy' : 'expert');
    } catch {
      /* Keep this page usable when storage is disabled. */
    }
  }

  return (
    <Guide.Provider value={{ easy, subject, explain }}>
      <div className="GuideBar">
        <div className="GuideTabs" role="group" aria-label="풀이 방식">
          <button type="button" aria-pressed={easy} onClick={() => change(true)}>
            쉬운 풀이
          </button>
          <button type="button" aria-pressed={!easy} onClick={() => change(false)}>
            전문 풀이
          </button>
        </div>
        <button type="button" className="GuideBook" aria-haspopup="dialog" onClick={() => explain('')}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21" />
          </svg>
          용어 사전
        </button>
      </div>
      {children}
      {entry && <Dictionary subject={entry.subject} initial={entry.word} close={() => setEntry(null)} />}
    </Guide.Provider>
  );
}

export function Term({ name, children, category }: { name: string; children?: ReactNode; category?: Subject }) {
  const { subject: current, explain } = useReading();
  const subject = category ?? current;
  const key = aliases[subject][name] ?? name;
  if (!terms[subject][key]) return <>{children ?? name}</>;
  return (
    <button
      type="button"
      className="ReadingTerm"
      aria-label={name + ' 뜻 보기'}
      aria-haspopup="dialog"
      onClick={() => explain(key, subject)}
    >
      {children ?? name}
    </button>
  );
}

// Link the first occurrence per paragraph, leaving the original text and Korean particles intact.
// Only link single-character words in explicitly labelled fields (e.g. 해 also means year).
const patterns = new Map<string, RegExp>();
function termPattern(subject: Subject, extra?: Subject) {
  const id = subject + (extra ?? '');
  let pattern = patterns.get(id);
  if (!pattern) {
    const categories = extra ? [subject, extra] : [subject];
    const words = categories.flatMap((s) => [...Object.keys(terms[s]), ...Object.keys(aliases[s])])
      .filter((word) => word.length > 1)
      .sort((a, b) => b.length - a.length)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' +'));
    pattern = new RegExp(
      '(?<![가-힣a-zA-Z])(' +
        words.join('|') +
        ')(?=(?:은|는|을|를|이|가|과|와|도|만|에|에서|의|으로|로|부터|까지|에는|에서는|보다|처럼|이나|인|이라|이에요|입니다|이란|라고|이라고|한|하고|하며|하면|하다|합니다)?(?![가-힣a-zA-Z]))',
      'g',
    );
    patterns.set(id, pattern);
  }
  return pattern;
}

const signs = '甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥';
const sounds = '갑을병정무기경신임계자축인묘진사오미신유술해';
function readSigns(text: string) {
  return text
    .replace(/([가-힣]+)\(([甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]+)\)/g, (all, korean, original: string) =>
      korean.endsWith([...original].map(c => sounds[signs.indexOf(c)]).join('')) ? korean : all)
    .replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/g, c => sounds[signs.indexOf(c)]);
}

// Expert mode keeps the glyphs. Read unpaired ones too, without doubling 정미(丁未).
function annotateSigns(text: string) {
  return text.replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]+/g, (group, index) => {
    const sound = readSigns(group);
    const before = text.slice(0, index);
    if (before.endsWith(sound + '(') && text[index + group.length] === ')') return group;
    if (text.startsWith('(' + sound + ')', index + group.length)) return group;
    return sound + '(' + group + ')';
  });
}

export function Glossed({ text, extra }: { text: string; extra?: Subject }) {
  const { subject, easy } = useReading();
  if (!easy) return <>{subject === '사주' ? annotateSigns(text) : text}</>;
  const readable = subject === '사주' ? readSigns(text) : text;
  const seen = new Set<string>();
  return (
    <>
      {readable.split(termPattern(subject, extra)).map((part, index) => {
        if (index % 2 === 0) return part;
        const name = part.replace(/ +/g, ' ');
        const category = extra && !aliases[subject][name] && !terms[subject][name] ? extra : subject;
        const key = aliases[category][name] ?? name;
        if (!terms[category][key] || seen.has(key)) return part;
        seen.add(key);
        return (
          <Term key={index} name={name} category={category}>
            {part}
          </Term>
        );
      })}
    </>
  );
}
