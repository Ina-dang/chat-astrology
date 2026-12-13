import { Link, useNavigate } from 'react-router-dom';

interface HeaderProps {
  title: string;
}

const Headers: React.FC<HeaderProps> = ({ title }) => {
  const navigate = useNavigate();
  return (
    <header>
      <button
        type="button"
        aria-label="이전 화면으로 이동"
        onClick={() => {
          window.history.back();
        }}
      >
        이전
      </button>
      <h1>{title}</h1>
      <Link
        to="/"
        replace
        aria-label="나답서 책장으로 돌아가기"
        onClick={(event) => {
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          // React Router counts entries from this app's first route, unlike history.length.
          const depth = window.history.state?.idx;
          if (!Number.isSafeInteger(depth) || depth <= 0) return;
          event.preventDefault();
          window.addEventListener(
            'popstate',
            () => {
              // A shared link may have started this visit on a result instead of the shelf.
              if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
                navigate('/', { replace: true });
              }
            },
            { once: true },
          );
          navigate(-depth);
        }}
      >
        책장
      </Link>
    </header>
  );
};

export { Headers };
