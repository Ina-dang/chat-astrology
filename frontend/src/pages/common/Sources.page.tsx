import { Footer, Headers, Sections } from '@/components';

const SourcesPage = () => (
  <main className="Pages PrivacyPage">
    <Headers title="계산·카드 출처" />
    <Sections>
      <h2>사주 명식</h2>
      <p>한국 음양력 변환과 민간시 날짜의 일진 대조에는 <a href="https://github.com/usingsky/korean_lunar_calendar_js">korean-lunar-calendar</a>를, 절기와 사주팔자 계산에는 MIT 라이선스의 <a href="https://github.com/6tail/lunar-typescript" target="_blank" rel="noreferrer">lunar-typescript 1.8.6</a>을 사용합니다. 결과 화면에는 계산 엔진과 버전을 함께 표시합니다.</p>
      <p>출생지의 시간대 이력을 적용해 같은 순간의 절입을 비교합니다. 출생지와 출생 시각을 모두 입력하면 일주와 시주에 진태양시를 기본 적용합니다. 출생지를 생략하면 한국 현지 시각을 사용합니다. 일주는 기본적으로 자정에 바뀌며, 계산 방식에서 23시로 변경할 수 있습니다. 한국 절기 대조 예시는 <a href="https://astro.kasi.re.kr/kor/life/post/calendarData?year=2024">한국천문연구원 달력자료</a>에서 확인하세요.</p>

      <p><a href="https://zh.wikisource.org/wiki/三命通會/卷五">《삼명통회》 권5</a>에서 일간을 기준으로 관계를 읽는 방식을 참고했습니다. 지장간과 십성은 계산 엔진의 배열을 따르며 첫 지장간을 본기로 읽습니다. 생활 예시와 질문은 나답서의 해설입니다.</p>
      <p>월령과 십성의 전통적 해석은 <a href="https://zh.wikisource.org/zh-hant/淵海子平大全">《연해자평대전》</a>과 함께 살펴볼 수 있습니다. 강약의 세 단서와 신살은 간이 비교용입니다. AI는 매번 원전이나 인터넷을 검색하지 않습니다.</p>
      <p>신살 기준은 <a href="https://doc.8-codes.com/docs/lecture/19/">정해 만세력의 십이신살</a>, <a href="https://www.hongsimdang.kr/blog/사주보는법/saju-guiin-8-guide">홍심당 귀인 조견표</a>, <a href="https://bubudev.com/saju/guide/shinsal/">신살과 공망 표</a> 등을 참고해 선택했습니다. 강약과 용신 후보, 사주와 별자리의 공통점은 서비스 자체 비교 규칙입니다. 예측 정확도를 뜻하지 않습니다.</p>
      <h2>출생지 검색</h2>
      <p>국내 행정구역과 해외 주요 도시의 대표 좌표는 기존 목록에 <a href="https://www.geonames.org/export/">GeoNames</a> 자료를 선별해 더하고 지명을 한글로 정리했습니다. 추가 자료는 <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>을 따릅니다. 실제 출생지와 차이가 있다면 좌표와 시간대를 직접 입력할 수 있습니다.</p>
      <h2>별자리 출생 차트</h2>
      <p><a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a>으로 지구 중심의 열대황도 위치를 계산합니다. 키론은 <a href="https://ssd.jpl.nasa.gov/horizons/manual.html">NASA JPL Horizons</a>의 태양 중심 위치를 30일 간격으로 받아 여섯 점을 보간한 근삿값입니다. 북교점은 진 노드, 릴리스는 평균 달 원지점입니다.</p>
      <p>플라시두스 하우스는 출생지의 항성시와 위도로 구합니다. 극지방 등 계산이 불안정한 위도에서는 결과를 보류합니다. 위치와 시각이 조금만 달라져도 하우스가 달라질 수 있습니다.</p>
      <p>합·사각·삼각·대립의 허용 오차는 8°, 태양이나 달이 포함되면 10°입니다. 육각과 태양·달을 제외한 보조점 및 축 관련 각은 5°입니다. 전후 1분의 위치 변화로 하루 속도와 각의 접근·이탈을 추정합니다. 평균 대비 85% 미만은 느림, 115% 초과는 빠름으로 표기합니다.</p>
      <p>변곡점은 출생 차트와 이동 천체의 각을 기준으로 고른 성찰용 시기입니다. 주제와 질문은 나답서의 상징 해설입니다.</p>
      <h2>타로 카드</h2>
      <p>리딩은 메이저·마이너 아르카나를 포함한 78장 Rider–Waite–Smith 덱을 사용합니다. 카드 순서와 정·역방향은 브라우저에서 한 번 결정한 뒤 결과까지 유지됩니다.</p>
      <p>한국어 키워드는 MIT 라이선스의 <a href="https://github.com/fortune-org/fortune-platform" target="_blank" rel="noreferrer">Fortune Platform</a> 자료를 바탕으로 다듬었습니다. 카드 이미지 출처는 <a href="https://commons.wikimedia.org" target="_blank" rel="noreferrer">Wikimedia Commons</a>이며, 1909년 Rider–Waite–Smith 이미지의 공개 자료를 사용합니다.</p>

      <p>그림의 상징은 A. E. 웨이트와 패멀라 콜먼 스미스의 <a href="https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot">《The Pictorial Key to the Tarot》</a>를 참고했습니다. 방향별 풀이와 질문은 나답서에서 작성했습니다. 세 장은 과거의 배경, 현재의 선택, 앞으로 살펴볼 가능성 순으로 연결합니다.</p>
      <h2>검증 범위</h2>
      <p>자동 검증은 양력, 음력, 윤달, 출생시간 미상, 잘못된 날짜와 미래 날짜, 78장 카드 데이터와 정·역방향을 다룹니다. 명리 해석은 학파에 따라 달라질 수 있으며 외부 명리 전문가의 전수 감수는 아직 완료되지 않았습니다.</p>
      <p><a href="https://github.com/Ina-dang/chat-astrology/blob/main/THIRD_PARTY_NOTICES.md" target="_blank" rel="noreferrer">전체 오픈소스 고지 보기</a></p>
    </Sections>
    <Footer />
  </main>
);

export { SourcesPage };
