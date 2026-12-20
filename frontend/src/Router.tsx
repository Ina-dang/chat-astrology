import { HoroscopeResult } from '@/pages/saju/HoroscopeResult';
import {ReadingBook} from '@/pages/saju/ReadingBook';
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from 'react-router-dom';
import {
  ErrorPage,
  FortunePage,
  FortuneResultPage,
  MainPage,
  PrivacyPage,
  SourcesPage,
  SajuPage,
  SajuResultPage,
  TarotPage,
  TarotResultPage,
} from './pages';

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/">
      <Route index element={<MainPage />} />
      <Route path="admin/feedback" lazy={() => import('@/pages/admin/FeedbackAdmin')} />
      <Route path="book" element={<ReadingBook/>} />
      <Route path="privacy" element={<PrivacyPage />} />
      <Route path="sources" element={<SourcesPage />} />
      <Route path="saju">
        <Route index element={<SajuPage />} />
        <Route path="result" element={<SajuResultPage />} />
      </Route>
      <Route path="horoscope">
        <Route index element={<SajuPage stars />} />
        <Route path="result" element={<HoroscopeResult />} />
      </Route>
      <Route path="fortune" element={<FortunePage />}>
        <Route path="result" element={<FortuneResultPage />} />
      </Route>
      <Route path="tarot">
        <Route index element={<TarotPage />} />
        <Route path="result" element={<TarotResultPage />} />
      </Route>
      <Route path="*" element={<ErrorPage />} />
    </Route>,
  ),
);

const Router: React.FC = () => {
  return <RouterProvider router={router} />;
};
export { Router };
