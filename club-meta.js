// 오셀로 마스터 · 오목 마스터 · 빙고 파티 · 세븐 포커 마스터 · 홀덤 마스터의 기록과 모으기: 단계 지도, 급수, 미션, 배지, 출석, 순위, 돌림판, 꾸미기, 설정
// 모두 이 기기(localStorage)에만 저장한다. 게임마다 따로 쌓고 도움표, 돌림판, 꾸미기, 설정은 이 게임들이 같이 쓴다. 창 모양은 quiz.css 의 qz- 스타일을 쓴다.
(function () {
  const R = window.DUEL, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A, D, had = {};
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }, thisWeek = () => Math.floor((today() + 3) / 7);
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원', int = v => Math.max(0, Math.floor(+v) || 0), sum = a => a.reduce((x, y) => x + y, 0);
  const NAMES = { oth2: '오셀로 마스터', omok2: '오목 마스터', bingo2: '빙고 파티', poker2: '세븐 포커 마스터', holdem2: '홀덤 마스터' }, DAILY = { oth2: '오늘의 묘수', omok2: '오늘의 묘수', bingo2: '오늘의 빙고', poker2: '오늘의 포커 땅', holdem2: '오늘의 이길 패' };
  const TM = window.TABLE_META, isTb = () => !!TM.G[kind()]; TM.KINDS.forEach(k => { NAMES[k] = TM.G[k].name; DAILY[k] = TM.G[k].daily; });
  const isPk = () => kind() === 'poker2' || kind() === 'holdem2', isDuel = () => kind() === 'oth2' || kind() === 'omok2';
  const GAME = { stars: {}, best: {}, n: {}, rate: 600, mis: { d: 0, c: {}, got: [] }, att: { last: 0, run: 0, days: [] }, wk: { w: 0, s: 0 }, fr: {}, title: '', seen: {}, streak: 0 };
  const BLANK = { g: { oth2: GAME, omok2: GAME, bingo2: GAME, poker2: GAME, holdem2: GAME }, tk: { hint: 3, undo: 3 }, wheel: 0, own: { stone: ['basic'], board: ['basic'], stamp: ['dot'], felt: ['basic'], back: ['basic'] }, use: { stone: 'basic', board: 'basic', stamp: 'dot', felt: 'basic', back: 'basic' }, night: 0, guide: 1, quick: 0, zoom: 1, dots: 1, warn: 1, calm: 0, find: 0, voice: 1, first: 0, peel: 1, four: 0, jack: 1000000, ntsort: 0, ocsort: 0 };
  TM.KINDS.forEach(k => { BLANK.g[k] = GAME; }); Object.keys(TM.SHOP).forEach(t => { BLANK.own[t] = ['basic']; BLANK.use[t] = 'basic'; });
  const save = () => A.store.set('club', D), kind = () => A.O() && NAMES[A.O().kind] ? A.O().kind : 'oth2', g = () => D.g[kind()];
  const HELP = { undo: ['무르기', 2000, '↩️'], hint: ['힌트', 3000, '💡'] };

  // ---------- 컴퓨터 상대와 급수 ----------
  const FOES = [['🐣', '삐약이'], ['🐰', '토실이'], ['🐱', '나비'], ['🐶', '복실이'], ['🦊', '꾀돌이'], ['🐼', '대나무'], ['🐯', '호랑이'], ['🦁', '사자'], ['🐲', '청룡'], ['👑', '대왕']];
  const rankOf = r => r < 1500 ? `${Math.max(1, 18 - Math.max(0, Math.floor((r - 600) / 50)))}급` : ['초단', '2단', '3단', '4단', '5단', '6단', '7단', '8단', '9단'][Math.min(8, Math.floor((r - 1500) / 100))];
  const foeRate = lv => 500 + 150 * lv;
  function rated(foe, score) { // score 1 이김, .5 비김, 0 짐. 급이 오르면 새 급을 돌려준다
    const o = g(), was = rankOf(o.rate), e = 1 / (1 + 10 ** ((foe - o.rate) / 400)); const d = Math.round(48 * (score - e)); o.rate = Math.max(600, Math.min(2600, o.rate + d)); save();
    const now = rankOf(o.rate); return { d, up: score > .5 && now !== was ? now : '' };
  }

  // ---------- 미션과 배지 ----------
  const MIS = {
    oth2: [['games', 3, '아무 놀이나 3판 하기'], ['wins', 2, '2판 이기기'], ['flip', 120, '돌 120개 뒤집기'], ['corner', 4, '귀퉁이 4곳 차지하기'], ['puz', 5, '묘수풀이 5문제 풀기'], ['stage', 2, '단계 지도 2단계 깨기'], ['daily', 1, '오늘의 묘수 풀기'], ['big', 1, '한 번에 10개 넘게 뒤집기'], ['var', 1, '특별 규칙으로 한 판 하기'], ['clean', 1, '도움 없이 한 판 이기기']],
    omok2: [['games', 3, '아무 놀이나 3판 하기'], ['wins', 2, '2판 이기기'], ['stone', 60, '돌 60개 두기'], ['four', 6, '넷 만들기 6번'], ['puz', 5, '묘수풀이 5문제 풀기'], ['stage', 2, '단계 지도 2단계 깨기'], ['daily', 1, '오늘의 묘수 풀기'], ['short', 1, '30수 안에 이기기'], ['var', 1, '특별 규칙으로 한 판 하기'], ['clean', 1, '도움 없이 한 판 이기기']],
    bingo2: [['games', 3, '아무 놀이나 3판 하기'], ['wins', 2, '2판 이기기'], ['mark', 60, '숫자 60개 칠하기'], ['line', 8, '빙고 8줄 만들기'], ['stage', 2, '단계 지도 2단계 깨기'], ['daily', 1, '오늘의 빙고 깨기'], ['perfect', 1, '한 번도 안 틀리고 끝내기'], ['power', 4, '아이템 4번 쓰기'], ['var', 2, '번호 부르기 말고 다른 놀이 2판'], ['fastest', 5, '1초 안에 칠하기 5번']],
    poker2: [['games', 3, '아무 놀이나 3번 하기'], ['hands', 20, '카드 20판 받기'], ['pots', 6, '판돈 6번 가져오기'], ['steal', 2, '모두 다이시키고 이기기 2번'], ['c2', 2, '투페어로 이기기 2번'], ['c3', 1, '트리플로 이기기'], ['line', 20, '포커 땅에서 20줄 채우기'], ['boss', 2, '포커 괴물 2마리 잡기'], ['right', 8, '퀴즈 8문제 맞히기'], ['stage', 2, '단계 지도 2단계 깨기'], ['daily', 1, '오늘의 포커 땅 깨기'], ['var', 2, '정통 말고 다른 놀이 2번']],
    holdem2: [['games', 3, '아무 놀이나 3번 하기'], ['hands', 20, '카드 20판 받기'], ['pots', 6, '판돈 6번 가져오기'], ['steal', 3, '모두 다이시키고 이기기 3번'], ['c2', 2, '투페어로 이기기 2번'], ['c4', 1, '스트레이트로 이기기'], ['allin', 1, '올인해서 이기기'], ['right', 8, '문제 8개 맞히기'], ['stage', 2, '단계 지도 2단계 깨기'], ['daily', 1, '오늘의 이길 패 깨기'], ['var', 2, '정통 말고 다른 놀이 2번']]
  };
  function missions() { const o = g(), d = today(); if (o.mis.d !== d) { o.mis = { d, c: {}, got: [] }; save(); } return R.shuffle(MIS[kind()].slice(), R.rng(d * 17 + kind().length * 5)).slice(0, 3).map(([k, goal, text]) => ({ k, goal, text, now: Math.min(goal, int(o.mis.c[k])), got: o.mis.got.includes(k) })); }
  function count(k, by = 1, max) { const full = () => missions().filter(x => x.now >= x.goal).length, was = full(), o = g(); [o.n, o.mis.c].forEach(c => { c[k] = max ? Math.max(int(c[k]), by) : int(c[k]) + by; }); if (full() > was) A.toast('🎯 미션을 해냈어요! 내 기록에서 상금을 받으세요', 'plus'); badges(); save(); }
  const N = k => () => g().n[k], st = () => Object.values(g().stars), foesBeat = () => FOES.filter((_, i) => g().n['foe' + (i + 1)]).length;
  const both = [['🌱', '첫걸음', '한 판 하기', N('games'), 1], ['🏃', '꾸준한 사람', '50판 하기', N('games'), 50], ['🥇', '승리의 맛', '10승', N('wins'), 10], ['🏆', '백전노장', '100승', N('wins'), 100], ['🗺️', '길을 떠나요', '단계 10개', () => st().length, 10], ['🏰', '황금 궁전', '단계 100개', () => st().length, 100], ['⭐', '별 부자', '별 90개', () => sum(st()), 90], ['📅', '개근상', '7일 이어서 출석', N('runmax'), 7], ['🎉', '사람과 한판', '친구에게 5승', N('human'), 5]];
  const card = [['🃏', '카드 만지는 손', '카드 200판', N('hands'), 200], ['🎴', '밤샘 승부사', '카드 1,000판', N('hands'), 1000], ['💰', '판돈 쓸어 담기', '판돈 100번', N('pots'), 100], ['😎', '시치미 떼기', '모두 다이시키기 50번', N('steal'), 50], ['🚀', '올인 사나이', '올인으로 10번 이기기', N('allin'), 10], ['🌈', '플러시', '플러시로 이기기', N('c5'), 1], ['🏠', '풀하우스', '풀하우스로 이기기', N('c6'), 1], ['4️⃣', '포카드', '포카드로 이기기', N('c7'), 1], ['🌠', '스트레이트 플러시', '스트레이트 플러시로 이기기', N('c8'), 1], ['🎰', '잭팟', '잭팟 터뜨리기', N('jack'), 1], ['🏆', '토너먼트 우승', '토너먼트 1등', N('cup'), 1], ['👑', '챔피언', '토너먼트 1등 10번', N('cup'), 10], ['🔥', '도장 깨기 달인', '도장 깨기 5연승', () => g().best.surv, 5], ['🎓', '초단', '초단 되기', () => g().rate >= 1500 ? 1 : 0, 1], ['💯', '족보 박사', '퀴즈 다 맞히기', N('perfect'), 1]];
  const duo = [['🐣', '친구 사귀기', '상대 3명 이기기', foesBeat, 3], ['👑', '대왕을 이긴 자', '대왕 이기기', N('foe10'), 1], ['🎓', '초단', '초단 되기', () => g().rate >= 1500 ? 1 : 0, 1], ['🔥', '연승가', '연승 도전 5연승', () => g().best.surv, 5], ['🧩', '묘수 사냥꾼', '묘수 50문제', N('puz'), 50], ['🧠', '묘수 박사', '묘수 200문제', N('puz'), 200]];
  const BDG = {
    oth2: both.concat(duo, [['📐', '귀퉁이 주인', '귀퉁이 50곳', N('corner'), 50], ['🌊', '대역전', '한 번에 14개 뒤집기', N('bigmax'), 14], ['🙃', '거꾸로 천재', '거꾸로 5승', N('antiwin'), 5]]),
    omok2: both.concat(duo, [['4️⃣', '넷의 장인', '넷 만들기 100번', N('four'), 100], ['⚡', '번개 승부', '20수 안에 이기기', N('blitz'), 1], ['🧲', '따내기 선수', '따내기 5승', N('pentewin'), 5]]),
    bingo2: both.concat([['🔢', '숫자 도장', '1,000칸 칠하기', N('mark'), 1000], ['📏', '줄 부자', '빙고 100줄', N('line'), 100], ['🎯', '완벽한 귀', '안 틀리고 20판', N('perfect'), 20], ['👾', '괴물 사냥꾼', '괴물 10마리', N('boss'), 10], ['🖼️', '무늬 화가', '무늬 빙고 10승', N('patwin'), 10], ['🧮', '암산왕', '계산 빙고 10승', N('calcwin'), 10], ['🧠', '코끼리 기억력', '기억 빙고 10승', N('memwin'), 10], ['🚩', '땅 부자', '땅따먹기 10승', N('landwin'), 10], ['⚡', '번개 손', '1초 안에 200번', N('fastest'), 200]]),
    poker2: both.concat(card, [['🔲', '포커 땅 부자', '포커 땅 100점', N('grid100'), 1], ['👾', '괴물 사냥꾼', '괴물 30마리', N('boss'), 30]]),
    holdem2: both.concat(card, [['🎯', '현상금 사냥꾼', '상대 10명 탈락시키기', N('ko'), 10], ['🏇', '족집게', '이길 패 50번 맞히기', N('right'), 50]])
  };
  const tbd = [['🔥', '연승가', '연승 도전 5연승', () => g().best.surv, 5], ['🎓', '초단', '초단 되기', () => g().rate >= 1500 ? 1 : 0, 1]];
  TM.KINDS.forEach(k => { MIS[k] = TM.G[k].mis; BDG[k] = both.concat(tbd, TM.G[k].bdg.map(([i, n, d, c, t]) => [i, n, d, c[0] === '=' ? () => g().best[c.slice(1)] : N(c), t])); });
  function badges() { const k = kind(), l = BDG[k].filter(b => int(b[3]()) >= b[4]).map(b => b[1]); if (had[k]) l.filter(n => !had[k].includes(n)).forEach(n => { A.toast(`🏅 새 배지 '${n}'!`, 'plus'); A.sfx()?.bingoPop(); }); if (!g().title && l.length) g().title = l[0]; had[k] = l; }
  function score(n) { const o = g(), w = thisWeek(); if (o.wk.w !== w) o.wk = { w, s: 0 }; o.wk.s += Math.round(n); save(); }
  const pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); }, money = () => A.econ() ? A.econ().me().money : 0;
  const best = (k, v, low) => { const o = g().best, was = o[k]; if (was == null || (low ? v < was : v > was)) { o[k] = v; save(); return was != null; } return false; };
  function attend() {
    const a = g().att, d = today(); if (a.last === d) return 0; a.run = a.last === d - 1 ? a.run + 1 : 1; a.last = d; a.days = a.days.concat(d).slice(-62); count('runmax', a.run, true);
    if (a.run % 7 === 0) { D.tk.hint += 2; D.tk.undo += 2; A.toast('🎫 7일 출석! 도움표 4장을 받았어요', 'plus'); } save(); return A.econ() ? A.econ().dailyReward(a.run) : 0;
  }

  // ---------- 단계 지도: 열 단계마다 새 땅, 열 번째는 대장 ----------
  const LANDS = [['풀밭 마을', 110], ['모래 언덕', 40], ['벚꽃 길', 330], ['눈 덮인 산', 200], ['깊은 바다', 220], ['버섯 숲', 150], ['화산섬', 10], ['달빛 사막', 260], ['용의 골짜기', 175], ['황금 궁전', 45]];
  const PLAN = { oth2: ['std', 'mini', 'puz', 'star', 'anti', 'puz', 'hole', 'std', 'puz', 'std'], omok2: ['std', 'drop', 'puz', 'small', 'pente', 'puz', 'renju', 'hole', 'puz', 'std'], bingo2: ['live', 'word', 'pick', 'calc', 'mem', 'live', 'pat', 'land', 'word', 'boss'], poker2: ['quiz', 'std', 'grid', 'joker', 'combo', 'low', 'draw', 'grid', 'hilo', 'std'], holdem2: ['quiz', 'std', 'race', 'short', 'push', 'pine', 'race', 'omaha', 'bomb', 'std'] };
  TM.KINDS.forEach(k => { PLAN[k] = TM.G[k].plan; });
  function stage(n) { const i = n % 10, lap = Math.floor(n / 10), b = kind() === 'bingo2'; return { m: PLAN[kind()][i], lv: b ? Math.min(4, 1 + Math.floor(lap / 2) + (i > 6 ? 1 : 0)) : Math.min(10, 1 + lap + (i === 9 && lap ? 1 : 0)), seed: 1000 + n * 37, boss: i === 9, land: LANDS[lap % 10], hue: LANDS[lap % 10][1] }; }
  const nextStage = () => { let n = 0; while (g().stars[n]) n++; return n; };

  // ---------- 꾸미기 ----------
  // 돌: [이름, 값, 검은 쪽, 흰 쪽, 그림 둘]
  const STONES = { basic: ['기본', 0, '#4b5060,#0c0e14', '#ffffff,#c9cedd'], glass: ['유리구슬', 30000, '#7b5cff,#2a0f8a', '#fff6d6,#ffb938'], jewel: ['보석', 50000, '#ff6b81,#8f0f2b', '#8ff0ff,#1489c9'], candy: ['사탕', 50000, '#ff8cc6,#c2256b', '#c8ffd4,#33b566'], moon: ['해와 달', 80000, '#3d4b8f,#141a45', '#ffe27a,#f59f00', '🌙☀️'], pet: ['곰과 토끼', 100000, '#8a5a3c,#4a2a17', '#fff,#ffd3e2', '🐻🐰'], fruit: ['포도와 귤', 100000, '#7a4bb5,#3d1c6e', '#ffe3b8,#ffa94d', '🍇🍊'], ghost: ['도깨비와 유령', 150000, '#c92a2a,#5c0b0b', '#fff,#b9c6ff', '👹👻'] };
  const BOARDS = { basic: ['기본 판', 0], night: ['밤하늘', 30000], cherry: ['벚꽃', 40000], sea: ['바다', 40000], paper: ['한지', 50000], candy: ['사탕 가게', 60000], gold: ['황금', 200000] };
  const STAMPS = { dot: ['색깔 점', 0, ''], star: ['별', 20000, '⭐'], heart: ['하트', 20000, '❤️'], paw: ['발바닥', 30000, '🐾'], flower: ['꽃', 30000, '🌸'], clover: ['네잎클로버', 50000, '🍀'], crown: ['왕관', 100000, '👑'], dragon: ['용', 150000, '🐲'] };
  const FELTS = { basic: ['초록 테이블', 0], blue: ['파란 테이블', 30000], red: ['빨간 테이블', 30000], night: ['밤하늘', 50000], cherry: ['벚꽃', 60000], candy: ['사탕 가게', 60000], gold: ['황금', 200000] };
  const BACKS = { basic: ['기본 뒷면', 0], navy: ['남색 줄무늬', 20000], star: ['별밤', 30000], cat: ['고양이', 50000], flower: ['꽃', 50000], dragon: ['용 비늘', 100000], gold: ['황금', 150000] };
  const SHOP = { felt: FELTS, back: BACKS, stone: STONES, board: BOARDS, stamp: STAMPS, tile: TM.SHOP.tile, die: TM.SHOP.die };
  const stoneCss = k => { const s = STONES[k] || STONES.basic; return `--s0:radial-gradient(circle at 34% 28%,${s[2]});--s1:radial-gradient(circle at 34% 28%,${s[3]})`; };
  const stoneFace = i => { const s = STONES[D.use.stone] || STONES.basic; return s[4] ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s[4])].map(x => x.segment)[i] || '' : ''; };

  // ---------- 돌림판 ----------
  const WHEEL = [['5,000원', 5000, 24], ['힌트표', 'hint', 16], ['1만원', 10000, 20], ['무르기표', 'undo', 16], ['2만원', 20000, 12], ['힌트표', 'hint', 5], ['5만원', 50000, 5], ['10만원', 100000, 2]]; let spin = null;
  function doSpin() {
    if (D.wheel === today() || spin) return; let x = Math.random() * sum(WHEEL.map(w => w[2])), i = 0; while ((x -= WHEEL[i][2]) > 0) i++;
    spin = { i }; D.wheel = today(); D.wheelGot = i; const v = WHEEL[i][1]; if (typeof v === 'number') pay(v); else D.tk[v]++; save(); A.sfx()?.dealBurst(8); A.render();
    const el = document.querySelector('.cb-wheel svg'); if (el) el.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${1800 - i * 45 - 22.5}deg)` }], { duration: 3200, easing: 'cubic-bezier(.15,.7,.15,1)', fill: 'forwards' });
    setTimeout(() => { spin = null; A.pushPresence(); A.sfx()?.winFanfare(); A.toast(`🎡 ${WHEEL[i][0]} 당첨!`, 'plus'); A.render(); }, 3300);
  }

  // ---------- 창 ----------
  const sheet = (title, body, cls = '') => `<div class="modal qz-modal" role="dialog" aria-label="${title}"><div class="res qz-sheet ${cls}"><header><h2>${title}</h2><button class="qz-x" data-b="sheet:" aria-label="닫기">✕</button></header>${body}</div></div>`;
  const bar = (v, t) => `<i class="qz-bar"><u style="width:${Math.min(100, v / t * 100)}%"></u></i>`, V = { tab: 'mis', map: -1 };
  function mapSheet(host) {
    const M = window.ClubUI.MODES[kind()], cur = nextStage(); if (V.map < 0) V.map = Math.floor(cur / 10); const first = stage(V.map * 10);
    const pts = Array.from({ length: 10 }, (_, i) => { const r = Math.floor(i / 3), c = i % 3; return [r % 2 ? 82 - c * 32 : 18 + c * 32, 11 + r * 25.5]; });
    const nodes = pts.map(([x, y], i) => { const n = V.map * 10 + i, q = stage(n), s = g().stars[n] || 0, far = n > cur; return `<button class="qz-stop${n === cur ? ' cur' : ''}${far ? ' far' : ''}${q.boss ? ' boss' : ''}" style="left:${x}%;top:${y}%" data-b="stage:${n}" ${far || !host ? 'disabled' : ''}><b>${far && !q.boss ? '🔒' : q.boss && (isPk() || isTb()) ? '👑' : q.boss && isDuel() ? FOES[q.lv - 1][0] : M[q.m].i}</b><span>${n + 1}. ${q.boss ? '대장' : M[q.m].s || M[q.m].n}</span><em>${'★'.repeat(s)}${s ? '☆'.repeat(3 - s) : ''}</em></button>`; }).join('');
    const q = stage(cur), foe = isPk() || isTb() ? ` · 난이도 ${q.lv}` : !isDuel() || q.m === 'puz' ? '' : ` · 상대 ${FOES[q.lv - 1].join(' ')}`;
    return sheet(`${V.map + 1}. ${first.land[0]}`, `<div class="qz-map cb-map" style="--mh:${first.hue}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="7 6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>${nodes}</div>
      <div class="qz-pager"><button data-b="page:-1" ${V.map ? '' : 'disabled'} aria-label="앞쪽 지도">◀</button><span>⭐ ${sum(st())}개 · ${cur}단계까지 옴</span><button data-b="page:1" ${V.map < Math.floor(cur / 10) + 1 ? '' : 'disabled'} aria-label="다음 지도">▶</button></div>
      <p class="sub">다음은 <b>${M[q.m].n}</b>${foe}<br>열 단계마다 대장이 기다려요. 세 단계를 이어서 깨면 도움표를 받아요.</p>${host ? `<button class="btn" data-b="stage:${cur}">${cur + 1}단계 도전하기</button>` : '<p class="sub">방장이 되면 도전할 수 있어요.</p>'}`, 'map');
  }
  function dailySheet(host) {
    const a = g().att, d = today(), t = new Date(), y = t.getFullYear(), m = t.getMonth(), lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate(), num = t.getDate(), done = a.last === d, run = a.last >= d - 1 ? a.run : 0, name = DAILY[kind()];
    const cells = '<i></i>'.repeat(lead) + Array.from({ length: len }, (_, i) => { const on = a.days.includes(d - num + i + 1); return `<i class="${on ? 'on' : ''}${i + 1 === num ? ' now' : ''}">${on ? '🏆' : i + 1}</i>`; }).join('');
    return sheet(name, `<div class="qz-cal"><b>${m + 1}월 트로피 ${a.days.filter(x => x > d - num && x <= d).length}개</b><div>${[...'일월화수목금토'].map(x => `<u>${x}</u>`).join('')}${cells}</div></div><p class="sub">${run ? `${run}일째 이어서 왔어요!` : '하루 한 판, 트로피를 모아 보세요.'} 7일마다 도움표 4장을 드려요.</p>${host ? `<button class="btn" data-b="daily">${name} ${done ? '다시 하기' : `하기 <small>+${won(A.econ() ? A.econ().dailyReward(run + 1) : 0)}</small>`}</button>` : '<p class="sub">방장이 시작할 수 있어요.</p>'}`);
  }
  function recSheet() {
    const k = kind(), o = g(), pk = isPk(), duel = k !== 'bingo2', tabs = [['mis', '미션'], ...(isDuel() ? [['foe', '상대']] : []), ['bdg', '배지'], ['best', '기록'], ['rank', '순위']]; if (!tabs.some(t => t[0] === V.tab)) V.tab = 'mis'; let b = '';
    const row = (n, v) => `<div class="qz-row"><span><b>${n}</b></span><strong>${v}</strong></div>`;
    if (V.tab === 'mis') b = `<div class="qz-list">${missions().map(x => `<div class="qz-row"><span><b>${x.text}</b>${bar(x.now, x.goal)}<small>${x.now} / ${x.goal}</small></span>${x.got ? '<em>받음</em>' : `<button class="hint" data-b="claim:${x.k}" ${x.now >= x.goal ? '' : 'disabled'}>+2만원</button>`}</div>`).join('')}</div><p class="sub">세 개를 모두 받으면 도움표도 두 장 드려요. 미션은 날마다 바뀌어요.</p><div class="qz-tk">${Object.keys(D.tk).map(t => `<span>${HELP[t][2]} ${HELP[t][0]}표 <b>${D.tk[t]}</b></span>`).join('')}</div>`;
    else if (V.tab === 'foe') b = `<p class="sub">한 번이라도 이긴 상대예요. <b>${foesBeat()}</b> / 10</p><div class="cb-foes">${FOES.map(([i, n], x) => { const w = int(o.n['foe' + (x + 1)]); return `<div class="${w ? 'ok' : ''}"><b>${i}</b><span>${n}</span><small>${w ? w + '승' : x + 1 + '단계'}</small></div>`; }).join('')}</div>`;
    else if (V.tab === 'bdg') b = `<div class="qz-bdg">${BDG[k].map(([i, n, d, f, t]) => { const c = int(f()), ok = c >= t; return `<button class="${ok ? 'ok' : ''}${o.title === n ? ' on' : ''}" ${ok ? `data-b="title:${n}"` : 'disabled'}><b>${i}</b><span>${n}</span><small>${ok ? d : `${d} (${c}/${t})`}</small></button>`; }).join('')}</div><p class="sub">받은 배지를 누르면 순위표에 붙는 칭호가 돼요.</p>`;
    else if (V.tab === 'best') { const x = o.n; b = `<div class="qz-list">${(duel ? [['내 급수', `${rankOf(o.rate)} (${o.rate}점)`]] : []).concat([['전적', `${int(x.wins)}승 ${int(x.loses)}패 ${int(x.draws)}무`]], isTb() ? TM.G[k].best.map(([n, f, u]) => { const v = f(x, o.best); return [n, v ? (typeof v === 'number' ? v.toLocaleString() : v) + u : '-']; }).concat([['연승 도전 최고', int(o.best.surv) + '연승']]) : k === 'oth2' ? [['가장 크게 이긴 차이', int(o.best.diff) + '개'], ['한 번에 가장 많이 뒤집기', int(x.bigmax) + '개'], ['차지한 귀퉁이', int(x.corner) + '곳']] : k === 'omok2' ? [['가장 빨리 이긴 판', o.best.short ? o.best.short + '수' : '-'], ['만든 넷', int(x.four) + '번']] : pk ? [['가장 큰 판돈', won(o.best.pot || 0)], ['가장 좋은 패', o.best.hand ? window.POKER.name(o.best.hand, k === 'poker2' ? 'kr' : 'std') : '-'], ['가져온 판돈', `${int(x.pots)}번 / ${int(x.hands)}판`], ['도장 깨기 최고', int(o.best.surv) + '연승'], ['토너먼트 1등', int(x.cup) + '번']].concat(k === 'poker2' ? [['포커 땅 최고', int(o.best.grid) + '점'], ['괴물 잡기 최고', int(o.best.combo).toLocaleString() + '점']] : [['이길 패 고르기 최고', int(o.best.race) + '점'], ['잡은 현상금', int(x.ko) + '명']], [['퀴즈 최고', int(o.best.quiz) + '점']]) : [['가장 빨리 끝낸 라이브 빙고', o.best.live ? o.best.live + '번째 번호' : '-'], ['칠한 칸', int(x.mark).toLocaleString() + '칸'], ['만든 줄', int(x.line) + '줄'], ['셋 중 하나 최고 점수', int(o.best.pick) + '점']], isDuel() ? [['연승 도전 최고', int(o.best.surv) + '연승'], ['푼 묘수', int(x.puz) + '문제']] : []).map(r => row(...r)).join('')}</div>`; }
    else { const w = thisWeek(), me = { n: A.S().nick || '나', s: o.wk.w === w ? o.wk.s : 0, t: o.title, r: o.rate, me: 1 }, l = Object.keys(o.fr).filter(n => o.fr[n].w === w && n !== me.n).map(n => Object.assign({ n }, o.fr[n])).concat(me).sort((x, y) => y.s - x.s).slice(0, 8); b = `<div class="qz-list">${l.map((r, i) => `<div class="qz-row${r.me ? ' me' : ''}"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i><span><b>${esc(r.n)}</b><small>${duel ? rankOf(int(r.r) || 600) + ' ' : ''}${esc(r.t || '')}</small></span><strong>${int(r.s).toLocaleString()}점</strong></div>`).join('')}</div><p class="sub">이번 주에 같은 방에서 만난 친구들과의 순위예요. 월요일마다 새로 시작해요.</p>`; }
    return sheet('내 기록', `<div class="qz-tabs">${tabs.map(([t, n]) => `<button class="${V.tab === t ? 'on' : ''}" data-b="tab:${t}">${n}</button>`).join('')}</div><div class="qz-body">${b}</div>`, 'rec');
  }
  function wheelSheet() {
    const col = ['#ffd43b', '#74c0fc', '#ffa94d', '#b197fc', '#69db7c', '#f783ac', '#ff8787', '#ffe066'], done = D.wheel === today() && !spin;
    const seg = WHEEL.map((w, i) => { const p = a => [100 + 96 * Math.sin(a), 100 - 96 * Math.cos(a)].map(v => v.toFixed(1)).join(' '), a = i * Math.PI / 4; return `<path d="M100 100 L${p(a)} A96 96 0 0 1 ${p(a + Math.PI / 4)}Z" fill="${col[i]}" stroke="#fff" stroke-width="2"/><text x="100" y="32" transform="rotate(${i * 45 + 22.5} 100 100)" text-anchor="middle" font-size="13" fill="#18203f" font-family="Jua">${w[0]}</text>`; }).join('');
    return sheet('매일 돌림판', `<div class="qz-wheel cb-wheel"><i>▼</i><svg viewBox="0 0 200 200" ${done && D.wheelGot != null ? `style="transform:rotate(${-D.wheelGot * 45 - 22.5}deg)"` : ''}>${seg}<circle cx="100" cy="100" r="15" fill="#fff"/></svg></div><p class="sub">오셀로, 오목, 빙고, 포커, 홀덤, 숫자 타일, 주사위, 원카드, 과일 종, 비밀 숫자를 합쳐 하루에 한 번 돌릴 수 있어요.</p><button class="btn" data-b="spin" ${done || spin ? 'disabled' : ''}>${spin ? '두구두구…' : done ? '내일 또 돌려요' : '돌리기'}</button>`);
  }
  function decoSheet() {
    const cell = (t, id, face) => { const x = SHOP[t][id], own = D.own[t].includes(id), on = D.use[t] === id; return `<button class="${on ? 'on' : ''}" data-b="buy:${t}:${id}" ${own || money() >= x[1] ? '' : 'disabled'}>${face}<span>${x[0]}</span><small>${on ? '쓰는 중' : own ? '가지고 있음' : won(x[1])}</small></button>`; };
    const duel = isDuel(), em = id => { const s = STONES[id][4]; return s ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : ['', '']; };
    const tl = (t, c) => `<i class="nt c${c}"><b>${t}</b><u>●</u></i>`, sec = (h, t, f) => `<h3>${h}</h3><div class="qz-shop">${Object.keys(SHOP[t]).map(id => cell(t, id, f(id))).join('')}</div>`;
    if (isTb()) { const k = kind(); return sheet('꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b></p>${k === 'numt' ? sec('타일', 'tile', id => `<b class="ts-${id}">${tl(7, 0)}${tl(8, 1)}</b>`) : k === 'dice2' ? sec('주사위', 'die', id => `<b class="ds-${id}"><i class="fd f5"></i></b>`) : k === 'onec' ? sec('카드 뒷면', 'back', id => `<b class="pb-${id}"><i class="pk back"></i></b>`) : ''}${sec('테이블', 'felt', id => `<b class="pk-sw pf-${id}"></b>`)}`, 'deco'); }
    if (isPk()) return sheet('꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b></p><h3>테이블</h3><div class="qz-shop">${Object.keys(FELTS).map(id => cell('felt', id, `<b class="pk-sw pf-${id}"></b>`)).join('')}</div><h3>카드 뒷면</h3><div class="qz-shop">${Object.keys(BACKS).map(id => cell('back', id, `<b class="pb-${id}"><i class="pk back"></i></b>`)).join('')}</div>`, 'deco');
    return sheet('꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b></p>${duel ? `<h3>돌</h3><div class="qz-shop">${Object.keys(STONES).map(id => cell('stone', id, `<b class="cb-two" style="${stoneCss(id)}"><i class="s0">${em(id)[0]}</i><i class="s1">${em(id)[1]}</i></b>`)).join('')}</div>` : `<h3>도장</h3><div class="qz-shop">${Object.keys(STAMPS).map(id => cell('stamp', id, `<b>${STAMPS[id][2] || '<i class="cb-dot"></i>'}</b>`)).join('')}</div>`}<h3>판</h3><div class="qz-shop">${Object.keys(BOARDS).map(id => cell('board', id, `<b class="qz-sw cb-sk-${id} ${kind()}"></b>`)).join('')}</div>`, 'deco');
  }
  function setSheet() {
    const pick = (k, l) => `<div class="qz-seg">${l.map((n, i) => `<button class="${D[k] === i ? 'on' : ''}" data-b="set:${k}:${i}">${n}</button>`).join('')}</div>`, k = kind();
    return sheet('설정', `<div class="qz-set"><label>화면</label>${pick('night', ['낮', '밤'])}${isPk() ? '' : `<label>지금 할 일 안내 <small>(게임 중에 한 줄로 알려 줘요)</small></label>${pick('guide', ['끄기', '켜기'])}`}${isTb() ? k === 'onec' ? `<label>네 가지 색 카드 <small>(무늬마다 색이 달라요)</small></label>${pick('four', ['끄기', '켜기'])}` : k === 'numt' ? `<label>손 타일 정렬</label>${pick('ntsort', ['색 순서', '숫자 순서', '묶음 찾기'])}` : k === 'bell' ? `<label>느긋하게 <small>(혼자 할 때 카드를 천천히)</small></label>${pick('calm', ['끄기', '켜기'])}` : '' : isPk() ? `<label>마지막 카드 쪼기 <small>(세븐 포커에서 끌어서 살짝 보기)</small></label>${pick('peel', ['끄기', '켜기'])}<label>네 가지 색 카드 <small>(무늬마다 색이 달라요)</small></label>${pick('four', ['끄기', '켜기'])}` : k === 'bingo2' ? `<label>느긋하게 <small>(혼자나 같이할 때 번호를 천천히)</small></label>${pick('calm', ['끄기', '켜기'])}<label>찾기 도움 <small>(불린 숫자를 반짝여 줘요)</small></label>${pick('find', ['끄기', '켜기'])}<label>번호 읽어 주기</label>${pick('voice', ['끄기', '켜기'])}` : `<label>먼저 두는 사람 <small>(컴퓨터와 둘 때)</small></label>${pick('first', ['번갈아', '나', '상대'])}${k === 'oth2' ? `<label>둘 수 있는 자리 표시</label>${pick('dots', ['끄기', '켜기'])}` : `<label>돌 놓기</label>${pick('quick', ['고르고 확인', '바로 놓기'])}<label>판 크게 보기</label>${pick('zoom', ['끄기', '켜기'])}<label>위험 알림 <small>(컴퓨터와 둘 때)</small></label>${pick('warn', ['끄기', '켜기'])}`}`}</div>`);
  }
  function act(k, a, b) {
    const o = g();
    if (k === 'tab') V.tab = a; else if (k === 'title') { o.title = a; A.pushPresence(); } else if (k === 'page') V.map = Math.max(0, V.map + +a);
    else if (k === 'claim') { const m = missions().find(x => x.k === a && x.now >= x.goal && !x.got); if (!m) return true; o.mis.got.push(a); pay(20000); A.sfx()?.chip(); A.toast('🎯 미션 상금 +20,000원', 'plus'); if (o.mis.got.length === 3) { D.tk.hint++; D.tk.undo++; A.toast('🎫 미션을 모두 끝냈어요! 도움표 2장', 'plus'); } A.pushPresence(); }
    else if (k === 'spin') { doSpin(); return true; } else if (k === 'set') D[a] = +b;
    else if (k === 'buy') { const it = SHOP[a] && SHOP[a][b]; if (!it) return true; if (!D.own[a].includes(b)) { if (money() < it[1]) return true; pay(-it[1]); D.own[a].push(b); A.sfx()?.chip(); A.toast(`🛍️ ${it[0]} 샀어요 (-${won(it[1])})`, 'minus'); } D.use[a] = b; A.pushPresence(); }
    else return false; save(); return true;
  }
  function learn(list) { // 방에 있는 친구의 이번 주 점수를 적어 둔다
    const w = thisWeek(), o = g(); let ch = false;
    list.forEach(p => { const q = p.presence.cm; if (p.sameTab || !q || typeof q !== 'object' || int(q.w) !== w) return; const n = String(p.presence.n || '').slice(0, 8), s = Math.min(int(q.s), 9999999), r = Math.min(int(q.r), 2600), t = BDG[kind()].some(b => b[1] === q.t) ? q.t : ''; if (!n) return; const was = o.fr[n]; if (!was || was.w !== w || was.s !== s || was.t !== t || was.r !== r) { o.fr[n] = { w, s, t, r }; ch = true; } });
    if (ch) { const ks = Object.keys(o.fr); if (ks.length > 40) ks.filter(k => o.fr[k].w !== w).forEach(k => delete o.fr[k]); save(); }
  }
  window.ClubMeta = {
    init(api) {
      A = api; const s = A.store.get('club', null) || {}; D = JSON.parse(JSON.stringify(BLANK));
      const mix = (to, from) => { for (const k in from) to[k] = to[k] && typeof to[k] === 'object' && !Array.isArray(to[k]) && from[k] && typeof from[k] === 'object' ? mix(to[k], from[k]) : from[k]; return to; }; mix(D, s);
      Object.keys(SHOP).forEach(t => { if (!SHOP[t][D.use[t]]) D.use[t] = Object.keys(SHOP[t])[0]; });
    },
    get d() { return D; }, get g() { return g(); }, kind, NAMES, HELP, FOES, STAMPS, DAILY, today, won, money, save, count, score, pay, best, attend, act, learn, sheet, stage, nextStage, rankOf, foeRate, rated, stoneCss, stoneFace, int, esc,
    sheets: { map: mapSheet, daily: dailySheet, rec: recSheet, wheel: wheelSheet, deco: decoSheet, set: setSheet }, open(k) { if (k === 'map') V.map = -1; badges(); },
    presence: () => ({ w: g().wk.w, s: g().wk.s, t: g().title, r: g().rate }), dots: () => ({ daily: g().att.last !== today(), rec: missions().some(m => m.now >= m.goal && !m.got), wheel: D.wheel !== today() })
  };
})();
