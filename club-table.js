// 숫자 타일 · 주사위 · 원카드 · 과일 종 · 비밀 숫자: 차례 진행, 온라인 맞추기, 컴퓨터 자리, 시간. 규칙은 numt-core.js 와 party-core.js, 화면은 numt-ui.js 와 party-ui.js, 판 시작과 끝은 club-ui.js
// 온라인: 숫자 타일은 지금 상태 전체를, 나머지는 지금까지의 수 목록 전체를 접속 정보(cq)에 싣는다. 자기 차례의 수는 자기가, 컴퓨터와 빈자리의 수는 방장이 붙인다.
(function () {
  const TM = window.TABLE_META, N = window.NUMT, P = window.PARTY, VIEW = window.TABLE_VIEW = {}; let X, A, M, Q = null;
  const has = g => TM.KINDS.includes(g), now = () => Date.now(), range = n => Array.from({ length: n }, (_, i) => i), solo = () => !!Q.D.solo, log = () => Q.g !== 'numt', core = () => P.CORE[Q.g];
  const humans = () => Q.pl.filter(s => !X.isCpu(s)), many = () => humans().length > 1, seat = () => Q.seat, slot = i => Q.pl[i], cpu = i => X.isCpu(Q.pl[i]);

  // ---------- 판 만들기 ----------
  function launch(g, o, m, lv, hs) {
    const D = TM.MODES[g][m], pl = hs.slice(), stage = o.stage >= 0 || o.daily; let sides = 0;
    if (D.solo) return { pl, sd: pl.map(() => 0), opt: {} };
    if (D.pl === 'one') { pl.splice(1); pl.push(90 + (o.sv || 0) % 5); } else if (D.pl === 'team') { for (let i = 0; pl.length < 4; i++) pl.push(90 + i); sides = 1; }
    else if (D.pl === 'co') { if (D.foes) { pl.length = 0; if (hs.length < 2) pl.push(hs[0], 90, 92, 91); else hs.forEach((s, i) => { pl.push(s); if (i < 2) pl.push(90 + i); }); const us = pl.map(s => s === 92 || !X.isCpu(s) ? 0 : 1); return { pl, sd: us, opt: {} }; } }
    else { const want = Math.max(stage ? o.boss ? 2 : 3 : Math.min(4, o.n), D.min || 2, hs.length); for (let i = 0; pl.length < want; i++) pl.push(90 + i); }
    if (D.maxn && pl.length > D.maxn && hs.length <= D.maxn) pl.length = D.maxn; return { pl, sd: pl.map((_, i) => sides ? i % 2 : D.pl === 'co' ? 0 : i % 4), opt: {} };
  }
  const clean = () => ({});
  function begin(q) {
    Q = q; Object.assign(q, { log: [], turnAt: now(), botAt: null, away: {}, peers: {}, tip: null, endAt: 0, fx: null, streak: 0, rings: {}, said: '' }); const sides = q.D.pl === 'team' || q.D.pl === 'co', c = { rule: q.D.rule || q.m, seed: q.seed, n: q.pl.length, lv: q.lv, sd: sides ? q.sd : null };
    if (solo()) { q.t0 = now() + (many() ? 3200 : 0); VIEW[q.g].solo.begin(q); return; } q.cfg = log() ? P.cfgOf(q.g, c) : N.cfgOf(c); q.st = log() ? P.replay(core(), q.cfg, []) : N.init(q.cfg); q.turnAt = now() + 900; X.sfx()?.dealBurst(6); if (VIEW[q.g].begin) VIEW[q.g].begin(q);
  }
  const drop = () => { if (Q) { clearTimeout(Q.endT); if (VIEW[Q.g].drop) VIEW[Q.g].drop(); } Q = null; };

  // ---------- 주고받기 ----------
  function presence() { if (solo()) return { v: Q.score || 0, d: Q.done || 0, f: Q.fail || 0 }; const o = log() ? { l: Q.log.join(',') } : { q: Q.st.seq, s: N.snap(Q.st) }; if (Q.rs) o.r = 1; if (Q.ringMs) o.k = Q.ringMs; return o; }
  function merge(ps) {
    if (solo()) { ps.forEach(p => { const z = p.presence.cq; if (Q.pl.includes(p.presence.s)) Q.peers[p.presence.s] = { v: X.int(z.v, 0, 99), d: X.int(z.d), f: X.int(z.f, 0, 1) }; }); soloCheck(); X.draw(); return; }
    ps.forEach(p => {
      const z = p.presence.cq, h = p.presence.h && !X.O().host; if (!Q.pl.includes(p.presence.s) && !p.presence.h) return;
      if (log()) { if (typeof z.l === 'string' && z.l.length < 5000) { const l = z.l ? z.l.split(',') : [], k = Math.min(l.length, Q.log.length), fits = l.slice(0, k).join() === Q.log.slice(0, k).join(); if (fits && l.length > Q.log.length || !fits && h) { const st = P.replay(core(), Q.cfg, l); if (st.log.length > Q.log.length || h) setSt(st, st.log.slice()); } } if (Array.isArray(z.k)) Q.rings[p.presence.s] = [X.int(z.k[0], 0, 999), X.int(z.k[1], 0, 20000)]; }
      else { const q = X.int(z.q, 0, 9999); if (q > Q.st.seq || q === Q.st.seq && h && z.s !== N.snap(Q.st)) { const st = N.load(Q.cfg, q, z.s); if (st) setSt(st); } }
      if (z.r && !Q.dead[p.presence.s]) quit(p.presence.s);
    }); if (!Q.over) X.draw();
  }
  function setSt(st, l) { const was = Q.st; if (l) Q.log = l; Q.st = st; Q.turnAt = now(); Q.botAt = null; Q.tip = null; Q.pre = 0; const V = VIEW[Q.g]; if (V.changed) V.changed(was, st); if (!st.over && st.turn === seat() && (was.turn !== st.turn) && Q.g !== 'bell') { A.buzz(25); X.sfx()?.tick(); } }
  function post(a) { // 수 하나를 둔다. 안 되는 수면 false
    if (!Q || Q.over || Q.st.over) return false; if (log()) { const st = P.replay(core(), Q.cfg, Q.log.concat(a)); if (st.log.length !== Q.log.length + 1) return false; setSt(st, st.log.slice()); } else { const st = N.play(Q.cfg, Q.st, a); if (!st) return false; setSt(st); } A.pushPresence(); X.draw(); return true;
  }

  // ---------- 차례와 시간 ----------
  const waiting = () => log() ? Q.g === 'onec' && Q.st.wait || Q.g === 'dice2' && !!Q.st.show : !!Q.st.wait, calling = () => Q.g === 'onec' && !!Q.st.call, myTurn = () => !!Q && !Q.over && !solo() && !Q.st.over && !waiting() && !calling() && Q.g !== 'bell' && Q.st.turn === seat() && !Q.dead[slot(seat())];
  const limit = () => (Q.D.time || (many() ? { numt: 90, dice2: 45, onec: 30, code: 60 }[Q.g] || 0 : 0)) * 1000, left = () => Math.max(0, limit() - (now() - Q.turnAt)), pace = ms => (window.MG.fx ? window.MG.fx.ms(ms) : ms);
  const nextAct = () => log() ? 'n' : { k: 'n' }, autoAct = i => log() ? core().auto(Q.cfg, Q.st, i) : { k: 'd' }, botAct = (i, lv) => log() ? core().bot(Q.cfg, Q.st, i, lv) : N.bot(Q.cfg, Q.st, i, lv);
  function tick(t) {
    if (solo()) { VIEW[Q.g].solo.tick(t); return; } const st = Q.st; if (st.over) { if (!Q.endAt) Q.endAt = t; if (t - Q.endAt > (VIEW[Q.g].hold || 900)) finishAll(); return; }
    const idle = t - Q.turnAt; if (idle < 0) return; if (Q.g === 'bell') { VIEW.bell.tick(t); return; } const L = X.lead();
    if (waiting()) { if (L && idle > 6500) post(nextAct()); return; }
    if (calling()) { VIEW.onec.calls(t, idle, L); return; }
    const i = st.turn, bot = cpu(i) || X.gone(slot(i)) || Q.dead[slot(i)];
    if (i === seat() && !bot) { if (limit() && idle > limit()) { A.toast('시간이 다 됐어요', 'warn'); post(autoAct(i)); } return; }
    if (!L) return; if (!bot) { if (limit() && idle > limit() + 4000) post(autoAct(i)); return; }
    if (!Q.botAt) Q.botAt = t + pace(({ numt: 1500, dice2: 1150, onec: 1050, code: 1700 }[Q.g] || 1000) * (.75 + Math.random() * .6)); if (t > Q.botAt) { Q.botAt = null; post(botAct(i, cpu(i) ? X.lvOf(slot(i)) : 5)) || post(autoAct(i)); }
  }
  function quit(s) { // 기권. 사람이 남아 있고 셋 이상이면 그 자리를 컴퓨터가 이어받는다
    Q.dead[s] = true; const alive = humans().filter(x => !Q.dead[x]); if (Q.over) return; if (Q.pl.length > 2 && alive.length) { A.toast(`${A.nameOf(s)}님이 기권해서 컴퓨터가 이어서 해요`); return; }
    const d = Q.sd[Q.pl.indexOf(s)], sides = Q.cfg.sd; X.finish({ wins: Q.co ? [-1] : Q.pl.filter((x, i) => sides ? Q.sd[i] !== d : x !== s), stars: 1, delay: 500 });
  }
  function finishAll() {
    if (Q.over) return; const st = Q.st; let wins = st.win.map(slot); if (Q.co) wins = wins.some(s => !X.isCpu(s)) ? humans() : [-1]; const V = VIEW[Q.g]; X.finish({ wins, stars: 1 + (Q.help ? 0 : 1) + (V.nice && seat() >= 0 && V.nice(st, seat()) ? 1 : 0), pts: 30 + (V.pts && seat() >= 0 ? V.pts(st, seat()) : 0), delay: 700 });
  }

  // ---------- 각자 푸는 놀이의 끝: 누군가 먼저 풀거나, 모두 실패하면 ----------
  function soloEnd(ok) { if (Q.done || Q.fail) return; if (ok) Q.done = Math.max(1, now() - Q.t0); else Q.fail = 1; A.pushPresence(); soloCheck(); X.draw(); }
  function soloCheck() {
    if (Q.over || Q.endT) return; const l = soloRows(), some = l.some(r => r.d), all = l.every(r => r.d || r.f || r.slot !== X.mySlot() && !X.O().peers.some(p => p.presence.s === r.slot && p.presence.gid === Q.gid)); if (!some && !all) return; const q = Q;
    Q.endT = setTimeout(() => { if (Q !== q || Q.over) return; const r = soloRows(), w = r.filter(x => x.d).sort((a, b) => a.d - b.d); Q.pn = Q.score || 0; X.finish({ wins: !w.length ? [-1] : Q.co || Q.pl.length < 2 ? Q.pl : [w[0].slot], stars: VIEW[Q.g].solo.stars ? VIEW[Q.g].solo.stars() : 1, pts: 30, delay: 600 }); }, many() ? 1100 : 700);
  }
  const soloRows = () => Q.pl.map(s => { const me = s === X.mySlot(), z = me ? { v: Q.score || 0, d: Q.done || 0, f: Q.fail || 0 } : Q.peers[s] || { v: 0, d: 0, f: 0 }; return { slot: s, me, v: z.d ? 1e9 - z.d : z.v, d: z.d, f: z.f, txt: z.d ? A.fmt(z.d) : z.f ? '못 풀었어요' : VIEW[Q.g].solo.txt(z.v) }; });

  // ---------- club-ui.js 가 부르는 것들 ----------
  const score = i => log() ? core().score(Q.cfg, Q.st, i) : Q.cfg.r.rounds ? Q.st.total[i] : -N.handSum(Q.st.hands[i]);
  const rows = () => solo() ? soloRows() : Q.pl.map((s, i) => ({ slot: s, side: Q.sd[i], me: s === X.mySlot(), v: score(i) + ((Q.over ? Q.wins || [] : []).includes(s) ? 1e6 : 0), txt: (Q.cfg.sd && !Q.cfg.r.co && Q.D.pl !== 'one' ? Q.sd[i] === Q.sd[Math.max(0, seat())] ? '🤝 ' : '⚔️ ' : '') + VIEW[Q.g].txt(Q.st, i) }));
  const turn = () => !Q || solo() || Q.over || Q.st.over || Q.g === 'bell' ? -1 : calling() ? slot(Q.st.call.i) : slot(Q.st.turn);
  function status() { if (Q.over) return ''; if (solo()) return Q.done ? '다 풀었어요!' : Q.fail ? '결과를 기다려요' : seat() < 0 ? '구경하는 중' : VIEW[Q.g].solo.status(); const V = VIEW[Q.g], s = V.status && V.status(Q.st); return s || (myTurn() ? '내 차례예요' : seat() === Q.st.turn ? '' : `${X.nameOf(slot(Q.st.turn))} 생각 중…`); }
  function foot() { if (Q.over) return Q.shown && Q.hide ? '<div class="qz-helps"><button data-b="back"><b>결과 보기</b></button></div>' : ''; if (seat() < 0) return '<p class="sub light">구경하는 중이에요.</p>'; return solo() ? VIEW[Q.g].solo.foot() : VIEW[Q.g].foot(Q.st); }
  const helpBtn = (t = '💡 힌트') => many() && !Q.co ? '' : `<button data-b="tbhint" ${solo() || myTurn() ? '' : 'disabled'}><b>${t}</b><small>${X.costOf('hint') ? X.costOf('hint').toLocaleString() + '원' : `표 ${M.d.tk.hint}장`}</small></button>`, quitBtn = () => '<button data-b="sheet:quit"><b>🏳️ 기권</b></button>';
  function board(stage) { const V = solo() ? VIEW[Q.g].solo : VIEW[Q.g]; if (!Q.view || Q.view.stage !== stage || Q.view.v !== V) { stage.innerHTML = `<div class="tb ${Q.g} pf-${M.d.use.felt} pb-${M.d.use.back} ts-${M.d.use.tile} ds-${M.d.use.die}${M.d.four ? ' four' : ''}"></div>`; Q.view = { stage, v: V, T: stage.firstElementChild }; V.mount(Q.view.T, stage); } V.sync(Q.view.T, stage); }
  const tip = () => { if (Q.over || Q.st && Q.st.over) return ''; if (seat() < 0) return '구경하는 중이에요'; if (solo()) return Q.done ? '다 풀었어요! 다른 사람을 기다려요' : Q.fail ? '아쉬워요. 다른 사람을 기다려요' : VIEW[Q.g].solo.tip(); return VIEW[Q.g].tip(Q.st); };
  const head = () => Q.over || seat() < 0 || !VIEW[Q.g].head ? '' : VIEW[Q.g].head(), bar = () => !!VIEW[Q.g].bar; // head: 놀이 이름 옆 작은 단추, bar: 설명서까지 아래 한 줄에 넣은 게임
  const call = () => solo() || Q.over || !limit() ? '' : '<i class="cb-gap" id="tbGap"></i>';
  function live($) {
    const e = $.querySelector('#cbTime'), x = A.fmt(Math.max(0, now() - Q.t0)); if (e && e.textContent !== x) e.textContent = x; const g = document.getElementById('tbGap'); if (g) g.style.setProperty('--p', limit() ? (left() / limit()).toFixed(3) : 1);
    if (solo()) { const c = $.querySelector('.qz-count'); c.hidden = now() >= Q.t0; if (!c.hidden) X.html('.qz-count', `<small>${Q.D.i} ${Q.D.n}</small><b>${Math.max(1, Math.min(3, Math.ceil((Q.t0 - now()) / 1000)))}</b><p>${Q.D.d}</p>`); } const V = solo() ? VIEW[Q.g].solo : VIEW[Q.g]; if (V.live) V.live($);
  }
  function act(k, a, b) {
    if (k === 'quit') { X.S().csheet = ''; if (Q.over || seat() < 0) return true; Q.rs = 1; if (solo()) { soloEnd(false); return true; } A.pushPresence(); quit(X.mySlot()); return true; }
    if (k === 'tbnext') { if (waiting()) post(nextAct()); return true; } if (k === 'tbhint') { if (!solo() && !myTurn() || Q.over) return true; const V = solo() ? VIEW[Q.g].solo : VIEW[Q.g]; if (V.canHint && !V.canHint()) return true; if (X.payHelp('hint')) { V.hint(); A.voice()?.say('hint', A.myChar()); } return true; }
    const V = solo() ? VIEW[Q.g].solo : VIEW[Q.g]; return !!(V.act && V.act(k, a, b));
  }
  function record() { if (Q.good && !Q.help) M.count('clean'); if (!solo() && VIEW[Q.g].record && seat() >= 0) VIEW[Q.g].record(Q.st, seat()); if (solo() && VIEW[Q.g].solo.record) VIEW[Q.g].solo.record(); const w = Q.pl.filter(s => s !== X.mySlot()); if (!solo() && Q.pl.length === 2 && w.length === 1) { const p = A.players().find(x => x.presence.s === w[0]), r = X.isCpu(w[0]) ? M.foeRate(Q.lv) : X.int(p && p.presence.cm && p.presence.cm.r, 600, 2600) || 600, z = M.rated(r, Q.good ? 1 : Q.wins.length ? 0 : .5); if (z.up) Q.bonus.push(`🎓 ${z.up}으로 올랐어요!`); Q.rd = z.d; } }
  const headline = () => solo() ? VIEW[Q.g].solo.headline ? VIEW[Q.g].solo.headline() : '' : VIEW[Q.g].headline ? VIEW[Q.g].headline(Q.st) : '';
  function share() { const l = rows().sort((a, b) => b.v - a.v); X.shareCanvas(g => { g.textAlign = 'center'; g.font = '190px sans-serif'; g.fillText(Q.D.i, 450, 470); l.forEach((r, i) => { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(90, 560 + i * 92, 720, 78, 22); g.fill(); g.fillStyle = r.me ? '#ffe066' : '#fff'; g.font = '40px Jua, sans-serif'; g.textAlign = 'left'; g.fillText(X.nameOf(r.slot), 120, 613 + i * 92, 330); g.textAlign = 'right'; g.fillText(r.txt, 780, 613 + i * 92, 330); }); g.textAlign = 'center'; }, 1010); }

  window.ClubTable = {
    has, KINDS: TM.KINDS, MODES: TM.MODES, META: TM.G, VER: g => g === 'numt' ? N.VER * 100 + 1 : P.VER * 100 + 1, launch, clean, begin, drop, presence, merge, tick, live, rows, turn, record, status, headline, board, foot, act, tapCell() {}, share, call, tip, head, bar,
    pause(d) { Q.turnAt += d; Q.t0 += d; if (Q.botAt) Q.botAt += d; if (Q.flipAt) Q.flipAt += d; if (Q.endAt) Q.endAt += d; if (Q.capAt) Q.capAt += d; },
    init(x) { X = x; A = x.A; M = x.M; const T = Object.assign(Object.create(x), { VIEW, post, myTurn, many, seat, slot, cpu, range, pace, left, limit, waiting, calling, soloEnd, helpBtn, quitBtn, core, esc: s => A.esc(s) }); T.beep = beep; Object.values(VIEW).forEach(v => { if (v.init) v.init(T); }); }
  };

  // ---------- 종소리와 주사위 소리 (소리를 끄면 나지 않는다) ----------
  let ac = null; function beep(kind) {
    try { if (!X.sfx() || X.sfx().isMuted()) return; ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime, one = (f, at, d, v, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0008, t + at + d); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + d); };
      if (kind === 'bell') { one(1568, 0, 1.3, .22); one(3136, 0, .8, .1); one(4704, 0, .45, .05); } else if (kind === 'dull') { one(170, 0, .22, .2, 'square'); one(120, .1, .3, .16, 'square'); } else for (let i = 0; i < 7; i++) one(260 + Math.random() * 520, i * .075 + Math.random() * .03, .05, .13, 'triangle'); } catch {}
  }
})();
