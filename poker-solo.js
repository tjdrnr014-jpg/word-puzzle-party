// 포커 땅, 포커 괴물 잡기, 이길 패 고르기, 족보 퀴즈: 각자 같은 문제를 풀고 점수만 주고받는 놀이. 문제와 점수는 poker-core.js, 카드 그림은 club-poker.js
(function () {
  const P = window.POKER; let X, A, M, Q = null; const now = () => Date.now(), fx = ms => window.MG.fx ? window.MG.fx.ms(ms) : ms, QN = 10, RN = 6, LET = 'ABCD';
  const BOSS = [['👾', '젤리 괴물'], ['👹', '빨간 도깨비'], ['🐲', '초록 용']], LIMIT = { grid: 180000, combo: 300000, race: 150000, quiz: 200000 };
  const target = () => Q.m === 'grid' ? 40 + 6 * Q.lv : Q.m === 'race' ? 110 + 14 * Q.lv : Q.m === 'quiz' ? 400 + 35 * Q.lv : 3, humans = () => Q.pl.filter(s => !X.isCpu(s)), multi = () => humans().length > 1;
  function begin(q) {
    Q = q; const s = q.seed; Object.assign(q, { score: 0, step: 0, done: 0, peers: {}, bots: {}, gonAt: {}, best: null, wait: 0, sel: [] }); q.t0 = now() + (multi() ? 3200 : 0);
    if (q.m === 'grid') { q.deck = P.gridDeck(s); q.b = Array(25).fill(-1); } else if (q.m === 'race') { q.r = P.race(s, 0); q.k = 0; q.at = q.t0; q.pk = -1; } else if (q.m === 'quiz') { q.k = 0; q.q = P.quiz(s, 0, q.g === 'holdem2'); q.at = q.t0; q.pk = -1; q.right = 0; }
    else { q.ch = []; q.k = 0; q.sort = 0; fight(); }
    q.pl.forEach((p, i) => { if (!X.isCpu(p)) return; const r = P.rng(s + i * 53 + 1), l = [], lv = X.lvOf(p); let v = 0, t = 0; // 컴퓨터의 점수는 [지난 시간, 점수] 목록으로 미리 정해 둔다
      if (q.m === 'grid') P.gridBot(s, Math.max(1, q.rnd ? lv - i * .5 : lv - i), q.rnd ? i : 0).forEach(x => { t += 2600 + r() * 2200; l.push([t, x]); });
      else if (q.m === 'race') for (let k = 0; k < RN; k++) { const z = P.race(s, k), st = r() < .55 ? 0 : 1, o = z.odds[st], g = r() < .4 + .05 * lv ? o.indexOf(Math.max(...o)) : Math.floor(r() * 4); t += 7000 + r() * 4000; if (z.win.includes(g)) v += P.RPT[st]; l.push([t, v]); }
      else for (let k = 0; k < QN; k++) { t += 6500 + r() * 4000; if (r() < .45 + .045 * lv) v += 55 + Math.floor(r() * (20 + 2.5 * lv)); l.push([t, v]); }
      q.bots[p] = l; });
  }
  const el = () => now() - Q.t0, left = () => Math.max(0, LIMIT[Q.m] - el()), ready = () => Q && !Q.over && Q.seat >= 0 && !Q.done && el() >= 0;
  function add(n) { if (n) Q.score += n; Q.step++; A.pushPresence(); }
  function end() { if (Q.done) return; Q.done = Math.max(1, el()); X.sfx()?.bingoPop(); A.pushPresence(); X.draw(); }

  // ---------- 포커 땅 ----------
  function put(i) {
    if (!ready() || Q.m !== 'grid' || Q.b[i] >= 0 || Q.step >= 25) return; const was = P.LINES.map(l => full(l) ? 1 : 0); Q.b[i] = Q.deck[Q.step]; Q.lastAt = i; X.sfx()?.cardLand(); A.buzz(15); Q.score = P.gridScore(Q.b); let got = null;
    P.LINES.forEach((l, k) => { if (was[k] || !full(l)) return; const c = l.map(x => Q.b[x]), v = P.lineScore(c); M.count('line'); if (v >= (got ? got.v : 5)) got = { v, n: P.name(P.rate(c, 'std'), 'std', true), c }; if (v && (!Q.best || v > Q.best.v)) Q.best = { v, cards: c, nm: P.name(P.rate(c, 'std'), 'std') }; }); if (got) { X.pop(`${got.n} +${got.v}`); X.sfx()?.bingoPop(); }
    Q.step++; A.pushPresence(); if (Q.step >= 25) end(); X.draw();
  }
  const full = l => l.every(x => Q.b[x] >= 0);

  // ---------- 이길 패 고르기 · 퀴즈 ----------
  const RGAP = 7000, qTime = () => (17 - Q.lv * .6) * 1000, rStage = () => Q.pk >= 0 ? Math.min(3, Q.pkSt + Math.floor((now() - Q.pkAt) / fx(1100))) : Math.min(3, Math.floor(Math.max(0, now() - Q.at) / RGAP));
  function answer(i) {
    if (!ready() || Q.pk >= 0 || i < 0 || i > 3) return; if (Q.m === 'race') { Q.pkSt = rStage(); Q.pk = i; Q.pkAt = now(); X.sfx()?.lift(); A.buzz(15); X.draw(); return; }
    if (i >= Q.q.opt.length) return; Q.pk = i; Q.pkAt = now(); const ok = i === Q.q.a, t = 1 - Math.min(1, (now() - Q.at) / qTime()); if (ok) { Q.right++; M.count('right'); X.sfx()?.correct(); } else X.sfx()?.wrong(); A.buzz(ok ? 15 : 60); add(ok ? 50 + Math.round(50 * t) : 0); X.draw();
  }
  function nextQ() { Q.k++; Q.pk = -1; Q.shown0 = 0; Q.at = now(); if (Q.k >= (Q.m === 'race' ? RN : QN)) { Q.k--; Q.pk = 9; end(); return; } if (Q.m === 'race') Q.r = P.race(Q.seed, Q.k); else Q.q = P.quiz(Q.seed, Q.k, Q.g === 'holdem2'); X.sfx()?.dealBurst(3); X.draw(); }

  // ---------- 포커 괴물 ----------
  function fight() { const c = Q.ch, has = k => c.includes(k); Q.dk = P.shuffle(P.range(52), P.rng(Q.seed * 3 + Q.k * 17 + 1)); Q.size = has('hand') ? 9 : 8; Q.hp0 = Q.hp = P.bossHp(Q.lv, Q.k); Q.plays = 4 + (has('play') ? 1 : 0); Q.bins = 3 + (has('bin') ? 2 : 0); Q.hand = Q.dk.splice(0, Q.size); Q.sel = []; Q.offer = null; }
  const sorted = () => Q.hand.map((c, i) => [c, i]).sort((a, b) => Q.sort ? (a[0] & 3) - (b[0] & 3) || b[0] - a[0] : (b[0] >> 2) - (a[0] >> 2) || a[0] - b[0]), chosen = () => Q.sel.map(i => Q.hand[i]);
  function take(play) {
    if (!ready() || !Q.sel.length || Q.offer || Q.busy) return; if (!play && !Q.bins) return; const cards = chosen(), gone = Q.sel.slice();
    if (play) { const h = P.hit(cards, Q.ch, Q.plays === 1); Q.plays--; Q.hp = Math.max(0, Q.hp - h.v); Q.score += h.v; if (!Q.best || h.v > Q.best.v) Q.best = { v: h.v, cards, nm: `${h.name} ${h.v}` }; M.best('hit', h.v); X.pop(`${h.name}! ${h.v}`); X.sfx()?.hwatuSnap(); A.buzz(30); Q.view?.boom(h.c); if (h.c >= 6) X.sfx()?.bingoPop(); } else { Q.bins--; X.sfx()?.flip(); }
    Q.hand = Q.hand.filter((_, i) => !gone.includes(i)).concat(Q.dk.splice(0, gone.length)); Q.sel = []; A.pushPresence();
    if (Q.hp <= 0) { Q.score += Q.plays * 40; Q.step = Q.k + 1; M.count('boss'); Q.busy = true; const q = Q; setTimeout(() => { if (Q !== q || Q.over) return; Q.busy = false; X.sfx()?.winFanfare(); if (Q.k >= 2) { end(); return; } Q.k++; Q.offer = P.shuffle(Object.keys(P.CHARM).filter(c => !Q.ch.includes(c)), P.rng(Q.seed * 5 + Q.k)).slice(0, 3); X.draw(); }, 900); }
    else if (!Q.plays) { Q.busy = true; const q = Q; setTimeout(() => { if (Q === q && !Q.over) { Q.busy = false; end(); } }, 900); } X.draw();
  }
  function act(k, a) {
    if (k === 'ans') answer(+a); else if (k === 'nx') { if (Q.pk >= 0 && !Q.done) Q.wait = 1; } else if (k === 'hit') take(true); else if (k === 'bin') take(false); else if (k === 'sort') { Q.sort = 1 - Q.sort; X.sfx()?.tick(); }
    else if (k === 'charm') { if (!Q.offer || !Q.offer.includes(a)) return true; Q.ch.push(a); fight(); X.sfx()?.dealBurst(5); } else return false; return true;
  }
  function tapCell(i) { if (Q.m === 'grid') put(i); else if (Q.m === 'combo' && ready() && !Q.offer && !Q.busy && Q.hand[i] != null) { const at = Q.sel.indexOf(i); if (at >= 0) Q.sel.splice(at, 1); else if (Q.sel.length < 5) Q.sel.push(i); else return; X.sfx()?.tick(); X.draw(); } }

  // ---------- 주고받기 · 시간 · 끝 ----------
  const presence = () => ({ v: Q.score, d: Q.done, s: Q.step });
  function merge(ps) { ps.forEach(p => { const z = p.presence.cq; if (Q.pl.includes(p.presence.s)) Q.peers[p.presence.s] = { v: X.int(z.v, 0, 99999), d: X.int(z.d), s: X.int(z.s, 0, 99) }; }); X.draw(); }
  function rows() {
    const t = el(); return Q.pl.map(s => { const mine = s === X.mySlot(), b = Q.bots[s], z = mine ? { v: Q.score, d: Q.done } : b ? { v: b.reduce((v, x) => x[0] <= t || Q.over ? x[1] : v, 0), d: t >= b[b.length - 1][0] ? 1 : 0 } : Q.peers[s] || { v: 0, d: 0 }; return { slot: s, me: mine, v: z.v, d: z.d, txt: z.v.toLocaleString() + '점' }; }).sort((a, b) => b.v - a.v);
  }
  function away(s) { const here = X.O().peers.some(p => p.presence.s === s && p.presence.gid === Q.gid); if (here) { delete Q.gonAt[s]; return false; } if (!Q.gonAt[s]) Q.gonAt[s] = now(); return now() - Q.gonAt[s] > 8000; }
  function tick(t) {
    Q = X.Q; if (t < Q.t0) { const c = Math.ceil((Q.t0 - t) / 1000); if (Q.cnt !== c) { Q.cnt = c; X.sfx()?.tick(); X.draw(); } return; }
    if (!Q.done && Q.seat >= 0) {
      if (Q.m === 'race') { const g = rStage(); if (g !== Q.shown0) { if (g > (Q.shown0 || 0)) X.sfx()?.cardDeal(); Q.shown0 = g; X.draw(); } if (Q.pk < 0 && t - Q.at > RGAP * 4) { Q.pk = 8; Q.pkSt = 3; Q.pkAt = t; X.draw(); } if (Q.pk >= 0 && g === 3 && !Q.judged) { Q.judged = 1; const ok = Q.r.win.includes(Q.pk); if (ok) { M.count('right'); X.sfx()?.correct(); X.pop(`정답! +${P.RPT[Q.pkSt]}`); } else X.sfx()?.wrong(); add(ok ? P.RPT[Q.pkSt] : 0); X.draw(); } if (Q.judged && (t - Q.pkAt > fx(1100 * (3 - Q.pkSt) + 4500) || Q.wait)) { Q.judged = 0; Q.wait = 0; nextQ(); } else if (!Q.judged) Q.wait = 0; }
      else if (Q.m === 'quiz') { if (Q.pk < 0 && t - Q.at > qTime()) { Q.pk = 8; Q.pkAt = t; X.sfx()?.wrong(); add(0); X.draw(); } if (Q.pk >= 0 && (t - Q.pkAt > fx(3600) || Q.wait)) { Q.wait = 0; nextQ(); } }
      if (multi() && left() <= 0) end();
    }
    const rs = rows(), k = rs.map(r => r.txt + !!r.d).join(); if (k !== Q.lk) { Q.lk = k; X.draw(); }
    if (!Q.endT && rs.every(r => r.d || X.isCpu(r.slot) && humans().every(s => rs.find(x => x.slot === s).d) || !X.isCpu(r.slot) && !r.me && away(r.slot) || t - Q.t0 > LIMIT[Q.m] + 6000 && multi())) { const q = Q; Q.endT = setTimeout(() => { if (Q === q && X.Q === q && !q.over) finish(); }, multi() ? 1200 : 700); }
  }
  function finish() {
    const r = Q.rs = rowsEnd(), hs = r.filter(x => !X.isCpu(x.slot)), me = X.mySlot(), T = target(), alone = Q.co || Q.m === 'combo' && Q.pl.length < 2;
    if (alone) { const v = Q.m === 'combo' ? Math.max(Q.step, ...Object.values(Q.peers).map(p => p.s)) : hs[0].v, ok = v >= T; X.finish({ wins: ok ? Q.pl.filter(s => !X.isCpu(s)) : [-1], stars: Q.m === 'combo' ? 1 + (Q.plays > 0 ? 1 : 0) + (Q.plays > 1 ? 1 : 0) : v >= T * 1.4 ? 3 : v >= T * 1.18 ? 2 : 1, pts: 40 }); }
    else X.finish({ wins: r[0].v ? r.filter(x => x.v === r[0].v).map(x => x.slot) : [], stars: 1, pts: Math.min(100, 20 + Math.round((r.find(x => x.slot === me) || { v: 0 }).v / 10)) });
  }
  function rowsEnd() { Q.over = true; const r = rows(); Q.over = false; return r; }
  function record(q) { if (q.m === 'combo') M.best('combo', q.score); else M.best(q.m, q.score); if (q.m === 'quiz' && q.right === QN) M.count('perfect'); if (q.m === 'grid' && q.score >= 100) M.count('grid100'); }
  const status = () => Q.over ? '' : Q.done ? '다른 사람을 기다리는 중' : [Q.m === 'grid' ? `${Math.min(25, Q.step + 1)}/25장` : Q.m === 'combo' ? `괴물 ${Q.k + 1}/3` : `${Q.k + 1}/${Q.m === 'race' ? RN : QN}번째`, Q.co && Q.m !== 'combo' ? `목표 ${target()}점` : ''].filter(Boolean).join(' · ');
  const headline = () => `${Q.score.toLocaleString()}점${Q.m === 'quiz' ? ` · ${Q.right}문제 맞힘` : Q.m === 'combo' ? ` · 괴물 ${Q.step}마리` : Q.co ? ` (목표 ${target()}점)` : ''}`;

  // ---------- 화면 ----------
  const card = (...a) => X.card(...a);
  function call() {
    if (Q.pl.length > 1 && Q.m !== 'grid' || Q.over) return Q.m === 'grid' ? gridHead() : ''; return Q.m === 'grid' ? gridHead() : Q.m === 'combo' ? '' : `<p class="cb-tell">내 점수 <b>${Q.score}점</b></p>`;
  }
  function gridHead() { const c = Q.deck[Q.step], nx = Q.deck.slice(Q.step + 1, Q.step + 3); return `<div class="ps-next ${X.skin()}">${c == null || Q.over ? '' : card(c, 'big')}<div><b>${Q.score}점</b><small>${c == null ? '다 놓았어요' : '빈칸을 눌러 놓으세요'}</small></div>${nx.length ? `<span><small>다음</small>${nx.map(x => card(x, 'xs')).join('')}</span>` : ''}</div>`; }
  function board(stage) { if (!Q.view || Q.view.stage !== stage) { stage.innerHTML = '<div class="ps"></div>'; const root = stage.firstElementChild; root.addEventListener('click', e => { const t = e.target.closest('[data-c]'); if (t && !t.disabled) { e.stopPropagation(); tapCell(+t.dataset.c); } }); Q.view = { stage, root, last: '', sync, boom }; } Q.view.sync(); }
  function boom(c) { const m = this.root.querySelector('.ps-mon'); m?.animate([{ transform: 'none' }, { transform: 'translateX(-14px) rotate(-16deg) scale(.85)' }, { transform: 'translateX(14px) rotate(16deg) scale(1.05)' }, { transform: 'none' }], { duration: 380, iterations: c > 4 ? 2 : 1 }); }
  function sync() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight, m = Q.m; let h = '', css = '';
    if (m === 'grid') {
      const u = Math.max(26, Math.min((W - 74) / 5 - 5, ((H - 44) / 5 - 5) / 1.36, 84)); css = `--mw:${u.toFixed(1)}px`; const ls = P.LINES.map(l => { const c = l.map(i => Q.b[i]).filter(x => x >= 0); return c.length === 5 ? [P.lineScore(c), P.name(P.rate(c, 'std'), 'std', true)] : null; }), lab = k => `<em class="${ls[k] ? ls[k][0] ? 'ok' : 'no' : ''}">${ls[k] ? ls[k][0] : ''}</em>`;
      h = `<div class="ps-grid">${P.range(5, r => P.range(5, c => { const i = r * 5 + c, v = Q.b[i]; return `<button data-c="${i}" ${v >= 0 || Q.done || Q.over || Q.seat < 0 ? 'disabled' : ''} aria-label="${r + 1}줄 ${c + 1}칸">${v >= 0 ? card(v, i === Q.lastAt ? 'now' : '') : ''}</button>`; }).join('') + lab(r)).join('')}${P.range(5, c => lab(5 + c)).join('')}<em class="tot">${Q.score}</em></div>`;
    } else if (m === 'race') {
      const r = Q.r, g = rStage(), nb = [0, 3, 4, 5][g], shown = Q.pk >= 0, end = shown && g === 3, u = Math.min(56, (W - 60) / 5 - 5, H * .12), o = g < 3 ? r.odds[g] : r.names; css = `--mw:${Math.min(58, W / 4 / 2 + 4, H * .115).toFixed(1)}px;--bw:${u.toFixed(1)}px`;
      h = `<p class="cb-tell">${shown ? end ? r.win.includes(Q.pk) ? `<b>맞았어요! +${P.RPT[Q.pkSt]}</b>` : Q.pk > 3 ? '시간이 지났어요' : '아쉬워요' : `${LET[Q.pk]}를 골랐어요` : `지금 맞히면 <b>${P.RPT[g]}점</b>`}</p><div class="pk-bd">${P.range(5, k => k < nb ? card(r.board[k]) : '<i class="pk slot"></i>').join('')}</div><i class="cb-gap" id="psGap"></i><div class="ps-hands">${r.hands.map((x, i) => `<button data-b="ans:${i}" class="${Q.pk === i ? 'my ' : ''}${end ? r.win.includes(i) ? 'ok' : 'no' : ''}" ${shown || Q.over ? 'disabled' : ''}><b>${LET[i]}</b><span>${x.map(c => card(c)).join('')}</span><small>${shown ? g < 3 ? o[i] + '%' : o[i] : '&nbsp;'}</small></button>`).join('')}</div>`;
    } else if (m === 'quiz') {
      const q = Q.q, sh = Q.pk >= 0, st = i => sh ? i === q.a ? 'ok' : i === Q.pk ? 'no' : '' : ''; css = `--mw:${Math.min(q.hands ? q.hands.length > 2 ? 46 : 52 : 54, (W - 50) / 5 - 6, H * .13).toFixed(1)}px;--bw:${Math.min(50, (W - 50) / Math.max(5, q.cards.length) - 5, H * .12).toFixed(1)}px`;
      h = `<p class="ps-q">${q.q}</p><i class="cb-gap" id="psGap"></i>${q.cards.length ? `<div class="pk-bd">${q.cards.map(c => card(c)).join('')}</div>` : ''}${q.mine ? `<div class="ps-mine"><small>내 카드</small>${q.mine.map(c => card(c)).join('')}</div>` : ''}${q.hands ? `<div class="ps-hands n${q.hands.length} c${q.hands[0].length}">${q.hands.map((x, i) => `<button data-b="ans:${i}" class="${st(i)}${Q.pk === i ? ' my' : ''}" ${sh ? 'disabled' : ''}><b>${LET[i]}</b><span>${x.map(c => card(c)).join('')}</span>${sh ? `<small>${P.name(q.rank[i], Q.g === 'holdem2' ? 'std' : 'kr')}</small>` : ''}</button>`).join('')}</div>` : `<div class="ps-opt">${q.opt.map((x, i) => `<button data-b="ans:${i}" class="${st(i)}" ${sh ? 'disabled' : ''}>${x}</button>`).join('')}</div>`}<p class="ps-why">${sh ? q.hands ? q.type === 'win' && q.a === Q.pk ? '맞았어요!' : Q.pk > 3 ? '시간이 지났어요' : q.a === Q.pk ? '맞았어요!' : '아쉬워요' : q.why : ''}</p>`;
    } else {
      const n = Q.hand.length, per = n > 5 ? Math.ceil(n / 2) : n, u = Math.min((W - 20) / per - 7, H * .17, 82); css = `--mw:${u.toFixed(1)}px`; const c = chosen(), p = c.length ? P.hit(c, Q.ch, Q.plays === 1) : null, b = BOSS[Q.k];
      h = Q.offer ? `<p class="ps-q">부적을 하나 고르세요</p><div class="ps-charm">${Q.offer.map(k => `<button data-b="charm:${k}"><b>${P.CHARM[k][0]}</b><span>${P.CHARM[k][1]}<small>${P.CHARM[k][2]}</small></span></button>`).join('')}</div>` : `<div class="ps-boss"><b class="ps-mon">${Q.hp ? b[0] : '💫'}</b><div><span>${b[1]} <em>${Q.hp} / ${Q.hp0}</em></span><i class="tp-hp"><u style="width:${Q.hp / Q.hp0 * 100}%"></u></i><small>점수 ${Q.score.toLocaleString()}</small></div></div><div class="ps-ch">${Q.ch.map(k => `<span title="${P.CHARM[k][2]}">${P.CHARM[k][0]} ${P.CHARM[k][1]}</span>`).join('')}</div><p class="ps-hit">${p ? `<b>${p.name}</b> 공격 ${p.v}` : '카드를 다섯 장까지 고르세요'}</p><div class="ps-hand">${sorted().map(([x, i]) => `<button data-c="${i}" class="${Q.sel.includes(i) ? 'on' : ''}">${card(x)}</button>`).join('')}</div>`;
    }
    this.root.className = `ps ps-${m} ${X.skin()}`; if (this.css !== css) { this.css = css; this.root.style.cssText = css; } if (this.last !== h) { const deal = m === 'combo' && !this.last; this.last = h; this.root.innerHTML = h; if (deal) this.root.querySelectorAll('.ps-hand .pk').forEach((e, i) => e.animate([{ transform: 'translateY(60px) rotate(20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: i * 45, fill: 'backwards' })); }
  }
  function foot() {
    if (Q.over) return Q.shown && Q.hide ? '<div class="qz-helps"><button data-b="back"><b>결과 보기</b></button></div>' : ''; if (Q.seat < 0) return '<p class="sub light">구경하는 중이에요.</p>'; if (Q.done) return '<p class="cb-tell">다 했어요! 다른 사람을 기다리는 중</p>';
    if (Q.m === 'combo') { if (Q.offer) return ''; const n = Q.sel.length; return `<div class="pk-foot"><div class="pk-g3"><button class="pk-b die" data-b="bin" ${n && Q.bins && !Q.busy ? '' : 'disabled'}><b>버리기</b><small>${Q.bins}번 남음</small></button><button class="pk-b call" data-b="sort"><b>${Q.sort ? '숫자로' : '무늬로'}</b><small>줄 세우기</small></button><button class="pk-b up" data-b="hit" ${n && !Q.busy ? '' : 'disabled'}><b>공격!</b><small>${Q.plays}번 남음</small></button></div></div>`; }
    if ((Q.m === 'quiz' || Q.m === 'race' && Q.judged) && Q.pk >= 0) return '<button class="cb-go" data-b="nx">다음</button>'; return Q.m === 'grid' ? '<div class="qz-helps"><button data-b="sheet:hands"><b>📖 족보</b></button><button data-b="sheet:how"><b>⭐ 점수표</b></button></div>' : Q.m === 'race' ? '<p class="cb-tell">이길 것 같은 패를 누르세요</p>' : '<div class="pk-ph"></div>';
  }
  function live($) {
    const t = now(), e = $.querySelector('#cbTime'), x = multi() ? A.fmt(left()) : A.fmt(Math.max(0, el())); if (e && e.textContent !== x) e.textContent = x; const g = document.getElementById('psGap'); if (g) g.style.setProperty('--p', Q.pk >= 0 ? 0 : (Q.m === 'race' ? Math.max(0, 1 - (t - Q.at) % RGAP / RGAP) : Math.max(0, 1 - (t - Q.at) / qTime())).toFixed(2));
    const c = $.querySelector('.qz-count'); c.hidden = t >= Q.t0; if (!c.hidden) X.html('.qz-count', `<small>${Q.D.i} ${Q.D.n}</small><b>${Math.max(1, Math.min(3, Math.ceil((Q.t0 - t) / 1000)))}</b><p>${Q.D.d}</p>`);
  }
  window.PokerSolo = { init(x) { X = x; A = x.A; M = x.M; }, begin, drop() { if (Q) clearTimeout(Q.endT); Q = null; }, presence, merge, tick, live, rows, record, status, headline, board, call, foot, act, tapCell, big: () => Q.best, pause(d) { Q.t0 += d; if (Q.at) Q.at += d; if (Q.pkAt) Q.pkAt += d; } };
})();
