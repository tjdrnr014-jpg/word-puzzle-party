// 두더지 팡팡: 놀이 16가지의 진행, 온라인 맞추기, 화면. 규칙은 whack.js, 그림은 whack-art.js, 기록과 모으기는 whack-meta.js
// 두더지가 나오는 순서는 씨앗으로 정해져 모든 기기가 똑같다. 각자 하는 놀이는 점수만, 한 판을 나눠 쓰는 놀이는
// '몇 번째 두더지를 나온 지 몇 초 만에 때렸나'를 접속 정보(presence)의 wq 에 실어 보내고, 가장 빨리 때린 사람이 임자가 된다.
(function () {
  const W = window.WHACK, M = window.WhackMeta, ART = window.WhackArt, K = W.KIND;
  let A, Q = null, esc, root;
  const MODES = {
    classic: { n: '신나는 1분', i: '🔨', e: 'sched', sec: 60, d: '1분 동안 두더지를 마음껏 때려요', how: ['구멍에서 나온 두더지를 숨기 전에 때리세요.', '이어서 때리면 점수가 커지고, 별 막대가 차면 피버! 점수가 두 배예요.', '폭탄과 토끼는 때리지 마세요. 빈 구멍을 때리면 연속이 끊겨요.', '친구와 하면 똑같은 두더지가 나오고, 점수가 높은 사람이 이겨요.'] },
    grab: { n: '두더지 쟁탈전', i: '⚔️', e: 'sched', sec: 60, shared: 1, d: '한 판에서 먼저 때린 사람이 임자', how: ['판은 하나! 같은 두더지를 다 같이 노려요.', '가장 빨리 때린 사람만 점수를 받아요.', '1분 뒤 점수가 높은 사람이 이겨요.'] },
    char: { n: '캐릭터 잡기', i: '😜', e: 'sched', sec: 60, shared: 1, d: '친구 캐릭터가 쏙! 내 캐릭터는 때리면 안 돼요', how: ['두더지 대신 우리 캐릭터들이 나와요.', '친구 캐릭터를 먼저 때리면 10점, 왕관을 쓰면 30점이에요.', '내 캐릭터를 때리면 20점이 깎여요!'] },
    land: { n: '구멍 땅따먹기', i: '🚩', e: 'sched', sec: 60, shared: 1, d: '잡은 구멍이 내 땅! 많이 차지하면 승리', how: ['두더지를 먼저 때리면 그 구멍이 내 색이 돼요.', '친구 땅에 나온 두더지를 때리면 빼앗을 수 있어요.', '황금 두더지는 옆 구멍까지 내 땅으로 만들어요.', '끝났을 때 땅이 많은 사람이 이겨요.'] },
    hide: { n: '두더지 숨바꼭질', i: '🙈', e: 'hide', d: '내 캐릭터를 숨기고 친구가 숨은 곳을 때려요', how: ['먼저 내가 숨을 구멍을 고르세요.', '다음에는 친구가 숨었을 것 같은 구멍을 고르세요.', '친구를 찾으면 30점, 안 들키면 10점이에요.', '모두 여섯 번 해요.'] },
    survive: { n: '끝까지 버티기', i: '❤️', e: 'sched', sec: 180, d: '놓치면 하트가 줄어요. 점점 빨라져요!', how: ['두더지를 놓치거나 폭탄을 때리면 하트가 하나 줄어요.', '황금·닌자·유령 두더지는 놓쳐도 괜찮아요.', '하트 다섯 개가 다 없어지면 끝! 가장 오래 버티면 이겨요.'] },
    quick: { n: '번개 반응', i: '⚡', e: 'sched', d: '한 마리씩! 나오자마자 때리기', how: ['두더지가 한 마리씩 갑자기 나와요.', '빨리 때릴수록 점수가 커요.', '폭탄이 나오면 꾹 참으세요!'] },
    mash: { n: '대왕 연타', i: '👊', e: 'mash', d: '커다란 두더지를 마구마구 때리기', how: ['아주 큰 두더지가 나와요. 힘껏 여러 번 때리세요!', '여러 손가락을 써도 돼요.', '마지막 황금 두더지는 한 번에 두 번으로 쳐요.'] },
    color: { n: '모자 색 맞추기', i: '🧢', e: 'sched', sec: 60, d: '말하는 색 모자만! 색이 자꾸 바뀌어요', how: ['위에 나온 색의 모자를 쓴 두더지만 때리세요.', '다른 색을 때리면 점수가 깎여요.', '8초마다 색이 바뀌니 잘 보세요.'] },
    num: { n: '숫자 순서', i: '🔢', e: 'order', sec: 60, d: '숫자를 차례대로 빨리 때리기', how: ['두더지가 숫자판을 들고 있어요.', '위에 나온 말대로 차례로 때리세요.', '다 때리면 새 숫자가 나와요.'] },
    math: { n: '계산 두더지', i: '➕', e: 'order', sec: 60, d: '답을 들고 있는 두더지를 때려요', how: ['위에 나온 계산을 하세요.', '답을 들고 있는 두더지를 때리면 40점!', '틀리면 점수가 깎이고 잠깐 멈춰요.'] },
    word: { n: '낱말 두더지', i: '🔤', e: 'order', sec: 60, d: '뜻풀이를 보고 글자를 차례로 때려요', how: ['뜻풀이에 맞는 낱말을 떠올리세요.', '낱말의 글자를 앞에서부터 차례로 때리세요.', '한참 막히면 다음 글자를 든 두더지가 흔들려요.'] },
    memo: { n: '따라 치기', i: '🎵', e: 'memo', sec: 150, d: '두더지가 나온 순서를 외워 그대로 치기', how: ['두더지가 차례로 나왔다 들어가요.', '끝나면 같은 순서로 구멍을 때리세요.', '맞히면 하나씩 길어져요. 세 번 틀리면 끝나요.'] },
    farm: { n: '당근밭 지키기', i: '🥕', e: 'sched', sec: 60, shared: 1, coop: 1, d: '두더지를 놓치면 당근을 가져가요. 힘을 합쳐요!', how: ['두더지를 놓칠 때마다 당근이 하나씩 없어져요. 황금·닌자·유령은 놓쳐도 괜찮아요.', '친구가 있으면 같은 판을 함께 지켜요. 누가 때려도 돼요.', '1분 동안 당근을 남기면 성공이에요.'] },
    boss: { n: '대장 두더지', i: '👑', e: 'sched', sec: 70, coop: 1, d: '때린 만큼 대장의 힘이 줄어요', how: ['두더지를 때리면 그 점수만큼 대장의 힘이 줄어요.', '커다란 대장이 나오면 숨기 전에 마구 때리세요!', '못 쫓아내면 대장이 흙을 뿌려요.', '시간 안에 힘을 0으로 만들면 이겨요.'] },
    party: { n: '두더지 파티', i: '🎉', e: '', d: '다섯 가지 놀이를 이어서, 점수 합산', how: ['다섯 가지 놀이를 차례로 해요.', '판마다 1등 5점, 2등 3점, 3등 2점, 4등 1점을 받아요.', '다섯 판을 더해 1등을 가려요.'] }
  };
  const ROUNDS = ['classic', 'mash', 'num', 'quick', 'grab'], PTS = [5, 3, 2, 1];
  const TRICK = { ink: ['🌫️', '흙먼지'], ice: ['🧊', '얼음'], spin: ['🌀', '뒤죽박죽'] };
  const HINT = [0, 7000, 9000, 12000, 15000], ORDER_PAR = { num: [0, 850, 800, 620, 520], math: [0, 850, 760, 580, 430], word: [0, 600, 560, 480, 400] }, CROPS = 12;

  const O = () => A.O(), S = () => A.S(), sfx = () => A.sfx(), now = () => Date.now(), int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const opt = () => { const o = A.store.get('whackOpt', {}) || {}; return { m: MODES[o.m] ? o.m : 'classic', lv: int(o.lv || 1, 1, 4), cpu: int(o.cpu == null ? 1 : o.cpu, 0, 3) }; };
  const setOpt = o => { A.store.set('whackOpt', Object.assign(opt(), o)); if (O() && O().host) A.pushPresence(); };
  const humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4), multi = () => humans().length > 1, isCpu = s => s >= 90, mySlot = () => POT.seatIn(Q); // 구경하면 -1
  const together = o => !!(MODES[o.m].coop || o.stage >= 0 || o.daily), vs = () => Q.pl.length > 1 && !together(Q.o), E = () => MODES[Q.m].e, T = () => now() - Q.t0;

  // ---------- 판 시작 ----------
  function hostStart(special) {
    const o = O(), q = opt(); if (!o || !o.host || o.slot < 0) return; let s = special;
    if (!s && Q && Q.over && o.kind === 'whack') s = Q.o.stage >= 0 ? { stage: M.d.stars[Q.o.stage] ? Q.o.stage + 1 : Q.o.stage } : Q.o.party ? { m: 'party' } : Q.o.daily ? { daily: 1 } : null;
    launch(Object.assign({ m: q.m, lv: q.lv, stage: -1, daily: 0 }, s));
  }
  function launch(o) {
    const st = !together(o), pl = POT.seats(st, o.party); if (!pl) return;
    let { m, lv, party, kinds = '' } = o, seed = Math.floor(Math.random() * 1e9);
    if (o.stage >= 0) { const s = W.stage(o.stage); m = s.m; lv = s.lv; seed = s.seed; kinds = s.kinds.join(''); }
    if (o.daily) { const d = M.today(); m = ['classic', 'farm', 'color', 'boss', 'num', 'classic', 'word'][d % 7]; lv = [2, 1, 2, 2, 2, 3, 1][d % 7]; seed = d * 7331; }
    if (m === 'party') { if (!party) party = { r: 0, tot: {} }; m = ROUNDS[party.r]; }
    const x = { gid: Math.random().toString(36).slice(2, 10), kind: 'whack', pl, seed, opt: { m, lv, kinds, stage: o.stage, daily: o.daily ? 1 : 0, stake: A.stakeOf('whack'), party: party || null, ver: W.VER } };
    if (!together(x.opt)) { const min = m === 'hide' ? 3 : MODES[m].shared || party ? 2 : 1, want = Math.max(min, pl.length > 1 ? 0 : 1 + opt().cpu); for (let i = 0; pl.length < Math.min(4, want); i++) pl.push(90 + i); }
    x.opt.pot = POT.spec(st, pl); start(x);
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !MODES[o.m] || o.m === 'party' || !Array.isArray(raw.pl)) return null;
    const s = { gid: String(raw.gid).slice(0, 16), kind: 'whack', pl: [...new Set(raw.pl.slice(0, 4).map(x => int(x, 0, 99)))], seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, 4), kinds: String(o.kinds || '').replace(/[^a-z]/g, '').slice(0, 20), stage: Number.isInteger(o.stage) && o.stage >= 0 ? Math.min(o.stage, 9999) : -1, daily: o.daily ? 1 : 0, stake: int(o.stake, 0, 10000), party: null, ver: int(o.ver) } };
    s.opt.pot = POT.clean(o.pot, s.pl);
    if (o.party && typeof o.party === 'object') { const tot = {}; s.pl.forEach(x => { tot[x] = int(o.party.tot && o.party.tot[x]); }); s.opt.party = { r: int(o.party.r, 0, 4), tot }; }
    return s;
  }
  // 방장이 시작한 판을 따라 시작한다. 함께하는 놀이는 중간에도 들어올 수 있고, 겨루기는 처음부터 있던 사람만 한다
  function follow(raw) {
    const s = clean(raw); if (!s || Q && Q.gid === s.gid || !together(s.opt) && !s.opt.pot && !s.pl.includes(O().slot)) return false;
    if (s.opt.ver !== W.VER) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn'); start(s); return true;
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return; drop(); A.clearGames();
    const o = spec.opt, m = o.m, D = MODES[m], lv = o.lv, seed = spec.seed, party = !!o.party, n = spec.pl.length;
    let [C, R] = W.GRID[lv]; if (m === 'land') [C, R] = lv < 3 ? [3, 4] : [4, 4]; if (m === 'hide') [C, R] = lv < 3 ? [3, 3] : [3, 4]; if (m === 'memo') [C, R] = lv < 4 ? [3, 3] : [3, 4]; if (m === 'mash') C = R = 1;
    Q = O().whack = { spec, gid: spec.gid, m, o, lv, pl: spec.pl, seed, C, R, H: C * R, t0: now() + 3300, score: 0, combo: 0, top: 0, right: 0, gauge: 0, fever: -1, big: -1, freeze: -1, fx: {}, shield: 0, hearts: 5, bombs: 0, done: 0, over: false, shown: false,
      list: [], ptr: 0, up: Array(C * R).fill(-1), left: Array(C * R).fill(-1e9), hp: {}, log: new Map(), pts: new Map(), logs: {}, dead: new Set(), lost: new Set(), got: {}, sent: [], seen: new Set(), cpuP: {}, ev: [], rts: [], king: {}, fevers: 0, solved: 0, all: 0, qno: 0, picks: [], myPick: [] };
    Q.dur = (party && D.sec ? 40 : D.sec || 0) * 1000;
    if (m === 'mash') { Q.laps = party ? 2 : 3; Q.dur = Q.laps * 10500 - 2500; } if (m === 'hide') Q.dur = W.HIDE.rounds * W.HIDE.len;
    if (D.e === 'sched') {
      const kinds = o.kinds ? o.kinds.split('') : null, base = { m, lv, seed, holes: Q.H, kinds, who: n, dense: m === 'farm' ? 1 / (1 + .35 * (Math.max(1, n) - 1)) : 1 };
      Q.list = W.plan(Object.assign({ dur: m === 'quick' ? (party ? 9 : 14) : Q.dur + (m === 'classic' || m === 'color' ? 30000 : 0) }, base));
      if (m === 'quick') { const l = Q.list[Q.list.length - 1]; Q.dur = l.t + l.l + 500; } else if (m === 'survive') Q.list.forEach(s => { s.l = Math.round(s.l * Math.max(.55, 1 - Math.max(0, s.t - 60000) / 200000)); });
      Q.par = W.par(Q.list.filter(s => s.t < Q.dur), m, seed); if (m === 'color') Q.rule = W.rules(seed); if (m === 'quick') Q.par = Q.list.filter(s => W.GOOD(s.k)).length * 52;
      if (m === 'boss') { Q.hp0 = Math.round(Q.par * [0, .5, .58, .64, .7][lv] * (1 + .75 * (Math.max(1, n) - 1))); Q.kingHits = 7 + lv * 2; }
    } else if (D.e === 'order') Q.par = ORDER_PAR[m][lv] * Q.dur / 60000; else if (m === 'memo') { Q.seq = W.memo(seed)(Q.H); Q.mm = { n: 0, lives: 3, ph: 'show', at: 600, k: 0 }; }
    // 별 받는 점수 (여행과 오늘의 도전). 여럿이면 모두의 점수를 더한다
    if (together(o) && !D.coop) Q.goal = m === 'survive' ? [20, 40, 60] : (D.e === 'order' ? [.35, .65, .95] : m === 'quick' ? [.4, .65, .9] : [.4, .75, 1.15]).map(x => Math.round(Q.par * x * (1 + .7 * (n - 1)) / 10) * 10);
    // 컴퓨터 상대: 언제 무엇을 때릴지 미리 정해져 있다
    Q.pl.filter(isCpu).forEach(s => {
      const sk = CPU.four(Q.gid, s), r = W.rng(seed ^ s * 977); r(); Q.cpuP[s] = 0; Q.logs[s] = new Map(); const add = (at, p, i, rt) => Q.ev.push({ at, s, p, i, rt }), me = Q.pl.indexOf(s);
      if (m === 'survive') Q.cpuD = Object.assign(Q.cpuD || {}, { [s]: Math.round([0, 32, 45, 60, 78][sk] * (.7 + r() * .7)) * 1000 });
      else if (m === 'mash') { let t = 300; while (t < Q.dur) { const l = Math.floor(t / 10500); if (t % 10500 < 8000) add(t, l === Q.laps - 1 ? 2 : 1); t += 1000 / ([0, 4.6, 5.6, 6.6, 7.8][sk] * (.8 + r() * .4)); } }
      else if (m === 'memo') { let t = 0; const max = [0, 3, 5, 7, 9][sk] + Math.floor(r() * 3); for (let i = 1; i <= max; i++) { t += 1500 + (i + 1) * 1050; add(t, 1); } Q.cpuD = Object.assign(Q.cpuD || {}, { [s]: Math.min(Q.dur, t + 9000) }); }
      else if (D.e === 'order') { let t = 1500; const p = m === 'math' ? 40 : 20, gap = p * 60000 / (ORDER_PAR[m][lv] * [0, .5, .62, .74, .86][sk]); while (t < Q.dur) { add(t, p); t += gap * (.6 + r() * .8); } }
      else if (D.e === 'sched') Q.list.forEach((x, i) => { if (m === 'char' && x.w === me || m === 'color' && x.c !== Q.rule[Math.floor(x.t / W.RULE_MS)]) return; const rt = Math.round(W.cpuHit(seed, sk, s, i, x) * (m === 'quick' ? .72 : 1)); if (rt < 0 || x.t + rt > Q.dur) return; add(x.t + rt, m === 'quick' ? speedPt(rt) : K[x.k].it ? 5 : m === 'char' ? (x.k === 'g' ? 30 : 10) : Math.round(K[x.k].p * 1.25), i, rt); });
    });
    Q.ev.sort((a, b) => a.at - b.at);
    // 들고 온 도움: 혼자 하거나 여행일 때만
    const u = M.d.use; if (u && M.d.tk[u] > 0 && D.e === 'sched' && m !== 'quick' && !vs() && !party) { M.d.tk[u]--; if (!M.d.tk[u]) M.d.use = ''; M.save(); if (u === 'heart') Q.shield = 1; else if (u === 'time' && !D.coop && m !== 'survive') Q.dur += 5000; else if (u === 'fever' || u === 'time') Q.fever = 7000; A.toast(`${M.HELP[u][1]} ${M.HELP[u][0]}표를 썼어요`, 'plus'); }
    S().screen = 'whack'; S().wsheet = '';
    const news = o.stage >= 0 ? W.NEWS[o.stage] : ''; if (!M.d.seen['m-' + m] || news && !M.d.seen['k-' + news]) { M.d.seen['m-' + m] = 1; if (news) { M.d.seen['k-' + news] = 1; Q.news = news; } M.save(); if (multi()) { if (news) A.toast(`새로 나와요: ${K[news].n}`); } else S().wsheet = 'how'; }
    clearInterval(Q.iv); Q.iv = setInterval(tick, 50); M.bgm(true); merge(); A.pushPresence(); A.render(); CPU.tell(A.toast, Q.gid, Q.pl, A.nameOf);
  }
  function drop() { if (Q) { clearInterval(Q.iv); clearTimeout(Q.t); clearTimeout(Q.pt); M.bgm(false); } Q = null; if (O()) O().whack = null; }

  // ---------- 온라인으로 보내고 합치기 ----------
  function presence() {
    const p = { p: Q.score, d: Q.done, t: Math.max(0, Math.floor(T() / 100)) }; if (Q.mm) p.n = Q.mm.n; if (Q.sent.length) p.x = Q.sent.slice(-4).join('|');
    if (MODES[Q.m].shared) p.e = W.pack(Q.log); if (Q.m === 'hide') p.h = Q.myPick.map(x => (x || []).map(v => v == null ? '' : v).join('.')).join(','); return p;
  }
  const push = () => { if (Q.pt) return; const q = Q; Q.pt = setTimeout(() => { q.pt = 0; if (Q === q) A.pushPresence(); }, 120); }; // 너무 자주 보내지 않는다
  function merge() {
    if (!Q || Q.over || !O()) return; const D = MODES[Q.m];
    for (const p of O().peers) {
      const z = p.presence.wq, s = p.presence.s; if (p.sameTab || p.presence.gid !== Q.gid || !z || typeof z !== 'object' || !(s >= 0 && s < 4)) continue;
      if (together(Q.o) && int(z.t) * 100 > T() + 1500 && !Q.done) Q.t0 = now() - int(z.t) * 100; // 늦게 들어온 사람은 먼저 온 사람의 시계에 맞춘다
      if (D.shared && typeof z.e === 'string') { const l = Q.logs[s] || (Q.logs[s] = new Map()); W.unpack(z.e, Q.list.length).forEach(([i, rt]) => { if (!l.has(i)) { l.set(i, rt); taken(i, s); } }); }
      if (Q.m === 'hide' && typeof z.h === 'string') Q.picks[s] = z.h.split(',').slice(0, 9).map(x => x.split('.').map(v => v === '' ? null : int(v, 0, 99)));
      if (typeof z.x === 'string' && z.x.length < 200) z.x.split('|').forEach(x => { const g = /^(\d{1,3})\.(ink|ice|spin)\.(\d{1,2})$/.exec(x); if (!g) return; const id = s + ':' + g[1]; if (Q.seen.has(id)) return; Q.seen.add(id); if (+g[3] === mySlot() && !Q.done) hitBy(g[2], s); });
    }
    check(); Q.dirty = true;
  }
  function taken(i, s) { // 다른 사람이나 컴퓨터가 때린 두더지
    if (Q.dead.has(i)) { if (Q.log.has(i) && !Q.lost.has(i) && W.owner(all(), i) !== mySlot()) { Q.lost.add(i); Q.score = Math.max(0, Q.score - Math.max(0, Q.pts.get(i) || 0)); pop(`${A.nameOf(s)}님이 더 빨랐어요!`, 1); push(); } return; }
    Q.dead.add(i); const h = Q.list[i].h; if (Q.up[h] === i) { swing(h, s); clear(h, 'hit'); float(h, A.nameOf(s), 'them', A.colorOf(s)); if (!isCpu(s)) M.dud(); }
  }
  const all = () => Object.assign({}, Q.logs, { [mySlot()]: Q.log });

  // ---------- 때리기 ----------
  const mult = c => c >= 30 ? 2 : c >= 20 ? 1.5 : c >= 10 ? 1.2 : 1, speedPt = rt => Math.max(5, Math.round((1000 - rt) / 10));
  const blocked = () => { const t = T(); return !Q || Q.over || !!Q.done || mySlot() < 0 || !together(Q.o) && !Q.pl.includes(mySlot()) || t < 0 || t >= Q.dur || t < Q.freeze || t < (Q.fx.ice || -1) || !!S().wsheet; };
  function tap(h) {
    if (blocked()) return; const e = E();
    if (e === 'hide') { pick(h); return; } swing(h); A.buzz(8);
    if (e === 'order') { orderHit(h); return; } if (e === 'memo') { memoHit(h); return; } if (e === 'mash') { mashHit(); return; }
    const i = Q.up[h], t = T(); if (i < 0) { if (t - Q.left[h] > 450) { if (Q.combo > 4) float(h, '헛손질!', 'bad'); Q.combo = 0; M.dud(); } return; }
    hitMole(h, i, t - Q.list[i].t);
    if (t < Q.big) W.cross(h, Q.C, Q.R).forEach(x => { const j = Q.up[x]; if (j >= 0 && !K[Q.list[j].k].no && Q.list[j].k !== 'k' && !(Q.m === 'char' && Q.list[j].w === Q.pl.indexOf(mySlot()))) hitMole(x, j, t - Q.list[j].t, 1); });
    hud();
  }
  function hitMole(h, i, rt, strong) {
    const s = Q.list[i], k = s.k, D = K[k], cell = Q.cells[h];
    if (k === 'k') {
      const n = Q.king[i] = (Q.king[i] || 0) + 1; M.bonk(M.d.ham, n); squash(h); gain(h, 15, 1); if (n < Q.kingHits) return;
      Q.dead.add(i); clear(h, 'hit'); Q.got.k = (Q.got.k || 0) + 1; Q.score += 100; float(h, '쫓아냈다! +100', 'big'); sfx()?.bingoPop(); push(); check(); return;
    }
    const left = strong ? 0 : (Q.hp[i] == null ? D.h : Q.hp[i]) - 1; if (left > 0) { Q.hp[i] = left; cell.classList.add('crack'); squash(h); M.clang(); return; }
    Q.dead.add(i); const mine = Q.m === 'char' && s.w === Q.pl.indexOf(mySlot()), t = T(); let pt = 0;
    const wrong = Q.m === 'color' && s.c !== Q.rule[Math.floor(s.t / W.RULE_MS)] && s.c !== Q.rule[Math.floor(t / W.RULE_MS)];
    if (D.no || mine || wrong) {
      Q.combo = 0; clear(h, k === 'b' ? 'boom' : 'hit'); Q.got[k] = (Q.got[k] || 0) + (D.no ? 1 : 0);
      if (k === 'b' && Q.shield) { Q.shield = 0; float(h, '🛡️ 막았다!', 'big'); sfx()?.clack(); }
      else {
        pt = -Math.min(Q.score, k === 'b' ? 30 : wrong ? 10 : 20); Q.score += pt; float(h, mine ? `아야! 나예요 ${pt || ''}` : String(pt || '앗!'), 'bad');
        if (k === 'b') { Q.bombs++; Q.freeze = t + 900; M.boom(); quake(); A.buzz(120); if (Q.m === 'survive') heart(-1); } else { sfx()?.wrong(); A.buzz(60); }
      }
    } else if (D.it) { clear(h, 'hit'); Q.got[k] = (Q.got[k] || 0) + 1; item(h, k); }
    else {
      Q.got[k] = (Q.got[k] || 0) + 1; Q.right++; Q.all++; Q.combo++; Q.top = Math.max(Q.top, Q.combo); M.bonk(M.d.ham, Q.combo); clear(h, 'hit');
      if (Q.m === 'quick') { Q.rts.push(rt); pt = speedPt(rt); Q.score += pt; float(h, `${(rt / 1000).toFixed(2)}초 +${pt}`, rt < 450 ? 'big' : ''); }
      else pt = gain(h, Q.m === 'char' ? (k === 'g' ? 30 : 10) : D.p);
      if (Q.m !== 'quick' && t >= Q.fever && ++Q.gauge >= 20) fever();
      if ([10, 20, 30, 50, 75, 100].includes(Q.combo)) { pop(`${Q.combo}번 연속!`); if (Q.combo === 20) A.voice()?.say('correct', A.myChar()); }
    }
    if (MODES[Q.m].shared) { Q.log.set(i, Math.max(0, Math.round(rt))); Q.pts.set(i, pt); } push(); check();
  }
  function gain(h, p, quiet) { const f = T() < Q.fever, pt = Math.round(p * mult(Q.combo) * (f ? 2 : 1)); Q.score += pt; float(h, '+' + pt, f ? 'big' : quiet ? 'sm' : ''); return pt; }
  function fever() { Q.gauge = 0; Q.fever = T() + 7000; Q.fevers++; pop('🌟 피버! 점수 두 배'); M.rise(); M.bgm(true, true); const q = Q; setTimeout(() => { if (Q === q && !Q.over) M.bgm(true); }, 7000); }
  function item(h, k) {
    sfx()?.chip();
    if (k === 'c') { Q.dur += 3000; float(h, '+3초', 'big'); } else if (k === 'm') { Q.big = T() + 6000; pop('🔨 왕망치! 옆 구멍까지 때려요'); } else if (k === 't') fever(); else if (k === 'l') { heart(1); float(h, '+❤️', 'big'); }
    else {
      const t = vs() && rows().find(r => r.slot !== mySlot() && !isCpu(r.slot) && !r.d); if (!t) { Q.score += 50; float(h, '🎁 +50', 'big'); return; }
      const x = ['ink', 'ice', 'spin'][Math.floor(Math.random() * 3)]; Q.sent.push([Q.sn = (Q.sn || 0) + 1, x, t.slot].join('.')); A.toast(`${TRICK[x][0]} ${A.nameOf(t.slot)}님에게 ${TRICK[x][1]}!`, 'plus');
    }
  }
  function hitBy(x, from) { if (T() < 0) return; Q.fx[x] = T() + (x === 'ice' ? 2200 : x === 'ink' ? 3500 : 4000); A.toast(`${TRICK[x][0]} ${A.nameOf(from)}님이 ${TRICK[x][1]}을 보냈어요!`, 'warn'); sfx()?.flip(); A.buzz(80); }
  function heart(n) { if (mySlot() < 0) return; Q.hearts = Math.max(0, Math.min(5, Q.hearts + n)); if (n < 0) { flash(); A.buzz(60); } if (!Q.hearts && !Q.done) { Q.done = Math.max(1, T()); Q.doneAt = now(); sfx()?.loseSound(); A.pushPresence(); A.render(); } hud(); }

  // 숫자·계산·낱말
  function ask(first) {
    Q.q = W.quest(Q.m, Q.lv, Q.seed, Q.qno++, Q.H); Q.k = 0; Q.qat = T(); Q.hold = false;
    Q.q.tag.forEach((g, h) => { if (g == null) return; const q = Q; setTimeout(() => { if (Q === q && Q.q.tag[h] === g && Q.cells) { show(h, ART.kind('n') + `<b class="sg${g.length > 2 ? ' s' : ''}">${esc(g)}</b>`, 'say'); } }, first ? h * 30 : 60 + h * 22); }); hud();
  }
  function orderHit(h) {
    const q = Q.q; if (!q || Q.hold || !Q.cells[h].classList.contains('up')) { M.dud(); return; } const g = q.tag[h];
    if (g !== q.ans[Q.k]) { Q.combo = 0; const m = Math.min(Q.score, 5); Q.score -= m; Q.freeze = T() + 500; float(h, '땡!', 'bad'); sfx()?.wrong(); A.buzz(50); squash(h); hud(); push(); return; }
    Q.k++; Q.right++; Q.all++; Q.combo++; Q.top = Math.max(Q.top, Q.combo); Q.qat = T(); const pt = { num: 10, math: 40, word: 15 }[Q.m]; Q.score += pt; M.bonk(M.d.ham, Q.combo); M.key(Q.k + 2); float(h, '+' + pt); clear(h, 'hit');
    if (Q.k >= q.ans.length) { Q.solved++; Q.hold = true; if (Q.m !== 'math') { Q.score += Q.m === 'num' ? 20 : 30; pop(Q.m === 'word' ? `${q.ans.join('')}! +30` : '다 때렸다! +20'); sfx()?.bingoPop(); } const x = Q; setTimeout(() => { if (Q !== x || Q.over || Q.done) return; Q.cells.forEach((_, i) => { if (Q.cells[i].classList.contains('up')) clear(i); }); setTimeout(() => { if (Q === x && !Q.over && !Q.done) ask(); }, 170); }, Q.m === 'word' ? 650 : 200); }
    hud(); push();
  }
  // 따라 치기
  function memoTick(t) {
    const m = Q.mm, len = m.n + 2, step = Math.max(300, [0, 680, 600, 520, 460][Q.lv] - m.n * 12); if (Q.done || m.ph !== 'show') return;
    const i = Math.floor((t - m.at) / step); if (i < 0 || i === m.i) return; m.i = i; if (i < len) { const h = Q.seq[i]; show(h, ART.kind('n'), ''); M.key(h); const q = Q; setTimeout(() => { if (Q === q && Q.cells) clear(h); }, step * .62); } else { m.ph = 'in'; m.k = 0; m.i = -1; hud(); }
  }
  function memoHit(h) {
    const m = Q.mm; if (m.ph !== 'in') return; const ok = Q.seq[m.k] === h; show(h, ART.kind(ok ? 'n' : 'b'), ''); const q = Q; setTimeout(() => { if (Q === q && Q.cells) clear(h, ok ? 'hit' : ''); }, 130);
    if (ok) { M.bonk(M.d.ham, 0); M.key(h); Q.all++; m.k++; if (m.k < m.n + 2) return; m.n++; Q.score += 20 + m.n * 10; Q.right++; pop(`${m.n}단계 성공!`); sfx()?.bingoPop(); m.ph = 'show'; m.at = T() + 1100; }
    else { m.lives--; sfx()?.wrong(); A.buzz(80); flash(); if (m.lives <= 0) { m.ph = 'end'; Q.done = Math.max(1, T()); Q.doneAt = now(); A.pushPresence(); A.render(); } else { pop('다시 한 번 잘 보세요', 1); m.ph = 'show'; m.at = T() + 1200; } }
    m.i = -1; hud(); push(); check();
  }
  const lap = t => { const n = Math.floor(t / 10500); return { n, on: n < Q.laps && t % 10500 < 8000, gold: n === Q.laps - 1 }; };
  function mashHit() { const l = lap(T()); if (!l.on) return; const p = l.gold ? 2 : 1; Q.score += p; Q.all++; Q.right++; M.bonk(M.d.ham, Q.right % 40); squash(0); float(0, p > 1 ? '+2' : '퍽!', 'sm' ); hud(); push(); }
  // 숨바꼭질
  const hidePhase = t => { const X = W.HIDE, n = Math.min(X.rounds - 1, Math.floor(t / X.len)), u = t - n * X.len; return u < X.hide ? { n, p: 'hide', left: X.hide - u } : u < X.hide + X.hit ? { n, p: 'hit', left: X.hide + X.hit - u } : u < X.hide + X.hit + X.wait ? { n, p: 'wait', left: 0 } : { n, p: 'show', left: X.len - u }; };
  function pick(h) { const x = hidePhase(T()); if (x.p !== 'hide' && x.p !== 'hit') return; const me = Q.myPick[x.n] = Q.myPick[x.n] || [null, null]; me[x.p === 'hide' ? 0 : 1] = h; sfx()?.lift(); A.buzz(10); hideMarks(x); push(); hud(); }
  const picksAll = () => { const o = {}; Q.pl.forEach(s => { o[s] = s === mySlot() ? Q.myPick : Q.picks[s] || []; }); return o; };
  const hideSum = upto => { const tot = {}; Q.pl.forEach(s => { tot[s] = 0; }); for (let n = 0; n < upto; n++) { const r = W.hideRound(Q.pl, picksAll(), n, Q.seed, Q.H); Q.pl.forEach(s => { tot[s] += r[s].p; }); } return tot; };
  function hideMarks(x) { const p = Q.myPick[x.n] || []; Q.cells.forEach((c, h) => { const mk = x.p === 'show' ? '' : (p[0] === h ? `<i class="me">${A.faceOf(mySlot())}</i>` : '') + (p[1] === h && x.p !== 'hide' ? `<i class="hm">${ART.hammer(M.d.ham)}</i>` : ''), e = c.querySelector('.mk'); if (e._h !== mk) { e._h = mk; e.innerHTML = mk; } }); }
  function hideTick(t) {
    const x = hidePhase(t), id = x.n + x.p; if (Q.ph === id) return; Q.ph = id; hideMarks(x);
    if (x.p === 'hide') { Q.cells.forEach((_, h) => clear(h)); sfx()?.tick(); } if (x.p === 'hit') sfx()?.flip();
    if (x.p === 'show') {
      const r = W.hideRound(Q.pl, picksAll(), x.n, Q.seed, Q.H), at = {}; Q.pl.forEach(s => { (at[r[s].hide] = at[r[s].hide] || []).push(s); });
      Object.keys(at).forEach(h => show(+h, `<span class="many n${at[h].length}">${at[h].map(s => face1(s)).join('')}</span>`, 'chr')); M.peep(); const q = Q;
      setTimeout(() => { if (Q !== q || !Q.cells) return; Q.pl.forEach(s => { if (r[s].hit >= 0) swing(r[s].hit, s); }); M.bonk(M.d.ham, 0); Object.keys(at).forEach(h => { const hit = at[h].filter(s => r[s].by.length); if (hit.length) { Q.cells[h].classList.add('hit'); float(+h, '찾았다!', 'big'); } }); const me = r[mySlot()]; if (me) { pop(me.got.length ? `${me.got.map(A.nameOf).join(', ')} 찾기 성공! +${me.p}` : me.by.length ? `${me.by.map(A.nameOf).join(', ')}님에게 들켰어요!` : '안 들켰어요! +10', !me.p); if (me.got.length) { Q.right += me.got.length; sfx()?.bingoPop(); } else if (me.by.length) A.buzz(80); } hud(); }, 750);
    }
    hud();
  }

  // ---------- 시간 흐름 ----------
  function tick() {
    if (!Q || !O() || O().whack !== Q) return; const n = now(), D = MODES[Q.m];
    if (!multi() && !Q.over && (S().wsheet || S().exitModal)) { Q.t0 += n - (Q.tk || n); Q.tk = n; return; } Q.tk = n; // 혼자일 때 창을 보는 동안에는 시간이 멈춘다
    const t = T(); if (multi() && together(Q.o) && !Q.over && n - (Q.ping || 0) > 3000) { Q.ping = n; push(); } // 늦게 들어온 사람이 시계를 맞출 수 있게
    if (t < 0) { const c = Math.ceil(-t / 1000); if (Q.cnt !== c) { Q.cnt = c; if (c <= 3) sfx()?.tick(); A.render(); } return; }
    if (Q.cnt) { Q.cnt = 0; sfx()?.btn(); A.render(); }
    if (Q.over) { if (Q.o.party && Q.o.party.r < 4 && O().host && n - Q.overAt > 6500) launch({ m: 'party', lv: Q.lv, stage: -1, daily: 0, party: { r: Q.o.party.r + 1, tot: Q.tot } }); live(); return; }
    if (!Q.cells || S().screen !== 'whack') return;
    const e = D.e, on = t < Q.dur && !Q.done;
    if (e === 'sched') {
      while (Q.ptr < Q.list.length && Q.list[Q.ptr].t <= t) { const i = Q.ptr++, s = Q.list[i]; if (on && !Q.dead.has(i) && t < s.t + s.l - 150) { pop1(i, s); } }
      Q.up.forEach((i, h) => { if (i < 0) return; const s = Q.list[i]; if (t >= s.t + s.l || !on) { clear(h); if (on) missed(i, s); } });
      if (Q.m === 'color') { const r = Math.floor(Math.min(t, Q.dur - 1) / W.RULE_MS); if (r !== Q.rn) { Q.rn = r; sfx()?.lift(); if (r) pop(`${W.HATS[Q.rule[r]][0]} 모자!`); hud(); } }
      if (Q.m === 'farm') farmTick(t);
    } else if (e === 'order') { if (!Q.q && on) ask(true); if (on && Q.q && !Q.hold && Q.m !== 'math' && t - Q.qat > HINT[Q.lv] * (Q.m === 'num' ? .6 : 1)) { const h = Q.q.tag.findIndex((g, x) => g === Q.q.ans[Q.k] && Q.cells[x].classList.contains('up')); if (h >= 0) Q.cells[h].classList.add('tip'); } else Q.cells.forEach(c => c.classList.contains('tip') && c.classList.remove('tip')); }
    else if (e === 'memo') { if (on) memoTick(t); } else if (e === 'hide') { if (on) hideTick(t); }
    else { const l = lap(t), id = l.n + '' + l.on; if (Q.lid !== id) { Q.lid = id; if (l.on && on) { show(0, ART.kind(l.gold ? 'g' : 'k'), ''); pop(l.gold ? '황금 두더지! 두 배!' : `${l.n + 1}번째 판!`); } else { clear(0); if (l.n < Q.laps - 1) pop('잠깐 쉬어요'); } hud(); } }
    while (Q.ev.length && Q.ev[0].at <= t) { const v = Q.ev.shift(); if (D.shared) { if (!Q.log.has(v.i) || Q.log.get(v.i) > v.rt) { if (!others(v.i, v.rt)) { Q.logs[v.s].set(v.i, v.rt); Q.cpuP[v.s] += v.p; taken(v.i, v.s); } } } else Q.cpuP[v.s] += v.p; Q.dirty = true; }
    if (!Q.done && t >= Q.dur + (D.shared || D.coop ? 1100 : 0)) { Q.done = Math.max(1, Math.round(t)); Q.doneAt = n; Q.cells.forEach((_, h) => { if (E() !== 'hide') clear(h); }); sfx()?.bingoPop(); A.pushPresence(); hud(); }
    if (Q.dirty && n - (Q.hudAt || 0) > 160) hud(); check(); live();
  }
  const others = (i, rt) => Object.keys(Q.logs).some(s => Q.logs[s].has(i) && Q.logs[s].get(i) <= rt);
  function pop1(i, s) {
    const h = s.h; Q.up[h] = i;
    if (Q.m === 'char') { const w = Q.pl[s.w] == null ? Q.pl[0] : Q.pl[s.w]; show(h, face1(w, s.k === 'g'), 'chr' + (w === mySlot() ? ' mine' : '')); } else show(h, ART.kind(s.k, s.c), s.k === 'k' ? 'king' : 'k' + s.k); if (Q.m === 'quick') M.peep();
  }
  const face1 = (s, gold) => `<span class="fc" style="--pc:${A.colorOf(s)}">${gold ? '<u>👑</u>' : ''}<i class="a">${A.faceOf(s)}</i><i class="z">${A.faceOf(s, 4)}</i><em>${s === mySlot() ? '나' : esc(A.nameOf(s))}</em></span>`;
  function missed(i, s) {
    if (s.k === 'k') { Q.fx.ink = T() + 2300; pop('대장이 흙을 뿌렸어요!', 1); sfx()?.flip(); return; }
    if (Q.m === 'survive' && 'nhi'.includes(s.k)) { float(s.h, '💔', 'bad'); sfx()?.unplace(); heart(-1); }
  }
  function farmTick(t) { // 아무도 못 잡고 숨은 두더지 수만큼 당근이 없어진다
    const L = all(); Q.fp = Q.fp || 0; let n = 0;
    while (Q.fp < Q.list.length && Q.list[Q.fp].t + Q.list[Q.fp].l + 900 < t && Q.list[Q.fp].t < Q.dur) { const i = Q.fp++, s = Q.list[i]; if ('nhi'.includes(s.k) && W.owner(L, i) < 0) n++; }
    // 나온 순서와 사라지는 순서가 조금 달라도 결국 모두 센다
    if (n) { Q.stole = (Q.stole || 0) + n; Q.dirty = true; sfx()?.unplace(); pop(`🥕 당근 ${n}개를 가져갔어요!`, 1); }
  }
  const crops = () => Math.max(0, CROPS - (Q.stole || 0)), team = () => rows().reduce((n, r) => n + r.p, 0), hpLeft = () => Math.max(0, Q.hp0 - team());

  // ---------- 순위 ----------
  function rows() {
    if (Q.rows) return Q.rows; const co = together(Q.o), t = Math.max(0, T());
    const list = A.players().filter(p => (p.sameTab || p.presence.gid === Q.gid) && p.presence.s >= 0 && (co && !Q.o.pot || Q.pl.includes(p.presence.s))).map(p => { const z = p.sameTab ? { p: Q.score, d: Q.done, n: Q.mm && Q.mm.n } : p.presence.wq || {}; return { slot: p.presence.s, me: !!p.sameTab, p: int(z.p), d: int(z.d), n: int(z.n) }; });
    Q.pl.filter(isCpu).forEach(s => { const d = Q.cpuD && Q.cpuD[s]; list.push({ slot: s, me: false, p: Q.cpuP[s], n: Q.cpuP[s], d: d ? (t >= d ? d : 0) : t >= Q.dur ? Q.dur : 0 }); });
    const own = Q.m === 'land' ? W.land(Q.list, all(), Q.C, Q.R) : null, hs = Q.m === 'hide' ? hideSum(hideDone(t)) : null; Q.own = own;
    list.forEach(r => {
      if (Q.m === 'survive') { r.v = r.d || t; r.txt = r.d ? (r.d / 1000).toFixed(1) + '초' : '버티는 중'; } else if (Q.m === 'memo') { r.v = r.n; r.txt = r.n + '단계' + (r.d ? ' 끝' : ''); }
      else if (own) { r.v = own.filter(x => x === r.slot).length; r.txt = `땅 ${r.v}칸`; } else if (hs) { r.v = r.p = hs[r.slot] || 0; r.txt = r.v + '점'; }
      else { r.v = r.p; r.txt = r.p.toLocaleString() + (Q.m === 'mash' ? '번' : '점'); }
    });
    return list.sort((a, b) => b.v - a.v || a.slot - b.slot);
  }
  const hideDone = t => { const X = W.HIDE, n = Math.floor(t / X.len); return Math.min(X.rounds, n + (t - n * X.len > X.len - X.show + 750 ? 1 : 0)); }, tie = (a, b) => a.v === b.v;

  // ---------- 끝내기 ----------
  const later = ms => { if (Q.endAt) return; Q.endAt = now(); const q = Q; setTimeout(() => { if (Q === q) finish(); }, ms); };
  function check() {
    if (!Q || Q.over || T() < 0) return; const m = Q.m;
    if (m === 'boss') { if (hpLeft() <= 0) { Q.beat = true; Q.done = Q.done || Math.max(1, T()); later(900); } else if (Q.done) later(700); return; }
    if (m === 'farm') { if (!crops()) { Q.fail = true; Q.done = Q.done || Math.max(1, T()); later(900); } else if (Q.done) later(500); return; }
    const rs = rows(), wait = rs.filter(r => !r.d);
    if ((m === 'survive' || m === 'memo') && !together(Q.o) && rs.length > 1 && wait.length === 1 && rs[0] === wait[0] && rs[0].v > rs[1].v) { if (!Q.done) { Q.last1 = true; } later(1000); return; }
    if (Q.done && (!wait.length || !['survive', 'memo'].includes(m) && now() - Q.doneAt > 4000)) later(700);
  }
  function finish() {
    if (!Q || Q.over) return; if (Q.m === 'memo' && !Q.done || Q.last1 && !Q.done) Q.done = Math.max(1, Math.round(T()));
    const rs = rows(), me = mySlot(), co = together(Q.o), party = Q.o.party, meIn = me >= 0 && rs.some(r => r.me), solo = rs.length < 2, hum = rs.filter(r => !isCpu(r.slot));
    Q.sum = rs.reduce((n, r) => n + r.p, 0); Q.left = Q.m === 'boss' ? hpLeft() : 0; const kept = crops(); if (Q.m === 'hide' && meIn) Q.score = rs.find(r => r.me).p;
    if (Q.m === 'survive') rs.forEach(r => { if (!r.d && !(r.me && Q.done)) r.txt = '마지막까지'; });
    Q.rows = rs; Q.over = true; Q.overAt = now(); Q.ms = Q.done || T(); Q.delta = 0; Q.bonus = [];
    if (MODES[Q.m].coop) { Q.bad = Q.m === 'boss' ? !Q.beat : !!Q.fail; const l = 1 - Q.ms / Q.dur; Q.stars = Q.bad ? 0 : Q.m === 'boss' ? (l > .3 ? 3 : l > .12 ? 2 : 1) : kept >= 9 ? 3 : kept >= 5 ? 2 : 1; }
    else if (Q.goal) { const v = Q.m === 'survive' ? Math.max(...rs.map(r => r.v)) / 1000 : Q.sum; Q.stars = Q.goal.filter(g => v >= g).length; Q.bad = !Q.stars; }
    Q.winner = solo || co ? me : tie(rs[0], rs[1]) || rs[0].v <= 0 ? -1 : rs[0].slot;
    if (party) {
      Q.tot = {}; rs.forEach(r => { r.pt = r.v > 0 ? PTS[rs.findIndex(x => tie(x, r))] : 0; Q.tot[r.slot] = int(party.tot[r.slot]) + r.pt; });
      if (party.r === 4 && !solo) { const l = rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]); Q.winner = Q.tot[l[0].slot] === Q.tot[l[1].slot] ? -1 : l[0].slot; }
    }
    if (meIn) {
      const last = !party || party.r === 4, base = Math.min(200000, Q.m === 'survive' ? Q.ms / 1000 * 400 * Q.lv : Q.m === 'memo' ? Q.mm.n * 4000 * Q.lv : Q.m === 'mash' ? Q.score * 150 : Q.m === 'hide' ? 0 : Q.score * 12);
      if (last && !co && !solo) {
        if (hum.length > 1) { if (Q.winner >= 0) { const w = isCpu(Q.winner) ? -2 : Q.winner; Q.delta = w === me ? Q.o.stake * (hum.length - 1) : w === -2 ? 0 : -Q.o.stake; } } else Q.delta = base / 2 + (Q.winner === me ? 10000 * Q.lv : 0);
        if (Q.winner === me) { M.count('wins'); if (party) M.count('partywin'); }
      } else if (last && !co) Q.delta = base;
      else if (co && !Q.bad) Q.delta = (Q.m === 'farm' ? kept * 1500 : Q.m === 'boss' ? 20000 : 0) * Q.lv + base / 2;
      Q.delta = Q.o.pot ? last ? POT.gain(Q.o.pot, rs.map(r => r.slot), [Q.winner], Q.o.stake, me) : 0 : Math.round(Q.delta / 100) * 100;
      if (co && !Q.bad) {
        if (Q.o.stage >= 0) { const n = Q.o.stage, old = M.d.stars[n] || 0; Q.fresh = !old; M.count('stage'); if (Q.stars > old) { M.d.stars[n] = Q.stars; Q.delta += (Q.stars - old) * 10000; Q.bonus.push(`새 별 ${Q.stars - old}개 +${M.won((Q.stars - old) * 10000)}`); } if ((n + 1) % 5 === 0 && !old) { const k = ['heart', 'time', 'fever'][Math.floor(n / 5) % 3]; M.d.tk[k]++; Q.bonus.push(`🎫 ${M.HELP[k][0]}표 1장`); } }
        if (Q.o.daily) { const f = M.d.att.last !== M.today(), r = M.attend(); if (f) { Q.delta += r; Q.bonus.push(`🏆 ${M.d.att.run}일째 트로피 +${M.won(r)}`); M.count('daily'); } }
        if (Q.m === 'farm') M.count('farm');
      }
      if (!co && !party) { const sc = { survive: Q.ms, memo: Q.mm && Q.mm.n, mash: Q.score }[Q.m] ?? Q.score; if (Q.m === 'quick') { const g = Q.list.filter(s => W.GOOD(s.k)).length; if (Q.rts.length >= g * .8 && M.best('quick', Math.round(Q.rts.reduce((a, b) => a + b, 0) / Q.rts.length), true)) Q.bonus.push('🎉 내 가장 빠른 기록!'); } else if (!MODES[Q.m].shared && Q.m !== 'hide' && M.best(Q.m, sc)) Q.bonus.push('🎉 내 최고 기록!'); }
      const g = Q.got; M.caught(g); M.count('games'); M.count('hit', E() === 'sched' ? Q.right : E() === 'order' ? Q.right : 0); M.count('combo', E() === 'sched' ? Q.top : 0, true); M.count('fever', Q.fevers); M.count('gold', g.g || 0); M.count('ninja', g.q || 0); M.count('helmet', g.h || 0); M.count('king', g.k || 0); M.count('order', E() === 'order' ? Q.solved : 0); if (!co && !solo) M.count('vs'); if (E() === 'sched' && !Q.bombs && Q.right >= 10 && Q.list.some(s => s.k === 'b')) M.count('nobomb');
      M.score(Q.m === 'mash' ? Q.score * 3 : Q.score); if (Q.o.pot) POT.pay(Q.o.pot, Q.delta, Q.bonus); else if (Q.delta) M.pay(Q.delta); M.save();
    }
    M.bgm(false); A.pushPresence(); A.render(); const q = Q; Q.t = setTimeout(() => { if (Q === q) { q.shown = true; A.render(); } }, 600);
  }

  // ---------- 판 그리기: 구멍마다 두더지 자리 하나를 두고 올렸다 내린다 ----------
  function board(stage) {
    const y = yard(), Y = ART.YARDS[y]; stage.className = 'wk-stage y-' + y; ['--s1', '--s2', '--g1', '--g2'].forEach((k, i) => stage.style.setProperty(k, Y[2 + (i >> 1)][i % 2])); stage.style.setProperty('--rim', Y[4]);
    stage.innerHTML = `<i class="hill a"></i><i class="hill b"></i><div class="wk-bd">${Array.from({ length: Q.H }, (_, h) => `<button class="wk-h" data-h="${h}" aria-label="${h + 1}번 구멍"><i class="bk"></i><span class="cl"><span class="mo"></span></span><i class="fr"></i><span class="mk"></span></button>`).join('')}</div>`;
    Q.cells = [...stage.querySelectorAll('.wk-h')]; Q.bd = stage.querySelector('.wk-bd'); size();
  }
  const yard = () => { if (M.d.yard !== 'tour') return M.d.yard; if (Q.o.stage < 0) return 'grass'; const n = Q.o.stage % 40; return n < 8 ? 'grass' : n < 10 ? 'autumn' : n < 12 ? 'grass' : n < 15 ? 'beach' : n < 20 ? 'grass' : n < 23 ? 'snow' : n < 25 ? 'lava' : n < 27 ? 'beach' : n === 29 ? 'beach' : n > 29 && n < 33 ? 'candy' : n === 33 ? 'autumn' : n === 37 ? 'snow' : n > 37 ? 'moon' : 'grass'; };
  function size() { const s = Q.bd.parentNode, w = s.clientWidth, h = s.clientHeight, one = Q.H === 1, c = Math.max(40, Math.min(one ? 330 : 172, (w - 14) / Q.C, (h - 10) / (Q.R * .9 + (one ? .45 : .42)))); gap = Q.R > 1 ? Math.max(0, Math.min(c * .3, (h - 24 - c * (Q.R * .9 + .42)) / (Q.R - 1))) : 0; Q.sz = w + 'x' + h; Q.bd.style.cssText = `--c:${c.toFixed(1)}px;grid-template-columns:repeat(${Q.C},var(--c));row-gap:${gap.toFixed(1)}px;padding-top:${(c * (one ? .4 : .34)).toFixed(1)}px`; }
  function show(h, html, cls) { const c = Q.cells[h], m = c.querySelector('.mo'); clearTimeout(c._t); m.innerHTML = html; c.className = 'wk-h ' + (cls || ''); void c.offsetWidth; c.classList.add('up'); }
  function clear(h, how) { // how: hit 맞고 들어감, boom 터짐, 없으면 그냥 숨음
    const c = Q.cells && Q.cells[h]; if (!c) return; Q.up[h] = -1; Q.left[h] = T(); if (!c.classList.contains('up')) return; clearTimeout(c._t);
    if (how) { c.classList.add(how); spark(h, how); c._t = setTimeout(() => c.classList.remove('up'), 190); } else c.classList.remove('up');
  }
  const squash = h => Q.cells[h].querySelector('.mo').animate([{ transform: 'none' }, { transform: 'scale(1.12,.82)' }, { transform: 'none' }], { duration: 130 });
  const fx = (h, cls, html, ms, style = '') => { const e = document.createElement('span'), c = Q.cells[h], b = Q.bd; e.className = cls; e.style.cssText = `left:${c.offsetLeft + c.offsetWidth / 2}px;top:${c.offsetTop + c.offsetHeight * .42}px;${style}`; e.innerHTML = html; b.appendChild(e); setTimeout(() => e.remove(), ms); return e; };
  function swing(h, slot) { // 망치 휘두르기. 친구 망치에는 친구 색 테두리
    const me = slot == null || slot === mySlot(), p = !me && O().peers.find(x => x.presence.s === slot), id = me ? M.d.ham : p && p.presence.wm && p.presence.wm.h; const e = fx(h, 'wk-ham', ART.hammer(ART.HAM[id] ? id : 'wood'), 230, me ? (Q.H === 1 ? '--k:.6' : T() < Q.big ? '--k:1.55' : '') : `--pc:${A.colorOf(slot)};--k:.85`);
    e.firstChild.animate([{ transform: 'rotate(62deg)', opacity: 1 }, { transform: 'rotate(-14deg)', opacity: 1, offset: .38, easing: 'ease-in' }, { transform: 'rotate(-4deg)', opacity: 1, offset: .7 }, { transform: 'rotate(18deg)', opacity: 0 }], { duration: 230 });
  }
  const float = (h, text, cls = '', col = '') => { if (!Q.cells) return; const e = fx(h, 'wk-pt ' + cls, esc(text), 750, col ? `--pc:${col}` : ''), half = e.offsetWidth / 2; e.style.left = Math.max(half, Math.min(Q.bd.clientWidth - half, parseFloat(e.style.left))) + 'px'; }; // 가장자리에서 잘리지 않게
  const spark = (h, how) => fx(h, 'wk-sp ' + how, Array.from({ length: how === 'boom' ? 12 : 7 }, (_, k) => `<i style="--a:${k * (how === 'boom' ? 30 : 51)}deg"></i>`).join(''), 480);
  const quake = () => { if (M.d.shake && root) root.querySelector('.wk-stage').animate([{ transform: 'none' }, { transform: 'translate(-9px,5px)' }, { transform: 'translate(8px,-6px)' }, { transform: 'translate(-5px,3px)' }, { transform: 'none' }], { duration: 340 }); };
  const flash = () => { const e = root && root.querySelector('.wk-red'); if (e) e.animate([{ opacity: .55 }, { opacity: 0 }], { duration: 420 }); };
  function pop(text, bad) { const e = root && root.querySelector('.qz-pop'); if (!e) return; e.style.top = root.querySelector('.wk-stage').offsetTop + 6 + 'px'; e.textContent = text; e.className = 'qz-pop' + (bad ? ' bad' : ''); e.animate([{ opacity: 0, transform: 'translate(-50%,12px) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.08)', offset: .2 }, { opacity: 1, transform: 'translate(-50%,-4px) scale(1)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-22px)' }], { duration: 1100, easing: 'ease-out' }); }

  // ---------- 화면 ----------
  const html = (sel, h) => { const e = root.querySelector(sel); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } return e; };
  const text = (e, t) => { if (e && e.textContent !== t) e.textContent = t; }, face = s => `<span class="qz-face">${A.faceOf(s)}</span>`;
  const title = () => Q.o.party ? `🎉 파티 ${Q.o.party.r + 1}/5 · ${MODES[Q.m].n}` : Q.o.stage >= 0 ? `${M.stageName(Q.o.stage).icon} ${Q.o.stage + 1}단계 ${M.stageName(Q.o.stage).name}` : Q.o.daily ? `📅 오늘의 도전 · ${MODES[Q.m].n}` : `${MODES[Q.m].i} ${MODES[Q.m].n}`;
  function render() {
    const app = A.app; root = app.querySelector('.wk');
    if (!root || root.dataset.gid !== Q.gid) {
      app.innerHTML = `<div class="qz wk" data-gid="${esc(Q.gid)}"><div class="top slim"></div><div class="qz-p"><div class="qz-name"></div><div class="qz-chips"></div></div><div class="wk-bar"></div><div class="wk-stage"></div><div class="wk-foot"><b class="wk-sc"></b><span class="wk-fv"><u></u><em></em></span><b class="wk-cb"></b></div><i class="wk-red"></i><div class="qz-pop" aria-live="polite"></div><div class="qz-ink" hidden></div><div class="qz-ice" hidden></div><div class="qz-count" hidden></div><div class="wk-out" hidden></div></div>`;
      root = app.firstElementChild; root.style.setProperty('--hue', { classic: 105, grab: 215, char: 320, land: 265, hide: 240, survive: 350, quick: 45, mash: 15, color: 190, num: 205, math: 225, word: 165, memo: 285, farm: 28, boss: 275 }[Q.m]);
      board(root.querySelector('.wk-stage')); // 다시 그렸을 때 나와 있던 두더지를 되살린다
      Q.up.forEach((i, h) => { if (i >= 0) pop1(i, Q.list[i]); }); if (Q.q) Q.q.tag.forEach((g, h) => { if (g != null && !Q.q.ans.slice(0, Q.k).includes(g)) show(h, ART.kind('n') + `<b class="sg${g.length > 2 ? ' s' : ''}">${esc(g)}</b>`, 'say'); }); Q.lid = Q.ph = '';
    }
    const res = Q.shown && !S().wsheet; for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(res && e === Q.resEl)) e.remove(); }
    if (Q.sz !== Q.bd.parentNode.clientWidth + 'x' + Q.bd.parentNode.clientHeight) size();
    html('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><span class="time" id="wkTime"></span><button class="sndbtn" data-wk="sheet:how" aria-label="놀이 방법">❔</button><i class="tg-gap"></i>${A.sndBtn()}`);
    const cnt = root.querySelector('.qz-count'), t = T(); cnt.hidden = !(t < 0 && !Q.over); if (!cnt.hidden) html('.qz-count', `<small>${MODES[Q.m].i} ${MODES[Q.m].n}</small><b>${Math.max(1, Math.min(3, Math.ceil(-t / 1000)))}</b><p>${MODES[Q.m].d}</p>`);
    hud(); live(); if (res) result(); sheets();
  }
  function hud() {
    if (!root || !root.isConnected || !Q) return; Q.dirty = false; Q.hudAt = now(); const rs = rows(), by = rs.slice().sort((a, b) => a.slot - b.slot), m = Q.m, t = Math.max(0, T()), many = rs.length > 1;
    html('.qz-name', `<b>${title()}</b><span>${W.LEVELS[Q.lv]}</span>`); const chips = html('.qz-chips', many ? by.map(r => `<div class="qz-chip${r.me ? ' me' : ''}" style="--pc:${A.colorOf(r.slot)}">${face(r.slot)}<span>${esc(A.nameOf(r.slot))}</span><b></b></div>`).join('') : ''); chips.hidden = !many;
    if (many) by.forEach((r, i) => { const e = chips.children[i]; if (!e) return; text(e.lastChild, r.txt); e.classList.toggle('first', rs[0] === r && r.v > 0 && !together(Q.o)); });
    let b = '';
    if (m === 'color') { const c = W.HATS[Q.rule[Math.floor(Math.min(t, Q.dur - 1) / W.RULE_MS)]]; b = `<p class="rule"><i style="background:${c[1]}"></i><b>${c[0]} 모자</b>만 때려요!</p>`; }
    else if (m === 'boss') b = `<p class="boss"><span class="kg${hpLeft() ? '' : ' ko'}">${ART.kind('k')}</span><span><small>대장의 힘 ${hpLeft().toLocaleString()}</small><i class="tp-hp"><u style="width:${(hpLeft() / Q.hp0 * 100).toFixed(1)}%"></u></i></span></p>`;
    else if (m === 'farm') b = `<p class="crop">${Array.from({ length: CROPS }, (_, i) => `<i class="${i < crops() ? '' : 'no'}">🥕</i>`).join('')}</p>`;
    else if (m === 'survive') b = `<p class="hearts">${'❤️'.repeat(Q.hearts)}${'🤍'.repeat(5 - Q.hearts)}</p>`;
    else if (E() === 'order' && Q.q) b = `<p class="ask ${m}"><b>${esc(Q.q.q)}</b>${Q.q.show ? `<span>${Q.q.ans.map((x, i) => `<i class="${i < Q.k ? 'on' : ''}">${i < Q.k ? esc(x) : ''}</i>`).join('')}</span>` : m === 'num' ? `<span class="pr">${Q.k} / ${Q.q.ans.length}</span>` : ''}</p>`;
    else if (m === 'memo') b = `<p class="rule"><b>${Q.mm.ph === 'in' ? `내 차례! ${Q.mm.k} / ${Q.mm.n + 2}` : Q.mm.ph === 'show' ? '👀 순서를 잘 보세요' : '끝!'}</b> <em>${'❤️'.repeat(Math.max(0, Q.mm.lives))}${'🤍'.repeat(3 - Math.max(0, Q.mm.lives))}</em></p>`;
    else if (m === 'hide') { const x = hidePhase(Math.min(t, Q.dur - 1)), p = Q.myPick[x.n] || []; b = `<p class="rule"><em>${x.n + 1}/${W.HIDE.rounds}</em> <b>${x.p === 'hide' ? (p[0] == null ? '🙈 숨을 구멍을 고르세요' : '🙈 여기 숨을게요! (바꿔도 돼요)') : x.p === 'hit' ? (p[1] == null ? '🔨 친구가 숨은 곳은 어디?' : '🔨 여기를 때릴게요!') : x.p === 'wait' ? '두구두구…' : '짜잔!'}</b></p>`; }
    else if (m === 'mash') { const l = lap(t); b = `<p class="rule"><b>${l.on ? (l.gold ? '👑 황금 두더지! 한 번에 두 번' : '👊 마구 때려요!') : '😮‍💨 잠깐 쉬어요'}</b></p>`; }
    if (Q.goal) { const v = m === 'survive' ? Math.floor((Q.done || t) / 1000) : team(), g = Q.goal; b += `<p class="goal"><i><u style="width:${Math.min(100, v / g[2] * 100).toFixed(1)}%"></u>${g.map(x => `<em class="${v >= x ? 'on' : ''}" style="left:${x / g[2] * 100}%">★</em>`).join('')}</i><small>${m === 'survive' ? `${v} / ${g.find(x => v < x) || g[2]}초` : `${v.toLocaleString()} / ${(g.find(x => v < x) || g[2]).toLocaleString()}점`}</small></p>`; }
    html('.wk-bar', b); if (Q.own) Q.cells.forEach((c, h) => { const s = Q.own[h], v = s < 0 ? '' : A.colorOf(s); if (c._own !== v) { c._own = v; c.style.setProperty('--own', v || 'transparent'); c.classList.toggle('own', !!v); if (v) c.querySelector('.fr').animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 260 }); } c.classList.toggle('own', !!v); });
    text(root.querySelector('.wk-sc'), (m === 'hide' ? (rs.find(r => r.me) || { p: 0 }).p : Q.score).toLocaleString() + (m === 'mash' ? '번' : '점')); const cb = root.querySelector('.wk-cb'); text(cb, Q.combo > 1 && E() === 'sched' ? `${Q.combo}연속${mult(Q.combo) > 1 && m !== 'quick' ? ' ×' + mult(Q.combo) : ''}` : ''); if (Q.combo !== Q.cbn) { Q.cbn = Q.combo; if (Q.combo > 1) cb.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 140 }); }
    root.querySelector('.wk-fv').style.visibility = E() === 'sched' && m !== 'quick' ? '' : 'hidden';
  }
  function live() { // 0.05초마다 바뀌는 것만: 시간, 피버 막대, 얼음, 먹물
    if (!root || !root.isConnected || !Q) return; const t = T(), $ = s => root.querySelector(s), tm = $('#wkTime'); if (!tm) return; const left = Math.max(0, Q.dur - Math.max(0, t)), surv = Q.m === 'survive', hide = Q.m === 'hide' && t >= 0 ? hidePhase(Math.min(t, Q.dur - 1)) : null;
    text(tm, surv || Q.m === 'memo' ? '⏱ ' + Math.floor((Q.done || Math.max(0, t)) / 1000) : hide ? '⏱ ' + Math.ceil(hide.left / 1000) : '⏱ ' + Math.ceil(left / 1000)); tm.classList.toggle('hot', !Q.over && !surv && Q.m !== 'memo' && (hide ? hide.left < 2000 && hide.p !== 'show' : left < 10000));
    const s = Math.ceil(left / 1000); if (!surv && !hide && Q.m !== 'memo' && !Q.over && !Q.done && t > 0 && s <= 5 && s > 0 && Q.beep !== s) { Q.beep = s; sfx()?.tick(); }
    const fv = t >= 0 && t < Q.fever && !Q.over, bar = $('.wk-fv'); root.classList.toggle('fever', fv); root.classList.toggle('bigh', t < Q.big && !Q.over); bar.firstChild.style.width = (fv ? (Q.fever - t) / 70 : Q.gauge * 5).toFixed(0) + '%'; text(bar.lastChild, fv ? '🌟 피버! ×2' : t < Q.big ? '🔨 왕망치!' : Q.shield ? '🛡️ 별 막대' : '⭐ 별 막대');
    Q.bd.classList.toggle('turn', (Q.fx.spin || -1) > t && !Q.over); root.classList.toggle('stun', t < Q.freeze && !Q.over);
    const ice = $('.qz-ice'); ice.hidden = Q.over || (Q.fx.ice || -1) <= t; if (!ice.hidden) html('.qz-ice', '<b>🧊 얼었어요!</b>'); const ink = $('.qz-ink'); ink.hidden = Q.over || (Q.fx.ink || -1) <= t; if (!ink.hidden && !ink.firstChild) ink.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + [[28, 34, 17], [68, 28, 14], [50, 58, 19], [22, 74, 12], [80, 70, 15]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x + r}" cy="${y + r * .7}" r="${r / 4}"/>`).join('') + '</svg>';
    const out = $('.wk-out'); out.hidden = !(Q.done && !Q.over && rows().length > 1 && ['survive', 'memo'].includes(Q.m)); if (!out.hidden) html('.wk-out', `<b>${Q.m === 'survive' ? '하트가 다 떨어졌어요' : '여기까지!'}</b><span>친구가 끝날 때까지 기다려요…</span>`);
    const sec = document.getElementById('wkSec'); if (sec) sec.textContent = Math.max(0, Math.ceil((6500 - (now() - Q.overAt)) / 1000));
  }

  // ---------- 결과 ----------
  function result() {
    const rs = Q.rows, me = mySlot(), solo = rs.length < 2, party = Q.o.party, mid = party && party.r < 4, co = together(Q.o);
    const kind = me < 0 || !rs.some(r => r.me) ? null : solo || co ? (Q.bad ? 'lose' : 'win') : Q.winner < 0 ? (party ? Q.tot[me] === Math.max(...rs.map(r => Q.tot[r.slot])) : tie(rs.find(r => r.me), rs[0])) ? 'draw' : 'lose' : Q.winner === me ? 'win' : 'lose';
    if (kind && !Q.sfx) { Q.sfx = true; if (mid) sfx()?.bingoPop(); else A.playResultFX(kind, A.myChar()); }
    const order = party ? rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]) : rs;
    const list = solo ? '' : `<div class="qz-ranks">${order.map((r, i) => `<div class="rank" style="--pc:${A.colorOf(r.slot)}"><b>${co ? '' : i && (party ? Q.tot[r.slot] === Q.tot[order[i - 1].slot] : tie(r, order[i - 1])) ? '·' : i + 1}</b>${face(r.slot)}<span>${esc(A.nameOf(r.slot))}${r.me ? ' (나)' : ''}</span><small>${party ? `${r.txt} · +${r.pt}<br><strong>합계 ${Q.tot[r.slot]}점</strong>` : r.txt}</small></div>`).join('')}</div>`;
    const word = Q.m === 'boss' ? (Q.bad ? '대장이 도망갔어요' : '대장을 물리쳤어요!') : Q.m === 'farm' ? (Q.bad ? '당근을 다 빼앗겼어요' : `당근 ${crops()}개를 지켰어요!`) : Q.goal ? (Q.bad ? '조금만 더!' : Q.o.stage >= 0 ? `${Q.o.stage + 1}단계 성공!` : '도전 성공!') : Q.m === 'survive' ? `${(Q.ms / 1000).toFixed(1)}초 버텼어요!` : Q.m === 'memo' ? `${Q.mm.n}단계까지!` : Q.m === 'mash' ? `${Q.score}번 때렸어요!` : `${Q.score.toLocaleString()}점!`;
    const head = mid ? `<h2>${MODES[Q.m].i} ${party.r + 1}라운드 끝</h2>` : solo || co ? `<div class="qz-win"><span class="qz-face">${A.faceOf(null, Q.bad ? 2 : 5)}</span><h2>${word}</h2>${Q.stars != null ? `<p class="qz-stars">${[1, 2, 3].map(i => `<i class="${i <= Q.stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</p>` : ''}</div>` : A.banner(kind || 'watch');
    const avg = Q.rts.length ? (Q.rts.reduce((a, b) => a + b, 0) / Q.rts.length / 1000).toFixed(2) : 0;
    const info = [Q.goal && co ? `${co && !solo ? '모두 더해 ' : ''}${Q.m === 'survive' ? (Q.ms / 1000).toFixed(1) + '초' : Q.sum.toLocaleString() + '점'}` : '', E() === 'sched' ? `두더지 ${Q.right}마리` : E() === 'order' ? `문제 ${Q.solved}개` : '', avg ? `평균 ${avg}초` : '', Q.top > 1 && E() === 'sched' ? `최고 ${Q.top}연속` : '', Q.fevers ? `피버 ${Q.fevers}번` : ''].filter(Boolean).join(' · '), nx = mid && ROUNDS[party.r + 1];
    const h = `<div class="modal qz-modal qz-res"><div class="res">${head}${Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : ''}<p class="sub">${info}</p>${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}${list}
      ${mid ? `<p class="qz-next">다음은 ${MODES[nx].i} <b>${MODES[nx].n}</b><br><span id="wkSec"></span>초 뒤에 시작해요</p>` : `<div class="qz-act"><button class="hint" data-wk="share">결과 그림</button><button class="hint" data-wk="sheet:rec">내 기록</button></div>${O().host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${O().host ? `<button class="btn" id="hostGo">${Q.o.stage >= 0 && !Q.bad ? '다음 단계' : Q.bad ? '다시 도전' : '한 판 더'}</button>` : ''}</div>`}</div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === h) return; if (Q.resEl) Q.resEl.remove(); A.app.insertAdjacentHTML('beforeend', h); Q.resEl = A.app.lastElementChild; Q.resHtml = h;
  }
  async function share() { // 결과 그림
    const c = document.createElement('canvas'), w = c.width = 900, h = c.height = 1100, g = c.getContext('2d'), q = Q; try { await document.fonts.load('60px Jua', '두더지'); } catch {}
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6cc5f7'); gr.addColorStop(.42, '#c5f1ff'); gr.addColorStop(.43, '#8fd65a'); gr.addColorStop(1, '#4e9a2e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const say = (s, y, z, col = '#fff') => { g.font = `${z}px Jua, sans-serif`; g.textAlign = 'center'; g.lineWidth = z / 6; g.strokeStyle = 'rgba(30,50,20,.55)'; g.lineJoin = 'round'; g.strokeText(s, w / 2, y, w - 80); g.fillStyle = col; g.fillText(s, w / 2, y, w - 80); };
    const pic = (s, x, y, z) => new Promise(ok => { const im = new Image(); im.onload = () => { g.drawImage(im, x, y, z, z * 1.24); ok(); }; im.onerror = ok; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${z}" height="${Math.round(z * 1.24)}" `).replace(/<g class="z">.*?<\/g><\/g>/, '')); });
    const l = Object.keys(q.got).filter(k => W.GOOD(k)); if (!l.length) l.push('n'); say(q.o.party ? '🎉 두더지 파티' : title(), 130, 68); say(`${S().nick || '나'}${M.d.title ? ' · ' + M.d.title : ''}`, 205, 40);
    const n = Math.min(4, l.length), z = 200; for (let i = 0; i < n; i++) await pic(ART.kind(l[i]), w / 2 - n * z / 2 + i * z + 8, 370, z - 16); if (q.stars) say('★'.repeat(q.stars) + '☆'.repeat(3 - q.stars), 760, 96, '#ffd43b');
    say(`${q.rows.length > 1 && !together(q.o) && q.winner === mySlot() ? '🏆 1등! ' : ''}${q.m === 'mash' ? q.score + '번 연타!' : q.m === 'survive' ? (q.ms / 1000).toFixed(1) + '초 버티기!' : q.m === 'memo' ? q.mm.n + '단계!' : q.score.toLocaleString() + '점'}`, 900, 80); say('어서와 우리의 게임 이야', 1040, 36);
    c.toBlob(async b => { const f = new File([b], 'mole.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); A.toast('결과 그림을 저장했어요'); });
  }

  // ---------- 대기실 ----------
  function optionCard(host) {
    const q = opt(), m = MODES[q.m], dot = M.dots(), h = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = h && h.presence.c && h.presence.c.q, gm = c && MODES[c.m];
    const menu = [['map', '🗺️', '여행 지도'], ['daily', '📅', '오늘 도전'], ['rec', '🏅', '내 기록'], ['wheel', '🎡', '돌림판'], ['deco', '🔨', '망치'], ['set', '⚙️', '설정']], cpu = host && !multi() && !m.coop, min = q.m === 'hide' ? 2 : m.shared || q.m === 'party' ? 1 : 0;
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-wk="sheet:mode"><b>${m.i}</b><span><strong>${m.n}</strong><small>${m.d}</small></span><em>바꾸기</em></button><div class="qz-seg">${[1, 2, 3, 4].map(v => `<button class="${v === q.lv ? 'on' : ''}" data-wk="lv:${v}">${W.LEVELS[v]}</button>`).join('')}</div>${cpu ? `<div class="wk-cpu"><span>컴퓨터 친구</span><div class="qz-seg">${[0, 1, 2, 3].map(v => `<button class="${v === Math.max(min, q.cpu) ? 'on' : ''}" data-wk="cpu:${v}" ${v < min ? 'disabled' : ''}>${v ? v + '명' : '없음'}</button>`).join('')}</div></div>` : ''}` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n} · ${W.LEVELS[int(c.lv, 1, 4)]}${gm.coop || !(h.presence.c.stake > 0) ? '' : ' · 판돈 ' + M.won(int(h.presence.c.stake, 1000, 10000))}` : '방장이 시작하면 바로 열려요.'}</p>`}
      <div class="qz-menu">${menu.map(([k, i, n]) => `<button data-wk="sheet:${k}"><b>${i}</b>${n}${dot[k] ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  const SHEETS = {
    mode: () => M.sheet('무엇을 할까요?', `<div class="qz-modes wk-modes">${Object.keys(MODES).map(k => `<button class="${opt().m === k ? 'on' : ''}" data-wk="mode:${k}"><b>${MODES[k].i}</b><span>${MODES[k].n}</span><small>${MODES[k].d}</small></button>`).join('')}</div>`),
    how: () => { const k = Q ? Q.m : opt().m, ks = Q && Q.news ? [Q.news] : k === 'classic' || k === 'grab' ? ['h', 'g', 'b', 'r'] : k === 'survive' ? ['h', 'b', 'l'] : []; return M.sheet(`${MODES[k].i} ${MODES[k].n}`, `<ol class="tp-how">${MODES[k].how.map(x => `<li>${x}</li>`).join('')}</ol>${Q && Q.goal ? `<p class="tp-obs"><b>⭐</b><span><strong>별 받기</strong>${Q.goal.map(x => x.toLocaleString() + (k === 'survive' ? '초' : '점')).join(' · ')}</span></p>` : ''}${ks.map(x => `<div class="tp-obs wk-kd${Q && Q.news ? ' new' : ''}">${ART.kind(x)}<span><strong>${Q && Q.news ? '새로 나와요! ' : ''}${K[x].n}</strong>${K[x].d}</span></div>`).join('')}<button class="btn" data-wk="sheet:">${Q && T() < 0 ? '시작!' : '알겠어요'}</button><button class="hint wk-set" data-wk="sheet:set">⚙️ 소리·흔들림 설정</button>`); }
  };
  let shut = '';
  function sheets() {
    const k = S().wsheet; if (!k) { shut = ''; return; } const h = SHEETS[k] ? SHEETS[k]() : M.sheets[k] ? M.sheets[k](O() && O().host && O().slot >= 0 && S().screen === 'lobby') : ''; if (!h) { S().wsheet = ''; return; }
    A.app.insertAdjacentHTML('beforeend', h); if (shut === k) A.app.lastElementChild.classList.add('still'); shut = k;
  }
  function act(k, a, b) {
    const s = S();
    if (k === 'sheet') { s.wsheet = a || ''; if (a) M.open(a); sfx()?.btn(); } else if (k === 'mode') { if (!MODES[a]) return; setOpt({ m: a }); s.wsheet = ''; sfx()?.btn(); } else if (k === 'lv') { setOpt({ lv: +a }); sfx()?.btn(); } else if (k === 'cpu') { setOpt({ cpu: +a }); sfx()?.btn(); }
    else if (k === 'stage') { if (+a > M.nextStage()) return; s.wsheet = ''; sfx()?.btn(); hostStart({ stage: +a }); return; } else if (k === 'daily') { s.wsheet = ''; hostStart({ daily: 1 }); return; }
    else if (M.act(k, a, b)) { if (k !== 'spin') sfx()?.tick(); if (k === 'buy' && a === 'yard' && Q && Q.bd) board(root.querySelector('.wk-stage')); } else if (k === 'share' && Q) { sfx()?.btn(); share(); return; } else return;
    A.render();
  }
  window.WhackUI = {
    init(api) {
      A = api; esc = A.esc; M.init(api);
      A.app.addEventListener('click', e => { const t = e.target.closest('[data-wk],[data-h]'); if (!t || t.disabled) return; if (t.dataset.h != null) { if (e.detail === 0 && Q && t.classList.contains('wk-h')) tap(+t.dataset.h); return; } const [k, a, b] = t.dataset.wk.split(':'); act(k, a, b); });
      // 여러 손가락으로 동시에 때릴 수 있게, 손을 뗄 때가 아니라 닿는 순간에 처리한다
      A.app.addEventListener('pointerdown', e => { if (e.button > 0 || !Q || S().screen !== 'whack') return; const t = e.target.closest('.wk-h'); if (t) { e.preventDefault(); tap(+t.dataset.h); } });
    },
    get active() { return !!Q && !Q.over; }, MODES, hostStart, follow, drop, merge, render, optionCard, sheets, presence, clean, staked: (m = opt().m) => !MODES[m].coop,
    learn: () => { if (O() && O().kind === 'whack') M.learn(O().peers); }, meta: M.presence, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv }; },
    closeSheet() { if (!S().wsheet) return false; S().wsheet = ''; return true; }, _q: () => Q
  };
  const ICON = `<svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="29" cy="54" rx="25" ry="8" fill="#5b3a1e"/><path d="M12 54V34c0-12 7-19 17-19s17 7 17 19v20c-6 5-28 5-34 0Z" fill="#9a6a45" stroke="#3b2417" stroke-width="2.500"/><ellipse cx="23" cy="33" rx="2.600" ry="3.400" fill="#2a1710"/><ellipse cx="35" cy="33" rx="2.600" ry="3.400" fill="#2a1710"/><ellipse cx="29" cy="41" rx="4" ry="3" fill="#ff8fa3" stroke="#3b2417" stroke-width="1.500"/><path d="M42 26l14 14" stroke="#3b2417" stroke-width="7" stroke-linecap="round"/><path d="M42 26l14 14" stroke="#ffd43b" stroke-width="3.500" stroke-linecap="round"/><g transform="rotate(45 40 14)"><rect x="29" y="7" width="22" height="14" rx="3" fill="#fa5252" stroke="#3b2417" stroke-width="2.500"/></g></svg>`;
  window.MG.games = Object.assign({ whack: { name: '두더지 팡팡', max: 4, min: 1, icon: ICON, desc: '쟁탈전, 캐릭터 잡기, 숨바꼭질까지 16가지' } }, window.MG.games);
})();
