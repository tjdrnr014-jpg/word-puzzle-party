// 틀린그림찾기: 놀이 진행, 온라인 맞추기, 화면, 소리, 기록. 문제는 spot.js, 그림 목록은 spot-pics.js
// 문제는 씨앗으로 정해져 모두 같다. 각자 찾은 곳과 시각만 접속 정보(presence)의 sq 에 실어 보내고, 같은 곳은 더 빨리 찾은 사람의 것이 된다.
// 다음 그림으로 넘기는 것은 진행자(방장, 방장이 없으면 자리가 가장 앞선 사람) 한 명이고, 나머지는 따라간다.
(function () {
  const G = window.SPOT, PICS = G.PICS; let A, D, Q = null, esc, root;
  const MODES = {
    race: { n: '먼저 찾기', i: '⚡', d: '같은 그림에서 먼저 찾는 사람이 점수!', how: ['위아래 두 그림에서 서로 다른 곳을 찾아 눌러요. 어느 쪽을 눌러도 돼요.', '먼저 찾은 사람이 1점, 마지막 한 곳은 2점이에요.', '엉뚱한 곳을 누르면 1.5초 동안 못 눌러요.'] },
    mirror: { n: '거울 찾기', i: '🪞', d: '아래 그림이 거울처럼 뒤집혀 있어요', how: ['아래 그림은 왼쪽과 오른쪽이 뒤집혀 있어요.', '뒤집힌 것은 빼고, 서로 다른 곳을 찾아요.', '점수는 먼저 찾기와 같아요.'] },
    time: { n: '빨리 찾기', i: '⏱️', d: '90초 동안 누가 더 많이 찾을까요?', how: ['저마다 자기 화면에서 90초 동안 찾아요.', '한 장을 다 찾으면 바로 다음 그림이 나와요.', '엉뚱한 곳을 누르면 1.5초 동안 못 눌러요.'] },
    coop: { n: '힘 합치기', i: '🤝', co: 1, d: '시간이 다 되기 전에 계속 찾아요', how: ['모두 한편이 되어 같은 그림에서 찾아요.', '한 장을 다 찾으면 시간이 25초 늘어요.', '엉뚱한 곳을 누르면 5초가 줄어요. 얼마나 멀리 갈 수 있을까요?'] },
    stage: { n: '단계 지도', i: '🗺️', co: 1, hid: 1, how: ['시간 안에 모두 찾으면 다음 단계가 열려요.', '엉뚱한 곳을 누르면 5초가 줄어요.', '시간이 많이 남을수록 별을 많이 받아요.'] },
    daily: { n: '오늘의 그림', i: '📅', co: 1, hid: 1, how: ['날마다 바뀌는 그림 석 장이에요.', '150초 안에 모두 찾으면 트로피를 받아요.'] },
    one: { n: '그림 한 장', i: '🖼️', co: 1, hid: 1, how: ['고른 그림에서 다른 곳을 찾아요.', '할 때마다 틀린 곳이 바뀌어요.'] }
  };
  const PICK = Object.keys(MODES).filter(k => !MODES[k].hid), ROUNDS = [3, 5, 7], LIMIT = [0, 90, 75, 60], T_COUNT = 3300, T_TIME = 90000, MISS = 5, LOCK = 1500, GAIN = 25, HINTS = 3;
  const O = () => A.O(), S = () => A.S(), now = () => Date.now(), int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0)), won = n => Math.round(n).toLocaleString('ko-KR') + '원', own = (o, k) => Object.hasOwn(o, k);
  const isCpu = s => s >= 90, humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4), multi = () => humans().length > 1, mySlot = () => POT.seatIn(Q);
  const opt = () => { const o = A.store.get('spotOpt', {}) || {}; return { m: PICK.includes(o.m) ? o.m : 'race', lv: int(o.lv || 1, 1, 3), n: ROUNDS.includes(o.n) ? o.n : 3, cpu: int(o.cpu == null ? 1 : o.cpu, 0, 3) }; };
  const setOpt = o => { A.store.set('spotOpt', Object.assign(opt(), o)); if (O() && O().host) A.pushPresence(); };
  const nm = s => { if (!Q) return A.nameOf(s); if (isCpu(s) || !Q.nm[s] || humans().includes(s)) Q.nm[s] = A.nameOf(s); return Q.nm[s]; };
  const co = () => !!MODES[Q.o.m].co, duel = () => Q.o.m === 'race' || Q.o.m === 'mirror', vib = p => { if (D.vib) A.buzz(p); };

  // ---------- 기록 ----------
  const BLANK = { stage: {}, found: {}, full: {}, last: {}, n: {}, best: {}, att: { last: 0, run: 0, days: [] }, bgm: 1, vib: 1, seen: {}, turn: 0 };
  const save = () => A.store.set('spotm', D), today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }, pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); };
  const nextStage = () => { let n = 0; while (D.stage[n]) n++; return n; }, stars = () => Object.values(D.stage).reduce((a, b) => a + b, 0), count = (k, n = 1) => { D.n[k] = int(D.n[k]) + n; };
  const gotOf = p => (D.found[p.id] || []).filter(n => p.d.some(d => d[0] === n)).length;
  function collect(p, name) { // 도감: 찾아 본 틀린 곳을 모은다
    const l = D.found[p.id] = D.found[p.id] || []; count('find'); if (l.includes(name)) return save(); l.push(name);
    if (gotOf(p) >= p.d.length && !D.full[p.id]) { D.full[p.id] = 1; pay(20000); Q.bonus.push(`🖼️ '${p.n}' 도감 완성 +20,000원`); A.toast(`🖼️ '${p.n}' 도감을 다 모았어요! +20,000원`, 'plus'); } save();
  }

  // ---------- 소리 ----------
  let ac = null, nb = null, bt = 0, bn = 0; const SC = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
  const ctx = () => { if (document.hidden || A.sfx()?.isMuted()) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; } catch { return null; } };
  function note(f, len, vol, wait = 0, type = 'sine', to = 0) { const c = ctx(); if (!c) return; const t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + len + .03); }
  function hiss(len, vol, f, wait = 0, to = 0) { const c = ctx(); if (!c) return; if (!nb) { nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const t = c.currentTime + wait, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; q.type = 'bandpass'; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(q); q.connect(g); g.connect(c.destination); s.start(t, Math.random() * .4); s.stop(t + len + .03); }
  const snd = {
    touch: () => note(330, .04, .07, 0, 'triangle', 260),
    find: n => { const i = Math.min(7, n); hiss(.2, .16, 2400, 0, 4200); note(SC[i], .12, .2, 0, 'triangle'); note(SC[i + 2], .3, .2, .08, 'triangle'); note(SC[i + 2] * 2, .35, .07, .1); }, // 연필로 슥 그리고 딩동. 이어서 맞히면 음이 올라간다
    star: () => { note(1568, .12, .1); note(2093, .2, .09, .06); }, miss: () => { note(196, .2, .2, 0, 'sawtooth', 98); note(139, .26, .16, .07, 'square', 70); hiss(.1, .18, 300); },
    other: () => { note(440, .1, .13, 0, 'triangle', 330); note(330, .16, .11, .09, 'triangle', 262); }, turn: () => hiss(.28, .2, 700, 0, 2800), hint: () => [1047, 1319, 1568, 2093].forEach((f, i) => note(f, .22, .08, i * .07)),
    clear: () => { [523, 659, 784, 1047].forEach((f, i) => note(f, .2, .16, i * .08, 'triangle')); [1047, 1319, 1568].forEach(f => note(f, .7, .08, .36, 'triangle')); hiss(.6, .06, 5200, .3); }, up: () => note(600, .35, .1, .5, 'sine', 1400), out: () => { note(392, .22, .16, 0, 'triangle'); note(311, .24, .16, .2, 'triangle'); note(233, .5, .17, .42, 'triangle'); }, tick: hot => { note(hot ? 1200 : 900, .05, .12, 0, 'square'); if (hot) note(75, .12, .3, .02); }
  };
  function bgm(on) { // 잔잔한 오르골
    clearInterval(bt); if (!on || !D.bgm) return; const CH = [[262, 330, 392, 494], [220, 262, 330, 392], [175, 220, 262, 330], [196, 247, 294, 392]], P = [0, 2, 1, 3, 2, 1, 3, 2];
    bt = setInterval(() => { const n = bn++, c = CH[(n >> 3) % 4], s = n % 8; if (!s) note(c[0] / 2, 1.2, .05, 0, 'triangle'); if (s !== 5 || n & 8) note(c[P[s]] * 2, .55, .022); }, 290);
  }

  // ---------- 판 시작 ----------
  // 혼자나 같이 할 때 요즘 안 나온 그림부터 고른다
  const fresh = n => { const r = Math.random, l = PICS.map((p, i) => [i, D.last[p.id] || 0]).sort((a, b) => a[1] - b[1]).map(x => x[0]), k = Math.max(n + 4, 12); return G.shuffle(l.slice(0, k), r).concat(G.shuffle(l.slice(k), r)).slice(0, n); };
  function hostStart(sp) {
    const o = O(), q = opt(); if (!o || !o.host || o.slot < 0) return; let s = sp;
    if (!s && Q && Q.ph === 'over' && o.kind === 'spot') s = Q.o.m === 'stage' ? { m: 'stage', st: D.stage[Q.o.st] ? Q.o.st + 1 : Q.o.st } : Q.o.m === 'daily' ? { m: 'daily' } : Q.o.m === 'one' ? { m: 'one', q: Q.o.q } : null;
    const c = Object.assign({ m: q.m, lv: q.lv, n: q.n, st: -1 }, s), st = !MODES[c.m].co, pl = POT.seats(st); if (!pl) return; let seed = Math.floor(Math.random() * 1e9), want = c.lv === 3 ? 6 : 5, sec = 0;
    if (c.m === 'stage' || c.m === 'daily') { const x = c.m === 'stage' ? G.stage(c.st) : G.daily(today()); c.lv = x.lv; c.n = x.n; c.q = x.q; seed = x.seed; want = x.want; sec = x.sec; }
    else if (c.m === 'one') { c.n = 1; sec = 60; } else if (c.m === 'coop') { c.n = 60; c.q = fresh(PICS.length); sec = 60; } else if (c.m === 'time') { c.n = 60; c.q = fresh(PICS.length); } else c.q = fresh(c.n);
    if (st) { const need = pl.length > 1 ? 0 : 1 + q.cpu; for (let i = 0; pl.length < need; i++) pl.push(90 + i); }
    start({ gid: Math.random().toString(36).slice(2, 10), kind: 'spot', pl, seed, opt: { m: c.m, lv: c.lv, n: c.n, q: c.q, want, sec, st: c.st, stake: A.stakeOf('spot'), pot: POT.spec(st, pl), ver: G.VER * 1000 + PICS.length } });
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !own(MODES, String(o.m)) || !Array.isArray(raw.pl) || !Array.isArray(o.q)) return null;
    const pl = [...new Set(raw.pl.slice(0, 4).map(x => int(x, 0, 99)))], q = o.q.slice(0, 60).map(x => int(x, 0, PICS.length - 1)); if (!q.length || !pl.length) return null;
    return { gid: String(raw.gid).slice(0, 16), kind: 'spot', pl, seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, 3), n: int(o.n, 1, 60), q, want: int(o.want, 2, 7), sec: int(o.sec, 0, 999), st: Number.isInteger(o.st) ? int(o.st, -1, 9999) : -1, stake: int(o.stake, 0, 100000), pot: POT.clean(o.pot, pl), ver: int(o.ver) } };
  }
  function follow(raw) {
    const s = clean(raw); if (!s || Q && Q.gid === s.gid || !s.opt.pot && !s.pl.includes(O().slot)) return false;
    if (s.opt.ver !== G.VER * 1000 + PICS.length) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn'); start(s); return true;
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return; drop(); A.clearGames(); const o = spec.opt;
    Q = O().spot = { spec, gid: spec.gid, o, pl: spec.pl, seed: spec.seed, N: o.n, r: 0, ph: 'count', at: now(), P: [], f: {}, mi: {}, cnt: {}, nm: {}, shown: new Set(), acc: 0, hints: MODES[o.m].co ? HINTS : 0, combo: 0, lock: 0, v: { z: 1, x: 0, y: 0 }, bonus: [], over: false };
    Q.pl.forEach(s => { Q.f[s] = []; Q.mi[s] = 0; Q.cnt[s] = 0; nm(s); }); load(0); load(1);
    S().screen = 'spot'; S().spsheet = ''; if (!D.seen[o.m]) { D.seen[o.m] = 1; save(); if (!multi()) S().spsheet = 'how'; }
    Q.iv = setInterval(tick, 100); bgm(true); merge(); A.pushPresence(); A.render(); CPU.tell(A.toast, Q.gid, Q.pl, A.nameOf);
  }
  function drop() { if (Q) { clearInterval(Q.iv); clearTimeout(Q.pt); bgm(false); } Q = null; ptr.clear(); if (O()) O().spot = null; }

  // ---------- 문제와 찾은 곳 ----------
  const P = r => Q.P[r] = Q.P[r] || G.make(Q.o.q[r % Q.o.q.length], Q.seed ^ Math.imul(r + 1, 48271), Q.o.lv, Q.o.want);
  function load(r) { // 그림을 미리 받아 둔다
    if (r >= Q.N) return; const p = P(r); if (p.im) return; p.ok = 0; p.im = ['', '-p'].map(k => { const m = new Image(), go = n => { m.onload = () => { p.ok++; }; m.onerror = () => { if (n < 4) setTimeout(() => go(n + 1), 700 * n); else p.bad = true; }; m.src = `img/spot/${p.p.id}${k}.webp${n > 1 ? '?' + n : ''}`; }; go(1); return m; });
  }
  const limit = () => duel() ? LIMIT[Q.o.lv] * 1000 : 0, el = () => Q.ph === 'play' ? now() - Q.at : Q.end || 0, last = r => Q.r > r || Q.r === r && !['play', 'intro', 'count'].includes(Q.ph);
  const cpuT = (s, r) => { const k = 'c' + s; const p = P(r); return p[k] = p[k] || G.cpu(Q.seed, s, r, p, Q.o.lv, CPU.top(Q.gid, s), Q.pl.filter(isCpu).length); };
  function owner(r, i) { // 이 곳을 가장 먼저 찾은 사람 { s 자리, t 시각 }
    let b = null; const T = last(r) ? limit() : el(); Q.pl.forEach(s => { const t = isCpu(s) ? (duel() ? cpuT(s, r)[i] : null) : (Q.f[s][r] || {})[i]; if (t != null && (!isCpu(s) || t <= T) && (!b || t < b.t || t === b.t && s < b.s)) b = { s, t }; }); return b;
  }
  const owners = r => P(r).d.map((_, i) => owner(r, i)), full = r => owners(r).every(Boolean);
  function score(r) { const o = owners(r), p = {}, fin = o.every(Boolean) ? o.reduce((a, b) => b.t > a.t ? b : a) : null; Q.pl.forEach(s => { p[s] = 0; }); o.forEach(x => { if (x) p[x.s] += x === fin && duel() ? 2 : 1; }); return p; }
  function totals() { const t = {}; Q.pl.forEach(s => { t[s] = Q.o.m === 'time' ? (isCpu(s) ? G.cpuCount(Q.seed, s, Q.ph === 'over' ? T_TIME : clock(), CPU.top(Q.gid, s), Q.o.lv) : Q.cnt[s]) : 0; }); if (Q.o.m !== 'time') for (let r = 0; r <= Q.r; r++) { const p = score(r); Q.pl.forEach(s => { t[s] += p[s]; }); } return t; }
  const misses = () => Object.values(Q.mi).reduce((a, b) => a + b, 0), clock = () => Q.t0 ? now() - Q.t0 : 0;
  function left() { // 남은 시간(초)과 전체 시간
    if (Q.o.m === 'time') return [Math.max(0, (T_TIME - clock()) / 1000), T_TIME / 1000]; if (duel()) return [Math.max(0, (limit() - el()) / 1000), limit() / 1000];
    const gain = Q.o.m === 'coop' ? GAIN * Q.r : 0; return [Math.max(0, Q.o.sec + gain - MISS * misses() - (Q.acc + (Q.ph === 'play' ? el() : 0)) / 1000), Q.o.m === 'coop' ? 90 : Q.o.sec];
  }
  const inGame = () => A.players().filter(p => Q.pl.includes(p.presence.s) && (p.sameTab || p.presence.gid === Q.gid)), here = () => inGame().map(p => p.presence.s), alone = () => inGame().length < 2;
  const boss = () => { const l = inGame(), h = l.find(p => p.presence.h) || l[0]; return !h || !!h.sameTab; };

  // ---------- 온라인으로 보내고 합치기 ----------
  const push = () => { if (Q.pt) return; const q = Q; Q.pt = setTimeout(() => { q.pt = 0; if (Q === q) A.pushPresence(); }, 90); };
  const enc = l => Array.from(l, m => m ? Object.keys(m).map(i => i + '.' + m[i].toString(36)).join('-') : '').join('|');
  function presence() { const me = mySlot(), p = { r: Q.r, h: Q.ph, m: Q.mi[me] || 0, n: Q.cnt[me] || 0 }; if (Q.o.m !== 'time') p.f = enc(Q.f[me] || []); return p; }
  function merge() {
    if (!Q || !O()) return; const me = mySlot(), lead = inGame().find(p => p.presence.h) || inGame()[0];
    for (const p of O().peers) {
      const z = p.presence.sq, s = p.presence.s; if (p.sameTab || p.presence.gid !== Q.gid || !z || typeof z !== 'object' || !Q.pl.includes(s) || s === me) continue;
      Q.mi[s] = Math.max(Q.mi[s], int(z.m, 0, 999)); Q.cnt[s] = Math.max(Q.cnt[s], int(z.n, 0, 999)); if (Q.o.m === 'time') continue;
      if (typeof z.f === 'string' && z.f.length < 4000 && z.f !== (Q.zf = Q.zf || {})[s]) { Q.zf[s] = z.f; z.f.split('|').slice(0, Q.N).forEach((x, r) => { if (!x || r > Q.r + 1) return; const m = Q.f[s][r] = Q.f[s][r] || {}; x.split('-').forEach(y => { const g = /^(\d)\.([0-9a-z]{1,6})$/.exec(y); if (g && P(r).d[g[1]]) m[g[1]] = parseInt(g[2], 36); }); }); if (Q.f[s].length > Q.r + 1) Q.zf[s] = ''; }
      if (Q.ph === 'over' || p !== lead) continue; const zr = int(z.r, 0, Q.N - 1);
      if (zr > Q.r) round(zr); else if (z.h === 'over' && zr === Q.r && Q.ph !== 'count') { stop(); finish(); return; }
    }
    if (Q.ph === 'play' || Q.ph === 'res') marks(); Q.dirty = true;
  }

  // ---------- 진행: count → (intro → play → res) × 그림 수 → over ----------
  const go = ph => { Q.ph = ph; Q.at = now(); Q.beep = 0; A.pushPresence(); A.render(); };
  function stop() { if (Q.ph !== 'play') return; Q.end = el(); Q.acc += Q.end; }
  function round(r) { stop(); Q.r = r; Q.shown = new Set(); Q.v = { z: 1, x: 0, y: 0 }; Q.lock = 0; Q.end = 0; Q.drawn = -1; Q.hintI = null; load(r); load(r + 1); snd.turn(); D.last[P(r).p.id] = ++D.turn; go('intro'); }
  function tick() {
    if (!Q || !O() || O().spot !== Q) return; const n = now();
    if (alone() && Q.ph !== 'over' && (S().spsheet || S().exitModal)) { const d = n - (Q.tk || n); Q.at += d; if (Q.t0) Q.t0 += d; if (Q.lock) Q.lock += d; Q.tk = n; return; } Q.tk = n; // 혼자일 때 창을 보는 동안에는 멈춘다
    const t = n - Q.at, p = P(Q.r);
    if (Q.ph === 'count') { const c = Math.ceil((T_COUNT - t) / 1000); if (c !== Q.beep) { Q.beep = c; if (c > 0 && c < 4) A.sfx()?.tick(); A.render(); } if (t >= T_COUNT) { Q.acc = 0; round(0); } }
    else if (Q.ph === 'intro') { if (p.bad) { if (!Q.sorry) { Q.sorry = true; A.toast('그림을 받지 못했어요. 인터넷을 확인해 주세요', 'warn'); } p.bad = false; p.im = null; load(Q.r); } if (p.ok === 2 && Q.drawn !== Q.r) paint(); if (p.ok === 2 && t > (Q.o.m === 'time' && Q.r ? 350 : 1100)) { if (Q.o.m === 'time' && !Q.t0) Q.t0 = n; go('play'); } }
    else if (Q.ph === 'play') {
      marks(); const [s] = left(), c = Math.ceil(s); if (c <= 10 && c > 0 && c !== Q.beep) { Q.beep = c; snd.tick(c <= 5); if (c <= 5) vib(12); }
      if (Q.o.m === 'time' ? mineAll() : full(Q.r)) { stop(); if (Q.o.m !== 'time' || !(s <= 0)) { snd.clear(); confetti(); vib([30, 40, 60]); if (Q.o.m === 'coop') snd.up(); } go('res'); }
      else if (s <= 0 && Q.o.m !== 'time' && (duel() || boss() || s <= 0 && (Q.zero = Q.zero || n) && n - Q.zero > 2500)) { stop(); snd.out(); Q.fail = !duel(); go('res'); }
    } else if (Q.ph === 'res') { const wait = Q.o.m === 'time' ? 650 : duel() ? 2600 : Q.fail ? 2600 : 1500; if (t > wait && (Q.o.m === 'time' || boss() || t > wait + 6000)) { if (Q.fail || Q.r >= Q.N - 1) { finish(); return; } round(Q.r + 1); } }
    if (Q && Q.o.m === 'time' && Q.t0 && Q.ph !== 'over' && clock() > T_TIME) { if (!Q.done) { Q.done = true; snd.out(); A.pushPresence(); } if (clock() > T_TIME + (alone() ? 300 : 1800)) { stop(); finish(); return; } }
    if (Q && !alone() && n - (Q.mg || 0) > 400) { Q.mg = n; merge(); } if (Q) hud();
  }
  const mineAll = () => { const m = (Q.f[mySlot()] || [])[Q.r] || {}; return P(Q.r).d.every((_, i) => m[i] != null); };

  function finish() {
    if (!Q || Q.ph === 'over') return; const me = mySlot(), m = Q.o.m, t = totals(), hum = Q.pl.filter(s => !isCpu(s)), solo = Q.pl.length < 2, rs = Q.pl.map(s => ({ slot: s, me: s === me, k: t[s], txt: duel() ? t[s] + '점' : t[s] + '곳' })).sort((a, b) => b.k - a.k || a.slot - b.slot); Q.rows = rs; Q.delta = 0;
    const clear = !Q.fail && m !== 'coop' && co(), pics = Q.r + (full(Q.r) && m !== 'time' ? 1 : 0), all = rs.reduce((n, x) => n + x.k, 0); Q.clear = clear; Q.pics = pics; Q.all = all;
    if (!co()) Q.win = solo ? [me] : rs[0].k === rs[1].k || rs[0].k <= 0 ? null : [rs[0].slot];
    if (me >= 0) {
      const won1 = Q.win && Q.win.includes(me); if (duel() && t[me] && !solo) count('games');
      if (co()) {
        if (m === 'coop') { Q.delta = Math.min(100000, all * 1000 * Q.o.lv); if (pics > int(D.best.coop)) { if (D.best.coop) Q.bonus.push('🎉 가장 멀리 간 기록!'); D.best.coop = pics; } }
        else if (clear) {
          const [s, T] = left(), r = s / T; Q.stars = r > .45 ? 3 : r > .2 ? 2 : 1; Q.leftS = Math.ceil(s);
          if (m === 'stage') { const o = D.stage[Q.o.st] || 0; Q.delta += 5000 * Q.o.lv; if (Q.stars > o) { D.stage[Q.o.st] = Q.stars; Q.delta += (Q.stars - o) * 10000; Q.bonus.push(`새 별 ${Q.stars - o}개 +${won((Q.stars - o) * 10000)}`); } }
          else if (m === 'daily') { const d = today(); if (D.att.last !== d) { D.att.run = D.att.last === d - 1 ? D.att.run + 1 : 1; D.att.last = d; D.att.days = D.att.days.concat(d).slice(-62); const r = A.econ() ? A.econ().dailyReward(D.att.run) : 0; Q.delta += r; Q.bonus.push(`🏆 ${D.att.run}일째 트로피 +${won(r)}`); } } else Q.delta = 3000;
        }
      } else {
        const base = Math.min(100000, t[me] * 1000 * Q.o.lv); if (hum.length > 1) { if (Q.win) Q.delta = won1 ? Q.o.stake * (hum.length - 1) : -Q.o.stake; } else Q.delta = solo ? base : base + (won1 ? 10000 * Q.o.lv : 0);
        if (won1 && !solo) count('wins'); if (m === 'time' && t[me] > int(D.best.time)) { if (D.best.time) Q.bonus.push('🎉 빨리 찾기 내 최고 기록!'); D.best.time = t[me]; }
      }
      if (Q.o.pot) { Q.delta = POT.gain(Q.o.pot, Q.pl, Q.win || [], Q.o.stake, me); POT.pay(Q.o.pot, Q.delta, Q.bonus); } else if (Q.delta) pay(Q.delta); save();
    }
    Q.over = true; bgm(false); go('over'); const q = Q; setTimeout(() => { if (Q === q) { q.fin = true; A.render(); } }, 250);
  }

  // ---------- 누르기 ----------
  function tap(pane, u, v, x, y) { // u, v: 원래 그림에서의 자리(픽셀)
    if (!Q || Q.ph !== 'play' || mySlot() < 0 || S().spsheet || S().exitModal || Q.done) return; const n = now(), me = mySlot(), p = P(Q.r); if (Q.lock > n) { snd.touch(); return; }
    const box = root.querySelector('.sp-pane').getBoundingClientRect(), px = p.p.w / box.width / Q.v.z, need = 24 * px; let b = -1, bd = 1e9, old = false;
    p.d.forEach((d, i) => { const dx = Math.max(0, Math.abs(u - d.x - d.w / 2) - Math.max(d.w / 2 + 6 * px, need)), dy = Math.max(0, Math.abs(v - d.y - d.h / 2) - Math.max(d.h / 2 + 6 * px, need)); if (dx || dy) return; if (taken(i)) { old = true; return; } const k = Math.hypot(u - d.x - d.w / 2, v - d.y - d.h / 2); if (k < bd) { bd = k; b = i; } });
    if (b >= 0) {
      const m = Q.f[me][Q.r] = Q.f[me][Q.r] || {}; m[b] = Math.max(0, el()); Q.cnt[me]++; Q.combo = n - (Q.hitAt || 0) < 6000 ? Q.combo + 1 : 1; Q.hitAt = n; if (Q.hintI === b) Q.hintI = null;
      snd.find(Q.combo - 1); vib(Q.combo > 1 ? [18, 30, 18] : 22); burst(x, y, Q.combo); fly(x, y, b); pop(x, y, Q.combo > 1 ? `${Q.combo}연속!` : ['찾았다!', '좋아요!', '그거예요!'][n % 3], Q.combo > 1 ? 'sp-g' : ''); collect(p.p, p.d[b].n); marks(); push(); hud();
    } else if (!old) {
      Q.combo = 0; Q.mi[me]++; count('miss'); snd.miss(); vib([50, 40, 50]); if (!co()) Q.lock = n + LOCK; cross(pane, u, v); pop(x, y, co() ? `-${MISS}초` : '땡!', 'sp-b'); root.querySelector('.sp-stage').animate([0, -9, 8, -6, 4, 0].map(k => ({ transform: `translateX(${k}px)` })), { duration: 320 }); push(); hud();
    }
  }
  const taken = i => Q.o.m === 'time' ? ((Q.f[mySlot()] || [])[Q.r] || {})[i] != null : !!owner(Q.r, i), who = i => Q.o.m === 'time' ? mySlot() : owner(Q.r, i).s;
  function hint() {
    if (!Q || Q.ph !== 'play' || Q.hints <= 0 || mySlot() < 0) return; const i = P(Q.r).d.findIndex((_, k) => !taken(k)); if (i < 0 || Q.hintI === i) return; Q.hints--; Q.hintI = i; view(1); snd.hint(); vib(15); root.querySelectorAll('.sp-hint').forEach(e => e.remove());
    [0, 1].forEach(k => { const e = mark(k, P(Q.r).d[i], 'sp-hint', ''); setTimeout(() => e.remove(), 3200); }); setTimeout(() => { if (Q && Q.hintI === i) Q.hintI = null; }, 3200); hud();
  }

  // ---------- 키우기와 움직이기: 두 그림이 늘 같이 움직인다 ----------
  const ptr = new Map(); let pin = null;
  const flipped = k => k === 1 && Q.o.m === 'mirror';
  function view(z, x = 0, y = 0) { const m = 1 - 1 / z; Q.v = { z, x: Math.max(0, Math.min(m, x)), y: Math.max(0, Math.min(m, y)) }; root.querySelectorAll('.sp-in').forEach((e, k) => { const vx = flipped(k) ? m - Q.v.x : Q.v.x; e.style.transform = `translate(${-vx * z * 100}%,${-Q.v.y * z * 100}%) scale(${z})`; }); root.querySelector('[data-sp=zoom]')?.classList.toggle('on', z > 1); }
  const at = (pane, cx, cy) => { const b = pane.getBoundingClientRect(), k = +pane.dataset.p, v = Q.v; let fx = (cx - b.left) / b.width; if (flipped(k)) fx = 1 - fx; return { k, fx, fy: (cy - b.top) / b.height, u: v.x + fx / v.z, v: v.y + (cy - b.top) / b.height / v.z }; };
  const zoomAt = (q, z) => { z = Math.max(1, Math.min(4, z)); view(z, q.u - q.fx / z, q.v - q.fy / z); };
  function ghost(pane, e) { const g = root.querySelectorAll('.sp-dot'), q = pane && at(pane, e.clientX, e.clientY); g.forEach((d, k) => { d.hidden = !q || k === q.k; if (!d.hidden) { d.style.left = (flipped(k) !== flipped(q.k) ? 1 - (flipped(q.k) ? 1 - q.fx : q.fx) : q.fx) * 100 + '%'; d.style.top = q.fy * 100 + '%'; } }); } // 다른 그림의 같은 자리를 점으로 보여 준다
  function down(e) { const p = e.target.closest('.sp-pane'); if (!p || e.button > 0) return; e.preventDefault(); ptr.set(e.pointerId, { p, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: now(), v: Q.v }); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; a.no = b.no = true; pin = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: Q.v.z, q: at(a.p, (a.x + b.x) / 2, (a.p === b.p ? (a.y + b.y) / 2 : a.y)) }; } if (Q.ph === 'play') ghost(p, e); }
  function move(e) {
    const a = ptr.get(e.pointerId); if (!a) { if (e.pointerType === 'mouse') { const p = e.target.closest && e.target.closest('.sp-pane'); ghost(Q.ph === 'play' ? p : null, e); } return; } a.x = e.clientX; a.y = e.clientY;
    if (ptr.size === 2 && pin) { const [p, q] = [...ptr.values()], z = Math.max(1, Math.min(4, pin.z * Math.hypot(p.x - q.x, p.y - q.y) / pin.d)), m = at(p.p, (p.x + q.x) / 2, p.p === q.p ? (p.y + q.y) / 2 : p.y); view(z, pin.q.u - m.fx / z, pin.q.v - m.fy / z); return; }
    if (Math.hypot(a.x - a.sx, a.y - a.sy) > 11) a.no = a.mv = true;
    if (a.mv && ptr.size === 1 && a.v.z > 1) { const b = a.p.getBoundingClientRect(); view(a.v.z, a.v.x - (a.x - a.sx) / b.width / a.v.z * (flipped(+a.p.dataset.p) ? -1 : 1), a.v.y - (a.y - a.sy) / b.height / a.v.z); } if (Q.ph === 'play') ghost(a.p, e);
  }
  function up(e) { const a = ptr.get(e.pointerId); if (!a) return; ptr.delete(e.pointerId); if (ptr.size < 2) pin = null; if (e.pointerType !== 'mouse') ghost(null); if (e.type !== 'pointerup' || a.no) { ptr.forEach(q => { q.no = true; }); return; } const q = at(a.p, a.sx, a.sy), p = P(Q.r).p; tap(q.k, q.u * p.w, q.v * p.h, a.sx, a.sy); }

  // ---------- 그리기 ----------
  function paint() { // 바탕에 바뀐 조각을 붙여 두 그림을 만든다
    const p = P(Q.r), cs = root && root.querySelectorAll('.sp-pane canvas'); if (!cs || p.ok !== 2) return; fit(); Q.drawn = Q.r; Q.shown = new Set();
    cs.forEach((c, k) => { c.width = p.p.w; c.height = p.p.h; const g = c.getContext('2d'); if (p.flip !== flipped(k)) { g.translate(p.p.w, 0); g.scale(-1, 1); } g.translate(-p.x0, 0); g.drawImage(p.im[0], 0, 0); p.d.forEach(d => { if (d.s === k) { const q = d.q; g.drawImage(p.im[1], q[5], q[6], q[3], q[4], q[1], q[2], q[3], q[4]); } }); }); view(1); root.querySelectorAll('.sp-marks').forEach(e => { e.textContent = ''; });
  }
  function fit() { // 두 그림을 가장 크게 놓을 수 있는 쪽으로 (위아래 또는 나란히). 남는 너비만큼 그림의 양옆을 더 보여 준다
    const s = root && root.querySelector('.sp-stage'); if (!s || !s.clientWidth) return; const q = P(Q.r), h = q.p.h, W = s.clientWidth, H = s.clientHeight, g = 6, k = (w, t) => Math.min(t / h, w / q.cw), a = k(W, (H - g) / 2), b = k((W - g) / 2, H), side = b > a, z = side ? b : a;
    if (G.frame(q, (side ? (W - g) / 2 : W) / z)) Q.drawn = -1; s.classList.toggle('side', side); s.style.setProperty('--w', Math.floor(q.p.w * z) + 'px'); s.style.setProperty('--h', Math.floor(h * z) + 'px');
  }
  const LOOP = 'M9 55C3 24 30 3 60 6C90 9 101 37 96 61C91 88 58 99 33 94C11 89 0 66 12 38';
  function mark(k, d, cls, col, label) {
    const p = P(Q.r).p, e = document.createElement('div'), w = Math.max(d.w + 26, 110), h = Math.max(d.h + 26, 110), x = d.x + d.w / 2 - w / 2; e.className = 'sp-mk ' + cls; e.style.cssText = `left:${(flipped(k) ? p.w - x - w : x) / p.w * 100}%;top:${(d.y + d.h / 2 - h / 2) / p.h * 100}%;width:${w / p.w * 100}%;height:${h / p.h * 100}%;--c:${col || ''}`;
    e.innerHTML = `<svg viewBox="-6 -6 112 112" preserveAspectRatio="none"><path d="${LOOP}" pathLength="1"/><path d="${LOOP}" pathLength="1"/></svg>${label || ''}`; root.querySelectorAll('.sp-marks')[k].append(e); return e;
  }
  function marks() { // 찾은 곳에 동그라미
    if (!root || Q.drawn !== Q.r) return; const p = P(Q.r), end = Q.ph === 'res', me = mySlot();
    p.d.forEach((d, i) => {
      const t = taken(i), key = i + (t ? ':' + who(i) : ':x'); if (!t && !end || Q.shown.has(key)) return; const s = t ? who(i) : -1, before = [...Q.shown].some(x => x.startsWith(i + ':')); Q.shown.add(key); if (before) root.querySelectorAll(`.sp-mk[data-i="${i}"]`).forEach(e => e.remove());
      const mine = s === me || s < 0 || Q.pl.length < 2; [0, 1].forEach(k => { mark(k, d, t ? mine ? 'me' : 'ot' : 'no', t ? mine ? '#ff2d55' : A.colorOf(s) : '#fff', t && !mine ? `<b>${A.faceOf(s)}</b>` : '').dataset.i = i; });
      if (t && !mine && !end) { snd.other(); Q.dirty = true; }
    });
  }
  const fx = () => root && root.querySelector('.sp-fx'), rel = (x, y) => { const b = root.getBoundingClientRect(); return [x - b.left, y - b.top]; };
  function burst(x, y, n) { const f = fx(); if (!f) return; [x, y] = rel(x, y); const C = ['#ffd43b', '#ff8fa3', '#74c0fc', '#8ce99a', '#fff'], m = 12 + Math.min(4, n) * 4; for (let i = 0; i < m; i++) { const e = document.createElement('i'), a = Math.PI * 2 * i / m + Math.random() * .4, r = 42 + Math.random() * 62; e.textContent = i % 3 ? '' : '★'; e.style.cssText = `left:${x}px;top:${y}px;background:${i % 3 ? C[i % 5] : 'none'};color:${C[i % 5]}`; f.append(e); e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(1.25) rotate(160deg)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * r * 1.15}px,${Math.sin(a) * r + 34}px) scale(.2)`, opacity: 0 }], { duration: 620 + Math.random() * 220, easing: 'cubic-bezier(.15,.8,.4,1)' }).onfinish = () => e.remove(); } }
  function pop(x, y, s, cls) { const f = fx(); if (!f) return; const W = root.clientWidth; [x, y] = rel(x, y); const e = document.createElement('b'); e.className = 'sp-pop ' + cls; e.textContent = s; e.style.cssText = `left:${Math.max(64, Math.min(W - 64, x))}px;top:${y - 26}px`; f.append(e); setTimeout(() => e.remove(), 900); }
  function fly(x, y, i) { const f = fx(), t = root.querySelectorAll('.sp-slots i')[i]; if (!f || !t) return; const b = t.getBoundingClientRect(), [x0, y0] = rel(x, y), [x1, y1] = rel(b.left + b.width / 2, b.top + b.height / 2), e = document.createElement('u'); e.textContent = '⭐'; e.style.cssText = `left:${x0}px;top:${y0}px`; f.append(e); e.animate([{ transform: 'translate(-50%,-50%) scale(.4)' }, { transform: `translate(calc(-50% + ${(x1 - x0) * .25}px),calc(-50% - 34px)) scale(1.7)`, offset: .35 }, { transform: `translate(calc(-50% + ${x1 - x0}px),calc(-50% + ${y1 - y0}px)) scale(.8) rotate(360deg)` }], { duration: 560, easing: 'ease-in-out' }).onfinish = () => { e.remove(); snd.star(); hud(); root?.querySelectorAll('.sp-slots i')[i]?.animate([{ transform: 'scale(1.7)' }, { transform: 'scale(1)' }], { duration: 260 }); }; }
  function cross(k, u, v) { const p = P(Q.r).p, e = document.createElement('div'); e.className = 'sp-x'; e.textContent = '✕'; e.style.cssText = `left:${(flipped(k) ? 1 - u / p.w : u / p.w) * 100}%;top:${v / p.h * 100}%`; root.querySelectorAll('.sp-marks')[k].append(e); setTimeout(() => e.remove(), 750); }
  function confetti() { const f = fx(); if (!f) return; const W = root.clientWidth, H = root.clientHeight, C = ['#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7', '#da77f2']; for (let i = 0; i < 42; i++) { const e = document.createElement('i'); e.className = 'cf'; e.style.cssText = `left:${Math.random() * W}px;top:-16px;background:${C[i % 5]}`; f.append(e); e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 120}px,${H * (.55 + Math.random() * .5)}px) rotate(${Math.random() * 900}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 900, delay: Math.random() * 250, easing: 'cubic-bezier(.3,.3,.6,1)', fill: 'backwards' }).onfinish = () => e.remove(); } }

  const html = (sel, h) => { const e = root.querySelector(sel); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } return e; }, face = (s, ex) => `<span class="qz-face">${A.faceOf(s, ex)}</span>`, title = () => { const m = MODES[Q.o.m]; return `${m.i} ${Q.o.m === 'stage' ? `${Q.o.st + 1}단계` : m.n}`; };
  function render() {
    const app = A.app; root = app.querySelector('.sp');
    if (!root || root.dataset.gid !== Q.gid) {
      const pane = k => `<div class="sp-pane" data-p="${k}"><div class="sp-in"><canvas></canvas><div class="sp-marks"></div></div><i class="sp-dot" hidden></i></div>`;
      app.innerHTML = `<div class="qz sp" data-gid="${esc(Q.gid)}"><div class="top slim"></div><div class="qz-p"><div class="qz-name"></div><div class="qz-chips"></div></div><div class="sp-bar"><div class="sp-slots"></div><i class="qz-time"></i><b class="sp-sec"></b></div><div class="sp-stage">${pane(0)}${pane(1)}<div class="sp-ice" hidden>잠깐!</div><div class="sp-over" hidden></div></div><div class="sp-btns"></div><div class="sp-fx"></div><div class="qz-count" hidden></div></div>`; root = app.firstElementChild; Q.drawn = -1;
    }
    const res = Q.fin && !S().spsheet; for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(res && e === Q.resEl)) e.remove(); }
    html('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><button class="sndbtn" data-sp="sheet:how" aria-label="놀이 방법">❔</button><i class="tg-gap"></i>${A.sndBtn()}`);
    const cnt = root.querySelector('.qz-count'); cnt.hidden = Q.ph !== 'count'; if (!cnt.hidden) html('.qz-count', `<small>${title()}</small><b>${Math.max(1, Math.min(3, Math.ceil((T_COUNT - (now() - Q.at)) / 1000)))}</b><p>${MODES[Q.o.m].how[0]}</p>`);
    const ov = root.querySelector('.sp-over'); let h = ''; const p = P(Q.r);
    if (Q.ph === 'intro') h = `<div class="sp-in2"><small>${Q.N < 60 ? `그림 ${Q.r + 1} / ${Q.N}` : `${Q.r + 1}번째 그림`}</small><b>${esc(p.p.n)}</b><em>다른 곳 ${p.d.length}군데</em>${duel() && Q.N > 1 && Q.r === Q.N - 1 ? '<strong>마지막 그림!</strong>' : ''}</div>`;
    else if (Q.ph === 'res') h = `<div class="sp-done">${Q.o.m === 'time' || full(Q.r) ? (Q.o.m === 'coop' ? `모두 찾았어요!<small>+${GAIN}초</small>` : '모두 찾았어요!') : '시간 끝!'}</div>`;
    ov.hidden = !h; ov.className = 'sp-over sp-o-' + Q.ph; html('.sp-over', h); fit(); if (Q.drawn !== Q.r) paint(); marks(); hud(); if (res) result(); sheets();
  }
  function hud() {
    if (!root || !root.isConnected || !Q) return; const p = P(Q.r), many = Q.pl.length > 1, me = mySlot(), [s, T] = left(), pre = Q.ph === 'count' || Q.ph === 'intro' && Q.o.m !== 'time' && !co(), sec = Math.ceil(pre ? T : s), act = Q.ph === 'play';
    html('.qz-name', `<b>${title()}</b><span>${co() && Q.o.m !== 'coop' && Q.o.m !== 'one' ? '' : G.LEVELS[Q.o.lv] + ' · '}${Q.N < 60 ? `그림 ${Q.r + 1} / ${Q.N}` : `${Q.r + 1}번째 그림`}</span>`);
    html('.sp-slots', p.d.map((_, i) => { const t = Q.ph !== 'count' && taken(i), w = t ? who(i) : 0; return `<i class="${t ? 'on' : ''}" style="--c:${t ? (w === me || !many ? '#ffd43b' : A.colorOf(w)) : ''}">${t ? '★' : ''}</i>`; }).join(''));
    const tm = root.querySelector('.qz-time'); tm.style.setProperty('--p', Math.min(1, (pre ? T : s) / T).toFixed(3)); const hot = act && s <= 10; tm.classList.toggle('hot', s <= 10); root.classList.toggle('hot', hot); const e = root.querySelector('.sp-sec'), tx = sec > 99 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : sec + '초'; if (e.textContent !== tx) e.textContent = tx;
    const ice = root.querySelector('.sp-ice'), iced = act && Q.lock > now(); if (ice.hidden === iced) ice.hidden = !iced;
    const ch = root.querySelector('.qz-chips'); ch.hidden = !many; if (many) { const t = totals(), lead = Math.max(...Object.values(t)), l = here(); html('.qz-chips', Q.pl.map(x => `<div class="qz-chip${x === me ? ' me' : ''}${t[x] === lead && lead > 0 && !co() ? ' first' : ''}" style="--pc:${A.colorOf(x)}">${face(x)}<span>${esc(nm(x))}</span><b>${!isCpu(x) && !l.includes(x) ? '나갔어요' : t[x] + (duel() ? '점' : '곳')}</b></div>`).join('')); }
    const tip = me < 0 ? '이번 판은 구경해요' : Q.o.m === 'mirror' ? '아래는 거울 그림이에요' : '다른 곳을 누르세요'; html('.sp-btns', `<button data-sp="zoom" class="${Q.v.z > 1 ? 'on' : ''}">🔍 ${Q.v.z > 1 ? '원래대로' : '크게'}</button><span>${tip}</span>${co() ? `<button data-sp="hint" ${Q.hints > 0 && act ? '' : 'disabled'}>💡 힌트 ${Q.hints}</button>` : ''}`);
  }

  // ---------- 결과 ----------
  function result() {
    const rs = Q.rows, me = mySlot(), solo = rs.length < 2, c = co(), m = Q.o.m, mine = rs.find(r => r.me), kind = !mine ? null : c ? (m === 'coop' || Q.clear ? 'win' : 'lose') : solo ? 'win' : !Q.win ? (mine.k === rs[0].k ? 'draw' : 'lose') : Q.win.includes(me) ? 'win' : 'lose';
    if (kind && !Q.sfx) { Q.sfx = true; A.playResultFX(kind, A.myChar()); }
    const head = c || solo ? `<div class="qz-win"><span class="qz-face">${A.faceOf(null, kind === 'lose' ? 2 : 5)}</span><h2>${m === 'coop' ? `그림 ${Q.pics}장 성공!` : c ? (Q.clear ? (m === 'stage' ? `${Q.o.st + 1}단계 성공!` : '모두 찾았어요!') : '조금만 더!') : duel() ? `${rs[0].k}점!` : `${rs[0].k}곳 찾았어요!`}</h2>${c && m !== 'coop' && Q.clear ? `<p class="qz-stars">${[1, 2, 3].map(i => `<i class="${i <= Q.stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</p><p class="sub">${Q.leftS}초 남기고 끝!</p>` : m === 'coop' ? `<p class="sub">모두 ${Q.all}곳 찾았어요 · 최고 ${int(D.best.coop)}장</p>` : ''}</div>` : A.banner(kind || 'watch');
    const list = solo ? '' : `<div class="qz-ranks">${rs.map((r, i) => `<div class="rank" style="--pc:${A.colorOf(r.slot)}"><b>${c ? '' : i && r.k === rs[i - 1].k ? '·' : i + 1}</b>${face(r.slot)}<span>${esc(nm(r.slot))}${r.me ? ' (나)' : ''}</span><small>${r.txt}</small></div>`).join('')}</div>`;
    const h = `<div class="modal qz-modal qz-res"><div class="res">${head}${Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : ''}${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}${list}<div class="qz-act"><button class="hint" data-sp="sheet:album">그림 도감</button>${O().host ? '<button class="hint" data-sp="sheet:map">단계 지도</button>' : ''}</div>${O().host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${O().host ? `<button class="btn" id="hostGo">${m === 'stage' && Q.clear ? '다음 단계' : c && m !== 'coop' && !Q.clear ? '다시 도전' : '한 판 더'}</button>` : ''}</div></div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === h) return; if (Q.resEl) Q.resEl.remove(); A.app.insertAdjacentHTML('beforeend', h); Q.resEl = A.app.lastElementChild; Q.resHtml = h;
  }

  // ---------- 대기실과 창 ----------
  function optionCard(host) {
    const q = opt(), m = MODES[q.m], hp = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = hp && hp.presence.c && hp.presence.c.q, gm = c && PICK.includes(c.m) && MODES[c.m], dot = D.att.last !== today();
    const seg = (k, l, cur, f) => `<div class="qz-seg">${l.map(v => `<button class="${v === cur ? 'on' : ''}" data-sp="${k}:${v}">${f(v)}</button>`).join('')}</div>`, menu = [['map', '🗺️', '단계 지도'], ['daily', '📅', '오늘 그림'], ['album', '🖼️', '도감'], ['rec', '🏅', '내 기록'], ['set', '⚙️', '설정']], rows = (['race', 'mirror'].includes(q.m) ? `<span>그림 수</span>${seg('n', ROUNDS, q.n, v => v)}` : '') + (!multi() && !m.co ? `<span>컴퓨터</span>${seg('cpu', [0, 1, 2, 3], q.cpu, v => v)}` : '');
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-sp="sheet:mode"><b>${m.i}</b><span><strong>${m.n}</strong><small>${m.d}</small></span><em>바꾸기</em></button>${seg('lv', [1, 2, 3], q.lv, v => G.LEVELS[v])}${rows ? `<div class="sp-nums">${rows}</div>` : ''}` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n} · ${G.LEVELS[int(c.lv, 1, 3)]}` : '방장이 시작하면 바로 열려요.'}</p>`}<div class="qz-menu sp-menu">${menu.map(([k, i, n]) => `<button data-sp="sheet:${k}"><b>${i}</b>${n}${k === 'daily' && dot ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  const sheet = (t, body) => `<div class="modal qz-modal" role="dialog" aria-label="${t}"><div class="res qz-sheet"><header><h2>${t}</h2><button class="qz-x" data-sp="sheet:" aria-label="닫기">✕</button></header>${body}</div></div>`, V = { map: -1 }, thumb = p => `<img src="img/spot/${p.id}-t.webp" alt="" loading="lazy">`;
  const SHEETS = {
    mode: () => sheet('어떻게 놀까요?', `<div class="qz-modes">${PICK.map(k => `<button class="${opt().m === k ? 'on' : ''}" data-sp="mode:${k}"><b>${MODES[k].i}</b><span>${MODES[k].n}</span><small>${MODES[k].d}</small></button>`).join('')}</div>`),
    how: () => { const k = Q ? Q.o.m : opt().m; return sheet(`${MODES[k].i} ${MODES[k].n}`, `<ol class="tp-how">${MODES[k].how.map(x => `<li>${x}</li>`).join('')}<li>두 손가락으로 벌리면 두 그림이 같이 커져요.</li></ol><button class="btn" data-sp="sheet:">${Q && Q.ph === 'count' ? '시작!' : '알겠어요'}</button>`); },
    map: can => { const cur = nextStage(); if (V.map < 0) V.map = Math.floor(cur / 10); const lo = V.map * 10; return sheet('단계 지도', `<div class="sp-map">${Array.from({ length: 10 }, (_, i) => lo + i).map(n => { const x = G.stage(n), s = D.stage[n] || 0; return `<button class="${n === cur ? 'cur' : ''}" data-sp="stage:${n}" ${n > cur || !can ? 'disabled' : ''}>${thumb(PICS[x.q[0]])}<b>${n + 1}</b>${x.big ? '<u>석 장</u>' : ''}<em>${n > cur ? '🔒' : s ? '★'.repeat(s) + '☆'.repeat(3 - s) : '도전!'}</em></button>`; }).join('')}</div><div class="qz-pager"><button data-sp="page:-1" ${V.map ? '' : 'disabled'} aria-label="앞쪽">◀</button><span>⭐ ${stars()}개</span><button data-sp="page:1" ${V.map < Math.floor(cur / 10) + 1 ? '' : 'disabled'} aria-label="뒤쪽">▶</button></div>`); },
    daily: can => { const x = G.daily(today()), ok = D.att.last === today(); return sheet('오늘의 그림', `<div class="sp-day">${x.q.map(i => `<span>${thumb(PICS[i])}${esc(PICS[i].n)}</span>`).join('')}</div><p class="sub">${ok ? `오늘 트로피를 받았어요. ${D.att.run}일째 이어 가는 중!` : '150초 안에 석 장을 모두 찾으면 트로피와 상금을 받아요.'}</p>${can ? `<button class="btn" data-sp="daily">${ok ? '다시 하기' : '도전하기'}</button>` : '<p class="sub">방장이 대기실에서 시작할 수 있어요.</p>'}`); },
    album: can => sheet('그림 도감', `<p class="sub">찾아 본 곳이 모여요. 한 장을 다 모으면 2만원!${can ? ' 그림을 누르면 그 그림으로 해요.' : ''}</p><div class="sp-album">${PICS.map((p, i) => { const g = gotOf(p); return `<button data-sp="one:${i}" ${can ? '' : 'disabled'} class="${g >= p.d.length ? 'full' : ''}">${thumb(p)}<span>${esc(p.n)}</span><small>${g >= p.d.length ? '⭐ 완성' : `${g} / ${p.d.length}`}</small></button>`; }).join('')}</div>`),
    rec: () => sheet('내 기록', `<div class="qz-list">${[['찾은 곳', int(D.n.find).toLocaleString() + '곳'], ['단계 지도', `${Object.keys(D.stage).length}단계 · 별 ${stars()}개`], ['빨리 찾기 최고', int(D.best.time) + '곳'], ['힘 합치기 최고', int(D.best.coop) + '장'], ['대결에서 이긴 횟수', int(D.n.wins) + '번'], ['도감 완성', `${Object.keys(D.full).length} / ${PICS.length}장`]].map(([n, v]) => `<div class="qz-row"><span><b>${n}</b></span><strong>${v}</strong></div>`).join('')}</div>`),
    set: () => sheet('틀린그림찾기 설정', `<div class="qz-set">${[['bgm', '놀이 중 배경음악'], ['vib', '진동']].map(([k, n]) => `<label>${n}</label><div class="qz-seg">${['끄기', '켜기'].map((t, i) => `<button class="${D[k] === i ? 'on' : ''}" data-sp="set:${k}:${i}">${t}</button>`).join('')}</div>`).join('')}</div><p class="sub">아이폰은 진동이 안 될 수 있어요. 그림은 AI(제미나이)로 만들었어요.</p>`)
  };
  let shut = '';
  function sheets() { const k = S().spsheet; if (!k) { shut = ''; return; } const can = !!(O() && O().host && O().slot >= 0 && (S().screen === 'lobby' || Q && Q.ph === 'over')), old = A.app.querySelector('.qz-sheet'), top = shut === k && old ? old.scrollTop : 0; if (!own(SHEETS, k)) { S().spsheet = ''; return; } A.app.insertAdjacentHTML('beforeend', SHEETS[k](can)); if (shut === k) { A.app.lastElementChild.classList.add('still'); if (top) A.app.lastElementChild.firstElementChild.scrollTop = top; } shut = k; }
  function act(k, a, b) {
    const s = S(), idle = !Q || Q.ph === 'over', hot = () => { s.spsheet = ''; A.sfx()?.btn(); };
    if (k === 'zoom') { if (Q.v.z > 1) view(1); else view(2, .25, .25); A.sfx()?.lift(); hud(); return; } if (k === 'hint') { hint(); return; }
    if (k === 'sheet') { s.spsheet = a || ''; if (a === 'map') V.map = -1; A.sfx()?.btn(); } else if (k === 'mode') { if (!PICK.includes(a)) return; setOpt({ m: a }); hot(); } else if (['lv', 'n', 'cpu'].includes(k)) { setOpt({ [k]: +a }); A.sfx()?.btn(); } else if (k === 'page') { V.map = Math.max(0, V.map + +a); A.sfx()?.btn(); }
    else if (k === 'set') { if (!['bgm', 'vib'].includes(a)) return; D[a] = +b; save(); if (a === 'bgm') bgm(!!Q && !Q.over); else vib(30); A.sfx()?.tick(); }
    else if (k === 'stage') { if (!idle || +a > nextStage()) return; hot(); hostStart({ m: 'stage', st: +a }); return; } else if (k === 'daily') { if (!idle) return; hot(); hostStart({ m: 'daily' }); return; } else if (k === 'one') { if (!idle || !PICS[a]) return; hot(); hostStart({ m: 'one', q: [+a] }); return; } else return; A.render();
  }
  window.SpotUI = {
    init(api) {
      A = api; esc = A.esc; const s = A.store.get('spotm', null) || {}; D = JSON.parse(JSON.stringify(BLANK)); Object.keys(D).forEach(k => { if (s[k] != null) D[k] = D[k] && typeof D[k] === 'object' ? Object.assign(D[k], s[k]) : s[k]; });
      const on = () => Q && root && S().screen === 'spot' && !S().spsheet; A.app.addEventListener('click', e => { const t = e.target.closest('[data-sp]'); if (t && !t.disabled) { const [k, a, b] = t.dataset.sp.split(':'); act(k, a, b); } });
      A.app.addEventListener('pointerdown', e => { if (on()) down(e); }); addEventListener('pointermove', e => { if (on()) move(e); }, { passive: true }); ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { if (on()) up(e); else ptr.delete(e.pointerId); }));
      A.app.addEventListener('wheel', e => { const p = on() && e.target.closest('.sp-pane'); if (!p) return; e.preventDefault(); zoomAt(at(p, e.clientX, e.clientY), Q.v.z * (e.deltaY < 0 ? 1.25 : .8)); hud(); }, { passive: false }); A.app.addEventListener('contextmenu', e => { if (e.target.closest('.sp')) e.preventDefault(); });
    },
    get active() { return !!Q && !Q.over; }, MODES, hostStart, follow, drop, merge, render, optionCard, sheets, presence, clean, staked: (m = opt().m) => !MODES[m].co, learn() {}, meta: () => null, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv }; },
    closeSheet() { if (!S().spsheet) return false; S().spsheet = ''; return true; }, _q: () => Q
  };
  const ICON = `<svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#2b2140" stroke-width="2.5" stroke-linejoin="round"><rect x="4" y="5" width="42" height="25" rx="5" fill="#a5d8ff"/><path d="M5 27 17 15l9 8 7-5 12 10-3 2H8z" fill="#69db7c"/><rect x="4" y="34" width="42" height="25" rx="5" fill="#a5d8ff"/><path d="M5 56 17 44l9 8 7-5 12 10-3 2H8z" fill="#69db7c"/></g><circle cx="37" cy="12" r="4" fill="#ffd43b"/><circle cx="43" cy="42" r="12" fill="rgba(255,255,255,.55)" stroke="#ff2d55" stroke-width="5"/><path d="m52 51 8 9" stroke="#2b2140" stroke-width="7" stroke-linecap="round"/></svg>`;
  window.MG.games = Object.assign({ spot: { name: '틀린그림찾기', max: 4, min: 1, icon: ICON, desc: '두 그림에서 다른 곳을 찾아요. 그림 25장' } }, window.MG.games);
})();
