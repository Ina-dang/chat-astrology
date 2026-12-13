import { ClipboardShareButton, KakaoShareButton, TwitterShareButton } from '@/components/features';

interface SharedButtonsProps {
  compact?: boolean;
  label?: string;
  text?: string;
  title?: string;
  url?: string;
}

const SharedButtons: React.FC<SharedButtonsProps> = ({
  text = '나답서에서 나의 운세를 확인해 보세요.',
  title = '나답서 | 사주·타로·포춘쿠키',
  compact = false,
  label = '행운 나누기',
  url = location.href,
}) => {
  const buttons = (
    <div className="ShareButtons">
      <KakaoShareButton text={text} title={title} url={url} />
      <TwitterShareButton text={text} url={url} />
      <ClipboardShareButton text={text} url={url} />
    </div>
  );

  if (compact) {
    return (
      <div className="InlineShare" role="group" aria-label="결과 공유">
        <span>{label}</span>
        {buttons}
      </div>
    );
  }

  return (
    <article className="SharedButtons">
      <h4>결과 공유</h4>
      <p>개인정보를 뺀 요약과 다시 보기 링크를 보냅니다.</p>
      {buttons}
    </article>
  );
};

export { SharedButtons };
