// 세계 땅부자: 판, 규칙, 행운 카드, 컴퓨터 상대. 화면은 land-ui.js, 그림은 land-art.js, 기록은 land-meta.js
// 판은 씨앗 숫자와 '둔 수'(한 수에 한 글자)만으로 똑같이 다시 만들어진다. 규칙을 바꾸면 VER 를 올린다.
// 돈의 단위는 모두 '만원'이다.
(function (root) {
  const VER = 3, N = 32, PASS = 63, CH = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
  const enc = m => CH[m], dec = c => CH.indexOf(c);
  const LEVELS = ['', '쉬움', '보통', '어려움', '고수'];

  // ---------- 판 ----------
  // 정사각형 판 32칸. 모서리: 0 출발(오른쪽 아래), 8 무인도(왼쪽 아래), 16 축제 광장(왼쪽 위), 24 공항(오른쪽 위). 변마다 7칸
  // 대문자는 색 묶음, t 관광지, k 행운 카드, b 보너스 놀이
  const START = 0, ISLE = 8, FEST = 16, PORT = 24;
  const LAY = 'S AtAkBbB I CkCCtEE F DDkDtFF P GGtGkHH'.replace(/ /g, '');
  const PRICE = [0, 10, 20, 12, 0, 14, 0, 16, 0, 18, 0, 20, 22, 20, 24, 26, 0, 28, 28, 0, 30, 20, 32, 34, 0, 36, 36, 20, 40, 0, 46, 54];
  const SIDE = [[1, 7], [9, 15], [17, 23], [25, 31]];
  // 칸에 앉는 도시(19)와 관광지(4). 숫자는 아래 이름 목록과 그림의 번호
  const CITY = [1, 2, 4, 5, 7, 9, 10, 17, 18, 12, 14, 15, 20, 21, 23, 25, 26, 28, 30], SIGHT = [3, 11, 19, 27];
  const MAPS = {
    world: { n: '세계 여행', i: '🌍', names: ',하노이,마닐라,발리,카이로,나이로비,,방콕,,델리,이스탄불,몰디브,아테네,,로마,바르셀로나,,리우,시드니,산토리니,베를린,암스테르담,,도쿄,,런던,파리,하와이,뉴욕,,서울,' },
    korea: { n: '우리나라 일주', i: '🐯', names: ',태안,목포,남이섬,강릉,속초,,안동,,전주,춘천,울릉도,수원,,공주,경주,,여수,포항,독도,울산,대전,,광주,,대구,인천,제주도,부산,,서울,' },
    space: { n: '우주 여행', i: '🪐', names: ',달,달 기지,우주 정거장,수성,금성,,화성,,포보스,화산별,별똥별 골짜기,목성,,이오,유로파,,토성,타이탄,오로라 구름,천왕성,해왕성,,명왕성,,혜성 마을,소행성 광산,무지개 은하,블랙홀,,은하 수도,' }
  };
  for (const k in MAPS) MAPS[k].names = MAPS[k].names.split(',');
  const TILES = Array.from({ length: N }, (_, i) => { const c = LAY[i]; return { i, k: i === START ? 'start' : i === ISLE ? 'isle' : i === FEST ? 'fest' : i === PORT ? 'port' : c === 'k' ? 'card' : c === 'b' ? 'bonus' : c === 't' ? 'tour' : 'city', g: /[A-H]/.test(c) && ![START, ISLE, FEST, PORT].includes(i) ? c : '', p: PRICE[i] }; });
  const GROUPS = {}; TILES.forEach(t => { if (t.g) (GROUPS[t.g] = GROUPS[t.g] || []).push(t.i); });
  const TOURS = TILES.filter(t => t.k === 'tour').map(t => t.i), LANDS = TILES.filter(t => t.g || t.k === 'tour').map(t => t.i), LINES = SIDE.map(([a, b]) => LANDS.filter(i => i >= a && i <= b));
  const SRC = (() => { let c = 0, t = 0; return TILES.map(D => D.k === 'tour' ? SIGHT[t++] : D.k === 'city' ? CITY[c++] : -1); })(); // 칸마다 이름과 그림의 번호
  const BLD = [[1, '별장', .6, .7], [2, '빌딩', 1, 1.4], [4, '호텔', 1.6, 2.4]]; // [칸, 이름, 짓는 값, 더해지는 통행료]

  // ---------- 놀이 방법 ----------
  const RULES = {
    classic: { rounds: 20, money: 300 }, quick: { rounds: 10, money: 250, deal: 3, x: 1.5 }, deal: { rounds: 15, money: 260, deal: 5, vil: 1 },
    team: { rounds: 20, money: 300, team: 1 }, cards: { rounds: 15, money: 300, cards: 1 }, boss: { rounds: 20, money: 300, boss: 1 },
    gold: { rounds: 12, money: 0, gold: 1 }, paint: { rounds: 10, money: 0, paint: 1 }
  };
  const SKILLS = {
    dice: ['주사위 달인', '🎲', '눈금 막대가 훨씬 잘 맞아요'], haggle: ['흥정꾼', '🤝', '남의 땅을 30% 싸게 사 와요'], build: ['건축가', '🏗️', '건물을 20% 싸게 지어요'], thrift: ['구두쇠', '🐷', '통행료를 20% 덜 내요'],
    pay: ['월급왕', '💼', '월급을 60% 더 받아요'], guard: ['든든이', '🛡️', '방패와 반값 카드를 들고 시작해요'], party: ['축제꾼', '🎆', '내가 여는 축제는 통행료가 한 단계 더 올라요'], lucky: ['행운아', '🍀', '카드를 뽑을 때마다 15만원을 받아요'],
    rich: ['땅부자', '👑', '통행료를 15% 더 받아요'], free: ['탈출왕', '🏝️', '무인도에 갇히지 않아요']
  };
  const HELD = { shield: ['방패', '🛡️', '나쁜 카드를 한 번 막아요'], angel: ['천사', '😇', '통행료를 한 번 안 내요'], half: ['반값', '✂️', '통행료를 한 번 반만 내요'], boat: ['구명보트', '🚤', '무인도에서 바로 나와요'] };
  // [이름, 그림, 설명, 나올 비율]
  const CARDS = {
    shield: ['방패', '🛡️', '나쁜 카드를 한 번 막아 줘요', 7], angel: ['천사', '😇', '통행료를 한 번 안 내요', 5], half: ['반값', '✂️', '통행료를 한 번 반만 내요', 7], boat: ['구명보트', '🚤', '무인도에서 바로 나와요', 5],
    home: ['출발로!', '🏁', '출발 칸으로 가서 월급을 받아요', 6], plane: ['비행기 표', '✈️', '공항으로 가요. 다음 차례에 어디든 갈 수 있어요', 6], isle: ['표류', '🌊', '무인도로 떠내려가요', 5], fwd: ['순풍', '💨', '앞으로 세 칸 가요', 6], back: ['뒷걸음', '🦀', '뒤로 두 칸 가요', 6], tofest: ['축제 구경', '🎡', '축제가 열리는 곳으로 가요', 4],
    gift: ['용돈', '🧧', '30만원을 받아요', 8], birth: ['생일 잔치', '🎂', '모두에게서 15만원씩 받아요', 6], sick: ['감기', '🤧', '약값 15만원을 내요', 5], repair: ['수리비', '🔧', '건물 하나에 5만원씩 내요', 4],
    quake: ['지진', '🌋', '상대 땅의 건물 하나를 무너뜨려요', 6], dark: ['정전', '🔌', '상대 땅 하나는 세 턴 동안 통행료가 없어요', 6], swap: ['땅 바꾸기', '🔄', '내 땅 하나와 상대 땅 하나를 바꿔요', 4], evict: ['땅 비우기', '📢', '상대 땅 하나를 주인 없는 땅으로 만들어요', 4],
    build: ['무료 공사', '🏗️', '내 땅 하나에 건물을 공짜로 지어요', 7], fest: ['깜짝 축제', '🎆', '내 땅 하나에서 축제를 열어요', 6]
  };
  // 보물 사냥과 색칠하기에서 나오는 카드
  const FUN = { again: ['한 번 더', '🎲', '주사위를 한 번 더 굴려요'], port: ['순간 이동', '🌀', '공항으로 가요. 다음 차례에 어디든 갈 수 있어요'], magnet: ['자석', '🧲', '가까운 보물 상자를 끌어와요'], pick: ['소매치기', '🧤', '1등에게서 보물 3개를 가져와요'], bomb: ['물감 폭탄', '🎨', '지금 자리 앞뒤 세 칸을 칠해요'], wash: ['소나기', '🌧️', '1등의 색 네 칸을 지워요'] };

  // ---------- 상태 ----------
  function rnd(st) { st.r = st.r + 0x6D2B79F5 | 0; let t = Math.imul(st.r ^ st.r >>> 15, 1 | st.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  const ri = (st, n) => Math.floor(rnd(st) * n), one = (st, a) => a[ri(st, a.length)];
  const mixed = (st, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // o: { m, lv, seed, seats: [{ team, skill, cpu, boss }], rounds? }
  // 욕심쟁이 대왕은 상대가 많을수록 세다: [처음 돈의 배수, 처음 땅 수, 월급]
  const BOSS = [0, [1, 1, 30], [1.3, 2, 45], [1.6, 3, 60], [2, 4, 75]];
  function create(o) {
    const R = RULES[o.m], st = { o, R, r: o.seed | 0, round: 1, rounds: o.rounds || R.rounds, turn: -1, dbl: 0, ask: null, then: null, over: false, win: [], how: '', ev: [], n: o.seats.length, chest: {}, src: SRC, infl: 1, warned: {}, moves: 0 };
    rnd(st);
    st.P = o.seats.map(s => ({ m: Math.round(R.money * (s.boss ? BOSS[o.seats.length - 1][0] : 1)), pos: 0, lap: 0, isl: 0, fly: 0, out: 0, par: 2, tre: 0, team: s.team, skill: SKILLS[s.skill] ? s.skill : '', cpu: !!s.cpu, boss: !!s.boss, h: { shield: 0, angel: 0, half: 0, boat: 0 }, paid: 0, got: 0, lms: 0 }));
    st.P.forEach(p => { if (p.skill === 'guard') p.h.shield = p.h.half = 1; });
    st.T = TILES.map(() => ({ own: -1, b: 0, lm: 0, inv: 0, fest: 1, off: 0, lock: 0 }));
    if (R.deal || R.boss) {
      const pool = mixed(st, LANDS.filter(i => TILES[i].k === 'city')), each = Math.min(R.deal || 0, Math.floor(pool.length / st.n)); let k = 0;
      st.P.forEach((p, s) => { for (let c = R.boss ? (p.boss ? BOSS[st.n - 1][1] : 0) : each; c > 0 && k < pool.length; k++) { const i = pool[k]; if (monoOf(st, s, i)) continue; const t = st.T[i]; t.own = s; t.inv = TILES[i].p; if (R.vil || p.boss) { t.b = 1; t.inv += cost(st, s, i, 1); } c--; } });
    }
    if (R.gold) for (let i = 0; i < 6; i++) spawn(st);
    turn(st, 0); return st;
  }
  const monoOf = (st, s, i) => GROUPS[TILES[i].g].every(j => j === i || st.T[j].own >= 0 && ally(st, st.T[j].own, s));
  const ally = (st, a, b) => a === b || a >= 0 && b >= 0 && st.P[a].team === st.P[b].team;
  const snap = st => ({ P: st.P.map(p => ({ m: p.m, pos: p.pos, isl: p.isl, fly: p.fly, out: p.out, par: p.par, tre: p.tre, h: Object.assign({}, p.h) })), T: st.T.map(t => Object.assign({}, t)), chest: Object.assign({}, st.chest), round: st.round, turn: st.turn, infl: st.infl });
  const emit = (st, t, d) => { st.ev.push(Object.assign({ t }, d, { s: snap(st) })); };

  // ---------- 값 계산 ----------
  const bits = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
  const owned = (st, s, f) => LANDS.filter(i => st.T[i].own >= 0 && (f ? st.T[i].own === s : ally(st, st.T[i].own, s)));
  const cost = (st, s, i, mask) => { const p = TILES[i].p, k = st.P[s] && st.P[s].skill === 'build' ? .8 : 1; return BLD.reduce((n, [b, , c]) => n + (mask & b ? Math.round(p * c * k) : 0), 0); };
  const lmCost = (st, s, i) => Math.round(TILES[i].p * 2 * (st.P[s].skill === 'build' ? .8 : 1)), takeCost = (st, s, i) => Math.round(st.T[i].inv * 2 * (st.P[s].skill === 'haggle' ? .7 : 1)), sellVal = (st, i) => Math.round(st.T[i].inv * .6);
  const SIGHTS = [0, 12, 28, 60, 60];
  const baseToll = (i, b, lm) => { const p = TILES[i].p; return Math.max(1, Math.round(lm ? p * 7.5 : BLD.reduce((n, [x, , , t]) => n + (b & x ? p * t : 0), p * .3))); };
  const mono = (st, i) => { const g = TILES[i].g, o = st.T[i].own; return !!g && o >= 0 && GROUPS[g].every(j => ally(st, st.T[j].own, o)); };
  function toll(st, i, s) { // s 가 냈을 때의 통행료 (s 를 안 주면 붙어 있는 값)
    const t = st.T[i]; if (t.own < 0 || t.off) return 0; let v;
    if (TILES[i].k === 'tour') v = SIGHTS[TOURS.filter(j => st.T[j].own >= 0 && ally(st, st.T[j].own, t.own)).length]; else v = baseToll(i, t.b, t.lm) * (mono(st, i) ? 2 : 1);
    v *= t.fest * (st.R.x || 1) * st.infl; if (st.P[t.own].skill === 'rich') v *= 1.15; if (s != null && st.P[s].skill === 'thrift') v *= .8; return Math.max(1, Math.round(v));
  }
  const assets = (st, s) => st.P[s].out ? 0 : st.P[s].m + owned(st, s, 1).reduce((n, i) => n + st.T[i].inv, 0);
  const painted = (st, s) => st.T.reduce((n, t) => n + (t.own === s ? (t.lock ? 2 : 1) : 0), 0);
  const score = (st, s) => st.R.paint ? painted(st, s) : st.R.gold ? st.P[s].tre : assets(st, s);
  const teamScore = (st, team) => st.P.reduce((n, p, s) => n + (p.team === team ? score(st, s) : 0), 0);

  // ---------- 차례 ----------
  const askFor = (st, k, p, d, then) => { st.ask = Object.assign({ k, p }, d); st.then = then; };
  function turn(st, s) {
    if (st.over) return; st.turn = s; st.dbl = 0; const p = st.P[s];
    st.T.forEach(t => { if (t.off && t.offBy === s && --t.off === 0) t.offBy = -1; }); emit(st, 'turn', { p: s });
    if (p.isl) { askIsle(st, s); return; }
    if (p.fly) { p.fly = 0; askFor(st, 'fly', s, { list: TILES.map(t => t.i).filter(i => i !== PORT) }, m => { if (m === PASS) { askRoll(st, s); return; } go(st, s, m, 1, () => land(st, s)); }); return; }
    askRoll(st, s);
  }
  const askRoll = (st, s) => askFor(st, 'roll', s, {}, m => {
    const [a, b] = dice(st, s, m); if (a === b) st.dbl++; else st.dbl = 0; emit(st, 'dice', { p: s, a, b, n: st.dbl });
    if (st.dbl >= 3) { st.dbl = 0; emit(st, 'say', { p: s, x: '더블 세 번! 너무 달려서 무인도로 가요', i: '🏝️' }); toIsle(st, s); return; }
    go(st, s, (st.P[s].pos + a + b) % N, 0, () => land(st, s));
  });
  function askIsle(st, s) {
    const fee = 20; askFor(st, 'isle', s, { fee }, m => {
      const p = st.P[s];
      if (m === 1) { p.m -= fee; p.isl = 0; emit(st, 'free', { p: s, x: '배를 불러서 나왔어요', n: fee }); askRoll(st, s); return; }
      if (m === 2) { p.h.boat--; p.isl = 0; emit(st, 'free', { p: s, x: '구명보트로 탈출!' }); askRoll(st, s); return; }
      const [a, b] = dice(st, s, 12); emit(st, 'dice', { p: s, a, b, n: 0 });
      if (a === b || --p.isl <= 0) { p.isl = 0; emit(st, 'free', { p: s, x: a === b ? '더블! 무인도 탈출!' : '드디어 배가 왔어요' }); go(st, s, (p.pos + a + b) % N, 0, () => land(st, s)); } else { emit(st, 'say', { p: s, x: `못 나갔어요. ${p.isl}번 남았어요`, i: '🏝️' }); finish(st, s); }
    });
  }
  const ZONES = [[2, 4], [5, 7], [7, 9], [10, 12]];
  function dice(st, s, m) { // m: 눈금 칸 0~3 + 홀짝(0 아무거나, 1 홀, 2 짝) * 4. 12 는 그냥 굴리기
    const z = ZONES[m & 3], par = m < 12 ? m >> 2 : 0, p = st.P[s]; if (par) p.par--;
    const aim = m < 12 && rnd(st) < (p.skill === 'dice' ? .68 : .5), ok = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if ((!par || (a + b) % 2 === par % 2) && (!aim || a + b >= z[0] && a + b <= z[1])) ok.push([a, b]);
    return one(st, ok);
  }
  function go(st, s, to, fly, then, back) { // 말을 옮긴다. 앞으로 갈 때 출발을 지나면 월급
    const p = st.P[s], path = []; let i = p.pos, pay = false;
    while (i !== to) { i = (i + (back ? N - 1 : 1)) % N; path.push(i); if (i === START && !back) pay = true; }
    p.pos = to; const got = []; let paint = [];
    if (st.R.gold) (fly ? [to] : path).forEach(j => { if (st.chest[j]) { got.push([j, st.chest[j]]); p.tre += st.chest[j]; delete st.chest[j]; } });
    if (st.R.paint) (fly ? [to] : path).forEach(j => { if (LANDS.includes(j) && paintOne(st, s, j)) paint.push(j); });
    if (pay) p.lap++; emit(st, 'move', { p: s, path, to, fly: fly ? 1 : 0, back: back ? 1 : 0, got, paint });
    if (got.length) for (let k = 0; k < got.length; k++) emit(st, 'spawn', { at: spawn(st) });
    if (pay && st.R.money) { const v = Math.round((p.boss ? BOSS[st.n - 1][2] : 30) * (p.skill === 'pay' ? 1.6 : 1)); p.m += v; emit(st, 'gain', { p: s, n: v, x: '월급' }); }
    if (pay && st.R.gold) { p.tre += 2; emit(st, 'gain', { p: s, n: 2, x: '한 바퀴' }); }
    then();
  }
  function spawn(st) { const free = TILES.map(t => t.i).filter(i => i % N && !st.chest[i] && !st.P.some(p => p.pos === i)), i = one(st, free); st.chest[i] = one(st, [1, 1, 2, 2, 3, 5]); return i; }
  function paintOne(st, s, i, lock) { const t = st.T[i]; if (t.lock || t.own === s && !lock) return false; t.own = s; if (lock) t.lock = 1; return true; }
  const toIsle = (st, s) => { const p = st.P[s]; p.pos = ISLE; st.dbl = 0; if (p.skill === 'free') { emit(st, 'isle', { p: s, free: 1 }); finish(st, s); return; } p.isl = st.R.money ? 3 : 1; emit(st, 'isle', { p: s }); finish(st, s); };
  function finish(st, s, card) { // 한 번 움직임이 끝났다. 더블이면 한 번 더
    if (st.over) return; if (st.R.cards && !card && !st.P[s].out) { draw(st, s, () => finish(st, s, 1)); return; }
    if (checkWin(st)) return; const p = st.P[s];
    if (st.dbl && !p.out && !p.isl && !p.fly) { emit(st, 'again', { p: s }); askRoll(st, s); return; } next(st);
  }
  function next(st) {
    let s = st.turn;
    do { s = (s + 1) % st.n; if (s === 0) { if (st.round >= st.rounds) { limit(st); return; } st.round++; if (st.R.money && st.round > 10 && st.round % 5 === 1) { st.infl = Math.round((st.infl + .5) * 10) / 10; emit(st, 'infl', { x: st.infl }); } } } while (st.P[s].out);
    turn(st, s);
  }

  // ---------- 도착 ----------
  function land(st, s) {
    const p = st.P[s], i = p.pos, D = TILES[i], t = st.T[i], done = () => finish(st, s);
    if (D.k === 'isle') { toIsle(st, s); return; }
    if (D.k === 'port') { p.fly = 1; st.dbl = 0; emit(st, 'say', { p: s, x: '다음 차례에 어디든 갈 수 있어요', i: '✈️' }); done(); return; }
    if (st.R.gold || st.R.paint) { funLand(st, s, D, t, done); return; }
    if (D.k === 'start') { const l = upList(st, s); if (!l.length) { done(); return; } askFor(st, 'pick', s, { why: 'start', list: l, no: 1 }, m => { if (m !== PASS) upgrade(st, s, m); done(); }); return; }
    if (D.k === 'fest') { const l = owned(st, s, 1); if (!l.length) { emit(st, 'say', { p: s, x: '아직 내 땅이 없어서 구경만 했어요', i: '🎡' }); done(); return; } askFor(st, 'pick', s, { why: 'fest', list: l, no: 1 }, m => { if (m !== PASS) festival(st, s, m); done(); }); return; }
    if (D.k === 'card') { draw(st, s, done); return; }
    if (D.k === 'bonus') { flip(st, s, done, 0, 0); return; }
    if (t.own < 0) { if (p.m < D.p) { emit(st, 'say', { p: s, x: '돈이 모자라서 못 사요', i: '💸' }); done(); return; } askFor(st, 'buy', s, { i }, m => { if (m !== PASS) { p.m -= D.p; t.own = s; t.inv = D.p; if (m) build(st, s, i, m, true); emit(st, 'buy', { p: s, i, b: m, n: t.inv }); owners(st, s); } done(); }); return; }
    if (t.own === s) { own(st, s, i, done); return; }
    if (ally(st, t.own, s)) { emit(st, 'say', { p: s, x: '우리 편 땅이라 그냥 쉬어 가요', i: '😌' }); done(); return; }
    const v = toll(st, i, s); if (!v) { emit(st, 'say', { p: s, x: '정전이라 통행료가 없어요!', i: '🔌' }); taking(st, s, i, done); return; }
    const after = () => taking(st, s, i, done);
    if (p.h.angel || p.h.half) { askFor(st, 'toll', s, { i, n: v }, m => { if (m === 1) { p.h.angel--; emit(st, 'use', { p: s, id: 'angel', n: v }); after(); } else if (m === 2) { p.h.half--; emit(st, 'use', { p: s, id: 'half', n: v }); pay(st, s, t.own, Math.ceil(v / 2), '통행료', after, i); } else pay(st, s, t.own, v, '통행료', after, i); }); return; }
    pay(st, s, t.own, v, '통행료', after, i);
  }
  // 보너스 놀이: 동전 앞뒤 맞히기. 맞힐 때마다 상금이 두 배, 틀리면 끝. 세 번까지
  function flip(st, s, done, pot, n) {
    const take = () => { if (pot) { st.P[s].m += pot; emit(st, 'gain', { p: s, n: pot, x: '보너스' }); } done(); };
    askFor(st, 'bonus', s, { pot, n }, m => {
      if (m === PASS) { take(); return; } const c = ri(st, 2), ok = c === m; pot = ok ? (pot ? pot * 2 : 20) : 0; emit(st, 'coin', { p: s, x: c, ok: ok ? 1 : 0, n: pot });
      if (!ok || n === 2) take(); else flip(st, s, done, pot, n + 1);
    });
  }
  function own(st, s, i, done) { // 내 땅에 왔을 때: 건물 더 짓기, 다 지었으면 명소
    const p = st.P[s], t = st.T[i], D = TILES[i]; if (D.k === 'tour' || t.lm) { done(); return; }
    if (t.b === 7) { const c = lmCost(st, s, i); if (p.m < c) { done(); return; } askFor(st, 'lm', s, { i, n: c }, m => { if (m === 1) { p.m -= c; mark(st, s, i, c); } done(); }); return; }
    if (!canAdd(st, s, i).length) { done(); return; }
    askFor(st, 'add', s, { i }, m => { if (m !== PASS) { const b = t.b; build(st, s, i, m); emit(st, 'build', { p: s, i, b: m, was: b }); } done(); });
  }
  function mark(st, s, i, c) { const t = st.T[i]; t.lm = 1; t.b = 7; t.inv += c; st.P[s].lms++; emit(st, 'lm', { p: s, i }); }
  const openBits = (st, s, i) => BLD.map(b => b[0]).filter(b => !(st.T[i].b & b) && (b !== 4 || st.P[s].lap > 0)); // 호텔은 한 바퀴 돈 다음부터
  const canAdd = (st, s, i) => openBits(st, s, i).filter(b => cost(st, s, i, b) <= st.P[s].m);
  function build(st, s, i, mask) { const c = cost(st, s, i, mask); st.P[s].m -= c; st.T[i].b |= mask; st.T[i].inv += c; }
  function taking(st, s, i, done) { // 통행료를 낸 뒤 그 땅을 사 올 수 있다 (명소와 관광지는 안 된다)
    const p = st.P[s], t = st.T[i]; if (st.over || p.out) { done(); return; } const n = takeCost(st, s, i); if (TILES[i].k !== 'city' || t.lm || p.m < n || t.own < 0) { done(); return; }
    askFor(st, 'take', s, { i, n }, m => { if (m !== 1) { done(); return; } const from = t.own; p.m -= n; st.P[from].m += n; t.own = s; t.fest = 1; emit(st, 'take', { p: s, i, from, n }); owners(st, s); if (st.over) return; if (canAdd(st, s, i).length && t.b !== 7) own(st, s, i, done); else done(); });
  }
  function pay(st, s, to, n, x, then, i) {
    const p = st.P[s];
    if (p.m >= n) { p.m -= n; p.paid += n; if (to >= 0) { st.P[to].m += n; st.P[to].got += n; } emit(st, 'pay', { p: s, to, n, x, i }); then(); return; }
    const l = owned(st, s, 1); if (p.m + l.reduce((v, j) => v + sellVal(st, j), 0) < n) { bust(st, s, to, n); return; }
    askFor(st, 'sell', s, { need: n - p.m, list: l, x }, m => { const v = sellVal(st, m); clearTile(st, m); p.m += v; emit(st, 'sell', { p: s, i: m, n: v }); pay(st, s, to, n, x, then, i); });
  }
  const clearTile = (st, i) => { const t = st.T[i]; Object.assign(t, { own: -1, b: 0, lm: 0, inv: 0, fest: 1, off: 0 }); };
  function bust(st, s, to, n) { const p = st.P[s]; if (to >= 0) st.P[to].m += p.m; owned(st, s, 1).forEach(i => clearTile(st, i)); p.m = 0; p.out = st.round; st.dbl = 0; emit(st, 'bust', { p: s, to, n }); finish(st, s, 1); }

  // ---------- 축제·무료 공사 ----------
  function festival(st, s, i) { const old = st.T.findIndex(t => t.fest > 1), up = st.P[s].skill === 'party' ? 1 : 0, was = st.T[i].fest; if (old >= 0 && old !== i) st.T[old].fest = 1; st.T[i].fest = Math.min(5, was > 1 ? was + 1 : 2 + up); emit(st, 'fest', { p: s, i, x: st.T[i].fest }); }
  const upList = (st, s) => owned(st, s, 1).filter(i => TILES[i].k === 'city' && !st.T[i].lm && (st.T[i].b === 7 ? st.P[s].m >= lmCost(st, s, i) : openBits(st, s, i).some(b => cost(st, s, i, b) <= st.P[s].m)));
  function upgrade(st, s, i, free) { // 출발 칸에 딱 서면 멀리 있는 내 땅에 건물 하나를 지을 수 있다
    const t = st.T[i]; if (t.b === 7) { const c = lmCost(st, s, i); if (!free) st.P[s].m -= c; mark(st, s, i, c); return; }
    const b = openBits(st, s, i).filter(x => free || cost(st, s, i, x) <= st.P[s].m).pop() || 1, c = cost(st, s, i, b), was = t.b; if (!free) st.P[s].m -= c; t.b |= b; t.inv += c; emit(st, 'build', { p: s, i, b, was });
  }

  // ---------- 행운 카드 ----------
  function draw(st, s, then) {
    const p = st.P[s], foes = LANDS.filter(i => st.T[i].own >= 0 && !ally(st, st.T[i].own, s)), soft = foes.filter(i => !st.T[i].lm), mine = owned(st, s, 1), swapMine = mine.filter(i => !st.T[i].lm);
    const can = { boat: 1, tofest: st.T.some((t, i) => t.fest > 1 && i !== p.pos), repair: mine.some(i => st.T[i].b), quake: foes.some(i => st.T[i].b || st.T[i].lm), dark: foes.length, swap: soft.length && swapMine.length, evict: soft.length, build: mine.some(i => TILES[i].k === 'city' && !st.T[i].lm), fest: mine.length };
    const l = Object.keys(CARDS).filter(k => !(k in can) || can[k]).filter(k => !HELD[k] || p.h[k] < 2).filter(k => k !== 'plane' || p.pos !== PORT); let x = rnd(st) * l.reduce((n, k) => n + CARDS[k][3], 0), id = l[0];
    for (const k of l) { x -= CARDS[k][3]; if (x <= 0) { id = k; break; } }
    if (p.skill === 'lucky') p.m += 15; emit(st, 'card', { p: s, id });
    const goTo = (to, fly, back) => { st.dbl = 0; go(st, s, to, fly, () => { if (to === p.pos && TILES[to].k === 'card') then(); else land(st, s); }, back); };
    // 상대 땅을 고르는 카드. 상대에게 방패가 있으면 막힌다
    const hit = (list, fn) => askFor(st, 'pick', s, { why: id, list }, m => { const o = st.T[m].own, d = st.P[o]; if (d.h.shield) { d.h.shield--; emit(st, 'block', { p: o, i: m, id }); } else { fn(m, o); owners(st, s); } then(); });
    if (HELD[id]) { p.h[id]++; emit(st, 'keep', { p: s, id }); then(); }
    else if (id === 'home') goTo(START, 0); else if (id === 'plane') goTo(PORT, 0); else if (id === 'fwd') goTo((p.pos + 3) % N, 0); else if (id === 'back') goTo((p.pos + N - 2) % N, 0, 1); else if (id === 'tofest') goTo(st.T.findIndex((t, i) => t.fest > 1 && i !== p.pos), 0);
    else if (id === 'isle') { if (p.h.shield) { p.h.shield--; emit(st, 'block', { p: s, id }); then(); } else toIsle(st, s); }
    else if (id === 'gift') { p.m += 30; emit(st, 'gain', { p: s, n: 30, x: '용돈' }); then(); }
    else if (id === 'birth') { let n = 0; st.P.forEach((q, j) => { if (j === s || q.out || ally(st, j, s)) return; const v = Math.min(q.m, 15); q.m -= v; n += v; }); p.m += n; emit(st, 'gain', { p: s, n, x: '생일 축하금' }); then(); }
    else if (id === 'sick') pay(st, s, -1, 15, '약값', then); else if (id === 'repair') pay(st, s, -1, mine.reduce((n, i) => n + bits(st.T[i].b), 0) * 5, '수리비', then);
    else if (id === 'quake') hit(foes.filter(i => st.T[i].b || st.T[i].lm), i => { const t = st.T[i]; let c; if (t.lm) { t.lm = 0; c = TILES[i].p * 2; } else { const b = t.b & 4 || t.b & 2 || 1; t.b &= ~b; c = cost(st, t.own, i, b); } t.inv = Math.max(TILES[i].p, t.inv - Math.round(c)); emit(st, 'quake', { p: s, i }); });
    else if (id === 'dark') hit(foes, i => { st.T[i].off = 3; st.T[i].offBy = s; emit(st, 'dark', { p: s, i }); });
    else if (id === 'evict') hit(soft, (i, o) => { st.P[o].m += sellVal(st, i); clearTile(st, i); emit(st, 'evict', { p: s, i, from: o }); });
    else if (id === 'swap') askFor(st, 'pick', s, { why: 'give', list: swapMine }, g => hit(soft, (i, o) => { st.T[g].own = o; st.T[i].own = s; st.T[g].fest = st.T[i].fest = 1; emit(st, 'swap', { p: s, i, g, from: o }); owners(st, o); }));
    else if (id === 'build') askFor(st, 'pick', s, { why: 'build', list: mine.filter(i => TILES[i].k === 'city' && !st.T[i].lm) }, i => { upgrade(st, s, i, 1); then(); });
    else if (id === 'fest') askFor(st, 'pick', s, { why: 'fest', list: mine }, i => { festival(st, s, i); then(); });
  }

  // ---------- 보물 사냥 · 색칠하기 ----------
  const leader = (st, s) => { let b = -1; st.P.forEach((p, j) => { if (j !== s && !ally(st, j, s) && (b < 0 || score(st, j) > score(st, b))) b = j; }); return b; };
  function funLand(st, s, D, t, done) {
    const p = st.P[s];
    if (st.R.gold) st.P.forEach((q, j) => { if (j !== s && !ally(st, j, s) && q.pos === p.pos && q.tre) { const v = Math.min(3, q.tre); q.tre -= v; p.tre += v; emit(st, 'steal', { p: s, from: j, n: v }); } });
    if (D.k === 'card' || D.k === 'bonus') {
      const l = st.R.gold ? ['again', 'port', 'magnet', 'magnet', 'pick', 'pick'] : ['again', 'port', 'bomb', 'bomb', 'wash'], id = one(st, l), L = leader(st, s); emit(st, 'card', { p: s, id });
      if (id === 'again') st.dbl = 1; else if (id === 'port') { p.pos = PORT; p.fly = 1; st.dbl = 0; emit(st, 'move', { p: s, path: [PORT], to: PORT, fly: 1, got: [], paint: [] }); }
      else if (id === 'magnet') { let b = -1; for (let k = 1; k < N && b < 0; k++) { if (st.chest[(p.pos + k) % N]) b = (p.pos + k) % N; else if (st.chest[(p.pos + N - k) % N]) b = (p.pos + N - k) % N; } const v = st.chest[b]; delete st.chest[b]; p.tre += v; emit(st, 'pull', { p: s, i: b, n: v }); emit(st, 'spawn', { at: spawn(st) }); }
      else if (id === 'pick') { const v = L < 0 ? 0 : Math.min(3, st.P[L].tre); if (v) { st.P[L].tre -= v; p.tre += v; } emit(st, 'steal', { p: s, from: L, n: v }); }
      else if (id === 'bomb') { const l2 = []; for (let k = -3; k <= 3; k++) { const j = (p.pos + k + N) % N; if (LANDS.includes(j) && paintOne(st, s, j)) l2.push(j); } emit(st, 'paint', { p: s, l: l2 }); }
      else if (id === 'wash') { const l2 = L < 0 ? [] : mixed(st, LANDS.filter(j => st.T[j].own === L && !st.T[j].lock)).slice(0, 4); l2.forEach(j => { st.T[j].own = -1; }); emit(st, 'wash', { p: s, l: l2 }); }
    } else if (st.R.paint && D.k === 'fest') { const l = LINES.reduce((a, b) => a.filter(j => st.T[j].own !== s && !st.T[j].lock).length >= b.filter(j => st.T[j].own !== s && !st.T[j].lock).length ? a : b).filter(j => paintOne(st, s, j)); emit(st, 'paint', { p: s, l, x: '축제! 한 줄을 모두 칠했어요' }); }
    else if (st.R.paint && LANDS.includes(D.i) && !t.lock) { paintOne(st, s, D.i, 1); emit(st, 'lock', { p: s, i: D.i }); }
    else if (st.R.gold && (D.k === 'fest' || D.k === 'start')) { p.tre += 2; emit(st, 'gain', { p: s, n: 2, x: D.k === 'fest' ? '축제 선물' : '출발 선물' }); }
    done();
  }

  // ---------- 승부 ----------
  const teamsOf = st => [...new Set(st.P.map(p => p.team))];
  function progress(st, team) { // 편마다 독점까지 얼마나 남았나
    const has = i => st.T[i].own >= 0 && st.P[st.T[i].own].team === team, full = Object.keys(GROUPS).filter(g => GROUPS[g].every(has));
    const near = Object.keys(GROUPS).filter(g => !full.includes(g) && GROUPS[g].filter(i => !has(i)).length === 1);
    return { full, tour: TOURS.filter(i => !has(i)), lines: LINES.map(l => l.filter(i => !has(i))), near };
  }
  function owners(st, s) { // 땅 주인이 바뀔 때마다: 독점 승리와 경고 (대왕과 겨룰 때는 독점 승리가 없다)
    if (st.over || st.R.boss) return; const team = st.P[s].team, g = progress(st, team); let how = '', l = [];
    if (g.full.length >= 3) { how = 'color'; l = g.full.slice(0, 3).flatMap(k => GROUPS[k]); } else { const n = g.lines.findIndex(x => !x.length); if (n >= 0) { how = 'line'; l = LINES[n]; } else if (!g.tour.length) { how = 'tour'; l = TOURS; } }
    if (how) { end(st, team, how, l); return; }
    const warn = []; g.lines.forEach(x => { if (x.length === 1) warn.push(['line', x[0]]); }); if (g.tour.length === 1) warn.push(['tour', g.tour[0]]); if (g.full.length === 2) g.near.forEach(k => warn.push(['color', GROUPS[k].find(i => st.T[i].own < 0 || st.P[st.T[i].own].team !== team)]));
    const key = team + ':' + warn.map(w => w.join()).join(';'); if (warn.length && st.warned[team] !== key) emit(st, 'warn', { p: s, l: [...new Set(warn.map(w => w[1]))], w: warn[0][0] }); st.warned[team] = warn.length ? key : '';
  }
  function checkWin(st) { if (st.over) return true; const live = [...new Set(st.P.filter(p => !p.out).map(p => p.team))]; if (live.length > 1) return false; end(st, live[0], 'bust', []); return true; }
  function limit(st) { // 정해진 바퀴가 끝나면 재산(보물, 칠한 칸)이 많은 쪽이 이긴다. avg 는 한편의 사람 수가 다를 때 평균으로 견주기
    const l = teamsOf(st).map(t => [t, teamScore(st, t) / (st.o.avg ? st.P.filter(p => p.team === t).length : 1)]).sort((a, b) => b[1] - a[1]); end(st, l.length > 1 && l[0][1] === l[1][1] ? -1 : l[0][0], 'limit', []);
  }
  function end(st, team, how, l) { st.over = true; st.ask = null; st.how = how; st.winTeam = team; st.win = st.P.map((p, i) => i).filter(i => st.P[i].team === team); emit(st, 'over', { how, l, team }); }

  // ---------- 수 두기 ----------
  function legal(st, m) {
    const a = st.ask; if (!a || !Number.isInteger(m) || m < 0 || m > 63) return false; const p = st.P[a.p];
    if (a.k === 'roll') return m < 12 && (m < 4 || p.par > 0); if (a.k === 'isle') return m === 0 || m === 1 && p.m >= a.fee || m === 2 && p.h.boat > 0; if (a.k === 'fly') return m === PASS || a.list.includes(m);
    if (a.k === 'buy') return m === PASS || m === 0 || TILES[a.i].k === 'city' && m < 8 && maskOk(st, a.p, a.i, m) && p.m >= TILES[a.i].p + cost(st, a.p, a.i, m); if (a.k === 'add') return m === PASS || m > 0 && m < 8 && maskOk(st, a.p, a.i, m) && p.m >= cost(st, a.p, a.i, m);
    if (a.k === 'bonus') return m === PASS || m === 0 || m === 1; if (a.k === 'lm' || a.k === 'take') return m === PASS || m === 1; if (a.k === 'toll') return m === 0 || m === 1 && p.h.angel > 0 || m === 2 && p.h.half > 0;
    if (a.k === 'sell') return a.list.includes(m); if (a.k === 'pick') return m === PASS ? !!a.no : a.list.includes(m); return false;
  }
  const maskOk = (st, s, i, m) => BLD.every(([b]) => !(m & b) || openBits(st, s, i).includes(b));
  function apply(st, m) { // 한 수를 두고 그동안 일어난 일을 돌려준다
    if (st.over || !legal(st, m)) return null; const f = st.then; st.ev = []; st.ask = null; st.then = null; st.moves++; f(m); return st.ev;
  }

  // ---------- 컴퓨터 상대 ----------
  function worth(st, s, i) { // 그 칸에 멈추면 얼마나 좋은가
    const D = TILES[i], t = st.T[i], p = st.P[s];
    if (st.R.gold) return (st.chest[i] || 0) * 3 + (D.k === 'card' || D.k === 'bonus' ? 2 : D.k === 'port' ? 2 : D.k === 'isle' ? -4 : 0) + st.P.reduce((n, q, j) => n + (!ally(st, j, s) && q.pos === i ? Math.min(3, q.tre) * 2 : 0), 0);
    if (st.R.paint) return D.k === 'fest' ? 8 : D.k === 'port' ? 3 : D.k === 'isle' ? -3 : D.k === 'card' || D.k === 'bonus' ? 3 : LANDS.includes(i) ? (t.lock ? 0 : t.own === s ? 2 : 3) : 0;
    if (D.k === 'start') return 30; if (D.k === 'isle') return st.round > 12 ? 5 : -15; if (D.k === 'port') return 25; if (D.k === 'fest') return owned(st, s, 1).length ? 25 : 0; if (D.k === 'card' || D.k === 'bonus') return 8;
    if (t.own < 0) return p.m >= D.p ? D.p * .9 + 8 + need(st, s, i) + need(st, -1 - s, i) * .6 : 0; if (t.own === s) return D.k === 'tour' || t.lm ? 6 : t.b === 7 ? (p.m >= lmCost(st, s, i) ? D.p * 3 : 5) : D.p * .9; if (ally(st, t.own, s)) return 4;
    const v = toll(st, i, s); return -v * (v > p.m ? 2.5 : 1) + (!t.lm && D.k === 'city' && p.m - v > takeCost(st, s, i) ? D.p * .5 + need(st, s, i) : 0);
  }
  function need(st, s, i) {
    if (st.R.boss) return 0; // 이 땅이 독점에 얼마나 중요한가. s 가 음수면 상대 편들에게 중요한 정도
    const ts = s >= 0 ? [st.P[s].team] : teamsOf(st).filter(t => t !== st.P[-1 - s].team); let v = 0;
    ts.forEach(team => { const g = progress(st, team); if (g.tour.includes(i)) v += [0, 400, 40, 10, 0][g.tour.length]; g.lines.forEach(l => { if (l.includes(i)) v += l.length === 1 ? 400 : l.length === 2 ? 45 : l.length === 3 ? 12 : 0; }); const k = TILES[i].g; if (k && g.near.includes(k)) v += g.full.length >= 2 ? 400 : 25 + g.full.length * 25; }); return v;
  }
  function danger(st, s) { let m = 0; for (let k = 2; k <= 12; k++) { const i = (st.P[s].pos + k) % N, o = st.T[i].own; if (o >= 0 && !ally(st, o, s)) m = Math.max(m, toll(st, i, s) * (6 - Math.abs(7 - k)) / 6); } return m; }
  const ZP = ZONES.map(z => { const o = Array(13).fill(0); let n = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= z[0] && a + b <= z[1]) { o[a + b]++; n++; } return o.map(x => x / n); });
  function cpu(st, lv = st.o.lv, r = Math.random) { // lv: 두는 컴퓨터의 실력 1~4
    const a = st.ask, s = a.p, p = st.P[s], T = st.T, keep = [0, .15, .5, .8, .9][lv] * danger(st, s), best = (l, f) => l.reduce((x, y) => f(y) > f(x) ? y : x), wild = r() < [0, .45, .15, .04, 0][lv];
    if (a.k === 'roll') {
      if (lv === 1 || wild) return Math.floor(r() * 4); const w = Array.from({ length: 13 }, (_, k) => k < 2 ? 0 : worth(st, s, (p.pos + k) % N)); let bm = 0, bv = -1e9;
      for (let m = 0; m < (p.par ? 12 : 4); m++) { const z = ZP[m & 3], par = m >> 2; let v = 0, n = 0, all = 0, an = 0; for (let k = 2; k <= 12; k++) { if (par && k % 2 !== par % 2) continue; v += z[k] * w[k]; n += z[k]; const q = 6 - Math.abs(7 - k); all += q * w[k]; an += q; } v = .5 * v / (n || 1) + .5 * all / an - (par ? 14 : 0); if (v > bv) { bv = v; bm = m; } } return bm;
    }
    if (a.k === 'isle') { if (p.h.boat && st.round < 14) return 2; const safe = st.R.money && st.round > 12 && danger(st, s) > p.m * .3; return !safe && p.m >= a.fee * 3 && lv > 1 ? 1 : 0; }
    if (a.k === 'fly') return best(a.list, i => worth(st, s, i) + (wild ? r() * 60 : 0) + (st.R.money && T[i].own < 0 && TILES[i].k === 'city' ? TILES[i].p * .5 : 0));
    if (a.k === 'buy' || a.k === 'add') {
      const base = a.k === 'buy' ? TILES[a.i].p : 0, imp = a.k === 'buy' ? need(st, s, a.i) + need(st, -1 - s, a.i) : 0; if (wild && imp < 100 && r() < .4) return PASS; if (base && p.m - base < keep * (imp > 60 ? 0 : 1)) return PASS;
      let m = 0; if (TILES[a.i].k === 'city') { const list = openBits(st, s, a.i).reverse(); if (lv > 1) list.forEach(b => { if (p.m - base - cost(st, s, a.i, m | b) >= Math.max(keep, 20)) m |= b; }); else list.reverse().forEach(b => { if (r() < .5 && p.m - base - cost(st, s, a.i, m | b) >= 10) m |= b; }); } return a.k === 'add' && !m ? PASS : m;
    }
    if (a.k === 'bonus') return a.pot >= 40 && r() < .6 ? PASS : r() < .5 ? 0 : 1;
    if (a.k === 'lm') return p.m - a.n >= keep * .5 ? 1 : PASS;
    if (a.k === 'take') { const imp = need(st, s, a.i) + need(st, -1 - s, a.i); if (imp >= 300) return 1; if (lv === 1) return PASS; return p.m - a.n >= keep + 40 && (imp > 20 || lv > 2 && p.m > a.n * 2.2) && !wild ? 1 : PASS; }
    if (a.k === 'toll') return p.h.angel && a.n > 30 ? 1 : p.h.half && a.n > 20 ? 2 : p.m < a.n ? (p.h.angel ? 1 : 2) : 0;
    if (a.k === 'sell') { const ok = a.list.filter(i => sellVal(st, i) >= a.need); return ok.length ? best(ok, i => -T[i].inv - need(st, -1 - s, i) * .2) : best(a.list, i => sellVal(st, i) - (T[i].lm ? 200 : 0)); }
    if (a.k === 'pick') { const w = a.why, val = i => toll(st, i) || baseToll(i, T[i].b, T[i].lm); return best(a.list, i => (wild ? r() * 300 : 0) + (w === 'give' ? -T[i].inv - need(st, -1 - s, i) * 2 : w === 'fest' ? val(i) : w === 'start' || w === 'build' ? TILES[i].p * (T[i].b === 7 ? 4 : bits(T[i].b) + 1) : w === 'dark' ? val(i) * (((i - p.pos + N) % N) < 14 ? 2 : 1) : w === 'quake' ? val(i) : T[i].inv + need(st, s, i) * 2)); }
    return 0;
  }

  // ---------- 여행 지도: 단계마다 놀이·판·상대가 정해져 있다 ----------
  const TRIP = ['classic', 'gold', 'classic', 'paint', 'deal', 'classic', 'quick', 'gold', 'cards', 'boss'], KEYS = Object.keys(MAPS);
  function stage(n) { const k = n % 10, lap = Math.floor(n / 10), m = TRIP[k]; return { m, lv: Math.min(4, 1 + Math.floor((lap + (k > 6 ? 1 : 0)) / 1.5)), map: KEYS[lap % 3], cpu: m === 'boss' ? 1 : Math.min(3, 1 + (k + lap) % 3), seed: n * 7919 + 13 }; }
  // 별: 이기면 하나, 빨리 이기거나 크게 이기면 둘·셋
  function stars(st, team) {
    if (st.winTeam !== team) return 0; if (st.how !== 'limit') return st.round <= st.rounds * .6 ? 3 : st.round <= st.rounds * .85 ? 2 : 1;
    const v = t => teamScore(st, t) / (st.o.avg ? st.P.filter(p => p.team === t).length : 1), r = v(team) / Math.max(1, ...teamsOf(st).filter(t => t !== team).map(v)); return r >= 1.8 ? 3 : r >= 1.35 ? 2 : 1;
  }
  root.LAND = { VER, SRC, N, PASS, enc, dec, LEVELS, MAPS, TILES, GROUPS, TOURS, LINES, LANDS, BLD, RULES, SKILLS, CITY, SIGHTS, HELD, CARDS, FUN, ZONES, create, apply, legal, cpu, toll, baseToll, cost, lmCost, takeCost, sellVal, openBits, assets, score, teamScore, progress, ally, mono, bits, snap, stage, stars, worth };
})(typeof window === 'undefined' ? globalThis : window);
