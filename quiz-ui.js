// 낱말 퀴즈: 놀이 모드 10가지의 진행, 온라인 맞추기, 화면. 문제는 quiz.js, 기록과 모으기는 quiz-meta.js
// 각자 자기 답을 접속 정보(presence)의 qz 에 싣고, 모두의 qz 를 합쳐 같은 판을 만든다. 글자 하나하나가 아니라 맞힌 낱말만 보낸다.
(function () {
  const Z = window.QZ, M = window.QuizMeta;
  let A, Q = null, esc, root;
  const MODES = {
    cross: { n: '뜻풀이 십자말', i: '🧩', d: '뜻을 읽고 다 함께 칸을 채워요', board: 1, coop: 1, tp: 1 },
    race: { n: '먼저 풀기', i: '🏁', d: '같은 십자말을 각자! 먼저 끝내면 승리', board: 1, tp: 1 },
    land: { n: '땅따먹기 십자말', i: '🚩', d: '맞힌 칸은 내 땅. 겹친 칸은 뺏을 수 있어요', board: 1, tp: 1 },
    speed: { n: '스피드 퀴즈', i: '⚡', d: '60초 동안 뜻에 맞는 낱말 고르기', tp: 1 },
    cho: { n: '초성 퀴즈', i: '🔤', d: '초성만 보고 먼저 맞히기 10문제', tp: 1 },
    emoji: { n: '이모지 퀴즈', i: '😀', d: '그림을 보고 60초 동안 맞히기' },
    find: { n: '낱말 찾기', i: '🔍', d: '글자판에 숨은 낱말을 줄 그어 찾기', tp: 1 },
    word: { n: '오늘의 낱말', i: '🟩', d: '자음·모음 6개, 6번 안에 맞히기', nolv: 1 },
    chain: { n: '끝말잇기', i: '🔗', d: '사전에 있는 낱말로 이어 가기' },
    party: { n: '낱말 파티', i: '🎉', d: '다섯 가지 놀이를 이어서, 점수 합산', tp: 1 }
  };
  const ROUNDS = ['speed', 'cho', 'emoji', 'find', 'land'], SOLO_ROUNDS = ['speed', 'cho', 'emoji', 'find', 'cross'];
  const PTS = [5, 3, 2, 1], CPU = 90;
  const ITEMS = { ink: ['🦑', '먹물', '앞선 사람 화면에 먹물 4초'], ice: ['🧊', '얼음', '앞선 사람을 3초 얼리기'], shield: ['🛡️', '방패', '다음 공격을 한 번 막기'], dbl: ['✖️2', '두 배', '다음 정답 점수 두 배'], key: ['🔑', '열쇠', '글자 하나 공짜로 열기'] };
  const HUE = { 음식: 22, 동물: 95, 스포츠: 205, 생활상식: 265, '자연·날씨': 160, '직업·장소': 230, '나라·도시': 190, 우리나라: 350, '역사·전통': 32, '동화·이야기': 285, '사람·마음': 335, '옷·꾸미기': 310, '학교·과학': 175, '음악·놀이': 250, '탈것·교통': 215, 사자성어: 40, 속담: 75, 신조어: 295, 난센스: 325 };
  const FIND_COL = ['#ffd43b', '#74c0fc', '#69db7c', '#ffa8a8', '#b197fc', '#ffa94d', '#66d9e8', '#f783ac', '#c0eb75', '#e599f7', '#ffe066'];
  const JAMO = ['ㅂㅈㄷㄱㅅㅛㅕㅑ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];

  const O = () => A.O(), S = () => A.S(), sfx = () => A.sfx(), now = () => Date.now();
  const int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const opt = () => { const o = A.store.get('quizOpt', {}) || {}; return { m: MODES[o.m] ? o.m : 'cross', lv: int(o.lv || 1, 1, 4), topic: Z.ALL_TOPICS.includes(o.topic) ? o.topic : '' }; };
  const setOpt = o => { A.store.set('quizOpt', Object.assign(opt(), o)); if (O() && O().host) A.pushPresence(); };
  const humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4);
  const isCpu = s => s >= 90;
  const vs = () => Q.pl.length > 1 && !MODES[Q.m].coop;       // 겨루는 판
  const hasItems = () => vs() && !isCpu(Q.pl[1]) && ['race', 'land', 'speed', 'emoji', 'find'].includes(Q.m); // 아이템을 쓰는 판
  const multi = () => humans().length > 1;

  // ---------- 판 시작 ----------
  function hostStart(special) {
    const o = O(), q = opt(); if (!o || !o.host || o.slot < 0) return;
    let s = special;
    if (!s && Q && Q.over && o.kind === 'quiz') s = Q.o.stage >= 0 ? { stage: M.d.stars[Q.o.stage] ? Q.o.stage + 1 : Q.o.stage } : Q.o.party ? { m: 'party' } : null;
    launch(Object.assign({ m: q.m, lv: q.lv, topic: q.topic, stage: -1, daily: 0 }, s));
  }
  function launch(o) {
    let pl = humans(); if (!pl.includes(O().slot)) pl.push(O().slot);
    pl = [...new Set(pl)].slice(0, 4);
    let { m, lv, topic, party } = o, seed = Math.floor(Math.random() * 1e9), avoid = M.avoid();
    if (o.stage >= 0) { const s = Z.stage(o.stage), lap = Math.floor(o.stage / Z.STOPS.length); m = 'cross'; lv = Math.min(4, s.lv + lap); topic = s.topic; seed = s.seed; avoid = M.banned(); }
    if (o.daily) { m = 'cross'; lv = [2, 1, 2, 2, 3, 3, 3][M.today() % 7]; topic = ''; seed = M.today() * 6151; avoid = M.banned(); }
    if (m === 'party') { if (!party) party = { r: 0, tot: {} }; m = (pl.length > 1 ? ROUNDS : SOLO_ROUNDS)[party.r]; }
    if (pl.length < 2 && (m === 'land' || m === 'chain')) pl.push(CPU);
    const spec = { gid: Math.random().toString(36).slice(2, 10), kind: 'quiz', pl, seed, opt: { m, lv, topic, stage: o.stage, daily: o.daily ? 1 : 0, day: M.today(), today: m === 'word' && (o.today || pl.length < 2 && M.d.word.d !== M.today()) ? 1 : 0, stake: A.stakeOf('quiz'), party: party || null, ver: Z.VER } };
    if (MODES[m].board) spec.opt.pz = Z.pack(Z.cross(seed, lv, topic, avoid));
    start(spec);
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !MODES[o.m] || o.m === 'party' || !Array.isArray(raw.pl)) return null;
    const s = { gid: String(raw.gid).slice(0, 16), kind: 'quiz', pl: raw.pl.slice(0, 5).map(x => int(x, 0, 99)), seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, 4), topic: Z.ALL_TOPICS.includes(o.topic) ? o.topic : '', stage: Number.isInteger(o.stage) && o.stage >= 0 ? Math.min(o.stage, 9999) : -1, daily: o.daily ? 1 : 0, day: int(o.day), today: o.today ? 1 : 0, stake: int(o.stake, 0, 10000), party: null, ver: int(o.ver) } };
    if (o.party && typeof o.party === 'object') { const tot = {}; s.pl.forEach(x => { tot[x] = int(o.party.tot && o.party.tot[x]); }); s.opt.party = { r: int(o.party.r, 0, 4), tot }; }
    if (MODES[o.m].board) { if (!Z.unpack(o.pz)) return null; s.opt.pz = o.pz; }
    return s;
  }
  // 방장이 시작한 판을 따라 시작한다. 함께 풀기는 중간에도 들어올 수 있고, 겨루기는 처음부터 있던 사람만 한다
  function follow(raw) {
    const s = clean(raw); if (!s || Q && Q.gid === s.gid) return false;
    if (!MODES[s.opt.m].coop && !s.pl.includes(O().slot)) return false;
    if (s.opt.ver !== Z.VER) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn');
    start(s); return true;
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return;
    drop(); A.clearGames();
    const o = spec.opt, m = o.m, timed = !['cross', 'word'].includes(m);
    Q = O().quiz = { spec, gid: spec.gid, m, o, lv: o.lv, topic: o.topic, pl: spec.pl, seed: spec.seed, t0: now() + (timed ? 3200 : 0), last: now(), score: 0, right: 0, miss: 0, combo: 0, top: 0, done: 0, over: false, shown: false, solved: new Map(), fill: {}, open: new Set(), wiped: new Set(), cho: new Set(), used: { cho: 0, wipe: 0, letter: 0, word: 0 }, items: [], fx: {}, log: [], seen: new Set(), ask: -1, asks: {}, got: [], freeze: 0, mine: [] };
    if (MODES[m].board) { Q.board = Z.unpack(o.pz); Q.words = Q.board.words; Q.clues = Q.words.map(x => Z.clue(x.w, o.topic, o.lv)); Q.order = Object.keys(Q.board.cells).sort((a, b) => { const p = Q.board.cells[a], q = Q.board.cells[b]; return p.r - q.r || p.c - q.c; }); Q.sel = 0; }
    if (m === 'speed' || m === 'cho' || m === 'emoji') { Q.qs = Z.questions(m, Q.seed, o.topic, o.lv, m === 'cho' ? (o.party ? 6 : 10) : 60); Q.qi = 0; Q.qAt = Q.t0; Q.limit = m === 'cho' ? 20000 : o.party ? 40000 : 60000; Q.wins = {}; }
    if (m === 'find') { Q.grid = Z.findGrid(Q.seed, o.topic, o.lv); Q.words = Q.grid.words; }
    if (m === 'word') { Q.ans = o.today ? Z.todayWord(o.day) : Z.SIX[Math.abs(Q.seed) % Z.SIX.length]; Q.key = Z.jamo(Q.ans); Q.rows6 = []; Q.typing = ''; }
    if (m === 'chain') { Q.moves = new Map(); Q.turnN = -1; loadDict(); }
    S().screen = 'quiz'; S().qsheet = '';
    M.count('games'); if (multi()) M.count('friend');
    clearInterval(Q.iv); Q.iv = setInterval(tick, 150); M.bgm(true);
    merge(); A.pushPresence(); A.render();
  }
  function drop() { if (Q) { clearInterval(Q.iv); clearTimeout(Q.t); M.bgm(false); } Q = null; if (O()) O().quiz = null; }

  let dict = null, dictP = null;
  function loadDict() {
    if (dict || dictP) return;
    dictP = fetch('./chain-words.txt').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { dict = Z.chainDict(t); }, () => { A.toast('사전을 불러오지 못했어요. 인터넷을 확인해 주세요', 'warn'); }).then(() => { dictP = null; if (Q && Q.m === 'chain') { Q.t0 = Math.max(Q.t0, now() + 500); if (dict) A.render(); } });
  }

  // ---------- 온라인으로 보내고 합치기 ----------
  const packSolved = () => [...Q.solved].map(([i, e]) => [i, e.s, e.t.toString(36)].join('.')).join('|');
  function presence() {
    const p = { p: Q.score, n: Q.right, d: Q.done, a: Q.ask + 1, x: Q.log.slice(-4).join('|') };
    if (Q.m === 'cross' || Q.m === 'land' || Q.m === 'find') p.s = packSolved();
    if (Q.m === 'race') p.n = Q.solved.size;
    if (Q.m === 'cross') p.o = [...Q.open].map(k => Q.order.indexOf(k)).join('.');
    if (Q.m === 'cho') p.w = Q.mine.map(e => e[0] + '.' + e[1].toString(36)).join('|');
    if (Q.m === 'word') p.g = Q.rows6.map(r => r.res.join('')).join('|');
    if (Q.m === 'chain') p.l = Q.mine.slice(-70).join('|');
    return p;
  }
  function claim(i, s, t) { // 먼저 맞힌 사람이 임자. 바뀌었으면 true
    const e = Q.solved.get(i); if (e && (e.t < t || e.t === t && e.s <= s)) return false;
    Q.solved.set(i, { s, t }); return !e || e.s !== s;
  }
  function merge() {
    if (!Q || Q.over) return;
    let ch = false; const before = Q.solved.size;
    for (const p of O().peers) {
      const z = p.presence.qz, s = p.presence.s; if (p.sameTab || p.presence.gid !== Q.gid || !z || typeof z !== 'object') continue;
      const each = (v, re, f) => { if (typeof v === 'string' && v.length < 3000) v.split('|').forEach(x => { const m = re.exec(x); if (m) f(m); }); };
      if (Q.words && Q.m !== 'race') each(z.s, /^(\d{1,2})\.(\d{1,2})\.([0-9a-z]{1,7})$/, m => { const t = parseInt(m[3], 36); if (Q.m === 'cross' && t < 864e5 && t > now() - Q.t0) Q.t0 = now() - t - 1; if (+m[1] < Q.words.length && claim(+m[1], +m[2], t)) ch = true; }); // 늦게 들어온 사람은 시계를 먼저 온 사람에 맞춘다
      if (Q.m === 'cross' && typeof z.o === 'string') z.o.split('.').forEach(i => { const k = i !== '' && Q.order[+i]; if (k && !Q.open.has(k)) { Q.open.add(k); ch = true; } });
      if (Q.m === 'cho') each(z.w, /^(\d{1,2})\.([0-9a-z]{1,6})$/, m => { if (+m[1] < Q.qs.length && choWin(+m[1], s, parseInt(m[2], 36))) ch = true; });
      if (Q.m === 'chain') each(z.l, /^(\d{1,3}):(\d{1,2}):([가-힣]{2,5}|-)$/, m => { if (chainPut(+m[1], +m[2], m[3])) ch = true; });
      each(z.x, /^(\d{1,3})\.(ink|ice)\.(\d{1,2})$/, m => { const id = s + ':' + m[1]; if (Q.seen.has(id)) return; Q.seen.add(id); if (+m[3] === O().slot && !Q.done) hitBy(m[2], s); });
      if (Q.m === 'cross') { const a = int(z.a) - 1; if (Q.asks[s] !== a) { Q.asks[s] = a; if (a >= 0 && Q.words[a] && !Q.solved.has(a)) { A.toast(`🙋 ${A.nameOf(s)}님이 ${label(a)} 문제를 도와 달래요!`); sfx()?.lift(); } ch = true; } }
    }
    if (Q.solved.size > before) { sfx()?.cardLand(); Q.last = now(); fillCrossed(); }
    if (ch && (Q.m === 'cross' || Q.m === 'land' || Q.m === 'find')) A.pushPresence(); // 합친 결과를 다시 실어 늦게 온 사람도 볼 수 있게
    check();
  }
  const cellDone = k => Q.open.has(k) || Q.board.cells[k].words.some(i => Q.solved.has(i));
  // 엇갈린 낱말들로 칸이 모두 채워진 낱말은 저절로 풀린 것으로 본다
  function fillCrossed() { if (!Q.board) return; let last = null; Q.solved.forEach(e => { if (!last || e.t > last.t) last = e; }); Q.words.forEach((o, i) => { if (last && !Q.solved.has(i) && o.cells.every(cellDone)) Q.solved.set(i, { s: last.s, t: last.t }); }); if (Q.solved.has(Q.sel)) selectNext(); }

  // ---------- 지금 풀고 있는 낱말 (십자말과 이어지는 문제가 같이 쓴다) ----------
  function cur() {
    if (Q.board) { const o = Q.words[Q.sel]; return { key: Q.sel, w: o.w, fixed: i => cellDone(o.cells[i]), open: i => Q.open.add(o.cells[i]) }; }
    const q = Q.qs[Q.qi]; return q && { key: 'q' + Q.qi, w: q.w, fixed: i => Q.open.has(Q.qi + ':' + i), open: i => Q.open.add(Q.qi + ':' + i) };
  }
  const fillOf = c => Q.fill[c.key] = Q.fill[c.key] || Array(c.w.length).fill(-1);
  const trayOf = c => Z.tray(c.w, Q.board ? Z.LEVELS[Q.lv].decoy : 3 + Q.lv, Q.seed);
  const label = i => { const o = Q.words[i]; return `${o.d ? '세로' : '가로'} ${o.no}번`; };
  function blocked() { const t = now(); return !Q || Q.over || Q.done || O().slot < 0 || t < Q.t0 || t < Q.freeze || t < (Q.fx.ice || 0) || Q.m === 'cho' && choClosed(); }
  function tapTile(i) {
    if (blocked()) return;
    const c = cur(), f = fillOf(c), at = f.findIndex((v, k) => v < 0 && !c.fixed(k)); if (at < 0 || f.includes(i)) return;
    f[at] = i; sfx()?.tick(); A.buzz(8);
    if (f.every((v, k) => v >= 0 || c.fixed(k))) { const t = trayOf(c); answer([...c.w].map((ch, k) => c.fixed(k) ? ch : t[f[k]].ch).join('')); }
    draw();
  }
  function untap(k) { if (blocked()) return; const c = cur(), f = fillOf(c); if (k == null) { k = f.length - 1; while (k >= 0 && f[k] < 0) k--; } if (k >= 0 && f[k] >= 0) { f[k] = -1; sfx()?.unplace(); draw(); } }
  function answer(text) {
    if (blocked()) return;
    const c = cur(), same = text === c.w || Q.m === 'cho' && Z.chosung(text) === Z.chosung(c.w) && Z.groupOf(text) === Z.groupOf(c.w) && Z.groupOf(text);
    delete Q.fill[c.key];
    if (same) { right(c.w); if (Q.board) solve(Q.sel); else if (Q.m === 'cho') { const t = Math.max(1, now() - Q.qAt); Q.mine.push([Q.qi, t]); choWin(Q.qi, O().slot, t); A.pushPresence(); } else nextQ(); }
    else wrong(c.w);
    draw();
  }
  function right(w, free) {
    Q.last = now(); Q.right++;
    if (!free) {
      Q.combo++; Q.top = Math.max(Q.top, Q.combo);
      const pt = (w.length * 100 + Math.min(Q.combo - 1, 5) * 50) * (Q.dbl ? 2 : 1); Q.dbl = false; Q.score += pt;
      pop(`+${pt}${Q.combo > 1 ? ` · ${Q.combo}연속!` : ''}`);
      M.word(w, true); M.count('combo', Q.combo, true); if (!Q.board) M.count(Q.m);
      if (hasItems() && Q.combo % 3 === 0 && Q.items.length < 2) { const l = Q.m === 'race' ? ['ink', 'ice', 'shield', 'key'] : ['ink', 'ice', 'shield', 'dbl']; const it = l[Math.floor(Math.random() * 4)]; Q.items.push(it); A.toast(`🎁 ${ITEMS[it][1]} 아이템을 얻었어요!`, 'plus'); }
    }
    Q.got.push(w); sfx()?.correct(); A.buzz(20);
    if (Q.combo === 5 || Q.combo === 10) { A.voice()?.say('correct', A.myChar()); sfx()?.bingoPop(); }
  }
  function wrong(w) {
    Q.miss++; Q.combo = 0; M.word(w, false); sfx()?.wrong(); A.buzz(60);
    if (vs()) Q.freeze = now() + (Q.m === 'speed' ? 1200 : 3000);
    Q.shake = now(); pop('아쉬워요!', 1);
  }
  function pop(text, bad) { const e = root && root.querySelector('.qz-pop'); if (!e) return; e.textContent = text; e.className = 'qz-pop' + (bad ? ' bad' : ''); e.animate([{ opacity: 0, transform: 'translate(-50%,12px) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.08)', offset: .2 }, { opacity: 1, transform: 'translate(-50%,-4px) scale(1)', offset: .7 }, { opacity: 0, transform: 'translate(-50%,-22px) scale(1)' }], { duration: 1100, easing: 'ease-out' }); }

  // ---------- 십자말 ----------
  function solve(i) {
    claim(i, O().slot, Math.max(1, now() - Q.t0)); if (Q.ask === i) Q.ask = -1;
    const cells = Q.words[i].cells; Q.burst = { cells: new Set(cells), at: now() };
    fillCrossed(); if (Q.solved.has(Q.sel)) selectNext();
    A.pushPresence(); check();
  }
  function selectNext(step = 1) {
    const n = Q.words.length; let i = Q.sel;
    // 방금 푼 낱말과 엇갈린 낱말이 있으면 거기부터 이어 간다
    if (step === 1 && Q.solved.has(i)) { const nb = Q.words[i].cells.map(k => Q.board.cells[k].words.find(x => !Q.solved.has(x))).find(x => x != null); if (nb != null) { Q.sel = nb; return; } }
    for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (!Q.solved.has(i)) { Q.sel = i; return; } }
  }
  function tapCell(k) {
    if (!Q || Q.over) return;
    const ws = Q.board.cells[k].words, o = Q.words[Q.sel], at = o.cells.indexOf(k), f = Q.fill[Q.sel];
    if (at >= 0 && f && f[at] >= 0) { untap(at); return; }
    const other = ws.filter(i => i !== Q.sel && !Q.solved.has(i));
    const to = other.length ? other[0] : ws.find(i => i !== Q.sel && !ws.includes(Q.sel)); if (to == null) return;
    Q.sel = to; sfx()?.btn(); draw();
  }
  function territory() { // 땅따먹기: 칸의 임자는 그 칸을 지나는 낱말을 나중에 맞힌 사람
    const own = {}, n = {}; [...Q.solved].sort((a, b) => a[1].t - b[1].t || a[0] - b[0]).forEach(([i, e]) => Q.words[i].cells.forEach(k => { own[k] = e.s; }));
    Object.values(own).forEach(s => { n[s] = (n[s] || 0) + 1; }); return { own, n };
  }

  // ---------- 힌트와 아이템 ----------
  const stuck = () => now() - Q.last > 40000;
  const costOf = k => M.d.tk[k] > 0 ? 0 : M.HELP[k][1] / (stuck() ? 2 : 1);
  const leftOf = k => (vs() ? { cho: 2, wipe: 2, letter: 2, word: 0 } : { cho: 5, wipe: 5, letter: 5, word: 3 })[k] - Q.used[k];
  function help(k) {
    if (blocked() || !Q.board || leftOf(k) <= 0) return;
    const c = cur(), money = A.econ() ? A.econ().me().money : 0, cost = costOf(k);
    if (k === 'cho' && (Q.cho.has(Q.sel) || Q.clues[Q.sel].tag === '초성')) { A.toast('이 문제는 이미 초성이 보여요'); return; }
    if (k === 'wipe' && Q.wiped.has(Q.sel)) { A.toast('이 문제는 이미 지웠어요'); return; }
    if (money < cost) { A.toast('돈이 모자라요. 오늘의 퍼즐이나 미션으로 모아 보세요', 'warn'); return; }
    if (cost) { M.pay(-cost); A.toast(`힌트 -${M.won(cost)}`, 'minus'); } else { M.d.tk[k]--; M.save(); A.toast(`🎫 ${M.HELP[k][0]}표를 썼어요`); }
    Q.used[k]++; sfx()?.lift(); A.voice()?.say('hint', A.myChar());
    if (k === 'cho') Q.cho.add(Q.sel);
    else if (k === 'wipe') { Q.wiped.add(Q.sel); delete Q.fill[Q.sel]; }
    else if (k === 'letter') openLetter(c);
    else { Q.combo = 0; [...c.w].forEach((_, i) => c.open(i)); right(c.w, true); Q.right--; solve(Q.sel); }
    A.pushPresence(); draw();
  }
  function openLetter(c) {
    const f = fillOf(c); let i = f.findIndex((v, k) => v < 0 && !c.fixed(k)); if (i < 0) i = [...c.w].findIndex((_, k) => !c.fixed(k)); if (i < 0) return;
    delete Q.fill[c.key]; c.open(i); Q.last = now();
    if ([...c.w].every((_, k) => c.fixed(k))) { right(c.w, true); solve(Q.sel); } else fillCrossed();
  }
  function useItem(i) {
    if (blocked()) return; const it = Q.items[i]; if (!it) return;
    if (it === 'ink' || it === 'ice') {
      const t = rows().find(r => r.slot !== O().slot && !isCpu(r.slot) && !r.d); if (!t) { A.toast('지금은 보낼 사람이 없어요'); return; }
      Q.log.push([Q.log.length + 1, it, t.slot].join('.')); A.toast(`${ITEMS[it][0]} ${A.nameOf(t.slot)}님에게 ${ITEMS[it][1]}!`); sfx()?.hwatuSnap();
    } else if (it === 'shield') { if (Q.shield) return; Q.shield = true; sfx()?.chip(); }
    else if (it === 'dbl') { if (Q.dbl) return; Q.dbl = true; sfx()?.chip(); }
    else { if (Q.done || !Q.board) return; openLetter(cur()); sfx()?.lift(); }
    Q.items.splice(i, 1); A.pushPresence(); draw();
  }
  function hitBy(kind, from) {
    if (Q.shield) { Q.shield = false; A.toast(`🛡️ ${A.nameOf(from)}님의 ${ITEMS[kind][1]}을 막았어요!`, 'plus'); sfx()?.clack(); return; }
    Q.fx[kind] = now() + (kind === 'ink' ? 4000 : 3000); A.toast(`${ITEMS[kind][0]} ${A.nameOf(from)}님이 ${ITEMS[kind][1]}을 던졌어요!`, 'warn'); sfx()?.flip(); A.buzz(80);
  }

  // ---------- 이어지는 문제 ----------
  function nextQ() { Q.qi++; Q.qAt = now(); A.pushPresence(); }
  function pick(i) {
    if (blocked() || Q.m !== 'speed' || Q.flash) return;
    const q = Q.qs[Q.qi], w = q.opt[i], ok = w === q.w; Q.flash = { i, ok };
    if (ok) right(q.w); else wrong(q.w);
    draw(); setTimeout(() => { if (!Q || !Q.flash) return; Q.flash = null; if (!Q.over) { nextQ(); draw(); } }, ok ? 280 : 1200);
  }
  function choWin(i, s, t) { const e = Q.wins[i]; if (e && (e.t < t || e.t === t && e.s <= s)) return false; Q.wins[i] = { s, t }; if (i > Q.qi) { Q.qi = i; Q.qAt = now(); } if (i === Q.qi && !Q.close) Q.close = now(); return true; }
  const choClosed = () => !!Q.close;

  // ---------- 끝말잇기 ----------
  const CHAIN_LIVES = 2;
  const turnMs = n => Math.max(6000, 15000 - Math.floor(n / Q.pl.length) * 1000);
  function chainPut(n, s, w) {
    if (n > 400) return false; const e = Q.moves.get(n);
    if (e && (e.w !== '-' || w === '-')) return false; // 같은 차례에 둘이 오면 낱말이 이긴다
    Q.moves.set(n, { s, w }); return true;
  }
  function chainState() {
    const life = {}, out = [], used = []; Q.pl.forEach(s => { life[s] = CHAIN_LIVES; });
    let i = 0, n = 0, prev = dict ? dict.start(Q.seed) : ''; const first = prev, cnt = {}; if (prev) used.push(prev);
    const alive = () => Q.pl.filter(s => life[s] > 0);
    for (; alive().length > 1; n++) {
      const s = Q.pl[i], e = Q.moves.get(n); if (!e) break;
      if (e.w === '-') { life[s]--; if (!life[s]) out.push(s); if (dict) { prev = dict.start(Q.seed + n + 1); used.push(prev); } }
      else { prev = e.w; used.push(prev); cnt[s] = (cnt[s] || 0) + 1; }
      do { i = (i + 1) % Q.pl.length; } while (!life[Q.pl[i]]);
    }
    return { n, turn: alive().length > 1 ? Q.pl[i] : -1, prev, used, life, out, cnt, first };
  }
  function chainPost(w, s = O().slot) { const c = chainState(); if (Q.moves.has(c.n)) return; chainPut(c.n, s, w); Q.mine.push([c.n, s, w].join(':')); A.pushPresence(); check(); draw(); }
  function chainSay(text) {
    if (blocked() || !dict) return; const c = chainState(); if (c.turn !== O().slot) return;
    const w = text.trim(), bad = dict.check(w, c.prev, c.used);
    if (bad) { A.toast(bad, 'warn'); sfx()?.wrong(); return false; }
    Q.right++; Q.score += w.length * 50; M.count('chain'); if (Z.topicOf(w)) M.word(w, true); sfx()?.correct(); Q.got.push(w); chainPost(w); return true;
  }

  // ---------- 오늘의 낱말 ----------
  function key6(k) {
    if (blocked() || Q.m !== 'word') return;
    if (k === 'back') Q.typing = Q.typing.slice(0, -1);
    else if (k === 'ok') {
      if (Q.typing.length < 6) { A.toast('자음과 모음 6개를 채워 주세요'); return; }
      const res = Z.judge(Q.typing, Q.key); Q.rows6.push({ t: Q.typing, res }); Q.typing = ''; Q.flip = now(); sfx()?.flip();
      const ok = res.every(x => x === 2);
      if (ok || Q.rows6.length >= 6) {
        Q.done = ok ? Math.max(1, now() - Q.t0) : 999999999;
        if (ok) { Q.score = (7 - Q.rows6.length) * 200; right(Q.ans, true); M.word(Q.ans, true); M.count('today'); } else { Q.miss++; M.word(Q.ans, false); sfx()?.wrong(); }
        if (Q.o.today) { const d = M.d.word, t = M.today(); if (d.d !== t) { d.run = ok ? (d.d === t - 1 && d.ok ? d.run + 1 : 1) : 0; d.d = t; d.ok = ok ? 1 : 0; M.save(); } }
      }
      A.pushPresence(); check();
    } else if (Q.typing.length < 6) { Q.typing += k; sfx()?.tick(); }
    draw();
  }

  // ---------- 순위 ----------
  function rows() {
    if (Q.rows) return Q.rows;
    const terr = Q.m === 'land' ? territory().n : null, ch = Q.m === 'chain' ? chainState() : null;
    const wins = {}; if (Q.m === 'cho') Object.values(Q.wins).forEach(e => { wins[e.s] = (wins[e.s] || 0) + 1; });
    const found = {}; if (Q.m === 'find' || Q.m === 'cross') Q.solved.forEach((e, i) => { found[e.s] = (found[e.s] || 0) + (Q.m === 'find' ? Q.words[i].w.length : 1); });
    const list = A.players().filter(p => (p.sameTab || p.presence.gid === Q.gid) && p.presence.s >= 0 && (Q.m === 'cross' || Q.pl.includes(p.presence.s))).map(p => { const z = p.sameTab ? presence() : p.presence.qz || {}; return { slot: p.presence.s, me: !!p.sameTab, p: int(z.p), n: int(z.n), d: int(z.d), g: typeof z.g === 'string' ? z.g : '' }; });
    Q.pl.filter(isCpu).forEach(s => list.push({ slot: s, me: false, p: 0, n: 0, d: 0, g: '' }));
    list.forEach(r => {
      r.tb = 0;
      if (Q.m === 'race') { r.v = r.d ? 1e9 - r.d : r.n; r.txt = r.d ? A.fmt(r.d) : `${r.n}/${Q.words.length}`; r.pc = r.n / Q.words.length; }
      else if (Q.m === 'land') { r.v = terr[r.slot] || 0; r.txt = r.v + '칸'; }
      else if (Q.m === 'find') { r.v = found[r.slot] || 0; r.txt = r.v + '글자'; }
      else if (Q.m === 'cross') { r.v = found[r.slot] || 0; r.txt = r.v + '개'; }
      else if (Q.m === 'cho') { r.v = wins[r.slot] || 0; r.txt = r.v + '문제'; }
      else if (Q.m === 'word') { const t = r.g ? r.g.split('|').length : 0, ok = r.d && r.d < 999999999; r.v = ok ? 10 - t : 0; r.tb = ok ? r.d : 0; r.txt = ok ? `${t}번 만에!` : r.d ? '못 맞힘' : `${t}/6`; }
      else if (Q.m === 'chain') { const k = ch.out.indexOf(r.slot); r.v = k < 0 ? 100 : k; r.txt = '♥'.repeat(ch.life[r.slot] || 0) || '탈락'; }
      else { r.v = r.p; r.txt = r.p + '점'; }
    });
    return list.sort((a, b) => b.v - a.v || a.tb - b.tb || a.slot - b.slot);
  }
  const tie = (a, b) => a.v === b.v && a.tb === b.tb;

  // ---------- 시간 흐름과 끝내기 ----------
  function tick() {
    if (!Q || !O() || O().quiz !== Q) return;
    const t = now(), o = O();
    if (t < Q.t0) { const c = Math.ceil((Q.t0 - t) / 1000); if (Q.cnt !== c) { Q.cnt = c; if (c <= 3) sfx()?.tick(); draw(); } return; }
    if (Q.cnt) { Q.cnt = 0; Q.last = t; if (Q.qAt < t) Q.qAt = t; sfx()?.btn(); draw(); }
    if (Q.over) {
      if (Q.o.party && Q.o.party.r < 4 && o.host && t - Q.overAt > 7000) launch({ m: 'party', lv: Q.lv, topic: Q.topic, stage: -1, daily: 0, party: { r: Q.o.party.r + 1, tot: Q.tot } });
      live(); return;
    }
    if ((Q.m === 'speed' || Q.m === 'emoji') && !Q.done && t - Q.t0 >= Q.limit) { Q.done = Q.limit; Q.doneAt = t; Q.flash = null; sfx()?.bingoPop(); A.pushPresence(); draw(); }
    if (Q.m === 'cho') {
      if (!Q.close && t - Q.qAt > Q.limit) { Q.close = t; sfx()?.unplace(); draw(); }
      if (Q.close && t - Q.close > 1900) { if (Q.qi + 1 >= Q.qs.length) { Q.last10 = true; } else { Q.qi++; Q.qAt = t; Q.close = 0; if (Q.wins[Q.qi]) Q.close = t; draw(); } }
    }
    if (Q.m === 'land' && o.host) { // 혼자일 때 컴퓨터가 땅을 넓힌다
      const c = Q.pl.find(isCpu);
      if (c && !Q.cpuAt) Q.cpuAt = t + 9000;
      if (c && t > Q.cpuAt) { const l = Q.words.map((_, i) => i).filter(i => !Q.solved.has(i) && (i !== Q.sel || Q.solved.size > Q.words.length - 2)); if (l.length) { claim(l[Math.floor(Math.random() * l.length)], c, t - Q.t0); sfx()?.unplace(); fillCrossed(); } Q.cpuAt = t + [0, 20000, 16000, 13000, 10000][Q.lv] * (.7 + Math.random() * .7); A.pushPresence(); draw(); }
    }
    if (Q.m === 'chain' && dict) {
      const c = chainState(); if (c.n !== Q.turnN) { Q.turnN = c.n; Q.turnAt = t; Q.cpuAt = t + 1500 + Math.random() * 2500; draw(); if (c.turn === o.slot) { sfx()?.lift(); const i = document.getElementById('qzChain'); if (i) i.focus(); } }
      const over = t - Q.turnAt - turnMs(c.n);
      if (c.turn === o.slot && over > 0) { sfx()?.wrong(); A.buzz(60); Q.miss++; chainPost('-'); }
      else if (o.host && c.turn >= 0) {
        if (isCpu(c.turn)) { if (t > Q.cpuAt) { const p = [0, .16, .1, .06, .03][Q.lv] + c.n * .004, w = Math.random() < p ? '' : dict.pick(c.prev, c.used); sfx()?.cardLand(); chainPost(w || '-', c.turn); } }
        else if (c.turn !== o.slot && (over > 4000 || over > -turnMs(c.n) + 1500 && !humans().includes(c.turn))) chainPost('-', c.turn);
      }
    }
    if (Q.m === 'word' && Q.pl.length > 1 && !Q.done && t - Q.t0 > 300000) { Q.done = 999999999; A.pushPresence(); draw(); }
    check(); live();
  }
  function check() {
    if (!Q || Q.over || now() < Q.t0) return;
    const m = Q.m, all = Q.words && Q.solved.size >= Q.words.length;
    if ((m === 'cross' || m === 'land' || m === 'find') && all) { if (!Q.endAt) { Q.endAt = now(); const q = Q; setTimeout(() => { if (Q === q) finish(); }, multi() || m !== 'cross' ? 900 : 150); } return; }
    if (m === 'race') { if (all && !Q.done) { Q.done = Math.max(1, now() - Q.t0); A.pushPresence(); } if (!Q.endAt && rows().some(r => r.d)) { Q.endAt = now(); const q = Q; setTimeout(() => { if (Q === q) finish(); }, 900); } return; }
    if (m === 'speed' || m === 'emoji') { if (Q.done && (rows().every(r => r.d) && now() - Q.doneAt > 700 || now() - Q.doneAt > 4000)) finish(); return; }
    if (m === 'cho') { if (Q.last10) finish(); return; }
    if (m === 'word') { if (Q.done && rows().every(r => r.d) || O().slot < 0 && rows().every(r => r.d)) { if (!Q.endAt) { Q.endAt = now(); const q = Q; setTimeout(() => { if (Q === q) finish(); }, 1500); } } return; }
    if (m === 'chain' && dict && chainState().turn < 0) finish();
  }
  function finish() {
    if (!Q || Q.over) return;
    const rs = rows(), me = O().slot, solo = rs.length < 2, party = Q.o.party, meIn = me >= 0 && rs.some(r => r.me), E = A.econ();
    Q.rows = rs; Q.over = true; Q.overAt = now(); Q.ms = Q.done && Q.done < 9e8 ? Q.done : now() - Q.t0; Q.delta = 0; Q.bonus = [];
    Q.winner = solo || tie(rs[0], rs[1]) || rs[0].v <= 0 ? -1 : rs[0].slot;
    if (solo) Q.winner = me;
    if (Q.m === 'find' || Q.m === 'cho' || Q.m === 'land') Q.score = Math.max(Q.score, 0);
    if (party) {
      Q.tot = {}; rs.forEach(r => { const rank = rs.findIndex(x => tie(x, r)); r.pt = solo ? Q.score : r.v > 0 ? PTS[rank] : 0; Q.tot[r.slot] = int(party.tot[r.slot]) + r.pt; });
      if (party.r === 4) { const l = rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]); Q.winner = solo ? me : Q.tot[l[0].slot] === Q.tot[l[1].slot] ? -1 : l[0].slot; }
    }
    if (meIn) {
      const last = !party || party.r === 4, cpu = rs.some(r => isCpu(r.slot));
      if (last && !solo && Q.m !== 'cross' || last && party && !solo) {
        if (cpu) { if (Q.winner === me) Q.delta = 10000 * Q.lv; }
        else if (Q.winner >= 0) Q.delta = Q.winner === me ? Q.o.stake * (rs.length - 1) : -Q.o.stake;
        if (Q.winner === me) { M.count('wins'); if (party) M.count('partywin'); else M.count(Q.m + 'win'); }
      } else if (last && Q.m === 'cross') { let n = 0; Q.solved.forEach((e, i) => { if (e.s === me) n += Q.words[i].w.length; }); Q.delta = n * 2000 * Q.lv; }
      else if (last) Q.delta = Math.min(200000, Q.score * 10);
      if (Q.board && Q.m !== 'land') {
        const h = Q.used.cho + Q.used.wipe + Q.used.letter * 2 + Q.used.word * 3; Q.stars = h <= 1 && Q.miss <= 2 ? 3 : h <= 5 && Q.miss <= 6 ? 2 : 1;
        if (!h) M.count('nohint');
        if (Q.o.stage >= 0) { const old = M.d.stars[Q.o.stage] || 0; if (Q.stars > old) { M.d.stars[Q.o.stage] = Q.stars; Q.delta += (Q.stars - old) * 10000; Q.bonus.push(`새 별 ${Q.stars - old}개 +${M.won((Q.stars - old) * 10000)}`); } M.count('stage'); }
      }
      if (Q.o.daily) { const first = M.d.att.last !== M.today(), r = M.attend(); if (first) { Q.delta += r; Q.bonus.push(`${M.d.att.run}일째 출석 +${M.won(r)}`); M.count('daily'); } }
      if (Q.m === 'speed' || Q.m === 'emoji') { if (M.best(Q.m, Q.score)) Q.bonus.push('🎉 내 최고 기록!'); M.best(Q.m + 'N', Q.right); }
      if (Q.m === 'chain' && M.best('chain', Q.right)) Q.bonus.push('🎉 가장 길게 이었어요!');
      if (Q.m === 'land') M.count('land', 1);
      if (Q.m === 'cross' || Q.m === 'race') { if (solo && M.best('cross' + Q.lv, Q.ms, true)) Q.bonus.push('🎉 가장 빨리 풀었어요!'); }
      M.score(Q.score); if (Q.delta) M.pay(Q.delta);
    }
    if (Q.stars === 3) sfx()?.bingoPop();
    A.pushPresence(); A.render();
    const q = Q; Q.t = setTimeout(() => { if (Q === q) { q.shown = true; A.render(); } }, Q.board || Q.m === 'find' ? 1100 : 500);
  }

  // ---------- 화면 ----------
  const draw = () => { if (Q && S().screen === 'quiz') { A.render(); } };
  const put = (sel, html) => { const e = root.querySelector(sel); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } return e; };
  const SIZE = ['', ' f1', ' f2'];
  const slotCls = c => `style="--pc:${A.colorOf(c)}"`;
  const charOf = s => A.charOfSlot(s), hatOf = s => s === O().slot ? M.d.hat : M.hatOf(A.players().find(p => p.presence.s === s));

  function render() {
    const app = A.app, body = MODES[Q.m].board ? 'board' : Q.m;
    root = app.querySelector('.qz');
    if (!root || root.dataset.gid !== Q.gid) {
      app.innerHTML = `<div class="qz" data-gid="${esc(Q.gid)}"><div class="top slim"></div><div class="qz-p"></div><div class="qz-items"></div><div class="qz-main m-${body}">${{ board: '<div class="qz-stage"><div class="qz-board"></div></div><div class="qz-clue"></div><div class="qz-tray"></div><div class="qz-helps"></div>', speed: '<div class="qz-time"></div><div class="qz-q"></div><div class="qz-opts"></div>', cho: '<div class="qz-time"></div><div class="qz-q"></div><div class="qz-slots"></div><div class="qz-tray"></div>', emoji: '<div class="qz-time"></div><div class="qz-q"></div><div class="qz-slots"></div><div class="qz-tray"></div>', find: '<div class="qz-stage"><div class="qz-grid"></div></div><div class="qz-fwords"></div>', word: '<div class="qz-six"></div><p class="qz-tip"></p><div class="qz-keys"></div>', chain: '<div class="qz-time"></div><div class="qz-q"></div><div class="qz-say"></div><div class="qz-hist"></div>' }[body]}</div><div class="qz-pop" aria-live="polite"></div><div class="qz-ink" hidden></div><div class="qz-ice" hidden></div><div class="qz-count" hidden></div></div>`;
      root = app.firstElementChild;
    }
    const showRes = Q.shown && !Q.dismissed && !S().qsheet; // 결과 창은 그대로 두어야 움직임이 처음부터 다시 나오지 않는다
    for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(showRes && e === Q.resEl)) e.remove(); }
    root.className = 'qz' + SIZE[M.d.font] + (M.d.night ? ' night' : '') + ' bg-' + M.d.bg; root.style.setProperty('--hue', HUE[Q.topic] ?? 225);
    put('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><span class="time" id="qzTime"></span><button class="sndbtn" data-q="sheet:set" aria-label="낱말 퀴즈 설정">⚙️</button><i class="tg-gap"></i>${A.sndBtn()}`);
    const rs = rows(), first = Q.m === 'chain' ? Q.pl.map(s => rs.find(r => r.slot === s)).filter(Boolean) : rs.slice().sort((a, b) => a.slot - b.slot), ct = Q.m === 'chain' ? chainState() : null;
    const name = Q.o.stage >= 0 ? `${M.stageName(Q.o.stage).icon} ${Q.o.stage + 1}단계 ${M.stageName(Q.o.stage).name}` : Q.o.daily ? '📅 오늘의 퍼즐' : Q.o.party ? `🎉 파티 ${Q.o.party.r + 1}/5 · ${MODES[Q.m].n}` : `${MODES[Q.m].i} ${Q.m === 'word' && !Q.o.today ? '낱말 맞히기' : MODES[Q.m].n}`;
    const sub = [Q.board || Q.m === 'find' ? `${Q.solved.size}/${Q.words.length}` : '', Q.m !== 'word' && first.length < 2 ? Q.score + '점' : '', Q.combo > 1 ? `🔥${Q.combo}` : '', MODES[Q.m].nolv ? '' : Z.LEVELS[Q.lv].name, MODES[Q.m].tp ? (Q.topic || '여러 주제') : ''].filter(Boolean).join(' · ');
    put('.qz-p', `<div class="qz-name"><b>${name}</b><span>${sub}</span></div>${first.length > 1 ? `<div class="qz-chips">${first.map(r => `<div class="qz-chip${r.me ? ' me' : ''}${ct && ct.turn === r.slot ? ' turn' : ''}${rs[0] === r && r.v > 0 && !ct ? ' first' : ''}" ${slotCls(r.slot)}>${M.face(charOf(r.slot), hatOf(r.slot))}<span>${esc(A.nameOf(r.slot))}</span><b>${r.txt}</b></div>`).join('')}</div>` : ''}`);
    root.querySelector('.qz-items').hidden = !hasItems(); // 판 크기를 재기 전에 그려야 자리가 맞는다
    put('.qz-items', !hasItems() ? '' : (Q.items.map((k, i) => `<button data-q="item:${i}" aria-label="${ITEMS[k][1]}: ${ITEMS[k][2]}">${ITEMS[k][0]} ${ITEMS[k][1]}</button>`).join('') || '<span>🎁 3번 이어서 맞히면 아이템!</span>') + (Q.shield ? '<i>🛡️ 막는 중</i>' : '') + (Q.dbl ? '<i>✖️2 다음 정답</i>' : ''));
    ({ board: drawBoard, speed: drawSpeed, cho: drawTiles, emoji: drawTiles, find: drawFind, word: drawSix, chain: drawChain })[body]();
    const cnt = root.querySelector('.qz-count'); cnt.hidden = !(now() < Q.t0 && !Q.over); if (!cnt.hidden) put('.qz-count', `<small>${MODES[Q.m].i} ${MODES[Q.m].n}</small><b>${Math.min(3, Math.ceil((Q.t0 - now()) / 1000))}</b><p>${MODES[Q.m].d}</p>`);
    live(); if (showRes) result();
    sheets();
  }
  // 0.15초마다 바뀌는 것만: 시간, 막대, 얼음, 먹물
  function live() {
    if (!root || !root.isConnected || !Q) return;
    const t = now(), $ = s => root.querySelector(s), tm = $('#qzTime'); if (!tm) return;
    const left = Q.limit && Q.m !== 'cho' ? Math.max(0, Q.limit - (t - Q.t0)) : null;
    const txt = left != null ? '⏱ ' + Math.ceil(left / 1000) : A.fmt(Q.over ? Q.ms : Math.max(0, t - Q.t0)); if (tm.textContent !== txt) tm.textContent = txt;
    const sec = document.getElementById('qzSec'); if (sec) sec.textContent = Math.max(0, Math.ceil((7000 - (t - Q.overAt)) / 1000));
    const bar = $('.qz-time');
    if (bar) { const c = Q.m === 'chain' ? 1 - (t - (Q.turnAt || t)) / turnMs(Math.max(0, Q.turnN)) : Q.m === 'cho' ? (Q.close ? 0 : 1 - (t - Q.qAt) / Q.limit) : left / Q.limit; const p = Math.max(0, Math.min(1, t < Q.t0 ? 1 : c)); bar.style.setProperty('--p', p.toFixed(3)); bar.classList.toggle('hot', p < .3); }
    const fz = Math.max(Q.freeze, Q.fx.ice || 0) - t, ice = $('.qz-ice'); ice.hidden = Q.over || fz <= 0 || t < Q.t0; if (!ice.hidden) { const h = (Q.fx.ice || 0) > t ? '🧊 얼었어요!' : '잠깐 쉬어요'; put('.qz-ice', `<b>${h}</b><span>${Math.ceil(fz / 1000)}</span>`); }
    const ink = $('.qz-ink'); ink.hidden = Q.over || (Q.fx.ink || 0) <= t; if (!ink.hidden && !ink.firstChild) ink.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + [[28, 30, 20], [66, 24, 17], [50, 55, 24], [22, 72, 15], [78, 68, 19]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x + r}" cy="${y + r * .7}" r="${r / 4}"/>`).join('') + '</svg>';
    if (Q.board && !Q.over) { const s = stuck(); if (s !== Q.wasStuck) { Q.wasStuck = s; if (s && O().slot >= 0 && !vs()) A.toast('💡 막혔나요? 힌트를 반값에 드려요'); drawHelps(); } }
    if (Q.m === 'emoji' && !Q.over && !Q.done) { const h = t - Q.qAt > 7000; if (h !== Q.hinted) { Q.hinted = h; drawTiles(); } }
    if (Q.m === 'cho' && !Q.over) { const h = t - Q.qAt > 10000 && !Q.close; if (h && !Q.open.has(Q.qi + ':0') && t >= Q.t0) { delete Q.fill['q' + Q.qi]; Q.open.add(Q.qi + ':0'); drawTiles(); } }
  }

  function drawBoard() {
    const B = Q.board, stage = root.querySelector('.qz-stage'), bd = root.querySelector('.qz-board'), terr = Q.m === 'land' ? territory().own : null;
    if (!bd.firstChild) bd.innerHTML = Q.order.map(k => `<button class="qz-c" data-k="${k}" data-q="cell:${k}" style="grid-area:${B.cells[k].r + 1}/${B.cells[k].c + 1}"></button>`).join('');
    const W = stage.clientWidth - 8, H = stage.clientHeight - 8, cs = Math.max(20, Math.min(62, Math.floor(Math.min(W / B.cols, H / B.rows)) - 2));
    bd.style.cssText = `--cs:${cs}px;grid-template-columns:repeat(${B.cols},${cs}px);grid-template-rows:repeat(${B.rows},${cs}px)`;
    const o = Q.words[Q.sel], c = cur(), f = Q.fill[Q.sel], tr = trayOf(c), many = Q.pl.length > 1 || multi();
    const asked = new Set(); if (Q.m === 'cross') Object.values(Q.asks).concat(Q.ask).forEach(i => { if (i >= 0 && Q.words[i] && !Q.solved.has(i)) asked.add(Q.words[i].cells[0]); });
    let next = -1; if (!Q.solved.has(Q.sel)) next = [...c.w].findIndex((_, i) => !(f && f[i] >= 0) && !c.fixed(i));
    for (const el of bd.children) {
      const k = el.dataset.k, cell = B.cells[k], done = cellDone(k), i = o.cells.indexOf(k), sel = i >= 0 && !Q.over && !Q.solved.has(Q.sel);
      const last = cell.words.map(x => Q.solved.get(x)).filter(Boolean).sort((a, b) => b.t - a.t)[0], who = terr ? terr[k] : last ? last.s : null;
      const ch = done || Q.over ? cell.ch : sel && f && f[i] >= 0 ? tr[f[i]].ch : '';
      const cls = 'qz-c' + (done ? ' ok' : '') + (sel ? ' sel' : '') + (sel && i === next ? ' next' : '') + (!done && ch && !Q.over ? ' my' : '') + (!done && Q.over ? ' miss' : '') + (asked.has(k) ? ' ask' : '');
      const h = (cell.no ? `<i>${cell.no}</i>` : '') + ch;
      if (el._h !== h) { el._h = h; el.innerHTML = h; } if (el.className !== cls) el.className = cls;
      const pc = done && many && who != null ? A.colorOf(who) : ''; if (el._pc !== pc) { el._pc = pc; if (pc) el.style.setProperty('--pc', pc); else el.style.removeProperty('--pc'); }
      const lb = `${cell.r + 1}줄 ${cell.c + 1}칸 ${ch || '빈칸'}`; if (el._lb !== lb) { el._lb = lb; el.setAttribute('aria-label', lb); }
    }
    if (Q.burst && now() - Q.burst.at < 400) { const at = Q.burst; Q.burst = null; [...bd.children].filter(e => at.cells.has(e.dataset.k)).forEach((e, i) => e.animate([{ transform: 'none' }, { transform: 'scale(1.25) rotate(-4deg)', offset: .4 }, { transform: 'none' }], { duration: 420, delay: i * 70, easing: 'ease-out' })); }
    if (Q.shake && now() - Q.shake < 300) { Q.shake = 0; [...bd.children].filter(e => o.cells.includes(e.dataset.k)).forEach(e => e.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 110, iterations: 3 })); }
    const q = Q.clues[Q.sel], solvedSel = Q.solved.has(Q.sel);
    put('.qz-clue', `<button data-q="move:-1" aria-label="앞 문제">◀</button><div class="${q.big ? 'big' : ''}"><small><em>${q.tag}</em>${label(Q.sel)} · ${c.w.length}글자${q.cat && q.cat !== q.tag ? ` · ${esc(q.cat)}` : ''}${Q.cho.has(Q.sel) ? ` · <u>${Z.chosung(c.w)}</u>` : ''}</small><p class="${q.text.length > 26 ? 'long' : ''}">${esc(q.text)}</p></div><button data-q="move:1" aria-label="다음 문제">▶</button>
      <span class="qz-cl"><button data-q="sheet:clues">문제 목록</button>${Q.m === 'cross' && multi() ? `<button data-q="ask" class="${Q.ask === Q.sel ? 'on' : ''}">🙋 도와줘</button>` : ''}<button data-q="report">문제 신고</button></span>`);
    drawTray(solvedSel ? null : c); drawHelps();
  }
  function drawTray(c) {
    if (!c || Q.over || O().slot < 0) { put('.qz-tray', Q.over || O().slot >= 0 ? '' : '<p class="sub light">구경하는 중이에요.</p>'); return; }
    if (M.d.kb) { put('.qz-tray', '<form class="qz-form" data-f="ans"><input id="qzAns" autocomplete="off" autocapitalize="off" maxlength="8" placeholder="답을 쓰고 확인"><button class="btn small">확인</button></form>'); return; }
    const t = trayOf(c), f = Q.fill[c.key] || [], hide = new Set(f.filter(v => v >= 0));
    [...c.w].forEach((ch, i) => { if (c.fixed(i)) { const k = t.findIndex((x, j) => x.ok && x.ch === ch && !hide.has(j)); if (k >= 0) hide.add(k); } }); // 이미 열린 글자의 블록은 뺀다
    const n = t.length, wiped = Q.wiped.has(c.key);
    put('.qz-tray', `<div class="qz-tiles" style="--n:${n > 7 ? Math.ceil(n / 2) : n}">${t.map((x, i) => `<button class="${hide.has(i) ? 'used' : wiped && !x.ok ? 'gone' : ''}" data-qt="${i}" ${hide.has(i) || wiped && !x.ok ? 'disabled' : ''}>${x.ch}</button>`).join('')}</div>`);
  }
  function drawHelps() {
    if (!Q.board) return; const s = stuck() && !vs();
    put('.qz-helps', Q.over || O().slot < 0 ? '' : Object.keys(M.HELP).map(k => { const l = leftOf(k), c = costOf(k); return vs() && k === 'word' ? '' : `<button class="${s ? 'glow' : ''}" data-q="help:${k}" ${l > 0 ? '' : 'disabled'}><b>${M.HELP[k][0]}</b><small>${c ? c.toLocaleString() + '원' : `표 ${M.d.tk[k]}장`}</small><i>${l}</i></button>`; }).join('') + '<button data-q="undo" class="qz-undo"><b>지우개</b><small>한 칸</small></button>');
  }

  function drawSpeed() {
    const q = Q.qs[Q.qi], wait = Q.done && !Q.over;
    if (!q || wait) { put('.qz-q', `<b class="qz-end">시간 끝!</b><p>${Q.right}문제 맞혔어요. ${wait && Q.pl.length > 1 ? '친구들을 기다리는 중…' : ''}</p>`); put('.qz-opts', ''); return; }
    put('.qz-q', `<small><em>${esc(q.cat)}</em>${Q.qi + 1}번째 문제</small><p class="${q.q.length > 26 ? 'long' : ''}">${esc(q.q)}</p>`);
    put('.qz-opts', q.opt.map((w, i) => `<button class="${Q.flash ? (w === q.w ? 'ok' : Q.flash.i === i ? 'no' : '') : ''}" data-q="pick:${i}">${w}</button>`).join(''));
  }
  function drawTiles() { // 초성 · 이모지
    const q = Q.qs[Q.qi], cho = Q.m === 'cho', wait = Q.done && !Q.over;
    if (!q || wait) { put('.qz-q', `<b class="qz-end">시간 끝!</b><p>${Q.right}문제 맞혔어요. ${wait && Q.pl.length > 1 ? '친구들을 기다리는 중…' : ''}</p>`); put('.qz-slots', ''); put('.qz-tray', ''); return; }
    const c = cur(), f = Q.fill[c.key] || [], t = trayOf(c), closed = cho && Q.close, w = closed && Q.wins[Q.qi];
    put('.qz-q', `<small><em>${esc(q.cat || '이모지')}</em>${cho ? `${Q.qi + 1} / ${Q.qs.length}` : `${Q.qi + 1}번째 문제`} · ${c.w.length}글자${!cho && Q.hinted ? ` · <u>${Z.chosung(c.w)}</u>` : ''}</small><p class="huge${q.q.length > 6 ? ' mid' : ''}">${esc(q.q)}</p>${closed ? `<b class="qz-who" ${w ? slotCls(w.s) : ''}>${w ? `${esc(A.nameOf(w.s))} 정답!` : '아무도 못 맞혔어요'}</b>` : ''}`);
    put('.qz-slots', [...c.w].map((ch, i) => closed || c.fixed(i) ? `<button class="ok" disabled>${ch}</button>` : `<button data-q="slot:${i}" class="${f[i] >= 0 ? 'my' : ''}">${f[i] >= 0 ? t[f[i]].ch : ''}</button>`).join('') + (cho ? '' : '<button class="qz-pass" data-q="pass">넘기기</button>'));
    if (Q.shake && now() - Q.shake < 300) { Q.shake = 0; root.querySelector('.qz-slots').animate([{ transform: 'none' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 110, iterations: 3 }); }
    drawTray(closed ? null : c); if (closed) put('.qz-tray', '');
  }

  function drawFind() {
    const G = Q.grid, st = root.querySelector('.qz-stage'), el = root.querySelector('.qz-grid'), cs = Math.floor(Math.min(st.clientWidth - 12, st.clientHeight - 12, 560) / G.N);
    el.style.cssText = `--cs:${cs}px;grid-template-columns:repeat(${G.N},${cs}px)`;
    if (!el.firstChild) el.innerHTML = G.g.map((ch, i) => `<i data-g="${i}">${ch}</i>`).join('') + '<svg></svg>';
    const line = (a, b, col, o) => { const p = k => [(k % G.N + .5) * cs, (Math.floor(k / G.N) + .5) * cs], [x1, y1] = p(a), [x2, y2] = p(b); return `<line x1="${x1}" y1="${y1}" x2="${x2 + .01}" y2="${y2}" stroke="${col}" stroke-width="${cs * .74}" stroke-linecap="round" opacity="${o}"/>`; };
    const col = i => Q.pl.length > 1 && Q.solved.has(i) ? A.colorOf(Q.solved.get(i).s) : FIND_COL[i % FIND_COL.length];
    el.lastChild.innerHTML = Q.words.map((o, i) => Q.solved.has(i) || Q.over ? line(o.at[0], o.at[o.at.length - 1], col(i), Q.solved.has(i) ? .55 : .2) : '').join('') + (Q.drag && Q.drag.to != null ? line(Q.drag.from, Q.drag.to, '#ffd43b', .7) : '') + (Q.peek != null && !Q.solved.has(Q.peek) ? line(Q.words[Q.peek].at[0], Q.words[Q.peek].at[0], '#ff6b6b', .7) : '');
    put('.qz-fwords', Q.words.map((o, i) => `<span class="${Q.solved.has(i) ? 'ok' : ''}" ${Q.solved.has(i) ? `style="--pc:${Q.pl.length > 1 ? A.colorOf(Q.solved.get(i).s) : '#2f9e44'}"` : ''}>${Q.lv < 3 || Q.solved.has(i) || Q.over ? o.w : Z.chosung(o.w)}</span>`).join('') + (Q.over || O().slot < 0 ? '' : `<button data-q="peek" ${Q.used.letter < 3 ? '' : 'disabled'}>첫 글자 보기 <small>1,000원 · ${3 - Q.used.letter}번</small></button>`));
  }
  function dragCell(e) { const g = root.querySelector('.qz-grid'); if (!g) return null; const r = g.getBoundingClientRect(), N = Q.grid.N, x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N); return x < 0 || y < 0 || x >= N || y >= N ? null : y * N + x; }
  function dragLine(a, b) { // 가로 · 세로 · 대각선에 가장 가까운 줄로 맞춘다
    const N = Q.grid.N, ay = Math.floor(a / N), ax = a % N; let dy = Math.floor(b / N) - ay, dx = b % N - ax; const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, sy = Math.round(Math.sin(ang)), sx = Math.round(Math.cos(ang)); let n = Math.max(Math.abs(dy), Math.abs(dx));
    while (n > 0 && (ay + sy * n < 0 || ay + sy * n >= N || ax + sx * n < 0 || ax + sx * n >= N)) n--;
    return Array.from({ length: n + 1 }, (_, i) => (ay + sy * i) * N + ax + sx * i);
  }
  function dropLine() {
    const d = Q.drag; Q.drag = null; if (!d || d.to == null || blocked()) { draw(); return; }
    const at = dragLine(d.from, d.to), k = at.join(), text = at.map(i => Q.grid.g[i]).join(''), rev = [...text].reverse().join('');
    const i = Q.words.findIndex((o, j) => !Q.solved.has(j) && (o.at.join() === k || o.at.slice().reverse().join() === k || o.w === text || o.w === rev));
    if (i >= 0) { right(Q.words[i].w); claim(i, O().slot, Math.max(1, now() - Q.t0)); if (Q.peek === i) Q.peek = null; A.pushPresence(); check(); }
    else if (at.length > 1) { Q.combo = 0; sfx()?.unplace(); }
    draw();
  }

  function drawSix() {
    const rows6 = Q.rows6, line = i => { const r = rows6[i], t = r ? r.t : i === rows6.length && !Q.done ? Q.typing : ''; return `<div class="${r && i === rows6.length - 1 && now() - (Q.flip || 0) < 900 ? 'flip' : ''}">${Array.from({ length: 6 }, (_, k) => `<i class="${r ? 'r' + r.res[k] : t[k] ? 'my' : ''}" style="--i:${k}">${t[k] || ''}</i>`).join('')}</div>`; };
    put('.qz-six', Array.from({ length: 6 }, (_, i) => line(i)).join(''));
    const best = {}; rows6.forEach(r => [...r.t].forEach((ch, i) => { best[ch] = Math.max(best[ch] ?? -1, r.res[i]); }));
    root.querySelector('.qz-tip').innerHTML = Q.done ? `답은 <b>${Q.ans}</b>! ${esc(Z.meaning(Q.ans))}${!Q.over && Q.pl.length > 1 ? '<br>친구들을 기다리는 중…' : ''}` : rows6.length >= 4 ? `힌트: ${esc(Z.topicOf(Q.ans))} · ${esc(Z.groupOf(Q.ans))}, ${Q.ans.length}글자 낱말` : rows6.length ? '초록은 자리까지 맞음, 노랑은 자리만 다름, 회색은 없음' : `${Q.ans.length}글자 낱말을 풀어 쓴 자음·모음 6개예요. ㄲ은 ㄱㄱ, ㅐ는 ㅏㅣ로 눌러요.`;
    put('.qz-keys', Q.done ? '' : JAMO.map((r, i) => `<div>${i === 2 ? '<button class="w" data-q="key:ok">확인</button>' : ''}${[...r].map(k => `<button class="k${best[k] ?? ''}" data-q="key:${k}">${k}</button>`).join('')}${i === 2 ? '<button class="w" data-q="key:back" aria-label="지우기">지움</button>' : ''}</div>`).join(''));
  }

  function drawChain() {
    if (!dict) { put('.qz-q', '<p>사전을 펼치는 중…</p>'); return; }
    const c = chainState(), mine = c.turn === O().slot, hs = c.prev ? Z.heads(c.prev[c.prev.length - 1]) : [];
    put('.qz-q', `<small><em>이은 낱말 ${Object.values(c.cnt).reduce((x, y) => x + y, 0)}개</em>${Q.over ? '끝!' : mine ? '내 차례예요!' : c.turn >= 0 ? `${esc(A.nameOf(c.turn))} 차례` : ''}</small><p class="huge mid">${esc(c.prev.slice(0, -1))}<mark>${esc(c.prev.slice(-1))}</mark></p><small>${hs.map(h => `'${h}'`).join(' 또는 ')}(으)로 시작하는 낱말</small>`);
    put('.qz-say', O().slot < 0 ? '' : '<form class="qz-form" data-f="chain"><input id="qzChain" autocomplete="off" autocapitalize="off" maxlength="5" placeholder="낱말을 써 주세요"><button class="btn small">잇기</button></form>');
    const b = root.querySelector('.qz-say button'); if (b) b.disabled = !mine;
    const h = []; let n = 0; while (Q.moves.has(n)) { const e = Q.moves.get(n++); h.push(e); }
    put('.qz-hist', h.slice(-18).reverse().map(e => `<span class="${e.w === '-' ? 'no' : ''}" ${slotCls(e.s)}>${e.w === '-' ? '💔 못 이음' : esc(e.w)}</span>`).join('') || '<p class="sub light">두 글자에서 다섯 글자 낱말로 이어요. 두 번 못 이으면 탈락이에요.</p>');
  }

  // ---------- 결과 ----------
  function result() {
    const rs = Q.rows, me = O().slot, solo = rs.length < 2, party = Q.o.party, mid = party && party.r < 4, coop = Q.m === 'cross' && !party;
    const kind = me < 0 || !rs.some(r => r.me) ? null : solo || coop ? (Q.m === 'word' && Q.done > 9e8 ? 'lose' : 'win') : Q.winner < 0 ? 'draw' : Q.winner === me ? 'win' : 'lose';
    if (kind && !Q.sfx) { Q.sfx = true; if (mid) sfx()?.bingoPop(); else A.playResultFX(kind, A.myChar()); }
    const amt = Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : '';
    const order = party ? rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]) : rs;
    const list = solo ? '' : `<div class="qz-ranks">${order.map((r, i) => `<div class="rank" style="--pc:${A.colorOf(r.slot)}"><b>${i && (party ? Q.tot[r.slot] === Q.tot[order[i - 1].slot] : tie(r, order[i - 1])) ? '·' : i + 1}</b>${M.face(charOf(r.slot), hatOf(r.slot))}<span>${esc(A.nameOf(r.slot))}${r.me ? ' (나)' : ''}</span><small>${party ? `${r.txt} · +${r.pt}<br><strong>합계 ${Q.tot[r.slot]}점</strong>` : r.txt}</small></div>`).join('')}</div>`;
    const head = mid ? `<h2>${MODES[Q.m].i} ${party.r + 1}라운드 끝</h2>` : solo || coop ? `<div class="qz-win">${M.face(A.myChar(), M.d.hat).replace('-0.webp', kind === 'lose' ? '-2.webp' : '-5.webp')}<h2>${kind === 'lose' ? '다음엔 맞혀요!' : Q.o.stage >= 0 ? `${Q.o.stage + 1}단계 성공!` : Q.m === 'speed' || Q.m === 'emoji' || Q.m === 'cho' ? `${Q.right}문제 정답!` : '다 풀었어요!'}</h2>${Q.stars ? `<p class="qz-stars">${[1, 2, 3].map(i => `<i class="${i <= Q.stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</p>` : ''}</div>` : A.banner(kind || 'draw', A.myChar());
    const info = [Q.m === 'speed' || Q.m === 'emoji' || Q.m === 'chain' ? '' : A.fmt(Q.ms) + ' 걸림', solo && Q.score ? Q.score.toLocaleString() + '점' : '', Q.top > 1 ? `최고 ${Q.top}연속` : '', solo && party ? `합계 ${Q.tot[me]}점` : ''].filter(Boolean).join(' · ');
    const nx = mid && MODES[(Q.pl.length > 1 ? ROUNDS : SOLO_ROUNDS)[party.r + 1]];
    const html = `<div class="modal qz-modal qz-res"><div class="res">${head}${amt}<p class="sub">${info}</p>${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}${list}
      ${Q.got.length || Q.words ? '<div class="qz-act"><button class="hint" data-q="sheet:words">낱말 뜻 보기</button><button class="hint" data-q="share">결과 그림</button><button class="hint" data-q="board">판 보기</button></div>' : ''}
      ${mid ? `<p class="qz-next">다음은 ${nx.i} <b>${nx.n}</b><br><span id="qzSec"></span>초 뒤에 시작해요</p>` : `${O().host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${O().host ? `<button class="btn" id="hostGo">${Q.o.stage >= 0 ? '다음 단계' : '한 판 더'}</button>` : ''}</div>`}</div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === html) return;
    if (Q.resEl) Q.resEl.remove();
    A.app.insertAdjacentHTML('beforeend', html); Q.resEl = A.app.lastElementChild; Q.resHtml = html;
  }

  // 결과 그림: 답은 넣지 않고 점수와 색깔 판만 그린다
  async function share() {
    const c = document.createElement('canvas'), W = c.width = 900, H = c.height = 1100, g = c.getContext('2d'), hue = HUE[Q.topic] ?? 225;
    try { await document.fonts.load('60px Jua', '낱말'); } catch {}
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `hsl(${hue} 65% 48%)`); gr.addColorStop(1, `hsl(${hue} 65% 26%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const text = (s, y, size, col = '#fff') => { g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(s, W / 2, y, W - 80); };
    text(`${MODES[Q.m].i} ${Q.o.stage >= 0 ? `${Q.o.stage + 1}단계 ${M.stageName(Q.o.stage).name}` : Q.o.daily ? '오늘의 퍼즐' : MODES[Q.m].n}`, 120, 72);
    text(`${S().nick || '나'}${M.d.title ? ' · ' + M.d.title : ''}`, 190, 40, 'rgba(255,255,255,.85)');
    const box = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(x, y, s, s, s * .18); else g.rect(x, y, s, s); g.fill(); };
    const area = 560, top = 240;
    if (Q.board) { const s = Math.min(area / Q.board.cols, area / Q.board.rows), x0 = (W - s * Q.board.cols) / 2, y0 = top + (area - s * Q.board.rows) / 2, own = territory().own, css = getComputedStyle(document.documentElement), col = v => { const m = /var\((.+)\)/.exec(v); return m ? css.getPropertyValue(m[1]).trim() : v; }; Q.order.forEach(k => { const q = Q.board.cells[k]; box(x0 + q.c * s + 3, y0 + q.r * s + 3, s - 6, own[k] != null ? (Q.pl.length > 1 ? col(A.colorOf(own[k])) : '#8ce99a') : '#fff'); }); }
    else if (Q.m === 'word') Q.rows6.forEach((r, y) => r.res.forEach((v, x) => box(W / 2 - 282 + x * 94, top + y * 94, 86, ['#868e96', '#fcc419', '#40c057'][v])));
    else { text(Q.m === 'chain' ? `${Q.right}번` : Q.m === 'find' ? `${Q.solved.size}개` : `${Q.right}문제`, top + 280, 200, '#ffd43b'); text('맞혔어요!', top + 390, 64); }
    if (Q.stars) text('★'.repeat(Q.stars) + '☆'.repeat(3 - Q.stars), 890, 90, '#ffd43b');
    text(Q.rows.length > 1 && Q.m !== 'cross' ? (Q.winner === O().slot ? '🏆 1등!' : `${Q.rows.findIndex(r => r.me) + 1}등`) + ` · ${Q.rows.length}명 겨루기` : `${A.fmt(Q.ms)} · ${Q.score.toLocaleString()}점`, 970, 52);
    text('어서와 우리의 게임 이야', 1050, 34, 'rgba(255,255,255,.75)');
    c.toBlob(async b => {
      const file = new File([b], 'quiz-result.png', { type: 'image/png' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); A.toast('결과 그림을 저장했어요');
    });
  }

  // ---------- 대기실 ----------
  function optionCard(host) {
    const q = opt(), m = MODES[q.m], dot = M.dots(), h = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = h && h.presence.c && h.presence.c.q;
    const menu = [['map', '🗺️', '여행 지도'], ['daily', '📅', '오늘의 퍼즐'], ['rec', '🏅', '내 기록'], ['wheel', '🎡', '돌림판'], ['deco', '🎩', '꾸미기'], ['set', '⚙️', '설정']];
    const gm = c && MODES[c.m];
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-q="sheet:mode"><b>${m.i}</b><span><strong>${m.n}</strong><small>${m.d}</small></span><em>바꾸기</em></button>
      ${m.tp ? `<button class="qz-topic" data-q="sheet:topic"><span>주제</span><b>${q.topic ? Z.ICON[q.topic] + ' ' + q.topic : '🎲 여러 주제 섞기'}</b><em>바꾸기</em></button>` : ''}
      ${m.nolv ? '' : `<div class="qz-seg">${[1, 2, 3, 4].map(v => `<button class="${v === q.lv ? 'on' : ''}" data-q="lv:${v}">${Z.LEVELS[v].name}</button>`).join('')}</div>`}` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n}${gm.nolv ? '' : ' · ' + (Z.LEVELS[int(c.lv, 1, 4)].name)}${gm.tp ? ' · ' + (Z.ALL_TOPICS.includes(c.t) ? c.t : '여러 주제') : ''}${gm.coop ? '' : ' · 판돈 ' + M.won(int(h.presence.c.stake, 1000, 10000))}` : '방장이 시작하면 바로 열려요.'}</p>`}
      <div class="qz-menu">${menu.map(([k, i, n]) => `<button data-q="sheet:${k}"><b>${i}</b>${n}${dot[k] ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  const staked = () => !MODES[opt().m].coop;
  const SHEETS = {
    mode: () => M.sheet('무엇을 할까요?', `<div class="qz-modes">${Object.keys(MODES).map(k => `<button class="${opt().m === k ? 'on' : ''}" data-q="mode:${k}"><b>${MODES[k].i}</b><span>${MODES[k].n}</span><small>${MODES[k].d}</small></button>`).join('')}</div>`),
    topic: () => M.sheet('주제 고르기', `<div class="qz-topics"><button class="all${opt().topic ? '' : ' on'}" data-q="topic:">🎲 여러 주제 섞기</button>${Z.ALL_TOPICS.map(t => `<button class="${opt().topic === t ? 'on' : ''}" data-q="topic:${t}">${Z.ICON[t]} ${t}</button>`).join('')}</div><p class="sub">낱말 ${Z.WORD_COUNT.toLocaleString()}개, 뜻풀이와 문제 ${Z.CLUE_COUNT.toLocaleString()}개</p>`),
    clues: () => !Q || !Q.board ? '' : M.sheet('문제 목록', `<div class="qz-clues">${[0, 1].map(d => `<div><h3>${d ? '세로' : '가로'}</h3>${Q.words.map((o, i) => o.d !== d ? '' : `<button class="${Q.solved.has(i) ? 'ok' : ''}${Q.sel === i ? ' on' : ''}" data-q="goto:${i}"><b>${o.no}</b><span>${esc(Q.clues[i].text)}${Q.solved.has(i) ? ` <em>${o.w}</em>` : ` <small>${o.w.length}글자</small>`}</span></button>`).join('')}</div>`).join('')}</div>`, 'clues'),
    words: () => { if (!Q) return ''; const l = [...new Set(Q.words ? Q.words.map(o => o.w) : Q.m === 'word' ? [Q.ans] : Q.got)].slice(-14); return M.sheet('이번 판 낱말', `<div class="qz-wl">${l.map(w => `<p><b class="${Z.isHard(w) ? 'gold' : ''}">${esc(w)}</b><span>${esc(Z.meaning(w) || '-')}</span></p>`).join('')}</div>`, 'clues'); },
    report: () => { if (!Q || !Q.board) return ''; return M.sheet('문제 신고', `<p class="qz-mean"><b>${label(Q.sel)}</b> ${esc(Q.clues[Q.sel].text)}</p><p class="sub">답이나 뜻풀이가 이상하면 신고해 주세요. 내가 만드는 판에는 다시 나오지 않고, 설정에서 모아 복사할 수 있어요.</p><button class="btn" data-q="reportok">신고하기</button>`); }
  };
  let shut = '';
  function sheets() {
    const k = S().qsheet; if (!k) { shut = ''; return; }
    const html = SHEETS[k] ? SHEETS[k]() : M.sheets[k] ? M.sheets[k](O() && O().host && O().slot >= 0 && S().screen === 'lobby') : ''; if (!html) { S().qsheet = ''; return; }
    A.app.insertAdjacentHTML('beforeend', html); if (shut === k) A.app.lastElementChild.classList.add('still'); shut = k;
  }

  // ---------- 누르기 ----------
  function act(k, a, b) {
    const s = S();
    if (k === 'sheet') { s.qsheet = a || ''; if (a) M.open(a); sfx()?.btn(); }
    else if (k === 'mode') { setOpt({ m: a }); s.qsheet = ''; sfx()?.btn(); }
    else if (k === 'topic') { setOpt({ topic: a }); s.qsheet = ''; sfx()?.btn(); }
    else if (k === 'lv') { setOpt({ lv: +a }); sfx()?.btn(); }
    else if (k === 'stage') { if (+a > M.nextStage()) return; s.qsheet = ''; sfx()?.btn(); hostStart({ stage: +a }); return; }
    else if (k === 'daily') { s.qsheet = ''; hostStart({ daily: 1 }); return; }
    else if (k === 'today') { s.qsheet = ''; hostStart({ m: 'word', today: 1 }); return; }
    else if (M.act(k, a, b)) { if (k !== 'spin') sfx()?.tick(); }
    else if (!Q) return;
    else if (k === 'cell') { tapCell(a); return; }
    else if (k === 'move') { selectNext(+a); sfx()?.btn(); }
    else if (k === 'goto') { if (!Q.solved.has(+a)) Q.sel = +a; s.qsheet = ''; sfx()?.btn(); }
    else if (k === 'help') { help(a); return; }
    else if (k === 'undo') { untap(null); return; }
    else if (k === 'item') { useItem(+a); return; }
    else if (k === 'ask') { Q.ask = Q.ask === Q.sel ? -1 : Q.sel; if (Q.ask >= 0) A.toast('친구들에게 도와 달라고 했어요 🙋'); sfx()?.btn(); A.pushPresence(); }
    else if (k === 'report') { s.qsheet = 'report'; sfx()?.btn(); }
    else if (k === 'reportok') { M.report(Q.words[Q.sel].w, Q.clues[Q.sel].text); s.qsheet = ''; A.toast('신고했어요. 고마워요!'); }
    else if (k === 'pick') { pick(+a); return; }
    else if (k === 'slot') { untap(+a); return; }
    else if (k === 'pass') { if (blocked()) return; delete Q.fill['q' + Q.qi]; Q.combo = 0; sfx()?.unplace(); nextQ(); }
    else if (k === 'peek') { if (blocked() || Q.used.letter >= 3) return; const i = Q.words.findIndex((_, j) => !Q.solved.has(j)); if (i < 0) return; if (A.econ() && A.econ().me().money < 1000) { A.toast('돈이 모자라요', 'warn'); return; } M.pay(-1000); Q.used.letter++; Q.peek = i; sfx()?.lift(); }
    else if (k === 'key') { key6(a); return; }
    else if (k === 'board') { Q.dismissed = true; sfx()?.btn(); A.toast('오른쪽 위 게임 끝내기를 누르면 대기실로 가요'); }
    else if (k === 'share') { sfx()?.btn(); share(); return; }
    A.render();
  }

  window.QuizUI = {
    init(api) {
      A = api; esc = A.esc; M.init(api);
      A.app.addEventListener('click', e => {
        const t = e.target.closest('[data-q],[data-qt]'); if (!t || t.disabled) return;
        if (t.dataset.qt != null) { if (e.detail === 0) tapTile(+t.dataset.qt); return; }
        const [k, a, b] = t.dataset.q.split(':'); act(k, a, b);
      });
      A.app.addEventListener('pointerdown', e => {
        if (e.button > 0 || !Q || S().screen !== 'quiz') return;
        const t = e.target.closest('[data-qt]'); if (t && !t.disabled) { e.preventDefault(); tapTile(+t.dataset.qt); return; }
        if (Q.grid && e.target.closest('.qz-grid') && !blocked()) { e.preventDefault(); const c = dragCell(e); if (c != null) { Q.drag = { from: c, to: c }; drawFind(); } }
      });
      addEventListener('pointermove', e => { if (!Q || !Q.drag) return; const c = dragCell(e); if (c == null) return; const l = dragLine(Q.drag.from, c), to = l[l.length - 1]; if (to !== Q.drag.to) { Q.drag.to = to; sfx()?.tick(); drawFind(); } });
      addEventListener('pointerup', () => { if (Q && Q.drag) dropLine(); });
      addEventListener('pointercancel', () => { if (Q && Q.drag) { Q.drag = null; draw(); } });
      A.app.addEventListener('submit', e => {
        const f = e.target.dataset.f; if (!f) return; e.preventDefault(); if (!Q) return;
        const i = e.target.querySelector('input'), v = i.value.trim().replace(/\s+/g, ''); if (!v) return;
        if (f === 'chain') { if (chainSay(v) !== false) i.value = ''; }
        else { if (blocked()) return; if (v.length !== cur().w.length) { A.toast(`${cur().w.length}글자로 써 주세요`); return; } i.value = ''; answer(v); }
        document.getElementById(i.id)?.focus();
      });
    },
    get active() { return !!Q && !Q.over; }, MODES,
    hostStart, follow, drop, merge, render, optionCard, staked, sheets, presence, clean,
    learn: () => { if (O() && O().kind === 'quiz') M.learn(O().peers); },
    meta: M.presence, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv, t: q.topic }; },
    closeSheet() { if (!S().qsheet) return false; S().qsheet = ''; return true; }, _q: () => Q
  };
  const ICON = '<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="9" width="8" height="8" rx="2" fill="#ffd23f"/><rect x="10" y="9" width="8" height="8" rx="2" fill="#ff7a1a"/><rect x="19" y="9" width="8" height="8" rx="2" fill="#ffd23f"/><rect x="10" y="0" width="8" height="8" rx="2" fill="#2f6fed"/><rect x="10" y="18" width="8" height="8" rx="2" fill="#40c057"/><path d="M14 11.2v3.6M12.2 13h3.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
  window.MG.games = Object.assign({ quiz: { name: '낱말 퀴즈', max: 4, min: 1, icon: ICON, desc: '뜻풀이 십자말부터 끝말잇기까지 10가지' } }, window.MG.games);
})();
