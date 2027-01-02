// 타일 여행: 놀이 10가지의 진행, 온라인 맞추기, 화면. 판과 규칙은 trip.js, 기록과 모으기는 trip-meta.js, 그림은 trip-art.js
// 한 판을 나눠 하는 놀이는 모두의 행동 기록을 접속 정보(presence)의 tq 에 싣고 합집합으로 같은 판을 만든다. 각자 하는 놀이는 점수만 보낸다.
(function () {
  const T = window.TRIP, M = window.TripMeta, ART = window.TripArt, ACT = T.ACT;
  let A, Q = null, esc, root;
  const MODES = {
    trio: { n: '세 장 모으기', i: '🍓', d: '같은 그림 세 장이 받침에 모이면 사라져요', coop: 1, rule: 'stack', k: 3, cap: 7, shape: 1, how: ['밝은 타일을 누르면 아래 받침으로 내려와요.', '같은 그림이 세 장 모이면 사라져요.', '받침 일곱 칸이 꽉 차기 전에 모두 치우세요.', '친구가 있으면 판과 받침을 같이 써요.'] },
    pair: { n: '두 장 모으기', i: '👯', d: '두 장씩 모아요. 받침은 네 칸뿐!', coop: 1, rule: 'stack', k: 2, cap: 4, shape: 1, how: ['밝은 타일을 누르면 아래 받침으로 내려와요.', '같은 그림 두 장이 모이면 사라져요.', '받침이 네 칸뿐이라 순서를 잘 골라야 해요.'] },
    maj: { n: '마작 짝맞추기', i: '🀄', d: '왼쪽이나 오른쪽이 빈 타일끼리 짝짓기', coop: 1, rule: 'maj', shape: 1, how: ['같은 그림 두 장을 차례로 누르면 사라져요.', '위가 덮이지 않고, 왼쪽이나 오른쪽 가운데 한쪽이 비어 있는 타일만 누를 수 있어요.', '더 누를 짝이 없으면 저절로 섞여요.'] },
    link: { n: '사천성', i: '🧵', d: '두 번까지 꺾어서 같은 그림 잇기', coop: 1, rule: 'link', how: ['같은 그림 두 장을 차례로 누르세요.', '빈 길로 두 번까지만 꺾어서 이을 수 있으면 사라져요.', '판 바깥으로 돌아가도 돼요. 이을 짝이 없으면 저절로 섞여요.'] },
    mem: { n: '기억하기', i: '🧠', d: '그림을 외우고 뒤집어 짝 찾기', rule: 'mem', how: ['처음에 그림을 잠깐 보여 드려요. 자리를 외우세요.', '두 장을 뒤집어 같은 그림이면 내 것이 돼요.', '친구가 있으면 짝을 더 많이 찾은 사람이 이겨요.'] },
    race: { n: '먼저 치우기', i: '🏁', d: '같은 판을 각자! 먼저 치우면 승리', rule: 'stack', k: 3, cap: 7, timed: 1, shape: 1, how: ['모두 똑같은 판을 따로 받아요.', '세 장씩 모아 가장 먼저 다 치운 사람이 이겨요.', '이어서 모으면 먹물이나 얼음 같은 아이템을 얻어요.'] },
    grab: { n: '타일 쟁탈전', i: '🥷', d: '한 판에서 서로 먼저 집어 가기', rule: 'stack', k: 3, cap: 7, own: 1, timed: 1, shape: 1, how: ['판은 하나, 받침은 각자 있어요.', '친구보다 먼저 집어 세 장을 모으면 1점이에요.', '내 받침이 꽉 차면 비우고 3초 쉬어요.', '판이 비거나 시간이 끝나면 많이 모은 사람이 이겨요.'] },
    time: { n: '시간 도전', i: '⏱️', d: '90초 동안 많이 모아 최고 점수', rule: 'stack', k: 3, cap: 7, timed: 1, how: ['90초 동안 세 장씩 계속 모으세요.', '쉬지 않고 이어서 모을수록 점수가 커져요.', '판을 다 치우면 500점을 더 받고 새 판이 열려요.'] },
    boss: { n: '괴물 물리치기', i: '👾', d: '모을 때마다 공격! 힘을 합쳐 이겨요', coop: 1, rule: 'stack', k: 3, cap: 7, timed: 1, shape: 1, how: ['세 장을 모을 때마다 괴물의 힘이 줄어요. 황금 타일은 두 배예요.', '시간이 끝나기 전에 힘을 0으로 만드세요.', '너무 오래 못 모으면 괴물이 먹물을 뿜어요.'] },
    party: { n: '타일 파티', i: '🎉', d: '다섯 가지 놀이를 이어서, 점수 합산', how: ['다섯 가지 놀이를 차례로 해요.', '판마다 1등 5점, 2등 3점, 3등 2점, 4등 1점을 받아요.', '다섯 판을 더해 1등을 가려요.'] }
  };
  const ROUNDS = [['time'], ['mem'], ['grab'], ['race'], ['race', 'link']], SOLO_ROUNDS = [['trio'], ['link'], ['mem'], ['maj'], ['time']], PTS = [5, 3, 2, 1], CPU = 90, NEVER = 999999999;
  const ITEMS = { ink: ['🦑', '먹물', '앞선 사람 화면에 먹물 4초'], ice: ['🧊', '얼음', '앞선 사람을 3초 얼리기'], shield: ['🛡️', '방패', '다음 공격을 한 번 막기'], dbl: ['✖️2', '두 배', '다음 묶음 점수 두 배'], mag: ['🧲', '공짜 자석', '한 묶음을 바로 모으기'] };
  const BOSS = [['👾', '젤리 괴물'], ['🐲', '초록 용'], ['👹', '빨간 도깨비'], ['🦖', '배고픈 공룡'], ['👻', '장난꾸러기 유령'], ['🤖', '고장 난 로봇']];

  const O = () => A.O(), S = () => A.S(), sfx = () => A.sfx(), now = () => Date.now(), int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const opt = () => { const o = A.store.get('tripOpt', {}) || {}; return { m: MODES[o.m] ? o.m : 'trio', lv: int(o.lv || 1, 1, 4), sh: Number.isInteger(o.sh) && o.sh >= 0 && o.sh < T.SHAPES.length ? o.sh : -1 }; };
  const setOpt = o => { A.store.set('tripOpt', Object.assign(opt(), o)); if (O() && O().host) A.pushPresence(); };
  const humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4), multi = () => humans().length > 1, isCpu = s => s >= 90;
  const roundOf = p => (p.solo ? SOLO_ROUNDS : ROUNDS)[p.r], personal = () => Q.m === 'race' || Q.m === 'time';
  const vs = () => Q.pl.length > 1 && !MODES[Q.m].coop, hasItems = () => vs() && !isCpu(Q.pl[1]) && Q.m !== 'mem', mySlot = () => POT.seatIn(Q); // 구경하면 -1

  // ---------- 판 시작 ----------
  function hostStart(special) {
    const o = O(), q = opt(); if (!o || !o.host || o.slot < 0) return;
    let s = special; if (!s && Q && Q.over && o.kind === 'trip') s = Q.o.stage >= 0 ? { stage: M.d.stars[Q.o.stage] ? Q.o.stage + 1 : Q.o.stage } : Q.o.party ? { m: 'party' } : null;
    launch(Object.assign({ m: q.m, lv: q.lv, sh: q.sh, v: '', stage: -1, daily: 0 }, s));
  }
  function launch(o) {
    const st = o.stage < 0 && !o.daily && !MODES[o.m].coop, pl = POT.seats(st, o.party); if (!pl) return;
    let { m, lv, sh, v, party } = o, seed = Math.floor(Math.random() * 1e9);
    if (o.stage >= 0) { const s = T.stage(o.stage); m = s.m; lv = s.lv; seed = s.seed; sh = -1; }
    if (o.daily) { const d = M.today(); m = ['trio', 'maj', 'boss', 'link', 'trio', 'pair', 'maj'][d % 7]; lv = [2, 2, 2, 3, 3, 1, 3][d % 7]; seed = d * 7331; sh = -1; }
    if (m === 'party') { if (!party) party = { r: 0, tot: {}, solo: pl.length < 2 ? 1 : 0 }; [m, v = ''] = roundOf(party); }
    if (pl.length < 2 && (m === 'race' || m === 'grab') || party && !party.solo && pl.length < 2) pl.push(CPU);
    start({ gid: Math.random().toString(36).slice(2, 10), kind: 'trip', pl, seed, opt: { m, lv, sh, v, stage: o.stage, daily: o.daily ? 1 : 0, big: M.d.big, calm: MODES[m].coop ? M.d.calm : 0, stake: A.stakeOf('trip'), party: party || null, pot: POT.spec(st, pl), ver: T.VER } });
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !MODES[o.m] || o.m === 'party' || !Array.isArray(raw.pl)) return null;
    const s = { gid: String(raw.gid).slice(0, 16), kind: 'trip', pl: raw.pl.slice(0, 5).map(x => int(x, 0, 99)), seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, 4), sh: Number.isInteger(o.sh) && o.sh >= 0 && o.sh < T.SHAPES.length ? o.sh : -1, v: o.v === 'link' && o.m === 'race' ? 'link' : '', stage: Number.isInteger(o.stage) && o.stage >= 0 ? Math.min(o.stage, 9999) : -1, daily: o.daily ? 1 : 0, big: o.big ? 1 : 0, calm: o.calm ? 1 : 0, stake: int(o.stake, 0, 10000), party: null, ver: int(o.ver) } };
    s.opt.pot = POT.clean(o.pot, s.pl);
    if (o.party && typeof o.party === 'object') { const tot = {}; s.pl.forEach(x => { tot[x] = int(o.party.tot && o.party.tot[x]); }); s.opt.party = { r: int(o.party.r, 0, 4), tot, solo: o.party.solo ? 1 : 0 }; }
    return s;
  }
  // 방장이 시작한 판을 따라 시작한다. 같이하는 놀이는 중간에도 들어올 수 있고, 겨루기는 처음부터 있던 사람만 한다
  function follow(raw) {
    const s = clean(raw); if (!s || Q && Q.gid === s.gid || !MODES[s.opt.m].coop && !s.opt.pot && !s.pl.includes(O().slot)) return false;
    if (s.opt.ver !== T.VER) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn');
    start(s); return true;
  }
  function makeCore(n = 0) { // n: 시간 도전에서 몇 번째 판인가
    const o = Q.o, D = MODES[Q.m], seed = Q.seed + n * 104729, r = T.rng(seed * 3 + 1), s = o.stage >= 0 ? T.stage(o.stage) : null, rule = o.v || D.rule;
    const shape = o.sh >= 0 ? o.sh : o.big ? T.BIG + Math.floor(r() * (T.SHAPES.length - T.BIG)) : s ? s.shape : r() < .25 ? -1 : Math.floor(r() * T.BIG);
    let obs = s ? s.obs : Q.lv > 1 && rule === 'stack' ? T.obstacles(20 + Q.lv * 7, r) : {};
    if (Q.m === 'time') obs = obs.mys ? { mys: 6 } : {};
    if (D.own) { obs = Object.assign({}, obs); delete obs.bomb; }
    const plus = D.coop ? Math.min(3, Q.pl.length - 1) + (o.calm ? 2 : 0) : 0;
    return T.create({ rule, m: D.k || 2, cap: (D.cap || 4) + plus, lv: Q.lv, seed, shape, obs, own: D.own });
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return;
    drop(); A.clearGames(); const o = spec.opt, m = o.m, D = MODES[m];
    Q = O().trip = { spec, gid: spec.gid, m, o, lv: o.lv, pl: spec.pl, seed: spec.seed, t0: now(), last: now(), log: new Map(), gen: 0, no: 0, score: 0, right: 0, combo: 0, top: 0, lastM: 0, done: 0, over: false, shown: false, sel: -1, up: [], tries: 0, items: [], fx: {}, sent: [], seen: new Set(), freeze: 0, all: 0, golds: 0, paid: 0 };
    Q.core = makeCore(); Q.st = T.replay(Q.core, []);
    if (m === 'mem') Q.t0 += [0, 2500, 3500, 5000, 6500][Q.lv]; else if (D.timed) Q.t0 += 3200;
    if (m === 'time') Q.limit = o.party ? 60000 : 90000;
    if (m === 'grab') Q.limit = 100000 + Q.lv * 15000;
    if (m === 'boss') { const n = Q.core.tiles.length / 3, many = Math.max(1, Q.pl.length); Q.hp = Math.ceil(n * .85); Q.limit = Math.round(n * (9.5 - Q.lv * .8) / (1 + .3 * (many - 1))) * 1000 * (o.calm ? 1.5 : 1); Q.who = BOSS[Math.abs(o.stage >= 0 ? Math.floor(o.stage / 10) : Q.seed) % BOSS.length]; }
    const keep = M.d.keep; if (keep && keep.k === keepKey() && !multi()) { T.unpack(keep.e).forEach(e => put(e)); Q.st = T.replay(Q.core, log()); Q.t0 = now() - int(keep.t); Q.score = int(keep.s); A.toast('하던 데서 이어서 해요'); }
    ART.inject(M.d.set); S().screen = 'trip'; S().tsheet = '';
    const news = Object.keys(T.OBS).filter(k => (k === 'mys' || k === 'frog' ? k === 'frog' ? Q.core.frog : Object.keys(Q.core.mys).length : Object.keys(Q.core[k] || {}).length) && !M.d.seen[k]);
    if (!M.d.seen['m-' + m] || news.length) { Q.news = news; M.d.seen['m-' + m] = 1; news.forEach(k => { M.d.seen[k] = 1; }); if (D.timed || multi()) news.forEach(k => A.toast(`${T.OBS[k][0]} ${T.OBS[k][2]}`)); else S().tsheet = 'how'; }
    M.count('games'); if (m === 'grab') M.count('grab');
    clearInterval(Q.iv); Q.iv = setInterval(tick, 150); M.bgm(true);
    merge(); A.pushPresence(); A.render(); window.CPU.tell(A.toast, Q.gid, Q.pl, A.nameOf);
  }
  function drop() { if (Q) { clearInterval(Q.iv); clearTimeout(Q.t); if (Q.view) Q.view.destroy(); M.bgm(false); } Q = null; if (O()) O().trip = null; }
  // 여행 지도와 오늘의 판은 하던 데까지 저장해 두었다가 이어서 한다
  const keepKey = () => Q.o.stage >= 0 || Q.o.daily ? [Q.m, Q.seed, Q.core.cap, Q.o.big, T.VER].join() : '-';
  function keepNow(clear) { const k = keepKey(); if (k === '-' || Q.m === 'boss' || multi()) return; M.d.keep = clear || !Q.log.size || Q.gen ? (M.d.keep && M.d.keep.k !== k ? M.d.keep : null) : { k, e: T.pack(log()), t: now() - Q.t0, s: Q.score }; M.save(); }

  // ---------- 온라인으로 보내고 합치기 ----------
  const log = () => [...Q.log.values()], put = e => { const k = e[0] + '.' + e[1]; if (Q.log.has(k)) return false; Q.log.set(k, e); return true; };
  function presence() {
    const p = { v: Q.gen, p: Q.score, n: personal() ? Q.all : 0, d: Q.done, x: Q.sent.slice(-4).join('|'), t: Math.max(0, Math.floor((now() - Q.t0) / 1000)) };
    if (!personal()) p.e = T.pack(log()); if (Q.lost) p.l = 1; return p;
  }
  function merge() {
    if (!Q || Q.over) return; let ch = false;
    for (const p of O().peers) {
      const z = p.presence.tq, s = p.presence.s; if (p.sameTab || p.presence.gid !== Q.gid || !z || typeof z !== 'object') continue;
      if (!personal() && typeof z.e === 'string') {
        const v = int(z.v, 0, 999); if (v > Q.gen) { Q.gen = v; Q.log.clear(); Q.t0 = now() - int(z.t, 0, 86400) * 1000; Q.lost = false; Q.sel = -1; ch = true; }
        if (v === Q.gen) { T.unpack(z.e).forEach(e => { if (put(e)) ch = true; }); if (MODES[Q.m].coop && int(z.t, 0, 86400) * 1000 > now() - Q.t0 + 1500) Q.t0 = now() - z.t * 1000; } // 늦게 들어온 사람은 시계를 먼저 온 사람에 맞춘다
      }
      if (Q.m === 'boss' && z.l && p.presence.h && int(z.v) === Q.gen) Q.lost = true;
      if (typeof z.x === 'string' && z.x.length < 200) z.x.split('|').forEach(x => { const m = /^(\d{1,3})\.(ink|ice)\.(\d{1,2})$/.exec(x); if (!m) return; const id = s + ':' + m[1]; if (Q.seen.has(id)) return; Q.seen.add(id); if (+m[3] === mySlot() && !Q.done) hitBy(m[2], s); });
    }
    if (ch) { const n = Q.st.sets.length; Q.st = T.replay(Q.core, log()); if (Q.sel >= 0 && !Q.st.on[Q.sel]) Q.sel = -1; Q.up = Q.up.filter(i => Q.st.on[i]); if (Q.st.sets.length > n) { sfx()?.cardLand(); Q.last = now(); trail(n); bossHit(); } A.pushPresence(); draw(); }
    check();
  }
  const trail = n => Q.st.sets.slice(n).forEach(x => { if (x.way && Q.view) Q.view.path(x.way); });

  // ---------- 집기 · 짝짓기 ----------
  const blocked = () => { const t = now(); return !Q || Q.over || !!Q.done || mySlot() < 0 || t < Q.t0 || t < Q.freeze || t < (Q.fx.ice || 0) || !!Q.lost || (Q.limit && t - Q.t0 >= Q.limit); };
  const full = () => T.isFull(Q.core, Q.st, mySlot());
  function post(a, slot = mySlot()) { // 행동 하나를 기록하고 판을 다시 만든다
    if (!T.can(Q.core, Q.st, slot, a)) return false;
    const n = Q.st.sets.length, w = { a: Q.st.autos, b: Q.st.boom, off: Q.st.off }; let lam = 0; Q.log.forEach(e => { if (e[0] > lam) lam = e[0]; }); put([lam + 1, slot, a]);
    Q.st = T.replay(Q.core, log()); trail(n);
    if (slot === mySlot()) Q.st.sets.slice(n).forEach(x => matched(x)); else if (Q.st.sets.length > n) sfx()?.cardLand();
    if (Q.st.sets.length > n) { Q.last = now(); bossHit(); }
    if (Q.st.autos > w.a) A.toast(Q.st.gave ? '남은 타일은 짝을 지을 수 없어서 치워 드렸어요' : '🔀 더 맞출 짝이 없어서 새로 섞었어요');
    if (Q.st.boom > w.b) { A.toast('💥 폭탄이 터졌어요! 받침이 한 칸 줄었어요', 'warn'); sfx()?.wrong(); A.buzz(120); }
    if (Q.st.off && !w.off) A.toast('막힌 타일을 모두 풀어 드렸어요');
    A.pushPresence(); keepNow(); return true;
  }
  function matched(x) {
    const t = now(), gold = x.k === Q.core.gold; Q.combo = t - Q.lastM < 7000 ? Q.combo + 1 : 1; Q.lastM = t; Q.top = Math.max(Q.top, Q.combo); Q.right++; Q.all++;
    const pt = (Q.core.m * 50 + Math.min(Q.combo - 1, 8) * 30) * (gold ? 2 : 1) * (Q.dbl ? 2 : 1); Q.dbl = false; Q.score += pt;
    pop(`${gold ? '🌟 ' : ''}+${pt}${Q.combo > 1 ? ` · ${Q.combo}연속!` : ''}`); M.ding(Q.combo - 1); A.buzz(15);
    M.count('match'); M.count('combo', Q.combo, true); if (gold) { Q.golds++; M.count('gold'); } if (Q.m === 'time') M.count('time');
    if (Q.combo === 5 || Q.combo === 10) { A.voice()?.say('correct', A.myChar()); sfx()?.bingoPop(); }
    if (hasItems() && Q.right % 3 === 0 && Q.items.length < 2) { const l = ['ink', 'ice', 'shield', Q.m === 'time' ? 'dbl' : Q.m === 'race' ? 'mag' : 'ink'], it = l[Math.floor(Math.random() * 4)]; Q.items.push(it); A.toast(`🎁 ${ITEMS[it][1]} 아이템을 얻었어요!`, 'plus'); }
  }
  function pop(text, bad) { const e = root && root.querySelector('.qz-pop'); if (!e) return; e.textContent = text; e.className = 'qz-pop' + (bad ? ' bad' : ''); e.animate([{ opacity: 0, transform: 'translate(-50%,12px) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.08)', offset: .2 }, { opacity: 1, transform: 'translate(-50%,-4px) scale(1)', offset: .7 }, { opacity: 0, transform: 'translate(-50%,-22px) scale(1)' }], { duration: 1000, easing: 'ease-out' }); }
  const WHY = { ice: '❄️ 다른 그림을 모으면 얼음이 녹아요', lock: '🔒 열쇠 타일을 먼저 집어야 해요', chain: '⛓️ 바로 옆 타일을 치우면 풀려요', frog: '🐸 다른 타일을 집으면 개구리가 뛰어가요' };
  function tap(i) {
    if (blocked()) return; const c = Q.core, st = Q.st; if (!st.on[i]) return;
    if (c.rule === 'mem') { flip(i); return; }
    if (c.rule === 'stack') {
      if (full()) return;
      if (T.isOpen(c, st, i)) { M.tock(); A.buzz(8); post(i); if (Q.st.sets.length === st.sets.length) Q.last = Math.max(Q.last, now() - 20000); after(); draw(); return; }
      const why = T.covered(c, st, i) ? '' : st.frog === i ? 'frog' : T.blockOf(c, st, i); if (why) A.toast(WHY[why]); Q.view.shake(i); sfx()?.unplace(); return;
    }
    if (c.rule === 'maj' && !T.isOpen(c, st, i)) { if (!T.covered(c, st, i)) A.toast('왼쪽이나 오른쪽이 비어야 누를 수 있어요'); Q.view.shake(i); sfx()?.unplace(); return; }
    if (Q.sel === i) { Q.sel = -1; sfx()?.unplace(); draw(); return; }
    if (Q.sel < 0) { Q.sel = i; M.tock(); draw(); return; }
    const a = Q.sel, same = st.kind[a] === st.kind[i];
    if (T.pairOk(c, st, a, i)) { Q.sel = -1; post(ACT.PAIR + a * 200 + i); after(); }
    else { if (same) { A.toast('길이 막혀서 이을 수 없어요'); Q.view.shake(a); } Q.combo = 0; Q.sel = i; M.tock(); }
    draw();
  }
  function flip(i) { // 기억하기: 뒤집은 두 장은 내 화면에서만 보인다
    if (Q.up.length > 1 || Q.up.includes(i)) return; Q.up.push(i); sfx()?.flip();
    if (Q.up.length === 2) {
      const [a, b] = Q.up; Q.tries++;
      if (Q.st.kind[a] === Q.st.kind[b]) setTimeout(() => { if (!Q || !Q.up.includes(a)) return; Q.up = []; if (!Q.over) post(ACT.PAIR + a * 200 + b); after(); draw(); }, 330);
      else { Q.combo = 0; setTimeout(() => { if (Q && Q.up[0] === a) { Q.up = []; draw(); } }, 850); }
    }
    draw();
  }
  function after() { // 받침이 꽉 찼을 때와 새 판
    if (Q.core.rule === 'stack' && full()) {
      sfx()?.wrong(); A.buzz(60); Q.combo = 0;
      if (Q.m === 'time') { Q.freeze = now() + 2000; A.toast('받침이 꽉 차서 새 판으로 바꿨어요', 'warn'); newBoard(700); }
      else if (Q.m === 'grab') { const q = Q; Q.freeze = now() + 3000; A.toast('받침이 꽉 찼어요! 비우고 3초 쉬어요', 'warn'); setTimeout(() => { if (Q === q && !Q.over) { post(ACT.DUMP); draw(); } }, 500); }
      else { Q.fullAt = now(); const q = Q; setTimeout(() => { if (Q === q) draw(); }, 650); }
    } else if (Q.m === 'time' && T.done(Q.core, Q.st)) { Q.score += 500; A.toast('판을 다 치웠어요! +500점', 'plus'); newBoard(450); }
    check();
  }
  function newBoard(ms) { const q = Q; Q.changing = true; setTimeout(() => { if (Q !== q || Q.over) return; Q.changing = false; Q.no++; Q.core = makeCore(Q.no); Q.log.clear(); Q.st = T.replay(Q.core, []); Q.view.destroy(); Q.view = null; draw(); }, ms); }
  function restart() { // 같은 판을 처음부터. 같이할 때는 모두 함께 다시 시작한다
    if (!Q || Q.over) return; Q.gen++; Q.log.clear(); Q.st = T.replay(Q.core, []); Q.sel = -1; Q.fullAt = 0; Q.lost = false; Q.combo = 0; Q.last = now(); if (!personal()) { Q.t0 = now(); Q.score = 0; } else Q.all = 0;
    if (Q.o.stage >= 0) M.d.streak = 0; keepNow(true); sfx()?.cardDeal(); A.pushPresence(); draw();
  }

  // ---------- 도움과 아이템 ----------
  const HELPS = () => Q.core.rule === 'mem' ? ['hint'] : Q.core.rule !== 'stack' ? ['hint', 'shuffle', 'magnet'] : Q.m === 'grab' ? ['hint'] : Q.m === 'time' ? ['undo', 'hint'] : Q.m === 'race' ? ['undo', 'hint', 'shuffle', 'magnet'] : ['undo', 'hint', 'shuffle', 'magnet', 'slot'];
  const stuck = () => now() - Q.last > 40000 || Q.core.rule === 'stack' && Q.m !== 'grab' && full();
  const costOf = k => !M.HELP[k][1] || M.d.tk[k] > 0 ? 0 : M.HELP[k][1] / (stuck() ? 2 : 1), leftOf = k => T.HELPS[k] - Q.st.used[k];
  function help(k) {
    if (blocked() || Q.changing || !HELPS().includes(k)) return; const st = Q.st, slot = mySlot(), cost = costOf(k);
    if (leftOf(k) <= 0) { A.toast('이 도움은 다 썼어요'); return; }
    if (k === 'undo') { const t = T.trayOf(Q.core, st, slot); if (!t.length) { A.toast('되돌릴 타일이 없어요'); return; } post(ACT.UNDO + t[t.length - 1]); Q.combo = 0; Q.fullAt = 0; sfx()?.unplace(); draw(); return; }
    const ids = k === 'hint' ? T.hint(Q.core, st, slot) : null;
    if (ids && !ids.length) { A.toast('지금 바로 모을 수 있는 묶음이 없어요. 섞기나 자석을 써 보세요'); return; }
    if (cost && M.money() < cost) { A.toast('돈이 모자라요. 오늘의 판이나 미션으로 모아 보세요', 'warn'); return; }
    if (!post({ hint: ACT.HINT, shuffle: ACT.SHUFFLE, magnet: ACT.MAGNET, slot: ACT.SLOT }[k])) return;
    if (cost) { M.pay(-cost); A.toast(`${M.HELP[k][0]} -${M.won(cost)}`, 'minus'); } else { M.d.tk[k]--; M.save(); A.toast(`🎫 ${M.HELP[k][0]}표를 썼어요`); }
    if (k !== 'hint') Q.fullAt = 0; Q.last = now(); Q.sel = -1; sfx()?.lift(); if (k === 'shuffle') sfx()?.dealBurst(5); A.voice()?.say('hint', A.myChar());
    after(); draw(); if (ids && Q.view) Q.view.hint(ids, Q.core.rule === 'mem');
  }
  function useItem(i) {
    if (blocked()) return; const it = Q.items[i]; if (!it) return;
    if (it === 'ink' || it === 'ice') {
      const t = rows().find(r => r.slot !== mySlot() && !isCpu(r.slot) && !r.d); if (!t) { A.toast('지금은 보낼 사람이 없어요'); return; }
      Q.sent.push([Q.no2 = (Q.no2 || 0) + 1, it, t.slot].join('.')); A.toast(`${ITEMS[it][0]} ${A.nameOf(t.slot)}님에게 ${ITEMS[it][1]}!`); sfx()?.hwatuSnap();
    } else if (it === 'shield') { if (Q.shield) return; Q.shield = true; sfx()?.chip(); }
    else if (it === 'dbl') { if (Q.dbl) return; Q.dbl = true; sfx()?.chip(); }
    else { if (!post(ACT.MAGNET)) { A.toast('지금은 자석을 쓸 수 없어요'); return; } Q.fullAt = 0; sfx()?.lift(); after(); }
    Q.items.splice(i, 1); A.pushPresence(); draw();
  }
  function hitBy(kind, from) {
    if (Q.shield) { Q.shield = false; A.toast(`🛡️ ${A.nameOf(from)}님의 ${ITEMS[kind][1]}을 막았어요!`, 'plus'); sfx()?.clack(); return; }
    Q.fx[kind] = now() + (kind === 'ink' ? 4000 : 3000); A.toast(`${ITEMS[kind][0]} ${A.nameOf(from)}님이 ${ITEMS[kind][1]}을 던졌어요!`, 'warn'); sfx()?.flip(); A.buzz(80);
  }

  // ---------- 괴물 ----------
  const damage = () => Q.st.sets.reduce((n, x) => n + (x.k === Q.core.gold ? 2 : 1), 0), hpLeft = () => Math.max(0, Q.hp - damage());
  function bossHit() { if (Q.m !== 'boss' || !root) return; const b = root.querySelector('.tp-mon'); if (b) b.animate([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-14deg) scale(.9)' }, { transform: 'translateX(9px) rotate(14deg)' }, { transform: 'none' }], { duration: 330 }); }

  // ---------- 순위 ----------
  function rows() {
    if (Q.rows) return Q.rows;
    const total = Q.core.tiles.length / Q.core.m, D = MODES[Q.m];
    const list = A.players().filter(p => (p.sameTab || p.presence.gid === Q.gid) && p.presence.s >= 0 && (D.coop && !Q.o.pot || Q.pl.includes(p.presence.s))).map(p => { const z = p.sameTab ? presence() : p.presence.tq || {}; return { slot: p.presence.s, me: !!p.sameTab, p: int(z.p), n: int(z.n), d: int(z.d) }; });
    Q.pl.filter(isCpu).forEach(s => list.push({ slot: s, me: false, p: 0, n: Q.m === 'race' ? Q.cpuN || 0 : 0, d: Q.cpuD || 0 }));
    list.forEach(r => {
      const sets = Q.st.by[r.slot] || 0;
      if (Q.m === 'race') { r.v = r.d ? 1e9 - r.d : r.n; r.txt = r.d ? A.fmt(r.d) : `${Math.max(0, total - r.n) * Q.core.m}장 남음`; r.pc = r.d ? 1 : r.n / total; }
      else if (Q.m === 'time') { r.v = r.p; r.txt = r.p.toLocaleString() + '점'; }
      else { r.v = sets; r.txt = sets + (Q.core.m === 2 ? '쌍' : '묶음'); }
    });
    return list.sort((a, b) => b.v - a.v || a.slot - b.slot);
  }
  const tie = (a, b) => a.v === b.v;

  // ---------- 시간 흐름과 끝내기 ----------
  function tick() {
    if (!Q || !O() || O().trip !== Q) return; const t = now(), o = O(), solo = !multi();
    if (solo && MODES[Q.m].coop && !Q.over && (S().tsheet || S().exitModal)) { Q.t0 += t - (Q.tk || t); Q.last += t - (Q.tk || t); Q.tk = t; return; } // 혼자일 때 창을 보는 동안에는 시간이 멈춘다
    Q.tk = t;
    if (t < Q.t0) { const c = Math.ceil((Q.t0 - t) / 1000); if (Q.cnt !== c) { Q.cnt = c; if (c <= 3) sfx()?.tick(); draw(); } return; }
    if (Q.cnt) { Q.cnt = 0; Q.last = t; sfx()?.btn(); draw(); }
    if (Q.over) { if (Q.o.party && Q.o.party.r < 4 && o.host && t - Q.overAt > 7000) launch({ m: 'party', lv: Q.lv, sh: -1, v: '', stage: -1, daily: 0, party: { r: Q.o.party.r + 1, tot: Q.tot, solo: Q.o.party.solo } }); live(); return; }
    const past = t - Q.t0;
    if (Q.m === 'time' && !Q.done && past >= Q.limit) { Q.done = Q.limit; Q.doneAt = t; sfx()?.bingoPop(); A.pushPresence(); draw(); }
    if (Q.m === 'race' && Q.pl.some(isCpu) && !Q.cpuD) { const total = Q.core.tiles.length / Q.core.m, n = Math.min(total, Math.floor(past / ([0, 8500, 7000, 5800, 4800][window.CPU.four(Q.gid, Q.pl.find(isCpu))] * (Q.core.m === 2 ? .7 : 1)))); if (n !== Q.cpuN) { Q.cpuN = n; if (n === total) Q.cpuD = past; draw(); } }
    if (Q.m === 'grab' && o.host && Q.pl.includes(CPU)) {
      if (!Q.cpuAt) Q.cpuAt = t + 2500;
      if (t > Q.cpuAt && past < Q.limit) { Q.cpuAt = t + [0, 2300, 1800, 1400, 1050][window.CPU.four(Q.gid, CPU)] * (.7 + Math.random() * .7); const a = T.isFull(Q.core, Q.st, CPU) ? ACT.DUMP : T.cpuPick(Q.core, Q.st, CPU, Math.random); if (a === ACT.DUMP) Q.cpuAt += 3000; if (a >= 0) { post(a, CPU); draw(); } }
    }
    if (Q.m === 'boss') {
      if (o.host && past >= Q.limit && !Q.lost && hpLeft() > 0) { Q.lost = true; A.pushPresence(); }
      if (t - Math.max(Q.last, Q.hitAt || 0) > 13000 && !Q.lost) { Q.hitAt = t; Q.fx.ink = t + 2500; A.toast(`${Q.who[0]} ${Q.who[1]}이(가) 먹물을 뿜었어요!`, 'warn'); sfx()?.flip(); }
    }
    // 친구의 기록과 합쳐지면서 받침이 꽉 찼을 때도 안내 창을 연다
    if (failing() && !document.querySelector('.tp-fail') && !S().exitModal && t - (Q.fullAt = Q.fullAt || t) >= 600) draw();
    check(); live();
  }
  const later = (ms) => { if (Q.endAt) return; Q.endAt = now(); const q = Q; setTimeout(() => { if (Q === q) finish(); }, ms); };
  function check() {
    if (!Q || Q.over || now() < Q.t0) return; const m = Q.m, clear = T.done(Q.core, Q.st);
    if (m === 'boss') { if (hpLeft() <= 0) { Q.beat = true; later(900); } else if (Q.lost) later(600); return; }
    if (m === 'race') { if (clear && !Q.done) { Q.done = Math.max(1, now() - Q.t0); A.pushPresence(); } if (rows().some(r => r.d)) later(1000); return; }
    if (m === 'time') { if (Q.done && (rows().every(r => r.d) && now() - Q.doneAt > 700 || now() - Q.doneAt > 4000)) finish(); return; }
    if (m === 'grab') { if (Q.st.left <= 0 && !Object.keys(Q.st.trays).some(s => Q.st.trays[s].length >= 7)) later(1500); else if (now() - Q.t0 > Q.limit) later(1600); return; }
    if (clear) later(800);
  }
  function finish() {
    if (!Q || Q.over) return;
    const rs = rows(), me = mySlot(), solo = rs.length < 2, party = Q.o.party, meIn = me >= 0 && rs.some(r => r.me), coop = !!MODES[Q.m].coop, bad = Q.m === 'boss' && !Q.beat, st = Q.st;
    Q.rows = rs; Q.over = true; Q.overAt = now(); Q.ms = Q.done || now() - Q.t0; Q.delta = 0; Q.bonus = []; Q.bad = bad; Q.sel = -1; Q.up = [];
    Q.winner = solo ? me : tie(rs[0], rs[1]) || rs[0].v <= 0 ? -1 : rs[0].slot;
    if (party) {
      Q.tot = {}; rs.forEach(r => { r.pt = party.solo ? Math.round(Q.score / 10) : r.v > 0 ? PTS[rs.findIndex(x => tie(x, r))] : 0; Q.tot[r.slot] = int(party.tot[r.slot]) + r.pt; });
      if (party.r === 4 && !solo) { const l = rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]); Q.winner = Q.tot[l[0].slot] === Q.tot[l[1].slot] ? -1 : l[0].slot; }
    }
    if (meIn) {
      const last = !party || party.r === 4, cpu = rs.some(r => isCpu(r.slot));
      if (last && !solo && !coop) {
        if (cpu) { if (Q.winner === me) Q.delta = 10000 * Q.lv; } else if (Q.winner >= 0) Q.delta = Q.winner === me ? Q.o.stake * (rs.length - 1) : -Q.o.stake;
        if (Q.winner === me) { M.count('wins'); M.count(party ? 'partywin' : Q.m + 'win'); }
      } else if (!party && coop && !bad) Q.delta = (st.sets.length + (st.by[me] || 0)) * 1000 * Q.lv;
      else if (last && solo) Q.delta = Math.min(200000, party ? Q.tot[me] * 20 : Q.m === 'mem' ? st.sets.length * 2000 * Q.lv : Q.score * 8);
      if (Q.o.pot) Q.delta = last ? POT.gain(Q.o.pot, rs.map(r => r.slot), [Q.winner], Q.o.stake, me) : 0;
      if ((coop || Q.m === 'mem' && solo) && !bad) {
        const u = st.used, w = u.hint + u.shuffle + (u.magnet + u.slot) * 2 + Q.gen, left = Q.limit ? 1 - Q.ms / Q.limit : 0, tr = Q.tries / Math.max(1, st.sets.length);
        Q.stars = Q.m === 'boss' ? (left > .3 ? 3 : left > .12 ? 2 : 1) : Q.m === 'mem' ? (tr <= 1.7 && !u.hint ? 3 : tr <= 2.5 ? 2 : 1) : w <= 1 ? 3 : w <= 4 ? 2 : 1; if (Q.o.calm) Q.stars = Math.min(2, Q.stars);
        if (!w && !u.undo && Q.m !== 'mem') M.count('nohelp'); if (Q.m === 'mem' && Q.stars === 3) M.count('mem3');
        if (['maj', 'link', 'pair', 'boss'].includes(Q.m)) M.count(Q.m);
        if (Q.o.stage >= 0) {
          const n = Q.o.stage, old = M.d.stars[n] || 0; Q.fresh = !old; M.count('stage'); M.d.streak++;
          if (Q.stars > old) { M.d.stars[n] = Q.stars; Q.delta += (Q.stars - old) * 10000; Q.bonus.push(`새 별 ${Q.stars - old}개 +${M.won((Q.stars - old) * 10000)}`); }
          if (M.d.streak % 3 === 0) { const k = ['hint', 'shuffle', 'magnet', 'slot'][M.d.streak / 3 % 4]; M.d.tk[k]++; Q.bonus.push(`🎁 ${M.d.streak}번 연속 성공! ${M.HELP[k][0]}표 1장`); }
        } else if (!Q.o.daily && !party && solo && M.best(Q.m, Q.ms, true)) Q.bonus.push('🎉 가장 빨리 치웠어요!');
      }
      if (bad && Q.o.stage >= 0) M.d.streak = 0;
      if (Q.m === 'mem') M.count('mem');
      if (Q.o.daily && !bad) { const first = M.d.att.last !== M.today(), r = M.attend(); if (first) { Q.delta += r; Q.bonus.push(`🏆 ${M.d.att.run}일째 트로피 +${M.won(r)}`); M.count('daily'); } }
      if (Q.m === 'time') { if (M.best('time', Q.score)) Q.bonus.push('🎉 내 최고 기록!'); M.best('timeN', Q.right); }
      M.score(Q.score); if (Q.o.pot) POT.pay(Q.o.pot, Q.delta, Q.bonus); else if (Q.delta) M.pay(Q.delta); keepNow(true);
    }
    A.pushPresence(); A.render(); const q = Q; Q.t = setTimeout(() => { if (Q === q) { q.shown = true; A.render(); } }, 500);
  }

  // ---------- 타일 판 그리기: 타일마다 단추 하나를 두고 자리만 옮긴다 ----------
  const RATIO = 1.25;
  function View(stage) {
    const c = Q.core, set = M.d.set, n = c.tiles.length, stackRule = c.rule === 'stack', where = Array(n).fill('b'), ghost = new Set(), timers = new Set(), keys = new Set(Object.values(c.lock));
    let st = null, geo = null, dead = false, shuf = 0, cap = 0, vt = [], shownKind = {}, size = '';
    stage.innerHTML = `<svg class="tp-way"></svg>${stackRule ? '<div class="tp-tray"></div>' : ''}` + c.tiles.map((_, i) => `<button class="tp-t" data-p="${i}"></button>`).join('');
    const el = [...stage.querySelectorAll('.tp-t')], tray = stage.querySelector('.tp-tray'), way = stage.firstElementChild;
    const xs = c.tiles.map(t => t.x), ys = c.tiles.map(t => t.y), x0 = Math.min(...xs), y0 = Math.min(...ys), pad = c.rule === 'link' ? .55 : 0, bw = (Math.max(...xs) - x0) / 2 + 1 + pad * 2, bh = (Math.max(...ys) - y0) / 2 + 1 + pad * 2;
    const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) f(); }, ms); timers.add(t); };
    function measure() {
      const W = stage.clientWidth, H = stage.clientHeight; size = [W, H, cap].join();
      const sw = stackRule ? Math.min(60, (W - 26) / Math.max(cap, 5), H * .15 / RATIO) : 0, th = stackRule ? sw * RATIO + 18 : 0;
      const w = Math.max(16, Math.min(88, (W - 12) / (bw + .08), (H - th - 14) / ((bh + .15) * RATIO)));
      geo = { sw, w, h: w * RATIO, ox: (W - bw * w) / 2 + pad * w, oy: 5 + (H - th - 10 - bh * w * RATIO) / 2 + pad * w * RATIO, tx: (W - sw * cap) / 2, ty: H - th + 5 };
      stage.style.setProperty('--w', w + 'px'); if (tray) { tray.style.cssText = `width:${sw * cap + 14}px;height:${th - 4}px;top:${geo.ty - 7}px;--sw:${sw}px`; tray.innerHTML = '<i></i>'.repeat(cap); }
    }
    const at = i => { const t = c.tiles[i], g = geo; return [g.ox + (t.x - x0) / 2 * g.w - t.z * g.w * .045, g.oy + (t.y - y0) / 2 * g.h - t.z * g.w * .075]; };
    function place() {
      el.forEach((e, i) => {
        const g = geo; if (where[i] === 'g') { if (!e.classList.contains('gone')) e.classList.add('gone'); return; } e.classList.remove('gone');
        const k = vt.indexOf(i), [x, y] = where[i] === 'b' ? at(i) : [g.tx + Math.min(cap - 1, Math.max(0, k)) * g.sw + g.sw * .015, g.ty];
        e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${where[i] === 'b' ? '' : ` scale(${(g.sw / g.w).toFixed(3)})`}`; e.style.zIndex = where[i] === 'b' ? 1 + c.tiles[i].z * 1000 + c.tiles[i].y * 20 + c.tiles[i].x : 9000 + k;
      });
    }
    function spark(x, y, gold) { const s = document.createElement('span'); s.className = 'tp-spark' + (gold ? ' gold' : ''); s.style.cssText = `left:${x}px;top:${y}px`; s.innerHTML = Array.from({ length: 8 }, (_, k) => `<i style="--a:${k * 45}deg"></i>`).join(''); stage.appendChild(s); setTimeout(() => s.remove(), 560); }
    const boom = ids => { ids.forEach(i => { if (where[i] === 'g') return; const g = geo, [x, y] = where[i] === 'b' ? at(i) : [g.tx + Math.min(cap - 1, vt.indexOf(i)) * g.sw, g.ty], w = where[i] === 'b' ? g.w : g.sw; spark(x + w / 2, y + w * RATIO / 2, st.kind[i] === c.gold); where[i] = 'g'; ghost.delete(i); }); line(); place(); };
    const line = () => { const slot = mySlot(), mine = stackRule ? T.trayOf(c, st, slot) : [], seen = {}, order = []; [...new Set(st.seq.slice().reverse())].reverse().forEach(i => { if (where[i] !== 't' && !mine.includes(i) || !(mine.includes(i) || ghost.has(i))) return; const k = st.kind[i]; if (!seen[k]) order.push(seen[k] = []); seen[k].push(i); }); vt = order.flat(); };
    function sync(next, ui) {
      const first = !st; st = next; const slot = mySlot(), mine = stackRule ? T.trayOf(c, st, slot) : [], cp = T.capOf(c, st);
      if (cp !== cap || size !== [stage.clientWidth, stage.clientHeight, cap].join()) { cap = cp; stage.classList.add('still'); measure(); }
      const fly = {}; st.sets.forEach((x, j) => x.ids.forEach(i => { fly[i] = j; })); const go = {};
      el.forEach((_, i) => {
        if (st.on[i]) { where[i] = 'b'; ghost.delete(i); return; }
        if (mine.includes(i)) { where[i] = 't'; ghost.delete(i); return; }
        if (where[i] === 'g' || ghost.has(i)) return;
        const j = fly[i]; if (first || j == null) { where[i] = 'g'; return; }
        ghost.add(i); if (stackRule && (!c.own || st.sets[j].s === slot)) where[i] = 't'; (go[j] = go[j] || []).push(i);
      });
      Object.keys(go).forEach(j => later(() => boom(go[j].filter(i => !st.on[i])), stackRule ? 270 : 120)); line();
      const flip = !first && st.shuffles + st.autos !== shuf; shuf = st.shuffles + st.autos;
      el.forEach((e, i) => {
        const k = st.kind[i], on = st.on[i], cov = on && T.covered(c, st, i), b = on && stackRule ? T.blockOf(c, st, i) : '', hide = on && (c.rule === 'mem' ? !(ui.show || ui.up.includes(i)) : !!c.mys[i] && cov);
        const id = k + (hide ? '?' : '') + b + (b === 'ice' ? st.ice[i] : '') + (on && keys.has(i) ? 'k' : '') + (st.bomb[i] > 0 && on ? 'b' + st.bomb[i] : '') + (st.frog === i ? 'f' : '') + (k === c.gold && !hide ? 'g' : '');
        if (shownKind[i] !== id) { shownKind[i] = id; e.innerHTML = (hide ? `<b class="tp-q">${c.rule === 'mem' ? '✦' : '?'}</b>` : ART.face(set, k)) + (b === 'ice' ? `<i class="ov ice${st.ice[i]}"></i>` : b === 'chain' ? '<i class="ov chain"></i>' : b === 'lock' ? '<i class="ov lock">🔒</i>' : '') + (on && keys.has(i) ? '<i class="tag">🔑</i>' : '') + (st.bomb[i] > 0 && on ? `<i class="tag bomb">💣${st.bomb[i]}</i>` : '') + (st.frog === i ? '<i class="ov frog">🐸</i>' : ''); e.setAttribute('aria-label', hide ? '가려진 타일' : ART.name(set, k) + (b ? ` (${T.OBS[b][1]})` : '')); }
        e.className = 'tp-t' + (where[i] === 'g' ? ' gone' : '') + (cov ? ' cov' : c.rule === 'maj' && on && T.sideShut(c, st, i) ? ' shut' : '') + (hide ? ' hid' : '') + (where[i] === 't' ? ' tr' : '') + (ui.sel === i || ui.up.includes(i) ? ' sel' : '') + (k === c.gold && !hide ? ' gold' : '') + (e.classList.contains('hint') && on && !ui.moved ? ' hint' : '');
        const pc = where[i] === 't' && ui.multi && !c.own && !ghost.has(i) ? A.colorOf(st.who[i]) : ''; if (e._pc !== pc) { e._pc = pc; e.style.setProperty('--pc', pc || 'transparent'); }
        if (flip && on) e.animate([{ rotate: 'y 0deg' }, { rotate: 'y 180deg' }, { rotate: 'y 360deg' }], { duration: 420, delay: Math.random() * 120 });
      });
      if (tray) { tray.classList.toggle('warn', mine.length === cap - 1); tray.classList.toggle('full', mine.length >= cap); }
      place(); if (stage.classList.contains('still')) { void stage.offsetWidth; stage.classList.remove('still'); }
    }
    return {
      sync, core: c, set,
      hint(ids, open) { ids.forEach(i => { const e = el[i]; e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); if (open) { const h = e.innerHTML; e.innerHTML = ART.face(set, st.kind[i]); later(() => { e.innerHTML = h; e.classList.remove('hint'); shownKind[i] = ''; }, 1300); } }); },
      shake(i) { el[i].firstElementChild.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 120, iterations: 2 }); },
      path(p) { const g = geo, q = p.map(([x, y]) => [g.ox + (Math.max(-.72, Math.min(c.W - .28, x)) + .5) * g.w, g.oy + (Math.max(-.72, Math.min(c.H - .28, y)) + .5) * g.h].map(v => v.toFixed(1)).join()).join(' '); way.innerHTML = `<polyline points="${q}" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${q}" fill="none" stroke="#ff7a1a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`; const h = way.innerHTML; later(() => { if (way.innerHTML === h) way.innerHTML = ''; }, 380); },
      destroy() { dead = true; timers.forEach(clearTimeout); }
    };
  }

  // ---------- 화면 ----------
  const draw = () => { if (Q && S().screen === 'trip') A.render(); };
  const html = (sel, h) => { const e = root.querySelector(sel); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } return e; };
  const face = s => `<span class="qz-face">${A.faceOf(s)}</span>`, slotCls = s => `style="--pc:${A.colorOf(s)}"`;
  const title = () => Q.o.party ? `🎉 파티 ${Q.o.party.r + 1}/5 · ${MODES[Q.m].n}` : Q.o.stage >= 0 ? `${M.stageName(Q.o.stage).icon} ${Q.o.stage + 1}단계 ${M.stageName(Q.o.stage).name}` : Q.o.daily ? `📅 오늘의 판 · ${MODES[Q.m].n}` : `${MODES[Q.m].i} ${MODES[Q.m].n}`;
  const failing = () => !Q.over && Q.core.rule === 'stack' && Q.m !== 'time' && Q.m !== 'grab' && mySlot() >= 0 && full() && !S().tsheet;
  function render() {
    const app = A.app; root = app.querySelector('.tp');
    if (!root || root.dataset.gid !== Q.gid) {
      app.innerHTML = `<div class="qz tp" data-gid="${esc(Q.gid)}"><div class="top slim"></div><div class="qz-p"></div><div class="qz-items"></div><div class="tp-boss" ${Q.m === 'boss' ? '' : 'hidden'}></div><div class="tp-stage"></div><div class="qz-helps"></div><div class="qz-pop" aria-live="polite"></div><div class="qz-ink" hidden></div><div class="qz-ice" hidden></div><div class="qz-count" hidden></div></div>`;
      root = app.firstElementChild; if (Q.view) Q.view.destroy(); Q.view = null;
    }
    const showRes = Q.shown && !Q.dismissed && !S().tsheet, fail = failing() && now() - (Q.fullAt = Q.fullAt || now()) >= 600;
    if (!Q.over && Q.fullAt && !full()) Q.fullAt = 0;
    for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(showRes && e === Q.resEl)) e.remove(); }
    const hue = Q.o.stage >= 0 ? M.stageName(Q.o.stage).hue : { trio: 285, pair: 330, maj: 160, link: 205, mem: 255, race: 15, grab: 240, time: 190, boss: 270 }[Q.m];
    root.className = `qz tp m-${Q.core.rule}${M.d.night ? ' night' : ''} bg-${M.d.bg === 'trip' ? 'topic' : M.d.bg}`; root.style.setProperty('--hue', hue);
    html('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><span class="time" id="tpTime"></span><button class="sndbtn" data-r="sheet:how" aria-label="놀이 방법">❔</button><button class="sndbtn" data-r="sheet:set" aria-label="타일 여행 설정">⚙️</button><i class="tg-gap"></i>${A.sndBtn()}`);
    const rs = rows(), by = rs.slice().sort((a, b) => a.slot - b.slot), left = Q.st.left + (Q.core.rule === 'stack' ? Object.values(Q.st.trays).reduce((n, t) => n + t.length, 0) : 0);
    const sub = Q.m === 'mem' && now() < Q.t0 ? '자리를 외우세요!' : [`${left}장 남음`, rs.length < 2 ? Q.score.toLocaleString() + '점' : '', T.LEVELS[Q.lv].name].filter(Boolean).join(' · ');
    html('.qz-p', `<div class="qz-name"><b>${title()}</b><span>${sub}</span></div>${rs.length > 1 ? `<div class="qz-chips">${by.map(r => `<div class="qz-chip${r.me ? ' me' : ''}${rs[0] === r && r.v > 0 && !MODES[Q.m].coop ? ' first' : ''}" ${slotCls(r.slot)}>${face(r.slot)}<span>${esc(A.nameOf(r.slot))}</span><b>${r.txt}</b></div>`).join('')}</div>` : ''}`);
    root.querySelector('.qz-items').hidden = !hasItems();
    html('.qz-items', !hasItems() ? '' : (Q.items.map((k, i) => `<button data-r="item:${i}" aria-label="${ITEMS[k][1]}: ${ITEMS[k][2]}">${ITEMS[k][0]} ${ITEMS[k][1]}</button>`).join('') || '<span>🎁 세 묶음 모을 때마다 아이템!</span>') + (Q.shield ? '<i>🛡️ 막는 중</i>' : '') + (Q.dbl ? '<i>✖️2 다음 묶음</i>' : ''));
    if (Q.m === 'boss') html('.tp-boss', `<b class="tp-mon">${hpLeft() ? Q.who[0] : '💫'}</b><span><small>${Q.who[1]} · 힘 ${hpLeft()} / ${Q.hp}</small><i class="tp-hp"><u style="width:${hpLeft() / Q.hp * 100}%"></u></i><i class="qz-time"></i></span>`);
    root.querySelector('.qz-helps').classList.toggle('many', HELPS().length > 4); drawHelps(); const cs = root.querySelector('.tp-stage');
    if (!Q.view || Q.view.core !== Q.core || Q.view.set !== M.d.set) { if (Q.view) Q.view.destroy(); ART.inject(M.d.set); Q.view = View(cs); }
    const key = [Q.st.seq.length, Q.st.shuffles, Q.st.left].join(), moved = key !== Q.vkey; Q.vkey = key;
    Q.view.sync(Q.st, { sel: Q.sel, up: Q.up, show: Q.core.rule === 'mem' && (now() < Q.t0 || Q.over), multi: multi(), moved });
    const cnt = root.querySelector('.qz-count'); cnt.hidden = !(now() < Q.t0 && !Q.over && Q.m !== 'mem'); if (!cnt.hidden) html('.qz-count', `<small>${MODES[Q.m].i} ${MODES[Q.m].n}</small><b>${Math.min(3, Math.ceil((Q.t0 - now()) / 1000))}</b><p>${MODES[Q.m].d}</p>`);
    live(); if (fail) failBox(); if (showRes) result(); sheets();
  }
  function drawHelps() {
    const s = stuck() && !vs(); Q.wasStuck = stuck();
    html('.qz-helps', Q.over || mySlot() < 0 ? (mySlot() < 0 ? '<p class="sub light">구경하는 중이에요.</p>' : '') : HELPS().map(k => { const l = Math.max(0, leftOf(k)), c = costOf(k), H = M.HELP[k]; return `<button class="${s && k !== 'undo' ? 'glow' : ''}" data-r="help:${k}" ${l > 0 ? '' : 'disabled'}><b><em>${H[2]}</em> ${H[0]}</b><small>${!H[1] ? '무료' : c ? c.toLocaleString() + '원' : `표 ${M.d.tk[k]}장`}</small><i>${l}</i></button>`; }).join(''));
  }
  function live() { // 0.15초마다 바뀌는 것만: 시간, 막대, 얼음, 먹물
    if (!root || !root.isConnected || !Q) return; const t = now(), $ = s => root.querySelector(s), tm = $('#tpTime'); if (!tm) return;
    const left = Q.limit ? Math.max(0, Q.limit - Math.max(0, t - Q.t0)) : null, txt = Q.m === 'mem' && t < Q.t0 ? '👀 ' + Math.ceil((Q.t0 - t) / 1000) : left != null && !Q.over ? '⏱ ' + Math.ceil(left / 1000) : A.fmt(Q.over ? Q.ms : Math.max(0, t - Q.t0)); if (tm.textContent !== txt) tm.textContent = txt;
    tm.classList.toggle('hot', left != null && !Q.over && left < 10000); const sec = document.getElementById('tpSec'); if (sec) sec.textContent = Math.max(0, Math.ceil((7000 - (t - Q.overAt)) / 1000));
    const bar = $('.qz-time'); if (bar && left != null) { bar.style.setProperty('--p', (left / Q.limit).toFixed(3)); bar.classList.toggle('hot', left / Q.limit < .25); }
    const fz = Math.max(Q.freeze, Q.fx.ice || 0) - t, ice = $('.qz-ice'); ice.hidden = Q.over || fz <= 0 || t < Q.t0; if (!ice.hidden) html('.qz-ice', `<b>${(Q.fx.ice || 0) > t ? '🧊 얼었어요!' : '잠깐 쉬어요'}</b><span>${Math.ceil(fz / 1000)}</span>`);
    const ink = $('.qz-ink'); ink.hidden = Q.over || (Q.fx.ink || 0) <= t; if (!ink.hidden && !ink.firstChild) ink.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + [[28, 30, 18], [66, 24, 15], [50, 55, 21], [22, 72, 13], [78, 68, 17]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x + r}" cy="${y + r * .7}" r="${r / 4}"/>`).join('') + '</svg>';
    if (!Q.over && stuck() !== Q.wasStuck) { if (stuck() && !full() && mySlot() >= 0 && !vs() && Q.m !== 'time') A.toast('💡 막혔나요? 도움을 반값에 드려요'); drawHelps(); }
  }
  function failBox() {
    const b = k => { const l = leftOf(k), c = costOf(k), H = M.HELP[k]; return HELPS().includes(k) && l > 0 ? `<button class="btn ghost" data-r="help:${k}" ${c && M.money() < c ? 'disabled' : ''}>${H[2]} ${H[0]} <small>${!H[1] ? '무료' : c ? c.toLocaleString() + '원' : '표 1장'}</small></button>` : ''; };
    A.app.insertAdjacentHTML('beforeend', `<div class="modal qz-modal tp-fail" role="dialog" aria-label="받침이 가득 참"><div class="res"><h2>받침이 꽉 찼어요!</h2><p class="sub">${multi() && !vs() ? '누구든 하나를 고르면 모두 이어서 해요.' : '도움을 쓰면 이어서 할 수 있어요.'}<br>지금은 도움이 반값이에요.</p><div>${['undo', 'shuffle', 'magnet', 'slot'].map(b).join('')}</div><button class="btn" data-r="again">처음부터 다시</button></div></div>`);
  }

  // ---------- 결과 ----------
  function result() {
    const rs = Q.rows, me = mySlot(), solo = rs.length < 2, party = Q.o.party, mid = party && party.r < 4, coop = MODES[Q.m].coop && !party;
    const kind = me < 0 || !rs.some(r => r.me) ? null : solo || coop ? (Q.bad ? 'lose' : 'win') : Q.winner < 0 ? 'draw' : Q.winner === me ? 'win' : 'lose';
    if (kind && !Q.sfx) { Q.sfx = true; if (mid) sfx()?.bingoPop(); else A.playResultFX(kind, A.myChar()); }
    const order = party ? rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]) : rs;
    const list = solo ? '' : `<div class="qz-ranks">${order.map((r, i) => `<div class="rank" style="--pc:${A.colorOf(r.slot)}"><b>${coop ? '' : i && (party ? Q.tot[r.slot] === Q.tot[order[i - 1].slot] : tie(r, order[i - 1])) ? '·' : i + 1}</b>${face(r.slot)}<span>${esc(A.nameOf(r.slot))}${r.me ? ' (나)' : ''}</span><small>${party ? `${r.txt} · +${r.pt}<br><strong>합계 ${Q.tot[r.slot]}점</strong>` : r.txt}</small></div>`).join('')}</div>`;
    const word = Q.m === 'boss' ? (Q.bad ? `${Q.who[1]}이(가) 도망갔어요` : `${Q.who[1]}을(를) 물리쳤어요!`) : Q.o.stage >= 0 ? `${Q.o.stage + 1}단계 성공!` : Q.m === 'time' ? `${Q.right}묶음 모았어요!` : '다 치웠어요!';
    const head = mid ? `<h2>${MODES[Q.m].i} ${party.r + 1}라운드 끝</h2>` : solo || coop ? `<div class="qz-win">${Q.fresh ? `<div class="tp-got">${M.card(Q.o.stage % T.STOPS.length, 1)}<small>새 엽서를 받았어요!</small></div>` : `<span class="qz-face">${A.faceOf(null, Q.bad ? 2 : 5)}</span>`}<h2>${word}</h2>${Q.stars ? `<p class="qz-stars">${[1, 2, 3].map(i => `<i class="${i <= Q.stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</p>` : ''}</div>` : A.banner(kind || 'watch');
    const info = [Q.m === 'time' ? '' : A.fmt(Q.ms) + ' 걸림', Q.score.toLocaleString() + '점', Q.top > 1 ? `최고 ${Q.top}연속` : '', Q.golds ? `황금 ${Q.golds}번` : '', Q.m === 'mem' && solo ? `${Q.tries}번 뒤집음` : ''].filter(Boolean).join(' · '), nx = mid && roundOf({ r: party.r + 1, solo: party.solo });
    const h = `<div class="modal qz-modal qz-res"><div class="res">${head}${Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : ''}<p class="sub">${info}</p>${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}${list}
      ${mid ? `<p class="qz-next">다음은 ${MODES[nx[0]].i} <b>${nx[1] ? '사천성 먼저 치우기' : MODES[nx[0]].n}</b><br><span id="tpSec"></span>초 뒤에 시작해요</p>` : `<div class="qz-act"><button class="hint" data-r="share">결과 그림</button><button class="hint" data-r="sheet:rec">내 기록</button></div>${O().host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${O().host ? `<button class="btn" id="hostGo">${Q.o.stage >= 0 && !Q.bad ? '다음 단계' : Q.bad ? '다시 도전' : '한 판 더'}</button>` : ''}</div>`}</div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === h) return; if (Q.resEl) Q.resEl.remove();
    A.app.insertAdjacentHTML('beforeend', h); Q.resEl = A.app.lastElementChild; Q.resHtml = h;
  }
  async function share() { // 결과 그림
    const c = document.createElement('canvas'), W = c.width = 900, H = c.height = 1100, g = c.getContext('2d'), hue = Q.o.stage >= 0 ? M.stageName(Q.o.stage).hue : 270, q = Q; try { await document.fonts.load('60px Jua', '타일'); } catch {}
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `hsl(${hue} 65% 52%)`); gr.addColorStop(1, `hsl(${hue} 65% 26%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const text = (s, y, size, col = '#fff') => { g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(s, W / 2, y, W - 80); };
    text(q.o.party ? '🎉 타일 파티' : title(), 125, 68); text(`${S().nick || '나'}${M.d.title ? ' · ' + M.d.title : ''}`, 195, 40, 'rgba(255,255,255,.85)');
    const kinds = [...new Set(q.st.sets.map(x => x.k))].slice(0, 12), xml = k => { const e = document.querySelector(M.d.set === 'maj' ? ART.face('maj', k).match(/#tk\d+/)[0] : `#tp-${M.d.set}-${k}`); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 75" width="120" height="150">${e ? e.innerHTML : ''}</svg>`; };
    await Promise.all(kinds.map((k, i) => new Promise(ok => { const im = new Image(), x = W / 2 - 296 + i % 4 * 152, y = 250 + Math.floor(i / 4) * 182; im.onload = () => { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(x + 5, y + 9, 136, 168, 22); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, 136, 168, 22); g.fill(); g.drawImage(im, x + 8, y + 9, 120, 150); ok(); }; im.onerror = ok; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml(k)); })));
    if (q.stars) text('★'.repeat(q.stars) + '☆'.repeat(3 - q.stars), 890, 90, '#ffd43b'); text(`${q.rows.length > 1 && !MODES[q.m].coop ? (q.winner === mySlot() ? '🏆 1등! · ' : '') : ''}${q.score.toLocaleString()}점 · 최고 ${Math.max(1, q.top)}연속`, 970, 52); text('어서와 우리의 게임 이야', 1050, 34, 'rgba(255,255,255,.75)');
    c.toBlob(async b => {
      const file = new File([b], 'tile-trip.png', { type: 'image/png' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); A.toast('결과 그림을 저장했어요');
    });
  }

  // ---------- 대기실 ----------
  const mini = i => { const g = T.SHAPES[i][1].split('|'); return `<svg viewBox="0 0 7 8.200">${g.map((r, y) => [...r].map((ch, x) => ch === 'X' ? `<rect x="${x + (7 - r.length) / 2 + .06}" y="${y + (8.2 - g.length) / 2 + .06}" width=".88" height=".88" rx=".2"/>` : '').join('')).join('')}</svg>`; };
  function optionCard(host) {
    const q = opt(), m = MODES[q.m], dot = M.dots(), h = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = h && h.presence.c && h.presence.c.q, gm = c && MODES[c.m];
    const menu = [['map', '🗺️', '여행 지도'], ['daily', '📅', '오늘의 판'], ['rec', '🏅', '내 기록'], ['wheel', '🎡', '돌림판'], ['deco', '🎨', '꾸미기'], ['set', '⚙️', '설정']];
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-r="sheet:mode"><b>${m.i}</b><span><strong>${m.n}</strong><small>${m.d}</small></span><em>바꾸기</em></button>${m.shape ? `<button class="qz-topic" data-r="sheet:shape"><span>쌓은 모양</span><b>${q.sh < 0 ? '🎲 판마다 다르게' : T.SHAPES[q.sh][0]}</b><em>바꾸기</em></button>` : ''}<div class="qz-seg">${[1, 2, 3, 4].map(v => `<button class="${v === q.lv ? 'on' : ''}" data-r="lv:${v}">${T.LEVELS[v].name}</button>`).join('')}</div>` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n} · ${T.LEVELS[int(c.lv, 1, 4)].name}${gm.coop || !(h.presence.c.stake > 0) ? '' : ' · 판돈 ' + M.won(int(h.presence.c.stake, 1000, 10000))}` : '방장이 시작하면 바로 열려요.'}</p>`}
      <div class="qz-menu">${menu.map(([k, i, n]) => `<button data-r="sheet:${k}"><b>${i}</b>${n}${dot[k] ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  const SHEETS = {
    mode: () => M.sheet('무엇을 할까요?', `<div class="qz-modes">${Object.keys(MODES).map(k => `<button class="${opt().m === k ? 'on' : ''}" data-r="mode:${k}"><b>${MODES[k].i}</b><span>${MODES[k].n}</span><small>${MODES[k].d}</small></button>`).join('')}</div>`),
    shape: () => M.sheet('쌓은 모양 고르기', `<div class="tp-shapes"><button class="all${opt().sh < 0 ? ' on' : ''}" data-r="shape:-1">🎲 판마다 다르게</button>${T.SHAPES.map((s, i) => `<button class="${opt().sh === i ? 'on' : ''}" data-r="shape:${i}">${mini(i)}<small>${s[0]}</small></button>`).join('')}</div><p class="sub">'작은'이 붙은 모양과 네모, 사다리는 타일이 더 크게 보여요.</p>`, 'shape'),
    how: () => { const k = Q ? Q.m : opt().m, m = Q && Q.o.v === 'link' ? MODES.link : MODES[k], has = Q ? Object.keys(T.OBS).filter(x => x === 'frog' ? Q.core.frog : Object.keys(Q.core[x] || {}).length) : []; return M.sheet(`${MODES[k].i} ${MODES[k].n}`, `<ol class="tp-how">${m.how.map(x => `<li>${x}</li>`).join('')}</ol>${has.length ? `<h3>이번 판의 특별한 타일</h3>${has.map(x => `<p class="tp-obs${Q.news && Q.news.includes(x) ? ' new' : ''}"><b>${T.OBS[x][0]}</b><span><strong>${T.OBS[x][1]}</strong>${T.OBS[x][2]}</span></p>`).join('')}` : ''}<p class="tp-obs"><b>🌟</b><span><strong>황금 타일</strong>노란 테두리 타일을 모으면 점수가 두 배예요.</span></p><button class="btn" data-r="sheet:">알겠어요</button>`); }
  };
  let shut = '';
  function sheets() {
    const k = S().tsheet; if (!k) { shut = ''; return; }
    const h = SHEETS[k] ? SHEETS[k]() : M.sheets[k] ? M.sheets[k](O() && O().host && O().slot >= 0 && S().screen === 'lobby') : ''; if (!h) { S().tsheet = ''; return; }
    A.app.insertAdjacentHTML('beforeend', h); if (shut === k) A.app.lastElementChild.classList.add('still'); shut = k;
  }

  // ---------- 누르기 ----------
  function act(k, a, b) {
    const s = S();
    if (k === 'sheet') { s.tsheet = a || ''; if (a) M.open(a); sfx()?.btn(); }
    else if (k === 'mode') { setOpt({ m: a }); s.tsheet = ''; sfx()?.btn(); }
    else if (k === 'shape') { setOpt({ sh: +a }); s.tsheet = ''; sfx()?.btn(); }
    else if (k === 'lv') { setOpt({ lv: +a }); sfx()?.btn(); }
    else if (k === 'stage') { if (+a > M.nextStage()) return; s.tsheet = ''; sfx()?.btn(); hostStart({ stage: +a }); return; }
    else if (k === 'daily') { s.tsheet = ''; hostStart({ daily: 1 }); return; }
    else if (M.act(k, a, b)) { if (k !== 'spin') sfx()?.tick(); }
    else if (!Q) return;
    else if (k === 'help') { help(a); return; }
    else if (k === 'item') { useItem(+a); return; }
    else if (k === 'again') { restart(); return; }
    else if (k === 'share') { sfx()?.btn(); share(); return; }
    A.render();
  }
  window.TripUI = {
    init(api) {
      A = api; esc = A.esc; M.init(api);
      A.app.addEventListener('click', e => { const t = e.target.closest('[data-r],[data-p]'); if (!t || t.disabled) return; if (t.dataset.p != null) { if (e.detail === 0 && t.classList.contains('tp-t')) tap(+t.dataset.p); return; } const [k, a, b] = t.dataset.r.split(':'); act(k, a, b); });
      A.app.addEventListener('pointerdown', e => { if (e.button > 0 || !Q || S().screen !== 'trip') return; const t = e.target.closest('.tp-t'); if (t) { e.preventDefault(); if (!Q.changing) tap(+t.dataset.p); } });
    },
    get active() { return !!Q && !Q.over; }, MODES, hostStart, follow, drop, merge, render, optionCard, sheets, presence, clean, staked: (m = opt().m) => !MODES[m].coop,
    learn: () => { if (O() && O().kind === 'trip') M.learn(O().peers); }, meta: M.presence, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv }; },
    closeSheet() { if (!S().tsheet) return false; S().tsheet = ''; return true; }, _q: () => Q
  };
  const ICON = '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="3" y="7" width="14" height="18" rx="3.500" fill="#d9480f" transform="rotate(-12 10 16)"/><rect x="2" y="5" width="14" height="18" rx="3.500" fill="#fff" stroke="#f3d9c5" transform="rotate(-12 9 14)"/><path d="M9 18C5 15 5 11 7.500 10.500 8.500 10.500 9 12 9 12S9.500 10.500 11 10.500C13.500 11 13 15 9 18Z" fill="#e03131" transform="rotate(-12 9 14)"/><rect x="14" y="9" width="14" height="18" rx="3.500" fill="#2b8a3e" transform="rotate(10 21 18)"/><rect x="14" y="7" width="14" height="18" rx="3.500" fill="#fff" stroke="#cfe6d4" transform="rotate(10 21 16)"/><path d="M21 11l1.500 3.500 3.700.3-2.800 2.400.9 3.700-3.300-2-3.300 2 .9-3.700-2.800-2.400 3.700-.3Z" fill="#fab005" transform="rotate(10 21 16)"/></svg>';
  window.MG.games = Object.assign({ trip: { name: '타일 여행', max: 4, min: 1, icon: ICON, desc: '세 장 모으기, 사천성, 마작까지 10가지' } }, window.MG.games);
})();
