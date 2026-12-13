import { Link } from 'react-router-dom';

const Footer = ({ showCoffeeLink = false }: { showCoffeeLink?: boolean }) => {
  return (
    <footer>
      <nav className="SiteLinks" aria-label="서비스 안내">
        {showCoffeeLink && (
          <a
            className="CoffeeLink"
            href="https://buymeacoffee.com/inadang"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="개발자에게 커피 한 잔 선물하기 (새 탭)"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9h14v3a7 7 0 0 1-14 0zM17 9h1a3 3 0 0 1 0 6h-1.7M2 21h17M7 6c2-2-2-2 0-4M12 6c2-2-2-2 0-4" />
            </svg>
            개발자에게 커피 한 잔 선물하기
          </a>
        )}
        <Link to="/privacy">개인정보·서비스 안내</Link>
        <Link to="/sources">계산·카드 출처</Link>
      </nav>
      <div className="kakaoAdd">
        <ins
          className="kakaoAdArea"
          style={{ display: 'none' }}
          data-ad-unit="DAN-XtUlfyiwPrPohP8p"
          data-ad-width="380"
          data-ad-height="50"
        ></ins>
      </div>
    </footer>
  );
};

export { Footer };
