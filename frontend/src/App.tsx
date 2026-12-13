import { Router } from './Router';

function App() {
  return (
    <>
      <a
        className="SkipLink"
        href="#main-content"
        onClick={(event) => {
          // Keep keyboard focus jumps out of the browser's route history.
          const main = document.getElementById('main-content');
          if (!main) return;
          event.preventDefault();
          main.tabIndex = -1;
          main.focus({ preventScroll: true });
          main.scrollIntoView();
        }}
      >
        본문 바로가기
      </a>
      <Router />
    </>
  );
}

export default App;
