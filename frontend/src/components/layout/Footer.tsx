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
            <img src="/images/library/coffee.svg" width="48" height="44" alt="" />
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
