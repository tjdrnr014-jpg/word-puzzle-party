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
  const pool = (spec.basic ? WORDS_BASIC : WORDS).filter(w => w.length <= spec.size).sort(() => rnd() - 0.5);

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
  for (let step = 0; step < 40 && grid.size < spec.cells; step++) {
    let chosen = null;
    // 두 글자 낱말은 전체의 4분의 1 정도까지만: 3~4글자를 먼저 시도한다
    const twos = placed.filter(p => p.word.length === 2).length;
    const allowTwo = twos < 1 + Math.floor(placed.length / 4);
    const mix = pool.slice().sort(() => rnd() - 0.5);
    const order = (longLeft > 0 ? longs.slice(1) : []).concat(allowTwo && rnd() < 0.4 ? mix : mix.filter(w => w.length >= 3).concat(allowTwo ? mix.filter(w => w.length === 2) : []));
    for (const w of order) {
      if (placed.some(p => p.word === w)) continue;
      if (grid.size + w.length - 1 > spec.cells + 3) continue;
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
  if (grid.size < spec.cells - 2 || grid.size > spec.cells + 3) return null;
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

function makePuzzle(n, num = 1) {
  const spec = levelSpec(n);
  for (let attempt = 0; attempt < 400; attempt++) {
    const rnd = rngFrom(n * 1000003 + num * 1009 + attempt + 7);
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
    return { level: n, num, rows: p.rows, cols: p.cols, words: p.words, cells: list.map(({ r, c, ch, given, words }) => ({ r, c, ch, given: !!given, words })), tray };
  }
  throw new Error('퍼즐을 만들지 못했어요: ' + n);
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

if (typeof module !== 'undefined') module.exports = { makePuzzle, verify, WORDS, WORDS_BASIC, LONG, dailyInfo, dayShift };
