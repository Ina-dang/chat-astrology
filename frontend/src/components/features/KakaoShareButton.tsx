import { useEffect } from 'react';

interface KakaoShareButtonProps {
  text: string;
  title: string;
  url: string;
}

const KakaoShareButton: React.FC<KakaoShareButtonProps> = ({ text, title, url }) => {
  useEffect(() => {
    const appKey = import.meta.env.VITE_KAKAO_APP_KEY;
    if (window.Kakao && appKey && !window.Kakao.isInitialized()) {
      window.Kakao.init(appKey);
    }
  }, []);

  const handleShare = () => {
    if (window.Kakao?.isInitialized()) {
      window.Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
          title,
          description: text,
          imageUrl: new URL('/images/library/preview.png',window.location.origin).href,
          link: {
            mobileWebUrl: url,
            webUrl: url,
          },
        },
      });
      return;
    }

    alert('카카오톡 공유를 준비하지 못했습니다. 링크 복사를 이용해 주세요.');
  };

  return (
    <button
      aria-label="카카오톡으로 결과 공유"
      className="KakaoShareButton ShareButton"
      type="button"
      onClick={handleShare}
    />
  );
};

export { KakaoShareButton };
