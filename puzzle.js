// 낱말 목록과 퍼즐 생성기. 같은 단계 번호는 언제나 같은 퍼즐을 만든다.
// 뜻이 애매하거나 아이들에게 어색한 낱말은 뺀다
const DROP = new Set(['모이', '본관', '가수왕', '사주', '기수', '수지', '자수', '자기', '지수', '대기', '기대', '사기', '소주']);
const WORD_TEXT = `
가방 가수 가족 가을 가위 가구 가게 가격 가사 가로수 가스레인지 간식 감자 감기 강물 강아지 개구리 거리 거울 거미 거북이 건강 건물 겨울 결혼 경찰 경기 계단 계절 고기 고래 고양이 고향 공부 공원 공기 공주 공책 과일 과자 교실 교회 교과서 구름 국수 군인 귀신 귤나무 그림 그네 기린 기차 기억 기술 기자 김밥 김치 꽃병 꿀벌
나무 나비 나라 낙타 날씨 남자 남산 냄비 냉장고 노래 노을 놀이터 농구 농부 눈사람 뉴스
다리 단어 달력 달걀 당근 대학 대문 도시 도서관 도로 독서 돈가스 동물 동생 동화 두부 딸기
라디오 라면
마음 마을 마술 만두 말씀 망치 머리 모자 목도리 무지개 문제 문어 물감 물고기 미술 미소 민속
바다 바지 바람 반지 발가락 방학 배추 버스 벌레 별자리 병원 보물 보리 봄비 부모 부엌 비누 비행기 빗자루 빵집
사과 사람 사랑 사자 사진 산책 상자 새우 생선 생일 선물 선생님 설탕 소나무 소풍 손수건 송아지 수박 수영 수학 숙제 숟가락 시계 시장 시간 식사 신문 신발 실수
아기 아이 안경 야구 양말 양파 어린이 어머니 얼굴 여름 여행 연필 영화 오리 오이 우산 우유 운동 원숭이 음악 의자 이름 이불 인형 일기
자동차 자전거 장갑 장미 전화 정원 제비 조개 주사 주스 지도 지구 지갑 지하철 집게
차표 참새 창문 채소 책상 천사 청소 초대 축구 치마 치약 친구 칠판
카메라 커피 컴퓨터 코끼리 콩나물
태양 토끼 토마토 통장
파도 포도 피아노 필통
하늘 학교 학생 한글 할머니 할아버지 해바라기 햄버거 호랑이 호수 화분 휴지
사계절 수영장 운동장 시소 구두 다람쥐 거위 비둘기 여우 사슴 노루 미역 김장 송편 떡국 단풍 소나기 무대 박수 가지 오징어 고구마 옥수수 참외 자두 대추 호두 땅콩 우체국 소방관 의사 간호사 요리사 화가 가수왕 주머니 바구니 지우개 가위바위보 도시락 일요일 월요일 수요일 목요일 금요일 토요일 화요일

가수 가지 가로 가면 가루 가마 고추 고무 고개 고장 공기 공항 공장 구멍 구두 국어 국가 기름 기분 기도 기사 기온 나이 나물 나사 노인 노트 누나 눈물 다음 대화 도장 도마 도자기 동네 동전 두유 마차 마루 머리띠 모기 모래 모양 목수 무게 무릎 문자 미래 미용실 바위 반달 방석 배구 배우 보자기 부자 부채 비밀 사다리 사장 사탕 사슴 상어 새벽 서울 소리 소금 소원 수건 수레 수도 수첩 시인 시민 식당 신호 아들 아빠 엄마 안개 약국 어깨 연기 연못 오늘 오후 오전 우리 우정 유리 은행 의사 이사 이마 인사 자리 자석 자유 장난감 저녁 전기 정답 제주도 조각 주말 주인 지붕 지하 차도 창고 천장 체조 초록 추석 치즈 코트 타조 탁구 통로 파리 편지 풍선 하마 학원 한복 해변 해녀 행복 허리 호박 화장실 회사 휴가 기구 도구 가구점 수리 자수 사기 기수 수지 지수 주사기 사주 이자 자기 기자 대기 기대 사이 이사장 장사 사장님 대장 시대 대사 사과나무 나무꾼 꾼 소주 주소 고사리 리본 본관 관광 광고 고모 모자이크 이모 모이 이웃 우주 주전자 자연 연주 주차 차고 고속도로 로봇 차례 예절 절구 구슬 슬픔 기쁨 마술사 사진기 기념일 일출 출구 구급차 차량 양치 치과 과학 학자 자판기 기타 타자 자두나무 무용 용기 기러기 기린 인어 어부 부산 산수 수산물 물건 건전지 지렁이 이빨 빨래 대나무 무궁화 화산 산타 타이어 어항 항구 구름다리

가로등 가마솥 가시밭 간장독 감나무 강낭콩 개나리 개울가 거북선 거짓말 건축가 게시판 겨울잠 경찰서 계란빵 고등어 고무신 곰인형 공룡알 과수원 관광지 교과목 구두약 굴뚝새 귀걸이 그림자 그림책 기념품 기차역 김장독 꽃다발 꿀단지 나뭇잎 나침반 낚싯대 남대문 내리막 노란색 노래방 녹색불 농구공 눈썰매 늦가을 다리미 단풍잎 달팽이 대나무 대통령 도깨비 도라지 도토리 돋보기 동물원 동대문 두더지 떡볶이 라디오 마늘빵 마법사 막대기 만화책 멍멍이 메뚜기 모래성 모기장 목욕탕 문방구 물방울 미끄럼 미술관 민들레 바나나 박물관 반딧불 발자국 밤하늘 방울새 백두산 벚꽃길 보름달 보물섬 볶음밥 봉숭아 부엉이 북극곰 비빔밥 비행장 빨간색 빨래판 뻐꾸기 사마귀 산딸기 산토끼 삼겹살 상추쌈 생일상 선풍기 설거지 세탁기 소방서 소시지 손수레 송사리 수박씨 수영복 시냇물 시래기 식물원 신호등 씨름판 아랫목 아저씨 알사탕 야구장 약수터 양배추 얼룩말 여름밤 오두막 오솔길 올챙이 외갓집 우체통 운동화 원두막 은하수 이야기 인절미 일기장 자가용 자장면 잠자리 장미꽃 저금통 전화기 젓가락 제비꽃 조각배 조랑말 종이배 줄넘기 진달래 짜장면 참기름 책가방 책꽂이 초가집 초콜릿 축구공 축구장 코뿔소 콩국수 탁구공 태극기 토끼풀 팥빙수 편의점 포도밭 풍뎅이 피라미 한라산 할미꽃 화장대 회오리 가을운동 공기놀이 구슬치기 김치찌개 놀이동산 대보름날 도시락통 동물병원 된장찌개 딸기우유 무궁화꽃 미끄럼틀 바다거북 바이올린 백설공주 보물찾기 비눗방울 사과나무 사방치기 샌드위치 생일파티 소꿉놀이 수박화채 술래잡기 스파게티 시골버스 신데렐라 아기돼지 아이스티 어린이집 여름방학 오토바이 우주여행 윷놀이판 인어공주 제기차기 주말농장 줄다리기 지하철역 초등학교 초등학생 캠핑의자 텔레비전 피노키오 피라미드 할머니집 해바라기 놀이기구 단풍나무 대한민국 동화나라 은행나무 겨울방학 가족여행 별자리표 과학상자 미술시간 음악시간 체육시간 점심시간 쉬는시간
`.trim();
const uniqWords = (text, min, max) => text.trim().split(/\s+/).filter((w, i, a) => w.length >= min && w.length <= max && !DROP.has(w) && a.indexOf(w) === i);
const WORD_SECTIONS = WORD_TEXT.split(/\n\s*\n/); // [0] 기본 낱말 · [1] 이어 만든 짧은 낱말 · [2] 3~4글자 낱말
const WORDS = uniqWords(WORD_TEXT, 2, 4);
// 1~2단계는 [1]번 묶음(뜻이 어려운 낱말이 섞인 곳)을 빼고 쉬운 낱말만 쓴다
const WORDS_BASIC = uniqWords(WORD_SECTIONS[0] + ' ' + (WORD_SECTIONS[2] || ''), 2, 4);

// 4단계부터 판마다 1~2개 나오는 긴 낱말 (5~6글자)
const LONG = `
가스레인지 가위바위보 아이스크림 크리스마스 엘리베이터 오케스트라 다이아몬드 오렌지주스 토마토주스 바나나우유 아이스하키 개구리왕자 고무줄놀이 김치볶음밥 자동판매기 해바라기씨 무궁화꽃 소방자동차
에스컬레이터 롤러스케이트 스케이트보드 어린이대공원 초콜릿케이크
`.trim().split(/\s+/).filter((w, i, a) => w.length >= 5 && w.length <= 6 && a.indexOf(w) === i);

// ---------- 주제별 라운드 (5×5~7×7 작은 판, 낱말 4~6개) ----------
// 퍼즐 데이터 버전: 낱말 목록이나 생성 규칙이 바뀌면 올린다. 방장과 버전이 다르면 새로고침 안내를 띄운다.
const PUZZLE_VER = 2;
const TOPIC_TEXT = {
  음식: `김치 김밥 라면 만두 떡국 떡볶이 비빔밥 불고기 갈비 삼겹살 냉면 국수 칼국수 우동 짜장면 짬뽕 탕수육 볶음밥 김치찌개 된장국 미역국 순두부 두부 계란 달걀 계란말이 감자 고구마 옥수수 호박 당근 오이 배추 양파 마늘 고추 버섯 콩나물 시금치 사과 포도 딸기 수박 참외 바나나 복숭아 자두 앵두 키위 망고 레몬 토마토 피자 치킨 햄버거 샌드위치 식빵 케이크 과자 사탕 초콜릿 우유 주스 커피 녹차 식혜 수정과 송편 약과 호떡 붕어빵 순대 어묵 튀김 핫도그 소시지 치즈 버터 설탕 소금 간장 된장 고추장 참기름 생선 고등어 오징어 새우 조개 미역 멸치 갈치 꽁치 참치 연어 돈가스 카레 주먹밥 샐러드 스테이크 찐빵 꽈배기 도넛 쿠키 젤리 팝콘 콜라 사이다 수제비 잡채 전복 갈비탕 삼계탕 감자탕 누룽지 보리차 감귤 대추 호두 땅콩 김치전 감자전 파전 떡갈비 계란빵 고구마맛탕 호박죽 팥죽 전복죽 비빔국수 잔치국수 오이소박이 깍두기 총각김치 볶음김치 김치볶음 고기만두 군만두 물만두 찐만두 카레라이스 오므라이스 핫케이크 치즈케이크`,
  동물: `강아지 고양이 토끼 사자 호랑이 코끼리 기린 하마 여우 늑대 사슴 노루 다람쥐 원숭이 고릴라 판다 코알라 캥거루 낙타 얼룩말 돼지 염소 오리 거위 병아리 참새 비둘기 까치 까마귀 독수리 부엉이 올빼미 펭귄 타조 앵무새 공작 백조 두루미 제비 개구리 두꺼비 거북이 악어 도마뱀 고래 상어 돌고래 문어 오징어 낙지 새우 가재 조개 불가사리 해파리 금붕어 잉어 붕어 나비 개미 잠자리 매미 메뚜기 무당벌레 거미 모기 파리 사마귀 반딧불이 달팽이 지렁이 고슴도치 너구리 수달 박쥐 두더지 햄스터 물개 표범 치타 들소 젖소 송아지 망아지 아기곰 반달곰 북극곰 불곰 흰곰 바다사자 바다표범 바다거북 바다코끼리 호랑나비 꿀벌 말벌 일벌 여왕벌 장수풍뎅이 사슴벌레 쇠똥구리 집게벌레 소금쟁이 물방개 올챙이 도롱뇽 카멜레온 이구아나 코브라 구렁이 살모사 오소리 족제비 청설모 하이에나 미어캣 알파카 라마 코뿔소`,
  스포츠: `축구 야구 농구 배구 탁구 테니스 골프 수영 스키 스케이트 썰매 태권도 유도 씨름 권투 레슬링 펜싱 양궁 사격 역도 체조 마라톤 달리기 줄넘기 줄다리기 피구 족구 하키 럭비 볼링 당구 배드민턴 등산 자전거 승마 요트 카누 조정 서핑 다이빙 육상 높이뛰기 멀리뛰기 이어달리기 계주 투수 타자 포수 홈런 안타 도루 골키퍼 공격수 수비수 심판 감독 선수 응원 경기 경기장 운동장 체육관 수영장 골대 그물 배트 라켓 셔틀콕 호루라기 메달 금메달 은메달 동메달 우승 결승 준결승 올림픽 월드컵 시합 반칙 득점 패스 드리블 덩크 스파이크 서브 페널티 코너킥 프리킥 축구공 야구공 농구공 배구공 탁구공 골프공 응원단 주장 리그 축구장 야구장 농구장 배구장 탁구장 골프장 스키장 빙상장 볼링장 당구장 탁구대 농구대 야구모자 축구화 운동화 수영복 수영모 경기복 유니폼 출전 선발 교체 연장전 승부차기 결승전 준결승전 개막전 결승골 동점골 역전골 자책골 만루 삼진 볼넷`,
  생활상식: `냉장고 세탁기 청소기 선풍기 에어컨 밥솥 냄비 프라이팬 주전자 접시 그릇 숟가락 젓가락 포크 도마 국자 수건 비누 치약 칫솔 샴푸 휴지 거울 우산 시계 달력 안경 지갑 열쇠 가방 신발 양말 장갑 모자 목도리 이불 베개 침대 소파 의자 책상 옷장 서랍 창문 커튼 전등 형광등 전구 콘센트 리모컨 텔레비전 라디오 전화기 휴대폰 충전기 건전지 계산기 가위 테이프 연필 지우개 볼펜 공책 필통 쓰레기통 빗자루 걸레 대걸레 세제 다리미 화분 체온계 반창고 구급상자 소화기 영수증 통장 신용카드 동전 지폐 택배 우체통 우표 편지 봉투 주소 계단 현관 베란다 부엌 거실 화장실 욕실 욕조 세면대 변기 수도 가스 전기 난로 보일러 손수건 물티슈 마스크 손톱깎이 면봉 빨래 빨래집게 옷걸이 행주 수세미 고무장갑 분리수거 재활용 전기요금 수도요금 가스요금 관리비 현관문 신발장 책장 식탁 냉동실 전기밥솥 정수기 가습기 제습기 공기청정기 온도계 알람시계 손전등 비상구 소화전 안전띠 신호등 횡단보도 교통카드 버스카드`,
  '자연·날씨': `하늘 구름 바람 무지개 번개 천둥 태풍 안개 서리 이슬 우박 장마 소나기 햇빛 햇살 달빛 별빛 노을 새벽 아침 저녁 한낮 여름 가을 겨울 바다 호수 연못 시냇물 폭포 계곡 바위 모래 자갈 들판 나무 나뭇잎 낙엽 단풍 열매 씨앗 뿌리 줄기 가지 소나무 대나무 은행나무 벚꽃 개나리 진달래 장미 국화 해바라기 민들레 코스모스 튤립 백합 무궁화 동백꽃 지구 우주 화산 지진 빙하 사막 초원 갯벌 파도 밀물 썰물 해변 모래사장 언덕 동굴 골짜기 고드름 눈사람 얼음 기온 습도 일기예보 봄비 봄바람 봄꽃 여름비 가을비 가을바람 겨울바람 눈보라 함박눈 싸락눈 첫눈 눈송이 빗방울 빗줄기 물방울 이슬비 가랑비 산들바람 회오리 바닷물 바닷가 산골 산꼭대기 산바람 강물 강가 냇가 시냇가 솔방울 도토리 밤나무 감나무 사과나무 배나무 꽃잎 꽃씨 꽃밭 풀밭 잔디 새싹 나비 별자리 북극성 은하수 보름달 반달 초승달 해돋이 해넘이`,
  '직업·장소': `의사 간호사 경찰 소방관 선생님 요리사 가수 배우 화가 작가 기자 군인 농부 어부 목수 미용사 약사 변호사 판사 과학자 우주인 조종사 기관사 운전사 집배원 은행원 회사원 사장 비서 상인 점원 사진사 학교 병원 약국 은행 우체국 경찰서 소방서 시장 마트 백화점 편의점 식당 빵집 서점 도서관 박물관 미술관 극장 영화관 공원 놀이터 동물원 식물원 수족관 놀이공원 공항 기차역 터미널 정류장 주차장 주유소 호텔 교회 성당 시청 구청 법원 공장 회사 사무실 미용실 세탁소 목욕탕 수영장 체육관 운동장 문구점 꽃집 철물점 가게 학원 유치원 초등학교 중학교 고등학교 대학교 대학생 고등학생 중학생 초등학생 교장 교사 학생 간호학교 소방차 경찰차 구급차 택시 버스 기차 지하철 비행기 배 소아과 치과 안과 내과 외과 한의원 동물병원 수의사 경비원 청소부 택배기사 버스기사 승무원 선장 선원 운동선수 축구선수 야구선수 피아니스트 바이올린 연주자 지휘자 시인 소설가 만화가 사진관 방송국 신문사 출판사`
};
const TOPICS = Object.keys(TOPIC_TEXT);
const TOPIC_ICON = { 음식: '🍜', 동물: '🐶', 스포츠: '⚽', 생활상식: '🏠', '자연·날씨': '🌈', '직업·장소': '🏫' };
const TOPIC_WORDS = {};
TOPICS.forEach(t => { TOPIC_WORDS[t] = TOPIC_TEXT[t].trim().split(/\s+/).filter((w, i, a) => w.length >= 2 && w.length <= 4 && !DROP.has(w) && a.indexOf(w) === i); });
// 작은 판: 7×7 안, 글자 14~20개, 낱말 4~6개
function topicSpec(topic) { return { cells: 18, minCells: 13, maxCells: 21, size: 7, reveal: 0.3, decoys: 0, minWords: 4, maxWords: 6, pool: TOPIC_WORDS[topic] }; }
const topicSeed = t => { let h = 0; for (const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 100003; };

function rngFrom(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// 난이도 1~6: 판 위 글자 수가 10, 15, 20, 25, 30, 35개 안팎
const TIERS = [
  { cells: 10, size: 6, reveal: 0.45, decoys: 0, basic: true },
  { cells: 15, size: 7, reveal: 0.42, decoys: 0, basic: true },
  { cells: 20, size: 8, reveal: 0.38, decoys: 0 },
  { cells: 25, size: 9, reveal: 0.35, decoys: 0, long: 1 },
  { cells: 30, size: 11, reveal: 0.32, decoys: 0, long: [1, 2] },
  { cells: 35, size: 12, reveal: 0.3, decoys: 0, long: [1, 2] }
];
function levelSpec(n) { return Object.assign({}, TIERS[Math.max(1, Math.min(TIERS.length, n)) - 1]); }

function tryBuild(rnd, spec) {
  const N = 40, grid = new Map(), dirs = new Map(), placed = [];
  const key = (r, c) => r * 100 + c;
  const at = (r, c) => grid.get(key(r, c));
  let minR = 99, maxR = -1, minC = 99, maxC = -1;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const pool = (spec.pool || (spec.basic ? WORDS_BASIC : WORDS)).filter(w => w.length <= spec.size).sort(() => rnd() - 0.5);

  function fits(w, r, c, d) {
    const dr = d ? 1 : 0, dc = d ? 0 : 1;
    if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1;
    let cross = 0;
    let a = Math.min(minR, r), b = Math.max(maxR, r + dr * (w.length - 1));
    let e = Math.min(minC, c), f = Math.max(maxC, c + dc * (w.length - 1));
    if (b - a + 1 > spec.size || f - e + 1 > spec.size) return -1;
    for (let i = 0; i < w.length; i++) {
      const rr = r + dr * i, cc = c + dc * i, ex = at(rr, cc);
      if (ex) {
        if (ex !== w[i]) return -1;
        if (dirs.get(key(rr, cc)).includes(d)) return -1;
        cross++;
      } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1;
    }
    return cross;
  }
  function put(w, r, c, d) {
    const dr = d ? 1 : 0, dc = d ? 0 : 1, cells = [];
    for (let i = 0; i < w.length; i++) {
      const rr = r + dr * i, cc = c + dc * i, k = key(rr, cc);
      grid.set(k, w[i]);
      dirs.set(k, (dirs.get(k) || []).concat(d));
      cells.push([rr, cc]);
      minR = Math.min(minR, rr); maxR = Math.max(maxR, rr); minC = Math.min(minC, cc); maxC = Math.max(maxC, cc);
    }
    placed.push({ word: w, cells, d });
  }

  // 긴 낱말을 몇 개 넣을지: 4단계 1개, 5~6단계 1~2개
  const wantLong = !spec.long ? 0 : Array.isArray(spec.long) ? spec.long[Math.floor(rnd() * spec.long.length)] : spec.long;
  const longs = LONG.filter(w => w.length <= spec.size).sort(() => rnd() - 0.5);
  const first = wantLong ? longs[0] : pool.find(w => w.length >= 3);
  put(first, 20, 20, 0);
  let longLeft = wantLong - (wantLong ? 1 : 0);
  const maxCells = spec.maxCells || spec.cells + 3, minCells = spec.minCells || spec.cells - 2;
  for (let step = 0; step < 40 && grid.size < spec.cells && (!spec.maxWords || placed.length < spec.maxWords); step++) {
    let chosen = null;
    // 두 글자 낱말은 전체의 4분의 1 정도까지만: 3~4글자를 먼저 시도한다
    const twos = placed.filter(p => p.word.length === 2).length;
    const allowTwo = twos < 1 + Math.floor(placed.length / 4);
    const mix = pool.slice().sort(() => rnd() - 0.5);
    const order = (longLeft > 0 ? longs.slice(1) : []).concat(allowTwo && rnd() < 0.4 ? mix : mix.filter(w => w.length >= 3).concat(allowTwo ? mix.filter(w => w.length === 2) : []));
    for (const w of order) {
      if (placed.some(p => p.word === w)) continue;
      if (grid.size + w.length - 1 > maxCells) continue;
      const opts = [];
      for (const [k, ch] of grid) {
        const r = Math.floor(k / 100), c = k % 100;
        for (let i = 0; i < w.length; i++) {
          if (w[i] !== ch) continue;
          for (const d of [0, 1]) {
            const sr = d ? r - i : r, sc = d ? c : c - i;
            const x = fits(w, sr, sc, d);
            if (x > 0) opts.push([sr, sc, d, x]);
          }
        }
      }
      if (!opts.length) continue;
      const best = Math.max(...opts.map(o => o[3]));
      chosen = [w, pick(rnd() < 0.6 ? opts.filter(o => o[3] === best) : opts)];
      break;
    }
    if (!chosen) break;
    if (chosen[0].length >= 5) longLeft--;
    else if (longLeft > 0) return null; // 긴 낱말을 못 넣었으면 다시
    put(chosen[0], chosen[1][0], chosen[1][1], chosen[1][2]);
  }
  if (grid.size < minCells || grid.size > maxCells) return null;
  if (spec.minWords && placed.length < spec.minWords) return null;
  const words = placed.map(p => ({ word: p.word, d: p.d, cells: p.cells.map(([r, c]) => [r - minR, c - minC]) }));
  return { rows: maxR - minR + 1, cols: maxC - minC + 1, words };
}

// 모든 가로·세로 이어진 칸이 실제 단어인지 확인
function verify(p) {
  const g = {};
  p.words.forEach(w => w.cells.forEach(([r, c], i) => { g[r + ',' + c] = w.word[i]; }));
  const set = new Set(p.words.map(w => w.d + w.word));
  for (const d of [0, 1]) {
    const A = d ? p.cols : p.rows, B = d ? p.rows : p.cols;
    for (let a = 0; a < A; a++) {
      let run = '';
      for (let b = 0; b <= B; b++) {
        const ch = b < B ? g[d ? b + ',' + a : a + ',' + b] : undefined;
        if (ch) run += ch;
        else { if (run.length > 1 && !set.has(d + run)) return false; run = ''; }
      }
    }
  }
  return true;
}

// topic 을 주면 주제별 작은 판, 없으면 예전 단계(1~6) 판을 만든다
function makePuzzle(n, num = 1, topic = '') {
  if (topic && !TOPIC_WORDS[topic]) topic = '';
  const spec = topic ? topicSpec(topic) : levelSpec(n);
  for (let attempt = 0; attempt < 400; attempt++) {
    const rnd = rngFrom((topic ? 7000003 + topicSeed(topic) * 131 : n * 1000003) + num * 1009 + attempt + 7);
    const p = tryBuild(rnd, spec);
    if (!p || !verify(p)) continue;
    // 칸 목록과 공개 글자 정하기
    const cells = {};
    p.words.forEach((w, wi) => w.cells.forEach(([r, c], i) => {
      const k = r + ',' + c;
      (cells[k] = cells[k] || { r, c, ch: w.word[i], words: [] }).words.push(wi);
    }));
    const list = Object.values(cells);
    p.words.forEach(w => {
      const cs = w.cells.map(([r, c]) => cells[r + ',' + c]);
      if (cs.some(x => x.given)) return;
      const cross = cs.filter(x => x.words.length > 1);
      // 2단계부터는 다른 낱말과 엇갈린 낱말이면 글자가 하나도 안 보여도 된다
      if (n >= 2 && cross.length && rnd() < 0.35) return;
      const from = cross.length && rnd() < 0.7 ? cross : cs;
      from[Math.floor(rnd() * from.length)].given = true;
    });
    const target = Math.round(list.length * spec.reveal);
    const shuffled = list.slice().sort(() => rnd() - 0.5);
    for (const x of shuffled) {
      if (list.filter(y => y.given).length >= target) break;
      x.given = true;
    }
    // 단어마다 빈칸이 하나는 남도록
    p.words.forEach(w => {
      const cs = w.cells.map(([r, c]) => cells[r + ',' + c]);
      if (cs.every(x => x.given)) {
        const ok = cs.filter(x => x.words.every(wi => p.words[wi].cells.some(([r, c]) => {
          const y = cells[r + ',' + c]; return y !== x && y.given;
        })));
        if (ok.length) ok[Math.floor(rnd() * ok.length)].given = false;
      }
    });
    const blanks = list.filter(x => !x.given).map(x => x.ch);
    const syll = [...new Set(WORDS.join('') + LONG.join(''))];
    const decoys = [];
    while (decoys.length < spec.decoys) decoys.push(syll[Math.floor(rnd() * syll.length)]);
    const tray = blanks.concat(decoys).sort(() => rnd() - 0.5);
    return { level: n, num, topic, rows: p.rows, cols: p.cols, words: p.words, cells: list.map(({ r, c, ch, given, words }) => ({ r, c, ch, given: !!given, words })), tray };
  }
  throw new Error('퍼즐을 만들지 못했어요: ' + (topic || n));
}

// ---------- 방장이 만든 퍼즐을 그대로 보내기 ----------
// 방 상태(presence) 한 개는 6,000자 안이어야 해서 짧은 문자열로 줄여 보낸다.
// w: "방향.행.열.낱말" 을 | 로 이음 · g: 칸마다 공개 글자면 1 · t: 글자 블록을 이은 문자열
function packPuzzle(p) {
  return { r: p.rows, c: p.cols, w: p.words.map(w => w.d + '.' + w.cells[0][0] + '.' + w.cells[0][1] + '.' + w.word).join('|'), g: p.cells.map(x => x.given ? 1 : 0).join(''), t: p.tray.join('') };
}
// 받은 퍼즐을 다시 만든다. 모양이 이상하면 null
function unpackPuzzle(o, level, num, topic) {
  try {
    if (!o || typeof o.w !== 'string' || typeof o.g !== 'string' || typeof o.t !== 'string') return null;
    const rows = Math.floor(+o.r), cols = Math.floor(+o.c);
    if (!(rows >= 1 && rows <= 20 && cols >= 1 && cols <= 20) || o.w.length > 1500) return null;
    const words = [];
    for (const part of o.w.split('|')) {
      const m = /^([01])\.(\d{1,2})\.(\d{1,2})\.(.{2,8})$/u.exec(part);
      if (!m) return null;
      const d = +m[1], r0 = +m[2], c0 = +m[3], word = Array.from(m[4]);
      const cells = word.map((_, i) => [r0 + (d ? i : 0), c0 + (d ? 0 : i)]);
      if (cells.some(([r, c]) => r >= rows || c >= cols)) return null;
      words.push({ word: word.join(''), d, cells });
    }
    if (words.length < 1 || words.length > 40) return null;
    const cells = {};
    for (let wi = 0; wi < words.length; wi++) {
      const w = words[wi], chars = Array.from(w.word);
      for (let i = 0; i < w.cells.length; i++) {
        const [r, c] = w.cells[i], k = r + ',' + c;
        if (cells[k] && cells[k].ch !== chars[i]) return null;
        (cells[k] = cells[k] || { r, c, ch: chars[i], words: [] }).words.push(wi);
      }
    }
    const list = Object.values(cells);
    if (o.g.length !== list.length || /[^01]/.test(o.g)) return null;
    list.forEach((x, i) => { x.given = o.g[i] === '1'; });
    const tray = Array.from(o.t);
    const blanks = list.filter(x => !x.given).map(x => x.ch).sort().join('');
    if (tray.length > 80) return null;
    // 빈칸 글자가 모두 블록에 있어야 한다
    const pool = tray.slice();
    for (const ch of blanks) { const i = pool.indexOf(ch); if (i < 0) return null; pool.splice(i, 1); }
    const p = { level, num, topic: topic || '', rows, cols, words, cells: list.map(({ r, c, ch, given, words }) => ({ r, c, ch, given, words })), tray };
    return verify(p) ? p : null;
  } catch { return null; }
}

// ---------- 오늘의 퍼즐 ----------
// 한국 시간 날짜로 단계와 문제 번호를 정한다. 같은 날은 누구에게나 같은 퍼즐이고, 요일마다 난이도가 달라진다.
const DAILY_LEVELS = [3, 1, 2, 3, 4, 5, 6]; // 일 월 화 수 목 금 토
function dailyInfo(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  const y = k.getUTCFullYear(), m = k.getUTCMonth() + 1, day = k.getUTCDate();
  const key = y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  return { key, level: DAILY_LEVELS[k.getUTCDay()], num: 1 + ((y * 372 + m * 31 + day) * 7919) % 99991 };
}
// 'YYYY-MM-DD' 날짜에서 n일 뒤(음수면 앞) 날짜
function dayShift(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0');
}

if (typeof module !== 'undefined') module.exports = { makePuzzle, verify, WORDS, WORDS_BASIC, LONG, dailyInfo, dayShift, TOPICS, TOPIC_ICON, TOPIC_WORDS, PUZZLE_VER, packPuzzle, unpackPuzzle };
