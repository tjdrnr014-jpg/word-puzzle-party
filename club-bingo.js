// 빙고 파티의 놀이 진행과 화면. 카드와 규칙은 bingo-core.js, 판 시작·끝·창은 club-ui.js
// 번호는 판이 시작된 때부터 정해진 간격으로 불린다. 각자 자기 카드를 칠하고 줄 수와 끝낸 시각만 주고받는다. 번호 부르기만 차례대로 둔다.
(function () {
  const B = window.BINGO, R = window.DUEL; let X, A, M;
  const MODES = {
    live: { n: '라이브 빙고', i: '🎱', d: '불리는 번호를 찾아 칠하고 외쳐요', pl: 'all', cards: 1, how: ['공에 나온 번호가 내 카드에 있으면 눌러서 칠하세요. 지나간 번호도 칠할 수 있어요.', '줄을 다 모으면 [빙고!] 단추가 켜져요. 먼저 누르는 사람이 이겨요.', '카드는 1장, 2장, 4장까지 고를 수 있어요. 여섯 칸을 칠할 때마다 아이템을 얻어요.', '안 불린 번호를 누르면 잠깐 쉬어요.'] },
    call: { n: '번호 부르기', i: '📣', d: '내 판을 짜고 돌아가며 번호 부르기', pl: 'all', ln: 1, how: ['시작하기 전에 두 칸을 차례로 누르면 자리가 바뀌어요. 내 마음대로 판을 짜 보세요.', '차례가 되면 번호를 하나 불러요. 부른 번호는 모두의 판에서 지워져요.', '정한 줄 수를 먼저 채운 사람이 이겨요.'] },
    pat: { n: '무늬 빙고', i: '🎨', d: '하트, 엑스, 웃는 얼굴 모양 채우기', pl: 'all', v: 1, how: ['줄이 아니라 정해진 무늬를 채워야 해요. 무늬 칸은 테두리가 진해요.', '공이 한 번에 두 개씩 나와요.', '무늬를 다 채우고 [빙고!]를 먼저 누르면 이겨요.'] },
    word: { n: '그림 빙고', i: '🍓', d: '낱말을 듣고 그림을 찾아요', pl: 'all', v: 1, how: ['낱말이 나오면 카드에서 그 그림을 찾아 누르세요.', '세 줄을 모으고 [빙고!]를 먼저 누르면 이겨요.'] },
    calc: { n: '계산 빙고', i: '🧮', d: '식을 풀어서 답을 찾아요', pl: 'all', v: 1, how: ['번호 대신 계산식이 나와요. 답을 카드에서 찾아 누르세요.', '빠를수록 곱하기와 나누기도 나와요.', '세 줄을 모으고 [빙고!]를 먼저 누르면 이겨요.'] },
    mem: { n: '기억 빙고', i: '🧠', d: '카드가 뒤집혀요. 자리를 외우세요', pl: 'all', v: 1, how: ['처음 10초 동안 숫자 자리를 외우세요. 그다음 카드가 뒤집혀요.', '불린 번호가 있던 자리를 누르세요. 모두 같은 카드예요.', '틀리면 그 칸의 숫자가 잠깐 보여요.'] },
    land: { n: '땅따먹기 빙고', i: '🚩', d: '한 판에서 먼저 찾는 사람이 임자', pl: 'all', v: 1, how: ['판은 하나예요. 불린 번호를 가장 먼저 누른 사람의 땅이 돼요.', '땅 한 칸에 1점, 내 땅으로 한 줄을 채우면 5점을 더 받아요.', '번호 25개가 다 불리면 점수가 높은 사람이 이겨요.'] },
    pick: { n: '셋 중 하나', i: '🎯', d: '세 칸 가운데 하나만! 머리싸움', pl: 'all', v: 1, how: ['빛나는 세 칸 가운데 한 칸만 고를 수 있어요. 모두 열네 번 골라요.', '한 칸 10점, 한 줄 100점. 황금 칸이 든 줄은 200점이에요.', '75초 안에 점수를 가장 많이 모으면 이겨요.'] },
    boss: { n: '괴물 물리치기', i: '👾', d: '줄을 만들 때마다 다 같이 공격', pl: 'all', co: 1, v: 1, how: ['줄을 하나 만들 때마다 괴물의 힘이 1씩 줄어요.', '번호가 다 불리기 전에 힘을 합쳐 0으로 만드세요.'] },
    party: { n: '빙고 파티', i: '🎉', d: '다섯 가지 빙고를 이어서, 점수 합산', pl: 'all', v: 1, how: ['라이브, 계산, 땅따먹기, 셋 중 하나, 그림 빙고를 차례로 해요.', '판마다 1등 5점, 2등 3점, 3등 2점, 4등 1점을 받아요.', '다섯 판을 더해 1등을 가려요.'] }
  };
  const ROUNDS = ['live', 'calc', 'land', 'pick', 'word'], LET = 'BINGO', COL = ['#e03131', '#f08c00', '#2f9e44', '#1c7ed6', '#9c36b5'], PICKS = 14, now = () => Date.now();
  const BOSS = [['👾', '젤리 괴물'], ['🐲', '초록 용'], ['👹', '빨간 도깨비'], ['🦖', '배고픈 공룡'], ['👻', '장난꾸러기 유령']];
  const ITEMS = { free: ['🖍️', '공짜 칠하기', '가장 좋은 칸 하나를 바로 칠해요'], find: ['🔎', '찾아 주기', '놓친 칸을 4초 동안 보여 줘요'], ink: ['🦑', '먹물', '앞선 사람 화면에 먹물 4초'], ice: ['🧊', '얼음', '앞선 사람을 3초 얼려요'], shield: ['🛡️', '방패', '다음 공격을 한 번 막아요'] };
  const live = q => !['call', 'land', 'pick'].includes(q.m), lineN = on => on.reduce((s, m) => s + B.lines(m).length, 0), colOf = v => COL[Math.floor((v - 1) / 8)] || COL[0];
  let Q = null;

  function begin(q) {
    Q = q; const o = q.o, s = q.seed, me = Math.max(0, q.seat); Object.assign(q, { gap: B.LEVELS[q.lv].gap * (o.calm ? 1.4 : 1), per: 1, items: [], fx: {}, sent: [], seen: new Set(), freeze: 0, miss: 0, good1: 0, heard: -1, peers: {}, done: 0, sel: -1 }); q.t0 = now() + 3600; q.view = null;
    if (live(q)) {
      const n = q.m === 'live' ? o.cards : 1, mk = seat => Array.from({ length: n }, (_, k) => B.card(s, q.m === 'mem' ? 0 : seat, k)); q.cards = mk(me); q.marks = q.cards.map(c => c.map(v => v === B.FREE)); q.goal = q.m === 'pat' ? { pat: Math.abs(s) % B.PATS.length } : q.m === 'boss' ? { n: 99 } : { n: q.m === 'live' ? { 1: 3, 2: 5, 4: 8 }[n] : 3 }; q.ord = B.order(s, q.m === 'mem' ? q.cards[0] : null);
      if (q.m === 'pat') { q.per = 2; q.gap *= 1.35; } if (q.m === 'calc') q.gap *= 1.35; if (q.m === 'mem') { q.gap *= 1.1; q.t0 = now() + 10000; } if (n > 1) q.gap *= n > 2 ? 1.5 : 1.2;
      q.best = Math.ceil(B.ideal(q.cards, q.ord, q.goal) / q.per); q.calls = Math.ceil(q.ord.length / q.per);
      if (q.m === 'word') { const k = Object.keys(B.WORDS); q.W = B.WORDS[k[Math.abs(s) % k.length]]; } if (q.m === 'calc') { const r = R.rng(s + 21); q.F = q.ord.map(v => B.formula(v, q.lv, r)); }
      if (q.m === 'boss') { q.calls = 30; const sum = q.pl.reduce((t, _, i) => { const c = mk(i)[0], on = c.map(v => v === B.FREE || q.ord.slice(0, 30).includes(v)); return t + B.lines(on).length; }, 0); q.hp = Math.max(2, Math.ceil(sum * [0, .7, .8, .9, 1][q.lv])); q.who = BOSS[Math.abs(s) % BOSS.length]; }
      else if (q.co) q.calls = Math.min(q.calls, q.best + [0, 6, 5, 4, 3][q.lv]);
      q.bots = {}; q.pl.forEach((p, i) => { if (X.isCpu(p)) q.bots[p] = B.robot(s, i, mk(i), q.ord, q.goal, q.gap, X.skOf(p), q.per); });
    } else if (q.m === 'land') {
      q.cards = [B.board25(s, 0)]; q.ord = R.shuffle(Array.from({ length: 25 }, (_, i) => i + 1), R.rng(s * 3 + 77)); q.calls = 25; q.gap = [0, 4300, 3500, 2800, 2200][q.lv]; q.took = {};
      q.pl.forEach((p, i) => { if (!X.isCpu(p)) return; const r = R.rng(s + i * 53 + 1), t = q.took[p] = {}, k4 = X.skOf(p); for (let k = 0; k < 25; k++) { const ms = Math.round([0, 3300, 2500, 1900, 1400][k4] * (.6 + .9 * r())); if (r() < [0, .75, .85, .92, .97][k4] && ms < q.gap) t[k] = ms; } });
    } else if (q.m === 'pick') {
      q.cards = [B.board25(s, 0)]; q.gold = B.golds(s); q.on = Array(25).fill(false); q.n = 0; q.limit = 75000; q.bots = {};
      const bot = (seat, lv) => { const on = Array(25).fill(false), r = R.rng(s + seat * 71 + 2), log = [[0, 0]]; for (let k = 0; k < PICKS; k++) { const l = B.offer(s, k, on).map(i => ({ i, v: B.pickValue(on, q.gold, i) * (1 + (r() - .5) * [0, 2, 1.2, .6, .2][lv]) })).sort((a, b) => b.v - a.v); on[l[0].i] = true; log.push([(k + 1) * 3600 + r() * 1500, B.pickScore(on, q.gold)]); } return log; };
      q.pl.forEach((p, i) => { if (X.isCpu(p)) q.bots[p] = bot(i, X.skOf(p)); }); if (q.co) q.want = Math.round(bot(9, q.lv).pop()[1] * [0, .7, .8, .9, 1][q.lv] / 10) * 10;
    } else { q.goalN = o.ln; q.boards = {}; q.pl.forEach((p, i) => { q.boards[p] = B.board25(s, i); }); q.log = []; q.t0 = now() + 20000; q.turnAt = 0; q.ready = false; }
  }
  const at = t => Math.floor((t - Q.t0) / Q.gap), idx = () => Math.min(Q.calls - 1, at(now())), called = () => new Set(Q.ord.slice(0, Math.max(0, (idx() + 1) * Q.per))), over = () => at(now()) >= Q.calls;
  const frozen = () => { const t = now(); return !Q || Q.over || Q.seat < 0 || !!Q.done || t < Q.t0 || t < Q.freeze || t < (Q.fx.ice || 0); };

  // ---------- 주고받기 ----------
  function presence() {
    if (Q.m === 'call') return { l: R.pack(Q.log), b: Q.seat >= 0 ? Q.boards[X.mySlot()].map(v => v.toString(36)).join('') : '', r: Q.ready ? 1 : 0 };
    if (Q.m === 'land') return { e: Object.entries(Q.took[X.mySlot()] || {}).map(e => e.join('.')).join('|') };
    if (Q.m === 'pick') return { p: B.pickScore(Q.on, Q.gold), n: Q.n, d: Q.done };
    return { n: lineN(Q.marks), c: Q.marks.reduce((s, m) => s + m.filter(Boolean).length - 1, 0), d: Q.done, x: Q.sent.slice(-4).join('|') };
  }
  function merge(ps) {
    ps.forEach(p => {
      const s = p.presence.s, z = p.presence.cq; if (!Q.pl.includes(s)) { if (Q.m === 'call' && p.presence.h) take(R.unpack(z.l), true); return; }
      if (Q.m === 'call') { if (typeof z.b === 'string' && /^[1-9a-p]{25}$/.test(z.b) && new Set(z.b).size === 25) Q.boards[s] = [...z.b].map(c => parseInt(c, 36)); Q.peers[s] = { r: z.r ? 1 : 0 }; take(R.unpack(z.l), p.presence.h); return; }
      if (Q.m === 'land') { const t = Q.took[s] = Q.took[s] || {}; if (typeof z.e === 'string' && z.e.length < 400) z.e.split('|').forEach(e => { const m = /^(\d{1,2})\.(\d{1,5})$/.exec(e); if (m && +m[1] < 25) t[m[1]] = +m[2]; }); return; }
      Q.peers[s] = { n: X.int(z.n, 0, 48), c: X.int(z.c, 0, 100), d: X.int(z.d), p: X.int(z.p, 0, 9999) };
      if (typeof z.x === 'string' && z.x.length < 200) z.x.split('|').forEach(x => { const m = /^(\d{1,3})\.(ink|ice)\.(\d{1,2})$/.exec(x); if (!m) return; const id = s + ':' + m[1]; if (Q.seen.has(id)) return; Q.seen.add(id); if (+m[3] === X.mySlot() && !Q.done) hitBy(m[2], s); });
    });
    X.draw();
  }

  // ---------- 번호 부르기 ----------
  const turn = () => Q.m !== 'call' || now() < Q.t0 ? -1 : Q.pl[Q.log.length % Q.pl.length], said = () => new Set(Q.log.map(e => e[0])), linesIn = s => { const c = said(); return B.lines(Q.boards[s].map(v => c.has(v))).length; };
  function take(l, host) { const me = Q.log, n = Math.min(l.length, me.length); let fits = true; for (let i = 0; i < n; i++) if (l[i][0] !== me[i][0]) fits = false; if (l.length > me.length && fits || !fits && host && !X.O().host) setCalls(l); }
  function setCalls(l) {
    const seen = new Set(); l = l.filter(e => e[0] >= 1 && e[0] <= 25 && !seen.has(e[0]) && seen.add(e[0])); const more = l.length > Q.log.length, me = X.mySlot(), was = Q.seat >= 0 ? linesIn(me) : 0; Q.log = l; Q.t0 = Math.min(Q.t0, now()); Q.turnAt = now(); if (!more) return; const v = l[l.length - 1][0], who = Q.pl[(l.length - 1) % Q.pl.length];
    X.sfx()?.bingoPop(); if (M.d.voice) A.voice()?.say('bingo', X.isCpu(who) ? 0 : A.charOfSlot(who), v); X.pop(`${X.nameOf(who)}: ${v}!`); if (Q.seat >= 0) { M.count('mark'); const n = linesIn(me) - was; if (n > 0) M.count('line', n); }
    const w = Q.pl.filter(s => linesIn(s) >= Q.goalN); if (w.length) X.finish({ wins: w, stars: 2, pts: 30, delay: 1500 });
  }
  function sayNum(v) { if (Q.over || turn() !== X.mySlot() || said().has(v)) return; A.buzz(18); setCalls(Q.log.concat([[v, 0]])); A.pushPresence(); X.draw(); }

  // ---------- 누르기 ----------
  function tapCell(i, k) {
    if (!Q || Q.over || Q.seat < 0) return; const me = X.mySlot();
    if (Q.m === 'call') {
      const b = Q.boards[me]; if (now() >= Q.t0 || Q.ready) { if (now() >= Q.t0) sayNum(b[i]); return; }
      if (Q.sel < 0) { Q.sel = i; X.sfx()?.lift(); } else { [b[i], b[Q.sel]] = [b[Q.sel], b[i]]; Q.sel = -1; X.sfx()?.clack(); A.pushPresence(); } X.draw(); return;
    }
    if (frozen()) return;
    if (Q.m === 'pick') { if (!offers().includes(i)) return; Q.on[i] = true; const l = B.lines(Q.on).filter(x => x.includes(i)).length; Q.n++; X.sfx()?.clack(); A.buzz(15); M.count('mark'); if (l) { cheer(l); M.count('line', l); } if (Q.n >= PICKS) Q.done = Math.max(1, now() - Q.t0); A.pushPresence(); X.draw(); return; }
    if (Q.m === 'land') {
      const c = at(now()), v = Q.cards[0][i]; if (c >= 25 || owner(Q.ord.indexOf(v))) return; if (v !== Q.ord[c]) { wrong(i, k); return; } const ms = now() - Q.t0 - c * Q.gap; (Q.took[me] = Q.took[me] || {})[c] = Math.round(ms); if (ms < 1000) M.count('fastest'); const was = landScore(me); X.sfx()?.clack(); A.buzz(15); M.count('mark'); if (was.l > (Q.myL || 0)) { cheer(was.l - (Q.myL || 0)); M.count('line'); } Q.myL = was.l; A.pushPresence(); X.draw(); return;
    }
    const v = Q.cards[k][i]; if (Q.marks[k][i]) return; if (!called().has(v)) { wrong(i, k); return; } if (now() - Q.t0 - Math.floor(Q.ord.indexOf(v) / Q.per) * Q.gap < 1000) M.count('fastest'); mark(i, k);
  }
  function mark(i, k) {
    const was = lineN(Q.marks); Q.marks[k][i] = true; Q.good1++; const n = lineN(Q.marks) - was; X.sfx()?.clack(); A.buzz(15); M.count('mark'); if (n) { cheer(n); M.count('line', n); }
    if (Q.m !== 'mem' && Q.good1 % 6 === 0 && Q.items.length < 2) { const human = !Q.co && Q.pl.some(s => s !== X.mySlot() && !X.isCpu(s)), l = human ? ['free', 'find', 'ink', 'ice', 'shield'] : ['free', 'find', 'free'], it = l[Math.floor(Math.random() * l.length)]; Q.items.push(it); A.toast(`🎁 ${ITEMS[it][1]}: ${ITEMS[it][2]}`, 'plus'); }
    A.pushPresence(); X.draw();
  }
  function cheer(n) { X.sfx()?.bingoPop(); X.pop(Q.m === 'boss' ? `💥 ${n}줄 공격!` : n > 1 ? `${n}줄 한꺼번에!` : '한 줄 완성!'); if (Q.m === 'boss') X.root?.querySelector('.tp-mon')?.animate([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-14deg) scale(.9)' }, { transform: 'translateX(9px) rotate(14deg)' }, { transform: 'none' }], { duration: 330 }); }
  function wrong(i, k) { Q.miss++; Q.freeze = now() + 1300; X.sfx()?.wrong(); A.buzz(60); if (Q.m === 'mem') Q.peek = [i, now() + 1300]; Q.view?.shake(i, k); X.draw(); }
  function shout() { if (frozen() || !B.reach(Q.goal, Q.marks)) return; Q.done = Math.max(1, now() - Q.t0); Q.used = idx() + 1; X.sfx()?.bingoPop(); A.voice()?.speak('빙고!', A.myChar(), { force: true, pitchDelta: .12 }); X.pop('빙고!!'); A.buzz(80); A.pushPresence(); X.draw(); }
  function useItem(n) {
    const it = Q.items[n]; if (!it || frozen()) return;
    if (it === 'free') { let b = null; Q.cards.forEach((c, k) => c.forEach((v, i) => { if (Q.marks[k][i]) return; const val = Q.goal.pat >= 0 ? (B.PATS[Q.goal.pat].c.includes(i) ? 50 : 0) + (called().has(v) ? 0 : 5) : B.pickValue(Q.marks[k], [], i) + (called().has(v) ? 0 : 3); if (!b || val > b.val) b = { val, i, k }; })); Q.items.splice(n, 1); M.count('power'); X.sfx()?.lift(); if (b) mark(b.i, b.k); return; }
    if (it === 'find') Q.fx.find = now() + 4000; else if (it === 'shield') { if (Q.shield) return; Q.shield = true; }
    else { const t = rows().find(r => !r.me && !X.isCpu(r.slot) && !r.d); if (!t) { A.toast('지금은 보낼 사람이 없어요'); return; } Q.sent.push([Q.no2 = (Q.no2 || 0) + 1, it, t.slot].join('.')); A.toast(`${ITEMS[it][0]} ${A.nameOf(t.slot)}님에게 ${ITEMS[it][1]}!`); }
    Q.items.splice(n, 1); M.count('power'); X.sfx()?.chip(); A.pushPresence(); X.draw();
  }
  function hitBy(kind, from) { if (Q.shield) { Q.shield = false; A.toast(`🛡️ ${A.nameOf(from)}님의 ${ITEMS[kind][1]}을 막았어요!`, 'plus'); return; } Q.fx[kind] = now() + (kind === 'ink' ? 4000 : 3000); A.toast(`${ITEMS[kind][0]} ${A.nameOf(from)}님이 ${ITEMS[kind][1]}을 던졌어요!`, 'warn'); X.sfx()?.flip(); A.buzz(80); }
  const offers = () => Q.n >= PICKS ? [] : B.offer(Q.seed, Q.n, Q.on);
  function owner(k) { let b = null; if (k < 0 || k > at(now()) && !Q.over) return null; const t = now() - Q.t0 - k * Q.gap; Q.pl.forEach(s => { const ms = (Q.took[s] || {})[k]; if (ms == null || ms > t) return; if (!b || ms < b.ms) b = { s, ms }; }); return b; }
  function landScore(s) { const on = Q.cards[0].map(v => { const o = owner(Q.ord.indexOf(v)); return !!o && o.s === s; }), l = B.lines(on).length; return { l, v: on.filter(Boolean).length + l * 5 }; }

  // ---------- 순위와 끝 ----------
  function rows() {
    const t = now() - Q.t0, me = X.mySlot(); return Q.pl.map(s => {
      const mine = s === me, r = { slot: s, me: mine };
      if (Q.m === 'call') { r.v = linesIn(s); r.txt = r.v + '줄'; } else if (Q.m === 'land') { const x = landScore(s); r.v = x.v; r.txt = x.v + '점'; }
      else if (Q.m === 'pick') { r.v = mine ? B.pickScore(Q.on, Q.gold) : X.isCpu(s) ? Q.bots[s].filter(e => e[0] <= t).pop()?.[1] || 0 : (Q.peers[s] || {}).p || 0; r.d = mine ? Q.done : X.isCpu(s) ? t > 57000 : (Q.peers[s] || {}).d; r.txt = r.v + '점'; }
      else { const b = Q.bots[s], z = mine ? { n: lineN(Q.marks), c: Q.marks.reduce((x, m) => x + m.filter(Boolean).length - 1, 0), d: Q.done } : b ? { n: b.at(t)[1], c: b.at(t)[2], d: b.done && b.done <= t ? b.done : 0 } : Q.peers[s] || { n: 0, c: 0, d: 0 }; r.d = z.d; r.n = z.n; r.v = Math.max(1, z.d ? 1e9 - z.d : z.n * 100 + z.c); r.txt = z.d ? `빙고! ${A.fmt(z.d)}` : Q.goal.pat >= 0 ? `${z.c}칸` : `${z.n}줄`; }
      return r;
    }).sort((a, b) => b.v - a.v);
  }
  const hpLeft = () => Math.max(0, Q.hp - rows().reduce((s, r) => s + (r.n || 0), 0));
  function win(rs, stars) { const top = rs[0].v, me = X.mySlot(); if (Q.co) { const ok = rs.some(r => r.v === top && !X.isCpu(r.slot)); X.finish({ wins: ok ? Q.pl.filter(s => !X.isCpu(s)) : [-1], stars, pts: 40 }); } else X.finish({ wins: rs.filter(r => r.v === top).map(r => r.slot), stars, pts: Math.min(100, (rs.find(r => r.slot === me) || { n: 0 }).n * 10 || 20) }); }
  function team(ok, stars) { X.finish({ wins: ok ? Q.pl.slice() : [-1], stars, pts: 40 }); }
  const later = (ms, f) => { if (Q.endT) return; const q = Q; Q.endT = setTimeout(() => { if (Q === q && X.Q === q && !q.over) f(); }, ms); };
  function tick(t) {
    Q = X.Q; if (t < Q.t0) { const c = Math.ceil((Q.t0 - t) / 1000); if (Q.cnt !== c) { Q.cnt = c; if (c <= 3) X.sfx()?.tick(); X.draw(); } if (Q.m === 'call' && Q.pl.every(s => X.isCpu(s) || (s === X.mySlot() ? Q.ready : (Q.peers[s] || {}).r))) Q.t0 = t; return; }
    if (Q.cnt) { Q.cnt = 0; X.sfx()?.btn(); Q.sel = -1; if (Q.m === 'call') Q.turnAt = t; X.draw(); }
    if (Q.m === 'call') {
      const s = turn(), away = !X.isCpu(s) && s !== X.mySlot() && !X.O().peers.some(p => p.presence.s === s && p.presence.gid === Q.gid); if (Q.away !== s + '' + away) { Q.away = s + '' + away; Q.awayAt = t; }
      if (X.lead() && (X.isCpu(s) && t - Q.turnAt > 1500 || away && t - Q.awayAt > 12000)) { setCalls(Q.log.concat([[B.choose(Q.pl.map(p => Q.boards[p]), Q.pl.indexOf(s), said(), X.isCpu(s) ? X.skOf(s) : 2), 0]])); A.pushPresence(); X.draw(); } return;
    }
    if (Q.m === 'pick') { const rs = rows(), k = Math.floor((t - Q.t0) / 1000); if (Q.sec !== k) { Q.sec = k; X.draw(); } if (rs.every(r => r.d) || t - Q.t0 > Q.limit + 800) later(700, () => { const r = rows(); if (Q.want) { const v = Math.max(...r.filter(x => !X.isCpu(x.slot)).map(x => x.v)); team(v >= Q.want, v >= Q.want * 1.25 ? 3 : v >= Q.want * 1.1 ? 2 : 1); } else win(r, 1); }); return; }
    const i = idx(); if (Q.heard !== i) { Q.heard = i; announce(i); X.draw(); }
    if (Q.m === 'land') { const k = JSON.stringify(rows().map(r => r.v)); if (k !== Q.lk) { Q.lk = k; X.draw(); } if (over()) later(900, () => { const r = rows(), d = r[0].v - (r[1] ? r[1].v : 0); win(r, d >= 8 ? 3 : d >= 4 ? 2 : 1); }); return; }
    if (Q.m === 'boss') { if (hpLeft() <= 0) { const left = Q.calls - 1 - i; later(900, () => team(true, left >= 5 ? 3 : left >= 2 ? 2 : 1)); } else if (t - Q.t0 > (Q.calls + 1) * Q.gap) later(300, () => team(hpLeft() <= 0, 1)); return; }
    const rs = rows(), k = rs.map(r => r.txt).join(); if (k !== Q.lk) { Q.lk = k; X.draw(); }
    if (rs.some(r => r.d)) later(1000, () => { const u = Q.used || i + 1; Q.co ? team(true, u <= Q.best + 1 ? 3 : u <= Q.best + 3 ? 2 : 1) : win(rows(), 1); }); else if (t - Q.t0 > (Q.calls + 1.5) * Q.gap) later(200, () => Q.co ? team(false, 0) : win(rows(), 1));
  }
  function announce(i) { X.sfx()?.lift(); if (!M.d.voice || i < 0) return; const v = Q.ord[i * Q.per], text = Q.W ? Q.W[1][v - 1][1] : Q.F ? '' : Q.per > 1 ? `${v}, ${Q.ord[i * 2 + 1] || ''}` : v; if (text !== '') A.voice()?.speak(String(text), A.myChar(), { force: true, volume: .8 }); }
  function record(q) { if (q.good && !q.miss && live(q)) M.count('perfect'); if (q.m === 'boss' && q.good) M.count('boss'); if (q.m === 'live' && q.o.cards === 1 && q.used) M.best('live', q.used, true); if (q.m === 'pick') M.best('pick', B.pickScore(q.on, q.gold)); }

  // ---------- 화면 ----------
  const face = v => v === B.FREE ? '★' : Q.W ? Q.W[1][v - 1][0] : v;
  function call() {
    const t = now(), i = idx(); if (Q.m === 'call') { const b = Q.log.slice(-6).reverse().map((e, j) => `<i class="ball${j ? ' old' : ''}" style="--bc:${COL[Math.floor((e[0] - 1) / 5)]}">${e[0]}</i>`).join(''); return t < Q.t0 && !Q.over ? `<p class="cb-tell">${Q.seat < 0 ? '참가자들이 판을 짜고 있어요' : Q.ready ? '다른 사람을 기다리는 중…' : `두 칸을 눌러 자리를 바꾸세요 <b>${Math.ceil((Q.t0 - t) / 1000)}</b>`}</p>` : `<div class="cb-balls">${b || '<p class="cb-tell">첫 번호를 기다리는 중</p>'}</div>`; }
    if (Q.m === 'pick') return `<p class="cb-tell">${Q.want ? `목표 <b>${Q.want}점</b> · ` : ''}남은 선택 <b>${PICKS - Q.n}</b>번 · ${Math.max(0, Math.ceil((Q.limit - Math.max(0, t - Q.t0)) / 1000))}초</p>`;
    const boss = Q.m === 'boss' ? `<div class="tp-boss"><b class="tp-mon">${hpLeft() ? Q.who[0] : '💫'}</b><span><small>${Q.who[1]} · 힘 ${hpLeft()} / ${Q.hp}</small><i class="tp-hp"><u style="width:${hpLeft() / Q.hp * 100}%"></u></i></span></div>` : '';
    if (i < 0) return boss + `<p class="cb-tell">${Q.m === 'mem' ? '숫자 자리를 외우세요!' : '곧 시작해요'}</p>`; const ball = (v, k, old) => { const x = Q.W ? Q.W[1][v - 1][1] : Q.F ? Q.F[k] : v; return `<i class="ball${old ? ' old' : ''}${Q.W || Q.F ? ' wide' : ''}" style="--bc:${Q.W || Q.F ? '#5f3dc4' : Q.m === 'land' ? '#1c7ed6' : colOf(v)}">${!old && !Q.W && !Q.F && Q.m !== 'land' ? `<small>${LET[Math.floor((v - 1) / 8)]}</small>` : ''}${x}</i>`; };
    const cur = Q.ord.slice(i * Q.per, (i + 1) * Q.per).map((v, j) => ball(v, i * Q.per + j)).join(''), old = Q.m === 'land' ? '' : Q.ord.slice(Math.max(0, i * Q.per - (Q.W || Q.F ? 2 : 4)), i * Q.per).map((v, j, a) => ball(v, i * Q.per - a.length + j, true)).reverse().join('');
    return `${boss}<div class="cb-balls">${cur}<span>${old}</span></div><i class="cb-gap" style="--gap:${Q.gap}ms"></i><p class="cb-left">${Q.over ? '' : `${Math.max(0, Q.calls - i - 1)}번 남음`}${Q.goal && Q.goal.pat >= 0 ? ` · 무늬: <b>${B.PATS[Q.goal.pat].n}</b>` : Q.goal && Q.m !== 'boss' ? ` · 목표 <b>${Q.goal.n}줄</b>` : ''}</p>`;
  }
  function board(stage) { if (!Q.view || Q.view.stage !== stage) Q.view = View(stage); Q.view.sync(); }
  function View(stage) {
    const cs = Q.m === 'call' ? [Q.boards[Q.seat >= 0 ? X.mySlot() : Q.pl[0]]] : Q.cards, head = live(Q) && !Q.W && Q.m !== 'mem', st = M.STAMPS[M.d.use.stamp] || M.STAMPS.dot, pat = Q.goal && Q.goal.pat >= 0 ? B.PATS[Q.goal.pat].c : []; let size = '';
    stage.innerHTML = `<div class="cb-cards">${cs.map((c, k) => `<div class="cb-card cb-sk-${M.d.use.board} bingo2">${head ? `<div class="cb-let">${[...LET].map((l, i) => `<b style="background:${COL[i]}">${l}</b>`).join('')}</div>` : ''}<div class="cb-nums">${c.map((v, i) => `<button class="cb-n${pat.includes(i) ? ' pat' : ''}" data-c="${i}" data-k="${k}"></button>`).join('')}</div></div>`).join('')}</div>`;
    const wrap = stage.firstElementChild, el = [...wrap.querySelectorAll('.cb-nums')].map(g => [...g.children]);
    wrap.addEventListener('pointerdown', e => { if (e.button > 0) return; const b = e.target.closest('.cb-n'); if (!b) return; e.preventDefault(); tapCell(+b.dataset.c, +b.dataset.k); });
    function sync() {
      const n = cs.length, W = stage.clientWidth - 12, H = stage.clientHeight - 10, s = [W, H].join(); if (s !== size) { size = s; let best = [0, 1]; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), u = Math.min((W / c - 14) / 5, (H / r - 14) / (head ? 5.6 : 5), 92); if (u > best[0]) best = [u, c]; } wrap.style.cssText = `--u:${Math.floor(best[0])}px;grid-template-columns:repeat(${best[1]},auto)`; }
      const t = now(), me = X.mySlot(), c = Q.m === 'call' ? said() : null, known = live(Q) ? called() : null, off = Q.m === 'pick' && !Q.over && t >= Q.t0 && Q.seat >= 0 ? offers() : [], hint = known && Q.seat >= 0 && !Q.over && ((Q.fx.find || 0) > t || M.d.find && !versusHuman());
      el.forEach((cells, k) => {
        const b = Q.m === 'call' ? Q.boards[Q.seat >= 0 ? me : Q.pl[0]] : cs[k], on = b.map((v, i) => Q.m === 'call' ? c.has(v) : Q.m === 'pick' ? Q.on[i] : Q.m === 'land' ? !!owner(Q.ord.indexOf(v)) : Q.seat < 0 ? v === B.FREE || known.has(v) : Q.marks[k][i]), full = Q.m === 'land' ? new Set(Q.pl.flatMap(p => B.lines(b.map(v => (owner(Q.ord.indexOf(v)) || {}).s === p)).flat())) : new Set(pat.length ? [] : B.lines(on).flat());
        cells.forEach((e, i) => {
          const v = b[i], own = Q.m === 'land' ? owner(Q.ord.indexOf(v)) : null, hide = Q.m === 'mem' && t >= Q.t0 && !on[i] && !Q.over && !(Q.peek && Q.peek[0] === i && Q.peek[1] > t), cls = 'cb-n' + (pat.includes(i) ? ' pat' : '') + (on[i] ? ' on' : '') + (full.has(i) ? ' ln' : '') + (hide ? ' hid' : '') + (off.includes(i) ? ' off' : '') + (Q.gold && Q.gold.includes(i) ? ' au' : '') + (Q.sel === i && Q.m === 'call' ? ' sel' : '') + (hint && !on[i] && known.has(v) ? ' hint' : '') + (Q.W ? ' pic' : ''), txt = hide ? '?' : face(v), key = cls + txt + (own ? own.s : '');
          if (e._k === key) return; const fresh = e._k && on[i] && !e.classList.contains('on'); e._k = key; e.className = cls; e.style.setProperty('--pc', own ? A.colorOf(own.s) : Q.seat >= 0 ? A.colorOf(me) : '#845ef7'); e.innerHTML = `<span>${txt}</span>${on[i] && v !== B.FREE && !own ? `<i>${st[2]}</i>` : ''}`; e.classList.toggle('dot', !st[2] || !!own);
          if (fresh) (e.querySelector('i') || e.firstElementChild).animate([{ transform: 'scale(2.2) rotate(-25deg)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 230 });
        });
      });
    }
    return { stage, sync, shake: (i, k = 0) => el[k][i].animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 120, iterations: 2 }) };
  }
  function tip() { // 지금 할 일 한 줄
    if (Q.over) return ''; if (Q.seat < 0) return '구경하는 중이에요'; const t = now(), wait = t < Q.t0, one = B.reach && live(Q) && B.reach(Q.goal, Q.marks); if (Q.m === 'call') return wait ? Q.ready ? '다른 사람이 판을 짜고 있어요' : '두 칸을 차례로 누르면 <b>자리가 바뀌어요</b>. 다 되면 [다 됐어요!]' : turn() === X.mySlot() ? '내 차례예요. 지우고 싶은 <b>번호를 누르세요</b>' : `부른 번호는 저절로 지워져요. 먼저 <b>${Q.goalN}줄</b>을 채우세요`;
    if (Q.m === 'mem' && wait) return '숫자가 <b>어디 있는지</b> 외우세요. 곧 뒤집혀요'; if (wait) return Q.D.d; if (Q.done) return '다 했어요! 다른 사람을 기다려요'; if (Q.m === 'pick') return '<b>빛나는 칸</b> 하나를 고르세요. 한 줄을 채우면 100점이에요'; if (Q.m === 'land') return '불린 번호를 <b>가장 먼저</b> 누르면 내 땅이 돼요'; if (one && Q.m !== 'boss') return '다 모았어요! 어서 <b>[빙고!]</b>를 누르세요';
    return { word: '낱말에 맞는 <b>그림</b>을 찾아 누르세요', calc: '식의 <b>답</b>을 카드에서 찾아 누르세요', mem: '불린 번호가 <b>있던 자리</b>를 누르세요', pat: '번호를 찾아 <b>테두리가 진한 칸</b>을 채우세요', boss: '번호를 찾아 <b>한 줄</b>을 만들면 괴물을 공격해요' }[Q.m] || `불린 번호를 찾아 누르세요. <b>${Q.goal.n}줄</b>을 모으면 빙고!`;
  }
  const versusHuman = () => !Q.co && Q.pl.some(s => s !== X.mySlot() && !X.isCpu(s));
  function foot() {
    if (Q.over) return Q.hide ? '<div class="qz-helps"><button data-b="back"><b>결과 보기</b></button></div>' : ''; if (Q.seat < 0) return '<p class="sub light">구경하는 중이에요.</p>';
    if (Q.m === 'call') { const me = X.mySlot(); return now() < Q.t0 ? `<div class="cb-two2"><button class="cb-go sub2" data-b="mix" ${Q.ready ? 'disabled' : ''}>🔀 섞기</button><button class="cb-go" data-b="ready" ${Q.ready ? 'disabled' : ''}>다 됐어요!</button></div>` : `<p class="cb-tell">${turn() === me ? '<b>내 차례!</b> 부를 번호를 누르세요' : `${A.esc(X.nameOf(turn()))} 차례예요`} · ${Q.goalN}줄 먼저</p>`; }
    if (Q.m === 'pick') return `<p class="cb-tell">${Q.done ? '다 골랐어요! 다른 사람을 기다리는 중' : '빛나는 칸 하나를 고르세요'}</p>`; if (Q.m === 'land') return '<p class="cb-tell">불린 번호를 가장 먼저 누르세요!</p>';
    const ok = B.reach(Q.goal, Q.marks) && !Q.done, it = Q.items.map((k, i) => `<button data-b="item:${i}">${ITEMS[k][0]} ${ITEMS[k][1]}</button>`).join('');
    return `${Q.m === 'mem' ? '' : `<div class="qz-items">${it || `<span>🎁 ${6 - Q.good1 % 6}칸 더 칠하면 아이템!</span>`}${Q.shield ? '<i>🛡️ 막는 중</i>' : ''}</div>`}${Q.m === 'boss' ? '' : `<button class="cb-go shout${ok ? ' ok' : ''}" data-b="shout" ${ok ? '' : 'disabled'}>${Q.done ? '빙고를 외쳤어요!' : '빙고!'}</button>`}`;
  }
  function liveDraw(root) {
    const t = now(), $ = s => root.querySelector(s), tm = $('#cbTime'), x = A.fmt(Math.max(0, t - Q.t0)); if (tm && tm.textContent !== x) tm.textContent = x; const g = $('.cb-gap'); if (g && Q.calls) g.style.setProperty('--p', Math.max(0, 1 - (t - Q.t0 - idx() * Q.gap) / Q.gap).toFixed(2));
    const c = $('.qz-count'); c.hidden = !(t < Q.t0 && Q.m !== 'mem' && Q.m !== 'call'); if (!c.hidden) X.html('.qz-count', `<small>${Q.D.i} ${Q.D.n}</small><b>${Math.max(1, Math.min(3, Math.ceil((Q.t0 - t) / 1000)))}</b><p>${Q.D.d}</p>`);
    const fz = Math.max(Q.freeze, Q.fx.ice || 0) - t, ice = $('.qz-ice'); ice.hidden = fz <= 0; if (!ice.hidden) X.html('.qz-ice', `<b>${(Q.fx.ice || 0) > t ? '🧊 얼었어요!' : '그 칸이 아니에요'}</b><span>${Math.ceil(fz / 1000)}</span>`);
    const ink = $('.qz-ink'); ink.hidden = (Q.fx.ink || 0) <= t; if (!ink.hidden && !ink.firstChild) ink.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + [[28, 30, 18], [66, 24, 15], [50, 55, 21], [22, 72, 13], [78, 68, 17]].map(([a, y, r]) => `<circle cx="${a}" cy="${y}" r="${r}"/><circle cx="${a + r}" cy="${y + r * .7}" r="${r / 4}"/>`).join('') + '</svg>';
    if (Q.peek && Q.peek[1] < t) { Q.peek = null; X.draw(); } if (Q.fx.find && Q.fx.find < t) { Q.fx.find = 0; X.draw(); }
  }
  function status() { if (Q.over) return ''; return Q.m === 'call' ? '' : [B.LEVELS[Q.lv].name, Q.W ? Q.W[0] : '', Q.miss ? `틀림 ${Q.miss}번` : ''].filter(Boolean).join(' · '); }
  function headline() { const w = Q.co; return Q.m === 'boss' ? (Q.good ? `${X.josa(Q.who[1], '을', '를')} 물리쳤어요` : `${X.josa(Q.who[1], '이', '가')} 도망갔어요`) : Q.m === 'pick' ? `${B.pickScore(Q.on, Q.gold)}점${Q.want ? ` (목표 ${Q.want}점)` : ''}` : Q.used ? `${Q.used}번째에 빙고!` : w && !Q.good ? '번호가 다 불렸어요' : ''; }
  function act(k, a) {
    if (k === 'shout') shout(); else if (k === 'item') useItem(+a); else if (k === 'ready') { Q.ready = true; Q.sel = -1; X.sfx()?.btn(); A.pushPresence(); } else if (k === 'mix') { if (now() < Q.t0 && !Q.ready) { R.shuffle(Q.boards[X.mySlot()], Math.random); X.sfx()?.dealBurst(3); A.pushPresence(); } } else return false; return true;
  }
  function share() {
    const cs = Q.m === 'call' ? [Q.boards[X.mySlot()] || Q.boards[Q.pl[0]]] : Q.cards.slice(0, 1), u = 150, x0 = 75, y0 = 240; X.shareCanvas(g => {
      cs[0].forEach((v, i) => { const x = x0 + i % 5 * u, y = y0 + Math.floor(i / 5) * u, o = Q.m === 'land' ? owner(Q.ord.indexOf(v)) : null, on = Q.m === 'call' ? said().has(v) : Q.m === 'pick' ? Q.on[i] : Q.m === 'land' ? !!o : Q.marks[0][i]; g.fillStyle = on ? (o ? A.colorOf(o.s) : '#ffd43b') : '#fff'; g.beginPath(); g.roundRect(x + 5, y + 5, u - 10, u - 10, 22); g.fill(); g.fillStyle = '#18203f'; g.font = '66px Jua, sans-serif'; g.textAlign = 'center'; g.fillText(face(v), x + u / 2, y + 98); });
    }, y0 + 5 * u + 100);
  }
  window.ClubBingo = { MODES, ROUNDS, init(x) { X = x; A = x.A; M = x.M; }, begin, drop() { if (Q) clearTimeout(Q.endT); Q = null; }, presence, merge, tick, live: liveDraw, rows, record, status, headline, board, call, foot, act, tapCell, share, turn, tip, pause(d) { Q.t0 += d; Q.freeze += d; if (Q.turnAt) Q.turnAt += d; } };
})();
