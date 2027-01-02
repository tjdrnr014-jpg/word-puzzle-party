// 비시바시게임: 놀이 방법 여덟 가지의 진행, 온라인 맞추기, 화면. 짧은 게임은 bishi.js, 그림은 bishi-art.js, 기록과 모으기는 bishi-meta.js
// 짧은 게임의 문제는 씨앗으로 정해져 모두 같다. 각자 자기 화면에서 하고 판마다의 점수만 접속 정보(presence)의 bq 에 실어 보낸다.
// 다음 판으로 넘기는 것은 진행자(방장, 방장이 없으면 자리가 가장 앞선 사람) 한 명이고, 나머지는 진행자의 판 번호를 따라간다.
(function () {
  const B = window.BISHI, M = window.BishiMeta, ART = window.BishiArt, BY = B.BY;
  let A, Q = null, esc, root;
  const MODES = {
    cup: { n: '비시바시 대회', i: '🏆', d: '짧은 게임을 이어서! 점수를 모아 1등 가리기', how: ['짧은 게임이 차례로 나와요. 버튼 세 개만 쓰면 돼요.', '판마다 1등 5점, 2등 3점, 3등 2점, 4등 1점을 받아요.', '마지막 판은 점수가 두 배! 끝까지 몰라요.'] },
    pick: { n: '꼴찌가 고르기', i: '😈', d: '지고 있는 사람이 다음 게임을 골라요', how: ['판이 끝날 때마다 꼴찌가 다음 게임을 골라요.', '버튼 세 개 가운데 하나를 누르면 그 게임이 나와요.', '점수는 대회와 같고, 마지막 판은 두 배예요.'] },
    turbo: { n: '번개 비시바시', i: '⚡', d: '모든 게임이 1.35배 빨라져요!', how: ['대회와 같지만 모든 게임이 빨라져요.', '정신 바짝 차리세요!'] },
    team: { n: '편먹기', i: '🤝', d: '2 대 2! 우리 편 점수를 더해요', how: ['두 명씩 편을 먹어요. 빈자리는 컴퓨터가 채워요.', '판마다 받은 점수를 우리 편끼리 더해요.', '점수가 높은 편이 이겨요.'] },
    heart: { n: '하트 지키기', i: '❤️', d: '목표를 못 넘으면 하트가 하나씩! 점점 빨라져요', how: ['판마다 목표가 있어요. 못 넘으면 하트가 하나 줄어요.', '하트 세 개가 다 없어지면 끝이에요.', '갈수록 빨라지고 목표도 높아져요. 오래 버틴 사람이 이겨요.'] },
    one: { n: '골라 하기', i: '🎮', d: '좋아하는 게임 하나만! 최고 기록 세우기', how: ['33가지 가운데 하나를 골라서 해요.', '친구와 하면 점수가 높은 사람이 이겨요.'] },
    tower: { n: '비시바시 탑', i: '🗼', co: 1, d: '', how: ['한 층마다 게임 세 개를 해요.', '세 게임의 평균 점수가 목표를 넘으면 한 층 올라가요.', '친구가 있으면 모두의 평균으로 함께 올라가요.'] },
    daily: { n: '오늘의 도전', i: '📅', co: 1, d: '', how: ['날마다 바뀌는 게임 다섯 개를 해요.', '평균이 50점을 넘으면 트로피를 받아요.'] }
  };
  const PICKABLE = ['cup', 'pick', 'turbo', 'team', 'heart', 'one'], ROUNDS = [5, 10, 15], PTS = [5, 3, 2, 1], HEARTS = 3;
  const T_COUNT = 3300, T_INTRO = 2900, T_RES = 3600, T_PICK = 7500;
  const PEN = ['엉덩이로 자기 이름 쓰기', '1등에게 어깨 주물러 주기 30초', '토끼 흉내 내며 한 바퀴 돌기', '모두에게 칭찬 한마디씩 하기', '노래 한 소절 부르기', '10초 동안 웃긴 표정 짓기', '다음 판까지 존댓말만 쓰기', '한 발로 서서 구구단 7단 외우기', '물 떠다 주기', '내가 제일 못하는 것 말하기', '로봇처럼 말하기 1분', '간식 하나 나눠 주기', '좋아하는 동물 소리 세 번 내기', '1등이 시키는 춤 10초 추기', '눈 감고 코끼리 코 다섯 바퀴', '방에 있는 사람 이름으로 삼행시 짓기', '사투리로 자기소개하기', '1등을 왕이라고 부르기 5분', '스쿼트 다섯 번 하기', '가장 웃겼던 일 이야기하기'];

  const O = () => A.O(), S = () => A.S(), sfx = () => A.sfx(), now = () => Date.now(), int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const opt = () => { const o = A.store.get('bishiOpt', {}) || {}; return { m: PICKABLE.includes(o.m) ? o.m : 'cup', lv: int(o.lv || 1, 1, 4), n: ROUNDS.includes(o.n) ? o.n : 5, cpu: int(o.cpu == null ? 2 : o.cpu, 0, 3), one: BY[o.one] ? o.one : 'balloon' }; };
  const setOpt = o => { A.store.set('bishiOpt', Object.assign(opt(), o)); if (O() && O().host) A.pushPresence(); };
  const humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4), multi = () => humans().length > 1, isCpu = s => s >= 90, mySlot = () => POT.seatIn(Q); // 구경하면 -1
  const nm = s => { if (!Q) return A.nameOf(s); if (isCpu(s) || !Q.nm[s] || humans().includes(s)) Q.nm[s] = A.nameOf(s); return Q.nm[s]; }; // 나간 사람의 이름도 끝까지 기억한다
  const co = () => !!MODES[Q.o.m].co, cupLike = m => ['cup', 'pick', 'turbo', 'team'].includes(m);

  // ---------- 판 시작 ----------
  function hostStart(special) {
    const o = O(), q = opt(); if (!o || !o.host || o.slot < 0) return; let s = special;
    if (!s && Q && Q.ph === 'over' && o.kind === 'bishi') s = Q.o.m === 'tower' ? { m: 'tower', fl: M.d.tower[Q.o.fl] ? Q.o.fl + 1 : Q.o.fl } : Q.o.m === 'daily' ? { m: 'daily' } : Q.o.m === 'one' ? { m: 'one', one: Q.o.one } : null;
    launch(Object.assign({ m: q.m, lv: q.lv, n: q.n, one: q.one, fl: -1 }, s));
  }
  function launch(o) {
    const st = !MODES[o.m].co, pl = POT.seats(st); if (!pl) return; let { m, lv, n, one, fl } = o, seed = Math.floor(Math.random() * 1e9);
    if (m === 'tower') { const f = B.floor(fl); lv = f.lv; seed = f.seed; n = 3; } else if (m === 'daily') { const d = M.daily(); lv = d.lv; seed = d.seed; n = 5; } else if (m === 'heart') n = 60; else if (m === 'one') n = 1;
    if (!MODES[m].co) { const want = m === 'team' ? 4 : pl.length > 1 ? 0 : 1 + Math.max(m === 'pick' ? 1 : 0, opt().cpu); for (let i = 0; pl.length < want; i++) pl.push(90 + i); }
    start({ gid: Math.random().toString(36).slice(2, 10), kind: 'bishi', pl, seed, opt: { m, lv, n, one, fl, pen: M.d.pen, stake: A.stakeOf('bishi'), pot: POT.spec(st, pl), ver: B.VER } });
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !Object.keys(MODES).includes(o.m) || !Array.isArray(raw.pl)) return null;
    const pl = [...new Set(raw.pl.slice(0, 4).map(x => int(x, 0, 99)))];
    return { gid: String(raw.gid).slice(0, 16), kind: 'bishi', pl, seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, 4), n: int(o.n, 1, 60), one: Object.keys(BY).includes(o.one) ? o.one : 'balloon', fl: Number.isInteger(o.fl) && o.fl >= 0 ? Math.min(o.fl, 9999) : -1, pen: o.pen ? 1 : 0, stake: int(o.stake, 0, 10000), pot: POT.clean(o.pot, pl), ver: int(o.ver) } };
  }
  function follow(raw) {
    const s = clean(raw); if (!s || Q && Q.gid === s.gid || !s.opt.pot && !s.pl.includes(O().slot)) return false;
    if (s.opt.ver !== B.VER) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn'); start(s); return true;
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return; drop(); A.clearGames(); const o = spec.opt, m = o.m, me = POT.seatIn({ o, pl: spec.pl });
    Q = O().bishi = { spec, gid: spec.gid, o, pl: spec.pl, seed: spec.seed, N: o.n, r: 0, ph: 'count', at: now(), vals: {}, live: {}, pk: {}, nm: {}, seq: m === 'one' ? [o.one] : m === 'tower' ? B.floor(o.fl).g : m === 'daily' ? B.order(spec.seed, 5) : m === 'pick' ? B.order(spec.seed, 1) : B.order(spec.seed, o.n), presses: 0, over: false, shown: false, pops: [], bits: [], log: [] };
    Q.pl.forEach(s => { Q.vals[s] = []; }); Q.pl.forEach(nm); Q.avs = [me, ...Q.pl.filter(s => s !== me)].filter(s => s >= 0); while (Q.avs.length < 4) Q.avs.push(90 + Q.avs.length); ART.warm(Q.avs.map(A.avOf)); Q.av = Q.avs.map(A.avOf);
    S().screen = 'bishi'; S().bsheet = ''; if (!M.d.seen[m]) { M.d.seen[m] = 1; M.save(); if (!multi()) S().bsheet = 'how'; }
    Q.iv = setInterval(tick, 50); Q.last = performance.now(); const q = Q, loop = t => { if (Q !== q) return; frame(t); q.raf = requestAnimationFrame(loop); }; q.raf = requestAnimationFrame(loop); M.bgm(true); merge(); A.pushPresence(); A.render(); CPU.tell(A.toast, Q.gid, Q.pl, A.nameOf);
  }
  function drop() { if (Q) { clearInterval(Q.iv); clearTimeout(Q.pt); cancelAnimationFrame(Q.raf); M.bgm(false); } Q = null; if (O()) O().bishi = null; }

  // ---------- 판마다 달라지는 것 ----------
  const lvOf = r => Q.o.m === 'heart' ? Math.min(4, Q.o.lv + Math.floor(r / 6)) : Q.o.lv, spOf = r => Q.o.m === 'turbo' ? 1.35 : Q.o.m === 'heart' ? 1 + Math.min(.45, r * .025) : 1;
  const fac = (id, r) => { const s = spOf(r); return BY[id].c === 'mash' ? s : 1 + (s - 1) * .4; }; // 빨라진 만큼 점수 기준을 낮춘다
  const X = (r, v) => B.ratio(Q.seq[r], lvOf(r), v * fac(Q.seq[r], r));
  const target = r => { const id = Q.seq[r], [a, b] = B.range(id, lvOf(r)), need = Math.min(.55, .18 + r * .02); return Math.max(1, Math.ceil((need < .2 ? need / .2 * a : a + (need - .2) / .8 * (b - a)) / fac(id, r))); };
  const val = (s, r) => { if (isCpu(s)) return Q.o.m === 'heart' && !alive(s, r) ? 0 : Math.round(B.cpu(Q.seed, s, r, Q.seq[r], lvOf(r), CPU.four(Q.gid, s)) / fac(Q.seq[r], r)); return Q.vals[s][r]; };
  const hearts = (s, upto) => { let h = HEARTS; for (let i = 0; i < upto && h; i++) if ((val(s, i) || 0) < target(i)) h--; return h; }, alive = (s, r) => hearts(s, r) > 0;
  const lasted = (s, upto) => { let h = HEARTS, n = 0; for (let i = 0; i < upto && h; i++) { if ((val(s, i) || 0) < target(i)) h--; n++; } return n; };
  // r번째 판의 순위: 점수가 같으면 같은 등수
  function ranks(r) { const l = Q.pl.map(s => ({ slot: s, me: s === mySlot(), v: val(s, r) || 0 })).sort((a, b) => b.v - a.v || a.slot - b.slot), dbl = cupLike(Q.o.m) && r === Q.N - 1 ? 2 : 1; l.forEach(x => { x.rank = l.findIndex(y => y.v === x.v); x.pt = x.v > 0 ? PTS[x.rank] * dbl : 0; }); return l; }
  const totals = upto => { const t = {}, w = {}; Q.pl.forEach(s => { t[s] = w[s] = 0; }); for (let r = 0; r < upto; r++) ranks(r).forEach(x => { t[x.slot] += x.pt; if (!x.rank && x.v > 0) w[x.slot]++; }); return { t, w }; };
  const teamOf = s => Q.pl.indexOf(s) % 2, avg = () => { let n = 0, c = 0; Q.pl.forEach(s => { for (let r = 0; r < Q.N; r++) { n += X(r, Q.vals[s][r] || 0); c++; } }); return n / Math.max(1, c); };
  const inGame = () => A.players().filter(p => Q.pl.includes(p.presence.s) && (p.sameTab || p.presence.gid === Q.gid)), here = () => inGame().map(p => p.presence.s);
  const boss = () => { const l = inGame(), h = l.find(p => p.presence.h) || l[0]; return !h || !!h.sameTab; };
  const picker = () => { const { t, w } = totals(Q.r + 1); return Q.pl.slice().sort((a, b) => t[a] - t[b] || w[a] - w[b] || a - b)[0]; };

  // ---------- 온라인으로 보내고 합치기 ----------
  const push = () => { if (Q.pt) return; const q = Q; Q.pt = setTimeout(() => { q.pt = 0; if (Q === q) A.pushPresence(); }, 260); };
  function presence() { const p = { r: Q.r, h: Q.ph, v: (Q.vals[mySlot()] || []).map(x => x || 0).join('.') }; if (Q.ph === 'play' && Q.P) p.l = Q.P.v; if (Q.o.m === 'pick') { p.q = Q.seq.join('.'); if (Q.myPick) p.k = Q.myPick; } return p; }
  function merge() {
    if (!Q || !O()) return; const me = mySlot();
    for (const p of O().peers) {
      const z = p.presence.bq, s = p.presence.s; if (p.sameTab || p.presence.gid !== Q.gid || !z || typeof z !== 'object' || !Q.pl.includes(s) || s === me) continue;
      if (typeof z.v === 'string' && z.v.length < 600) z.v.split('.').slice(0, Q.N).forEach((x, i) => { if (x !== '') Q.vals[s][i] = int(x, 0, 99999); });
      const zr = int(z.r, 0, Q.N - 1); Q.live[s] = zr === Q.r && z.h === 'play' ? int(z.l, 0, 99999) : null;
      if (typeof z.k === 'string') { const g = /^(\d{1,2})\.([012])$/.exec(z.k); if (g) Q.pk[s + ':' + g[1]] = +g[2]; }
      if (Q.ph === 'over') continue;
      if (Q.o.m === 'pick' && typeof z.q === 'string' && zr >= Q.r) { const l = z.q.split('.').slice(0, Q.N); if (l.length > Q.seq.length && l.every(x => Object.keys(BY).includes(x))) Q.seq = l; }
      if (zr > Q.r && Q.seq[zr]) { settle(); while (Q.vals[me] && Q.vals[me].length < zr) Q.vals[me].push(0); round(zr); }
      else if (z.h === 'over' && zr === Q.r && ['res', 'wait', 'pick'].includes(Q.ph)) finish();
    }
    Q.dirty = true;
  }

  // ---------- 진행: count → (intro → play → wait → res → pick) × 판 수 → over ----------
  const go = ph => { Q.ph = ph; Q.at = now(); Q.beep = 0; A.pushPresence(); A.render(); };
  function round(r) {
    Q.r = r; Q.live = {}; Q.pops = []; Q.bits = []; const id = Q.seq[r]; Q.sit = Q.o.m === 'heart' && !alive(mySlot(), r) || mySlot() < 0;
    Q.P = B.play(id, Q.seed ^ Math.imul(r + 1, 48271), lvOf(r), { snd: (k, a) => M.snd(k, a), pop: (s, x, y, k) => { Q.pops.push({ s: String(s), x, y, k, t: 0 }); if (Q.pops.length > 6) Q.pops.shift(); }, shake: quake, burst: (x, y, c, n = 10) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 80 + Math.random() * 190; Q.bits.push({ x, y, c, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, t: 0, r: 3 + Math.random() * 5 }); } } });
    M.snd('swish'); M.bgm(true, spOf(r) * (r === Q.N - 1 && r ? 1.15 : 1)); go('intro');
  }
  function settle() { // 내 점수를 적는다
    if (Q.ph !== 'play' && Q.ph !== 'intro') return; const me = mySlot(); if (!Q.vals[me] || Q.vals[me][Q.r] != null) return; while (Q.vals[me].length < Q.r) Q.vals[me].push(0);
    const played = Q.ph === 'play' && !Q.sit, v = played ? Q.P.v : 0, id = Q.seq[Q.r]; Q.vals[me][Q.r] = v; release();
    if (played) { const g = B.grade(X(Q.r, v)), n = Q.presses; Q.presses = 0; Q.rec = M.played(id, lvOf(Q.r), v, g); if (n) M.count('press', n); }
  }
  const mates = () => here().filter(s => s !== mySlot() && !(Q.o.m === 'heart' && !alive(s, Q.r)));
  function tick() {
    if (!Q || !O() || O().bishi !== Q) return; const n = now(), alone = inGame().length < 2;
    if (alone && Q.ph !== 'over' && (S().bsheet || S().exitModal)) { Q.at += n - (Q.tk || n); Q.tk = n; Q.paused = true; return; } Q.tk = n; Q.paused = false; // 혼자일 때 창을 보는 동안에는 멈춘다
    const t = n - Q.at;
    if (Q.ph === 'count') { const c = Math.ceil((T_COUNT - t) / 1000); if (c !== Q.beep) { Q.beep = c; if (c <= 3 && c > 0) sfx()?.tick(); A.render(); } if (t >= T_COUNT) round(0); }
    else if (Q.ph === 'intro') { if (t >= T_INTRO) { if (Q.sit) { settle(); Q.endBy = n + BY[Q.seq[Q.r]].sec * 1000 / spOf(Q.r) + 2600; go('wait'); } else { M.snd('alarm'); Q.endBy = n + BY[Q.seq[Q.r]].sec * 1000 / spOf(Q.r) + 2600; go('play'); } } }
    else if (Q.ph === 'play') { const l = Math.ceil(Q.P.left / spOf(Q.r)); if (l <= 3 && l > 0 && l !== Q.beep) { Q.beep = l; sfx()?.tick(); } if (n > Q.endBy - 1600 || Q.P.over) { settle(); M.snd('cheer'); go('wait'); } else if (Q.P.v !== Q.sentV) { Q.sentV = Q.P.v; if (!alone) push(); Q.dirty = true; } }
    else if (Q.ph === 'wait') { if (t > (Q.sit ? 0 : 700) && (mates().every(s => Q.vals[s][Q.r] != null) || n > Q.endBy)) { if (Q.sit && !mates().length && t < 1500) return; showRes(); } }
    else if (Q.ph === 'res') { if (t > T_RES && boss()) advance(); }
    else if (Q.ph === 'pick') { const w = Q.who, k = isCpu(w) ? (t > 1900 ? int(B.rng(Q.seed ^ Q.r)() * 3, 0, 2) : null) : w === mySlot() ? (Q.myPick ? +Q.myPick.split('.')[1] : null) : Q.pk[w + ':' + Q.r]; if (k != null && Q.kk == null) { Q.kk = k; Q.kat = n; M.snd('coin'); A.render(); } if (boss() && (Q.kk != null && n - Q.kat > 900 || t > T_PICK || !isCpu(w) && !here().includes(w))) { const c = Q.ch[Q.kk || 0]; Q.seq = Q.seq.slice(0, Q.r + 1).concat(c); round(Q.r + 1); } else live(); }
    if (Q && !alone && ['wait', 'res', 'pick'].includes(Q.ph) && n - (Q.mg || 0) > 400 && !boss()) { Q.mg = n; merge(); } // 진행자가 먼저 넘어갔으면 따라간다
    if (Q && Q.dirty && n - (Q.hudAt || 0) > 150) hud();
  }
  function showRes() { const l = ranks(Q.r), me = l.find(x => x.me); if (me && !Q.sit) { Q.log[Q.r] = me.rank; if (l.length > 1 && !me.rank && me.v > 0) M.count('first'); const good = l.length > 1 && !co() ? !me.rank : X(Q.r, me.v) >= .5; M.snd(good ? 'cheer' : 'lift'); } go('res'); }
  function ended() { if (Q.o.m !== 'heart') return Q.r >= Q.N - 1; const n = Q.pl.filter(s => alive(s, Q.r + 1)).length; return Q.r >= Q.N - 1 || n <= (Q.pl.length > 1 ? 1 : 0); }
  function advance() { if (ended()) { finish(); return; } if (Q.o.m === 'pick') { Q.who = picker(); Q.ch = B.choices(Q.seed, Q.r, Q.seq); Q.kk = null; Q.myPick = ''; go('pick'); return; } round(Q.r + 1); }
  // 따라가는 사람도 결과를 본 뒤에는 고르는 화면을 스스로 연다
  function maybePick() { if (Q.ph === 'res' && !boss() && Q.o.m === 'pick' && now() - Q.at > T_RES && !ended()) { Q.who = picker(); Q.ch = B.choices(Q.seed, Q.r, Q.seq); Q.kk = null; Q.myPick = ''; go('pick'); } }

  function finish() {
    if (!Q || Q.ph === 'over') return; settle(); const me = mySlot(), m = Q.o.m, R = Q.r + 1, solo = Q.pl.length < 2, hum = Q.pl.filter(s => !isCpu(s)), { t, w } = totals(R); let rs;
    if (m === 'heart') rs = Q.pl.map(s => { const n = lasted(s, R), h = hearts(s, R); return { slot: s, k: n * 10 + h, txt: `${n}판${h ? ' ' + '❤️'.repeat(h) : ''}` }; });
    else if (m === 'one') rs = Q.pl.map(s => ({ slot: s, k: val(s, 0) || 0, txt: B.text(Q.seq[0], val(s, 0) || 0) }));
    else if (co()) rs = Q.pl.map(s => { let n = 0; for (let r = 0; r < Q.N; r++) n += X(r, Q.vals[s][r] || 0); n = Math.round(n / Q.N * 100); return { slot: s, k: n, txt: `평균 ${n}점` }; });
    else rs = Q.pl.map(s => ({ slot: s, k: t[s] * 100 + w[s], txt: `${t[s]}점 <small>· 1등 ${w[s]}번</small>`, t: t[s] }));
    if (m === 'team') { const ts = [0, 1].map(i => rs.filter(x => teamOf(x.slot) === i).reduce((n, x) => n + x.t, 0)); Q.ts = ts; rs.forEach(x => { x.tm = teamOf(x.slot); x.k += ts[x.tm] * 1e5; }); }
    rs.sort((a, b) => b.k - a.k || a.slot - b.slot).forEach(x => { x.me = x.slot === me; }); Q.rows = rs; Q.delta = 0; Q.bonus = [];
    const mine = rs.find(x => x.me); Q.x = solo && !co() && m !== 'heart' ? avg() : 0;
    if (m === 'team') Q.win = Q.ts[0] === Q.ts[1] ? null : Q.pl.filter(s => teamOf(s) === (Q.ts[0] > Q.ts[1] ? 0 : 1)); else if (co()) { Q.x = avg(); const need = m === 'tower' ? B.floor(Q.o.fl).need : .5; Q.need = need; Q.stars = Q.x < need ? 0 : Q.x < need + .2 ? 1 : Q.x < need + .4 ? 2 : 3; } else Q.win = solo ? [me] : rs[0].k === rs[1].k || rs[0].k <= 0 ? null : [rs[0].slot];
    const won = Q.win && Q.win.includes(me);
    if (mine) {
      if (co()) {
        if (Q.stars) { if (m === 'tower') { const f = Q.o.fl, old = M.d.tower[f] || 0; Q.delta += 5000 * Q.o.lv; if (!old) M.count('floor'); if (Q.stars > old) { M.d.tower[f] = Q.stars; Q.delta += (Q.stars - old) * 10000; Q.bonus.push(`새 별 ${Q.stars - old}개 +${M.won((Q.stars - old) * 10000)}`); } } else { const f = M.d.att.last !== M.today(), r = M.attend(); if (f) { Q.delta += r; Q.bonus.push(`🏆 ${M.d.att.run}일째 트로피 +${M.won(r)}`); M.count('daily'); } } }
      } else {
        let base = 0; if (m === 'heart') base = lasted(me, R) * 1500 * Q.o.lv; else for (let r = 0; r < R; r++) base += X(r, Q.vals[me][r] || 0) * 3000 * lvOf(r); base = Math.min(150000, base);
        if (hum.length > 1) { const s = Q.o.stake; if (Q.win) { if (m === 'team') { const hw = hum.filter(x => Q.win.includes(x)).length, hl = hum.length - hw; if (hw && hl) Q.delta = won ? Math.floor(s * hl / hw / 100) * 100 : -s; else Q.delta = won ? base : 0; } else Q.delta = won ? s * (hum.length - 1) : isCpu(Q.win[0]) ? 0 : -s; } } else Q.delta = solo ? base : base / 2 + (won ? 10000 * Q.o.lv * (m === 'one' ? .3 : 1) : 0);
        if (cupLike(m)) M.count('cup'); if (won && !solo && cupLike(m)) { M.count('wins'); if (m === 'team') M.count('team'); if (w[me] === R && R >= 5) M.count('sweep'); }
      }
      if (m === 'heart') { const n = lasted(me, R); M.count('heart', n, true); if (M.top('heart', n)) Q.bonus.push('🎉 가장 오래 버틴 기록!'); } if (m === 'one' && Q.rec) Q.bonus.push('🎉 내 최고 기록!');
      if (Q.o.pot) { Q.delta = POT.gain(Q.o.pot, Q.pl, Q.win || [], Q.o.stake, me); POT.pay(Q.o.pot, Q.delta, Q.bonus); } else { Q.delta = Math.round(Q.delta / 100) * 100; if (Q.delta) M.pay(Q.delta); } M.save();
    }
    if (Q.o.pen && hum.length > 1 && !co() && m !== 'one') { const l = rs.filter(x => here().includes(x.slot)), low = l.length ? l[l.length - 1].k : 0; if (l.length > 1 && l[0].k !== low) { Q.pen = { who: l.filter(x => x.k === low).map(x => x.slot), t: PEN[Math.abs(Q.seed) % PEN.length] }; if (Q.pen.who.includes(me)) M.count('pen'); } }
    Q.over = true; M.bgm(false); go('over'); const q = Q; setTimeout(() => { if (Q === q) { q.shown = true; A.render(); } }, 350);
  }

  // ---------- 버튼 ----------
  const held = new Map(); // 손가락 → 버튼
  function press(b, from) {
    const dome = root && root.querySelector(`.bs-b[data-b="${b}"]`); if (!Q || !dome || S().bsheet || S().exitModal) return; held.set(from, b); dome.classList.add('on');
    if (Q.ph === 'play' && Q.P && !Q.P.over) { Q.presses++; A.buzz(8); M.tap(); Q.P.press(b); }
    else if (Q.ph === 'pick' && Q.who === mySlot() && !Q.myPick && now() - Q.at > 350) { Q.myPick = Q.r + '.' + b; A.pushPresence(); }
    else if (Q.ph === 'res' && inGame().length < 2 && now() - Q.at > 900) { Q.at = now() - T_RES; M.tap(); } else M.tap();
  }
  function lift(from) { if (!held.has(from)) return; const b = held.get(from); held.delete(from); if ([...held.values()].includes(b)) return; root && root.querySelector(`.bs-b[data-b="${b}"]`)?.classList.remove('on'); if (Q && Q.P && Q.ph === 'play') Q.P.rel(b); }
  function release() { held.forEach((b, k) => lift(k)); held.clear(); }

  // ---------- 그리기 ----------
  function frame(t) {
    if (!Q || !root || !root.isConnected || S().screen !== 'bishi') return; const dt = Math.min(.1, (t - Q.last) / 1000); Q.last = t; if (Q.paused || !Q.P || Q.ph === 'over' || Q.ph === 'pick') return;
    if (Q.ph === 'play') Q.P.step(dt * spOf(Q.r)); else if (Q.ph === 'res') return;
    const c = Q.cv, box = c.parentNode, w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const dp = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dp) || c.height !== Math.round(h * dp)) { c.width = Math.round(w * dp); c.height = Math.round(h * dp); }
    const g = Q.g, k = Math.min(w / 360, h / 400) * dp, d = Q.d; g.setTransform(k, 0, 0, k, (c.width - 360 * k) / 2, (c.height - 400 * k) / 2); g.globalAlpha = 1; d.now = t / 1000; Q.P.S.draw(d);
    Q.bits = Q.bits.filter(b => (b.t += dt) < .8); Q.bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 520 * dt; g.globalAlpha = 1 - b.t / .8; d.c(b.x, b.y, b.r, b.c, B.INK, 1.5); }); g.globalAlpha = 1;
    Q.pops = Q.pops.filter(p => (p.t += dt) < .8); Q.pops.forEach(p => { const u = p.t / .8, z = u < .15 ? .5 + u * 4 : 1.1 - Math.min(.1, (u - .15)); g.globalAlpha = u > .65 ? (1 - u) / .35 : 1; const s = p.k === 'big' ? 38 : p.k === 'bad' ? 28 : 27; g.font = `${s}px Jua`; const half = Math.min(170, g.measureText(p.s).width / 2 + 6); d.g(Math.max(half, Math.min(360 - half, p.x)), p.y - u * 34, 0, z, z, () => d.t(p.s, 0, 0, s, p.k === 'big' ? '#ffe066' : p.k === 'bad' ? '#ffc9c9' : '#fff', p.k === 'big' ? '#a33c00' : p.k === 'bad' ? '#a51111' : B.INK)); }); g.globalAlpha = 1;
    if (Q.ph === 'play' && Q.P.S.labels) labels(Q.P.S.labels()); live();
  }
  const quake = () => { if (M.d.shake && Q && Q.cv) Q.cv.animate([{ transform: 'none' }, { transform: 'translate(-8px,4px)' }, { transform: 'translate(7px,-5px)' }, { transform: 'translate(-4px,2px)' }, { transform: 'none' }], { duration: 260 }); };
  const html = (sel, h) => { const e = root.querySelector(sel); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } return e; }, text = (e, t) => { if (e && e.textContent !== t) e.textContent = t; }, face = (s, ex) => `<span class="qz-face">${A.faceOf(s, ex)}</span>`;
  const title = () => { const m = MODES[Q.o.m]; return `${m.i} ${Q.o.m === 'tower' ? `탑 ${Q.o.fl + 1}층` : m.n}`; };
  function labels(l) { l.forEach((x, i) => { const e = root.querySelector(`.bs-b[data-b="${i}"]`); text(e.querySelector('u'), x); e.classList.toggle('dim', !x); e.classList.toggle('emo', /\p{Extended_Pictographic}/u.test(x)); e.classList.toggle('long', x.length > 3); }); }
  function render() {
    const app = A.app; root = app.querySelector('.bs');
    if (!root || root.dataset.gid !== Q.gid) {
      app.innerHTML = `<div class="qz bs" data-gid="${esc(Q.gid)}"><div class="top slim"></div><div class="qz-p"><div class="qz-name"></div><div class="qz-chips"></div></div><i class="qz-time bs-time"></i><div class="bs-scr"><canvas></canvas><div class="bs-goal" hidden></div><div class="bs-over" hidden></div></div><div class="bs-btns">${[0, 1, 2].map(b => `<button class="bs-b" data-b="${b}" aria-label="${B.NAMES[b]} 버튼"><i class="bs-dome s-${M.d.skin} c${b}"><em>${ART.SKINS[M.d.skin][2][b]}</em><u></u></i></button>`).join('')}</div><div class="qz-count" hidden></div></div>`;
      root = app.firstElementChild; root.style.setProperty('--hue', { cup: 262, pick: 330, turbo: 38, team: 160, heart: 348, one: 205, tower: 225, daily: 185 }[Q.o.m]); Q.cv = root.querySelector('canvas'); Q.g = Q.cv.getContext('2d'); Q.d = ART.brush(Q.g, i => Q.av[((i % 4) + 4) % 4]);
    }
    const res = Q.shown && !S().bsheet; for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(res && e === Q.resEl)) e.remove(); }
    html('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><button class="sndbtn" data-bs="sheet:how" aria-label="놀이 방법">❔</button><i class="tg-gap"></i>${A.sndBtn()}`);
    const cnt = root.querySelector('.qz-count'); cnt.hidden = Q.ph !== 'count'; if (!cnt.hidden) html('.qz-count', `<small>${title()}</small><b>${Math.max(1, Math.min(3, Math.ceil((T_COUNT - (now() - Q.at)) / 1000)))}</b><p>${MODES[Q.o.m].d || MODES[Q.o.m].how[1]}</p>`);
    screen(); hud(); live(); if (res) result(); sheets();
  }
  function screen() { // 화면 위에 덮는 카드: 게임 소개, 판 결과, 고르기
    const G = BY[Q.seq[Q.r]], ov = root.querySelector('.bs-over'), last = cupLike(Q.o.m) && Q.r === Q.N - 1; let h = '', cls = Q.ph;
    if (Q.ph === 'intro') { const best = M.d.best[G.id + lvOf(Q.r)]; h = `<div class="bs-in c-${G.c}"><small>${B.CATS[G.c][1]} ${B.CATS[G.c][0]}</small><b class="em">${G.i}</b><h2>${G.n}</h2><p>${G.d}</p>${Q.o.m === 'heart' ? `<strong>목표 ${B.text(G.id, target(Q.r))}</strong>` : last && Q.N > 1 ? '<strong>마지막 판! 점수 두 배</strong>' : best != null ? `<em>내 최고 ${B.text(G.id, best)}</em>` : '<em>처음 하는 게임이에요</em>'}</div>${Q.sit ? `<div class="bs-sit">${mySlot() < 0 ? '이번 판은' : '하트가 없어서'} 구경해요</div>` : ''}`; labels(G.b); }
    else if (Q.ph === 'wait') h = `<div class="bs-end">${Q.sit ? '친구들이 하는 중…' : '끝!'}</div>`;
    else if (Q.ph === 'res') { h = resCard(); labels(inGame().length < 2 ? ['', '다음', ''] : ['', '', '']); }
    else if (Q.ph === 'pick') { const me = Q.who === mySlot(); h = `<div class="bs-pick"><p>${face(Q.who, 6)}<span><b>${esc(nm(Q.who))}</b>${me ? '님, 다음 게임을 골라요!' : '님이 고르는 중…'}</span></p><div>${Q.ch.map((id, i) => `<span class="c${i}${Q.kk === i ? ' on' : Q.kk != null ? ' off' : ''}"><b>${BY[id].i}</b>${BY[id].n}<small>${B.CATS[BY[id].c][0]}</small></span>`).join('')}</div><i class="bs-left"></i></div>`; labels(me ? ['이거!', '이거!', '이거!'] : ['', '', '']); }
    else if (Q.ph === 'play' && !Q.P.S.labels) labels(G.b);
    ov.hidden = !h; if (ov._h !== h) { ov._h = h; ov.className = 'bs-over p-' + cls; ov.innerHTML = h; }
    const gl = root.querySelector('.bs-goal'); gl.hidden = !(Q.o.m === 'heart' && Q.ph === 'play');
  }
  function resCard() {
    const r = Q.r, id = Q.seq[r], l = ranks(r), many = l.length > 1, last = cupLike(Q.o.m) && r === Q.N - 1, mine = l.find(x => x.me);
    if (!many) { const v = mine ? mine.v : 0, x = X(r, v), g = B.grade(x), ok = Q.o.m !== 'heart' || v >= target(r); return `<div class="bs-res one"><h3>${BY[id].i} ${BY[id].n}</h3>${face(null, x >= .5 && ok ? 5 : 2)}<b class="v">${B.text(id, v)}</b><i class="stamp g${g}">${g}</i>${Q.o.m === 'heart' ? `<p class="${ok ? 'ok' : 'no'}">${ok ? '목표 통과!' : '아이고, 하트 하나 💔'}</p>` : ''}${Q.rec ? '<p class="ok">🎉 최고 기록!</p>' : ''}</div>`; }
    const { t } = totals(r + 1), ht = Q.o.m === 'heart';
    return `<div class="bs-res"><h3>${BY[id].i} ${BY[id].n}${last ? ' <small>점수 두 배</small>' : ''}</h3>${l.filter(x => !ht || alive(x.slot, r)).map((x, i) => { const pass = x.v >= target(r); return `<div class="bs-row${x.me ? ' me' : ''}" style="--pc:${A.colorOf(x.slot)};--i:${i}"><i>${['🥇', '🥈', '🥉', '4'][x.rank]}</i>${face(x.slot, x.rank === 0 ? 5 : x.rank === l.length - 1 ? 2 : 0)}<span>${Q.o.m === 'team' ? `<em class="t${teamOf(x.slot)}">${teamOf(x.slot) ? '파랑' : '빨강'}편</em>` : ''}${esc(nm(x.slot))}<small>${B.text(id, x.v)}</small></span>${ht ? `<strong>${pass ? '통과!' : '💔'}</strong>` : co() ? `<strong>${Math.round(X(r, x.v) * 100)}점</strong>` : Q.o.m === 'one' ? '' : `<strong>+${x.pt}</strong><b>${t[x.slot]}</b>`}</div>`; }).join('')}${Q.rec ? '<p class="ok">🎉 내 최고 기록!</p>' : ''}</div>`;
  }
  function hud() {
    if (!root || !root.isConnected || !Q) return; Q.dirty = false; Q.hudAt = now(); const many = Q.pl.length > 1, done = Q.ph === 'res' || Q.ph === 'pick' || Q.ph === 'over' ? Q.r + 1 : Q.r, { t } = totals(done), play = Q.ph === 'play' || Q.ph === 'wait', el = Q.P && Q.P.e.t / BY[Q.seq[Q.r]].sec;
    html('.qz-name', `<b>${title()}</b><span>${B.LEVELS[lvOf(Q.r)]} · ${Q.o.m === 'heart' ? `${Q.r + 1}번째 판` : `${Q.r + 1} / ${Q.N}`}</span>${Q.o.m === 'heart' && !many ? `<span class="bs-h">${'❤️'.repeat(hearts(mySlot(), done))}${'🤍'.repeat(HEARTS - hearts(mySlot(), done))}</span>` : ''}`);
    const by = Q.pl.slice().sort((a, b) => Q.o.m === 'team' ? teamOf(a) - teamOf(b) || a - b : a - b), chips = html('.qz-chips', many ? by.map(s => `<div class="qz-chip${s === mySlot() ? ' me' : ''}${Q.o.m === 'team' ? ' tm' + teamOf(s) : ''}" style="--pc:${A.colorOf(s)}">${face(s)}<span>${esc(nm(s))}</span><b></b></div>`).join('') : ''); chips.hidden = !many; if (!many) return;
    const cur = {}; by.forEach(s => { cur[s] = !play ? null : s === mySlot() ? (Q.vals[s][Q.r] != null ? Q.vals[s][Q.r] : Q.P.v) : isCpu(s) ? Math.round(val(s, Q.r) * Math.min(1, Q.ph === 'wait' ? 1 : el)) : Q.vals[s][Q.r] != null ? Q.vals[s][Q.r] : Q.live[s] || 0; });
    const lead = Math.max(...by.map(s => play ? cur[s] : co() || Q.o.m === 'heart' || Q.o.m === 'one' ? 0 : t[s]));
    by.forEach((s, i) => { const e = chips.children[i]; if (!e) return; const h = Q.o.m === 'heart' ? hearts(s, done) : 0, away = !isCpu(s) && !here().includes(s); text(e.lastChild, away ? '나갔어요' : Q.o.m === 'heart' ? (!h ? '구경 중' : play && alive(s, Q.r) ? `${B.text(Q.seq[Q.r], cur[s])} ♥${h}` : '❤️'.repeat(h)) : play ? B.text(Q.seq[Q.r], cur[s]) : co() || Q.o.m === 'one' ? '준비' : t[s] + '점'); e.classList.toggle('first', lead > 0 && (play ? cur[s] : t[s]) === lead && !(Q.o.m === 'heart' && !h)); });
  }
  function live() { // 자주 바뀌는 것만
    if (!root || !root.isConnected || !Q) return; maybePick(); if (!Q) return; const tm = root.querySelector('.bs-time'), p = Q.ph === 'play' ? Q.P.left / BY[Q.seq[Q.r]].sec : Q.ph === 'intro' || Q.ph === 'count' ? 1 : 0; tm.style.setProperty('--p', p.toFixed(3)); tm.classList.toggle('hot', p < .3);
    if (Q.o.m === 'heart' && Q.ph === 'play') { const g = target(Q.r), v = Q.P.v; html('.bs-goal', `<i><u style="width:${Math.min(100, v / g * 100).toFixed(0)}%"></u></i><b>${v >= g ? '통과!' : '목표 ' + B.text(Q.seq[Q.r], g)}</b>`).classList.toggle('ok', v >= g); }
    const l = root.querySelector('.bs-left'); if (l && Q.ph === 'pick') l.style.width = Math.max(0, 100 - (now() - Q.at) / T_PICK * 100) + '%';
  }

  // ---------- 마지막 결과 ----------
  function result() {
    const rs = Q.rows, me = mySlot(), solo = rs.length < 2, c = co(), m = Q.o.m, mine = rs.find(r => r.me), kind = !mine ? null : c ? (Q.stars ? 'win' : 'lose') : solo ? 'win' : !Q.win ? (m === 'team' || mine.k === rs[0].k ? 'draw' : 'lose') : Q.win.includes(me) ? 'win' : 'lose';
    if (kind && !Q.sfx) { Q.sfx = true; A.playResultFX(kind, A.myChar()); }
    const gr = solo && !c && m !== 'heart' ? B.grade(Q.x) : '', head = c || solo ? `<div class="qz-win"><span class="qz-face">${A.faceOf(null, c && !Q.stars ? 2 : 5)}</span><h2>${c ? (Q.stars ? (m === 'tower' ? `${Q.o.fl + 1}층 성공!` : '도전 성공!') : '조금만 더!') : m === 'heart' ? `${lasted(me, Q.r + 1)}판 버텼어요!` : m === 'one' ? rs[0].txt : `평균 ${gr} 등급!`}</h2>${c ? `<p class="qz-stars">${[1, 2, 3].map(i => `<i class="${i <= Q.stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</p><p class="sub">평균 ${Math.round(Q.x * 100)}점 · 목표 ${Math.round(Q.need * 100)}점</p>` : ''}</div>` : A.banner(kind || 'watch');
    const list = solo ? '' : `${Q.ts ? `<p class="bs-ts"><b class="t0">빨강편 ${Q.ts[0]}</b> : <b class="t1">${Q.ts[1]} 파랑편</b></p>` : ''}<div class="qz-ranks">${rs.map((r, i) => `<div class="rank" style="--pc:${A.colorOf(r.slot)}"><b>${c ? '' : r.tm != null ? (r.tm ? '🔵' : '🔴') : i && r.k === rs[i - 1].k ? '·' : i + 1}</b>${face(r.slot)}<span>${esc(nm(r.slot))}${r.me ? ' (나)' : ''}</span><small>${r.txt}</small></div>`).join('')}</div>`;
    const log = Q.N > 1 && m !== 'heart' ? `<p class="bs-log">${Q.seq.slice(0, Q.r + 1).map((id, r) => { const v = Q.vals[me] ? Q.vals[me][r] || 0 : 0; return `<span title="${BY[id].n}">${BY[id].i}<small class="g${B.grade(X(r, v))}">${solo || c ? B.grade(X(r, v)) : ['1등', '2등', '3등', '4등'][ranks(r).find(x => x.slot === me)?.rank] || '-'}</small></span>`; }).join('')}</p>` : '';
    const h = `<div class="modal qz-modal qz-res bs-fin"><div class="res">${head}${Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : ''}${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}${list}${log}${Q.pen ? `<div class="bs-pen">${face(Q.pen.who[0], 2)}<span><b>${Q.pen.who.map(x => esc(nm(x)) + '님').join(', ')} 벌칙!</b>${Q.pen.t}</span></div>` : ''}<div class="qz-act"><button class="hint" data-bs="sheet:rec">내 기록</button>${O().host ? '<button class="hint" data-bs="sheet:dex">다른 게임 고르기</button>' : ''}</div>${O().host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${O().host ? `<button class="btn" id="hostGo">${m === 'tower' && Q.stars ? '다음 층' : c && !Q.stars ? '다시 도전' : '한 판 더'}</button>` : ''}</div></div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === h) return; if (Q.resEl) Q.resEl.remove(); A.app.insertAdjacentHTML('beforeend', h); Q.resEl = A.app.lastElementChild; Q.resHtml = h;
  }

  // ---------- 대기실 ----------
  function optionCard(host) {
    const q = opt(), m = MODES[q.m], dot = M.dots(), hp = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = hp && hp.presence.c && hp.presence.c.q, gm = c && PICKABLE.includes(c.m) && MODES[c.m];
    const menu = [['tower', '🗼', '탑 오르기'], ['daily', '📅', '오늘 도전'], ['dex', '🎮', '골라 하기'], ['rec', '🏅', '내 기록'], ['deco', '🔴', '버튼'], ['set', '⚙️', '설정']], seg = (k, l, cur, f, off) => `<div class="qz-seg">${l.map(v => `<button class="${v === cur ? 'on' : ''}" data-bs="${k}:${v}" ${off && off(v) ? 'disabled' : ''}>${f(v)}</button>`).join('')}</div>`;
    const rounds = cupLike(q.m), cpu = !multi() && q.m !== 'team', min = q.m === 'pick' ? 1 : 0, rows = `${rounds ? `<span>판</span>${seg('n', ROUNDS, q.n, v => v)}` : ''}${cpu ? `<span>컴퓨터</span>${seg('cpu', [0, 1, 2, 3], Math.max(min, q.cpu), v => v, v => v < min)}` : ''}`;
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-bs="sheet:mode"><b>${q.m === 'one' ? BY[q.one].i : m.i}</b><span><strong>${q.m === 'one' ? BY[q.one].n : m.n}</strong><small>${q.m === 'one' ? BY[q.one].d : m.d}</small></span><em>바꾸기</em></button>${seg('lv', [1, 2, 3, 4], q.lv, v => B.LEVELS[v])}${rows ? `<div class="bs-nums">${rows}</div>` : ''}` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n} · ${B.LEVELS[int(c.lv, 1, 4)]}${cupLike(c.m) ? ` · ${int(c.n, 1, 60)}판` : ''}${hp.presence.c.stake > 0 ? ' · 판돈 ' + M.won(int(hp.presence.c.stake, 1000, 10000)) : ''}` : '방장이 시작하면 바로 열려요.'}</p>`}
      <div class="qz-menu">${menu.map(([k, i, n]) => `<button data-bs="sheet:${k}"><b>${i}</b>${n}${dot[k] ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  const SHEETS = {
    mode: () => M.sheet('어떻게 놀까요?', `<div class="qz-modes bs-modes">${PICKABLE.map(k => `<button class="${opt().m === k ? 'on' : ''}" data-bs="mode:${k}"><b>${MODES[k].i}</b><span>${MODES[k].n}</span><small>${MODES[k].d}</small></button>`).join('')}</div>`),
    how: () => { const k = Q ? Q.o.m : opt().m, G = Q && Q.ph !== 'count' && Q.ph !== 'over' && BY[Q.seq[Q.r]]; return M.sheet(`${MODES[k].i} ${MODES[k].n}`, `<ol class="tp-how">${MODES[k].how.map(x => `<li>${x}</li>`).join('')}</ol>${G ? `<p class="bs-now"><b>${G.i}</b><span><strong>${G.n}</strong>${G.d}</span></p>` : ''}<div class="bs-mini big">${M.btns(M.d.skin, ['빨강', '노랑', '파랑'])}</div><p class="sub">엄지 두 개로 누르면 편해요. 컴퓨터에서는 1, 2, 3 키도 돼요.</p><button class="btn" data-bs="sheet:">${Q && Q.ph === 'count' ? '시작!' : '알겠어요'}</button><button class="hint wk-set" data-bs="sheet:set">⚙️ 소리·흔들림 설정</button>`); }
  };
  let shut = '';
  function sheets() {
    const k = S().bsheet; if (!k) { shut = ''; return; } const can = !!(O() && O().host && O().slot >= 0 && (S().screen === 'lobby' || Q && Q.ph === 'over')), h = SHEETS[k] ? SHEETS[k]() : M.sheets[k] ? M.sheets[k](can, opt().lv) : ''; if (!h) { S().bsheet = ''; return; }
    A.app.insertAdjacentHTML('beforeend', h); if (shut === k) A.app.lastElementChild.classList.add('still'); shut = k;
  }
  function act(k, a, b) {
    const s = S(), idle = !Q || Q.ph === 'over';
    if (k === 'sheet') { s.bsheet = a || ''; if (a) M.open(a); sfx()?.btn(); } else if (k === 'mode') { if (!PICKABLE.includes(a)) return; if (a === 'one') { s.bsheet = 'dex'; } else { setOpt({ m: a }); s.bsheet = ''; } sfx()?.btn(); } else if (k === 'lv' || k === 'cpu' || k === 'n') { setOpt({ [k]: +a }); sfx()?.btn(); }
    else if (k === 'one') { if (!BY[a] || !idle) return; setOpt({ m: 'one', one: a }); s.bsheet = ''; sfx()?.btn(); hostStart({ m: 'one', one: a }); return; }
    else if (k === 'floor') { if (+a > M.nextFloor() || !idle) return; s.bsheet = ''; sfx()?.btn(); hostStart({ m: 'tower', fl: +a }); return; } else if (k === 'daily') { if (!idle) return; s.bsheet = ''; hostStart({ m: 'daily' }); return; }
    else if (M.act(k, a, b)) sfx()?.tick(); else return;
    A.render();
  }
  window.BishiUI = {
    init(api) {
      A = api; esc = A.esc; M.init(api);
      A.app.addEventListener('click', e => { const t = e.target.closest('[data-bs]'); if (t && !t.disabled) { const [k, a, b] = t.dataset.bs.split(':'); act(k, a, b); } });
      // 여러 손가락으로 두드릴 수 있게, 닿는 순간에 처리한다
      A.app.addEventListener('pointerdown', e => { if (e.button > 0 || !Q || S().screen !== 'bishi') return; const t = e.target.closest('.bs-b'); if (t) { e.preventDefault(); press(+t.dataset.b, e.pointerId); } });
      ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => lift(e.pointerId))); addEventListener('blur', release);
      const KEY = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2 };
      addEventListener('keydown', e => { if (!Q || S().screen !== 'bishi' || KEY[e.code] == null || e.repeat || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; e.preventDefault(); press(KEY[e.code], e.code); }); addEventListener('keyup', e => lift(e.code));
      A.app.addEventListener('contextmenu', e => { if (e.target.closest('.bs')) e.preventDefault(); });
    },
    get active() { return !!Q && !Q.over; }, MODES, hostStart, follow, drop, merge, render, optionCard, sheets, presence, clean, staked: (m = opt().m) => !MODES[m].co,
    learn: () => { if (O() && O().kind === 'bishi') M.learn(O().peers); }, meta: M.presence, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv, n: q.n }; },
    closeSheet() { if (!S().bsheet) return false; S().bsheet = ''; return true; }, _q: () => Q
  };
  const ICON = `<svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="30" width="56" height="28" rx="9" fill="#4b3b8f" stroke="#2b2140" stroke-width="3"/><g stroke="#2b2140" stroke-width="2.500"><ellipse cx="16" cy="42" rx="8.500" ry="6.500" fill="#b3202f"/><ellipse cx="16" cy="38" rx="8.500" ry="6.500" fill="#ff4d5e"/><ellipse cx="32" cy="42" rx="8.500" ry="6.500" fill="#c98a00"/><ellipse cx="32" cy="38" rx="8.500" ry="6.500" fill="#ffc91f"/><ellipse cx="48" cy="42" rx="8.500" ry="6.500" fill="#1a56b8"/><ellipse cx="48" cy="38" rx="8.500" ry="6.500" fill="#2f8dff"/></g><path d="M34 2 20 20h9l-3 12 15-18h-9z" fill="#ffe066" stroke="#2b2140" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
  window.MG.games = Object.assign({ bishi: { name: '비시바시게임', max: 4, min: 1, icon: ICON, desc: '버튼 세 개로 하는 짧고 웃긴 게임 33가지' } }, window.MG.games);
})();
