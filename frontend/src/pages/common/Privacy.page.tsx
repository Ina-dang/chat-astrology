import { Footer, Headers, Sections } from '@/components';

const PrivacyPage = () => (
  <main className="Pages PrivacyPage">
    <Headers title="개인정보·서비스 안내" />
    <Sections>
      <p className="PrivacyUpdated">마지막 업데이트: 2026년 12월 20일</p>

      <h2>나답서가 다루는 정보</h2>
      <p>
        사주와 별자리 계산에 입력한 날짜·시각·달력 종류·좌표·시간대 및 선택한 대운 계산용 성별과 계산 옵션은
        나답서 API로 전송됩니다. 나답서는 이 값을 별도 데이터베이스에 저장하지 않습니다.
      </p>
      <p>
        입력값, 선택한 타로 카드, 생성된 AI 해석은 현재 탭의 세션 저장소에 보관됩니다. 탭을 닫거나 브라우저
        저장 데이터를 지우면 삭제할 수 있습니다.
      </p>

      <h2>해석 평가</h2>
      <p>
        의견을 보내면 만족도, 선택한 사유, 직접 쓴 의견, 말투, 해석 버전, 글자 수, 접수일을
        개선 목적으로 Vercel의 비공개 저장소에 보관합니다. 접수 후 90일이 지난 첫 세계표준시(UTC)
        자정에 만료되도록 설정합니다. 평가 참여는 선택 사항입니다.
        중복 접수를 막기 위해 24시간 유효한 임의의 제출 번호를 씁니다.
        출생 정보와 해석 본문, 맞춤 질문은 첨부하지 않으며 의견은 OpenAI에 전송하지 않습니다.
        의견란에도 이름이나 연락처, 생년월일, 개인적인 사정은 적지 마세요.
      </p>
      <h2>AI 해석</h2>
      <p>
        추가 입력 전송에 동의하고 해석을 요청하면 일과 관계, 관심사, 계획, 질문란에 직접 적은 내용도 함께
        전송됩니다. 여기에 식별 정보를 적지 마세요. 추가 입력과 이를 이용한 맞춤 응답은 세션 저장소, 해석
        캐시, 공유 요약에 포함하지 않습니다.
      </p>
      <p>
        신년운세와 올해운세에서 ‘더 깊이 읽기’를 누르면 AI가 내 사주와 월별 흐름을 함께 살펴 눈여겨볼 시기와
        그 이유를 짚어줘요.
      </p>
      <p>
        사주 해석을 요청할 때만 명식·운의 흐름과 선택한 옵션을 OpenAI에 보냅니다. 출생 일시와 위치, 성별
        원문은 제외합니다.
      </p>
      <p>
        전송 정보에는 십성·오행과 명식 구조, 출생 시각 확인 여부, 대운 방향, 기준 연도와 연도별 흐름, 선택한
        주제와 말투가 포함됩니다. 신년운세와 올해운세에는 절입월 정보도 포함됩니다. 명식과 연도별 흐름에서
        출생 정보를 일부 추론할 수 있습니다. API 요청에는 저장 비활성화 설정을 사용합니다.
      </p>
      <p>
        같은 해석의 중복 요청을 줄이기 위해 서버 메모리에서 계산 요약의 해시로 최대 6시간 동안 응답을
        재사용합니다. 별자리 차트와 변곡점은 나답서 서버에서 계산합니다. 사주 AI 해석에서 별자리 함께 읽기를
        선택하고 요청할 때만 별자리·하우스·주요 각·변곡일과 노드 방식도 OpenAI에 보냅니다. 명식과 함께 보면
        출생 정보를 일부 추론할 수 있습니다. 누락이나 형식 문제가 있는 항목은 같은 자료로 한 번 더 요청할 수
        있습니다.
      </p>
      <p>
        OpenAI는 기본 설정에서 API 입력과 출력을 모델 학습에 사용하지 않지만, 악용 탐지 로그를 최대 30일
        보관할 수 있습니다.
      </p>
      <a
        href="https://platform.openai.com/docs/models/default-usage-policies-by-endpoint"
        target="_blank"
        rel="noreferrer"
      >
        OpenAI API 데이터 사용 정책
      </a>

      <h2>외부 서비스</h2>
      <ul>
        <li>Vercel은 서비스 호스팅 과정에서 접속 IP, 기기·사용 정보와 진단 로그를 처리할 수 있습니다.</li>
        <li>카카오 공유 기능과 광고 영역을 사용할 때 카카오 정책에 따른 정보가 처리될 수 있습니다.</li>
        <li>나답서는 현재 별도의 방문자 분석 도구를 사용하지 않습니다.</li>
      </ul>
      <p className="PrivacyLinks">
        <a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noreferrer">
          Vercel 개인정보 처리방침
        </a>
        <a href="https://privacy.kakao.com/policy" target="_blank" rel="noreferrer">
          카카오 개인정보 처리방침
        </a>
        <a href="https://adfit.kakao.com/info" target="_blank" rel="noreferrer">
          카카오 AdFit 안내
        </a>
      </p>

      <h2>공유와 이용 안내</h2>
      <p>
        사주 공유 요약에는 생년월일 원문을 넣지 않습니다. 별자리 복사 버튼은 차트 수치와 질문을 클립보드에
        담습니다. 외부에 붙여넣기 전에 내용을 확인해 주세요.
      </p>
      <p>
        사주와 별자리, 타로는 전통적 상징을 바탕으로 한 자기 성찰용 참고 정보입니다. 의료·법률·재정 판단이나
        전문가 상담을 대신하지 않습니다.
      </p>

      <h2>문의</h2>
      <p>
        <a href="https://github.com/Ina-dang/chat-astrology/issues" target="_blank" rel="noreferrer">
          GitHub 이슈
        </a>
        에서 오류나 개인정보 관련 문의를 남길 수 있습니다.
      </p>
    </Sections>
    <Footer />
  </main>
);

export { PrivacyPage };
