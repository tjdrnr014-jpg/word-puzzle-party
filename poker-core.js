// 세븐 포커 마스터 · 홀덤 마스터의 규칙: 카드, 족보, 베팅, 팟 나누기, 컴퓨터 상대, 혼자 하는 놀이의 문제 만들기. 화면은 club-poker.js
// 카드 번호: 0~51 은 숫자 = id>>2 (0=2 … 12=A), 무늬 = id&3 (0♠ 1♦ 2♥ 3♣). 52, 53 은 조커
// 한 판은 [씨앗, 시작 칩, 수 목록]만 있으면 누구나 똑같이 다시 만들 수 있다. 수는 짧은 글자다.
//   f 다이 · c 체크나 콜 · 글자+36진수 = 이번 바퀴에 낸 돈을 그만큼으로 올리기 (b 삥 d 따당 q 쿼터 h 하프 p 풀 a 올인 r 레이즈) · k자리x36진수 = 카드 고르기
(function (root) {
  const VER = 2;
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUITS = ['♠', '♦', '♥', '♣'];
  const CATS = ['하이카드', '원페어', '투페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시', '파이브카드'];
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sum = a => a.reduce((x, y) => x + y, 0), range = (n, f = i => i) => Array.from({ length: n }, (_, i) => f(i));

  // ==================== 족보 ====================
  // 점수 하나로 바꿔 크기만 견준다: ((갈래, 숫자 다섯 개를 16진 자리로) * 4 + 무늬)
  // rule: 'kr' 한국식(백스트레이트가 두 번째로 높고 끝까지 같으면 무늬로 가림), 'std' 국제식, 'short' 숏덱(플러시가 풀하우스를 이김)
  const cnt = new Int8Array(13), sc = new Int8Array(4), sm = new Int32Array(4), P5 = 16 ** 5;
  const pack = (cat, a) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 16 + (a[i] == null ? 0 : a[i] + 1); return v; };
  const WHEEL = 1 << 12 | 15, SWHEEL = 1 << 12 | 0b11110000; // A2345, 숏덱의 A6789
  const bits = x => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
  // 숫자 묶음(mask)과 조커 w 장으로 만들 수 있는 가장 높은 스트레이트의 값. 없으면 -1
  function straight(mask, w, rule) {
    const lo = rule === 'short' ? 4 : 0, wheel = rule === 'short' ? SWHEEL : WHEEL, wt = rule === 'short' ? 7 : 3; let best = -1;
    for (let top = 12; top >= lo + 4; top--) if (bits(mask & 31 << top - 4) + w >= 5) { best = top; break; }
    const wh = bits(mask & wheel) + w >= 5;
    if (rule === 'kr') { if (best === 12) return 13; if (wh) return 12; return best; } // 마운틴 13, 백스트레이트 12, 킹 스트레이트 11
    return best >= 0 ? best : wh ? wt : -1;
  }
  const order = (cat, rule) => rule === 'short' ? cat === 5 ? 6 : cat === 6 ? 5 : cat : cat;
  function rate(cards, rule = 'kr') {
    cnt.fill(0); sc.fill(0); sm.fill(0); let mask = 0, w = 0, suitOf = -1;
    for (const c of cards) { if (c > 51) { w++; continue; } const r = c >> 2, s = c & 3; cnt[r]++; sc[s]++; sm[s] |= 1 << r; mask |= 1 << r; }
    const n = cards.length, top = (k, skip = -1) => { for (let r = 12; r >= 0; r--) if (r !== skip && cnt[r] >= k) return r; return -1; };
    const kick = (skip, m) => { const o = []; for (let r = 12; r >= 0 && o.length < m; r--) if (!skip.includes(r)) for (let j = 0; j < cnt[r] && o.length < m; j++) o.push(r); return o; };
    const done = (cat, a, r) => { // r: 무늬를 볼 숫자
      let s = 0; if (rule === 'kr') { s = -1; if (suitOf >= 0) s = 3 - suitOf; else for (const c of cards) if (c < 52 && c >> 2 === r) s = Math.max(s, 3 - (c & 3)); if (s < 0) s = 3; } return pack(order(cat, rule), a) * 4 + s;
    };
    if (w) { const f = top(Math.max(1, 5 - w)); if (f >= 0 && cnt[f] + w >= 5) return done(9, [f], f); }
    if (n >= 5) { let b = -1, bs = 0; for (let s = 0; s < 4; s++) if (sc[s] + w >= 5) { const v = straight(sm[s], w, rule); if (v > b) { b = v; bs = s; } } if (b >= 0) { suitOf = bs; return done(8, [b], b); } }
    const q = w < 4 ? top(Math.max(1, 4 - w)) : 12; if (q >= 0 && cnt[q] + w >= 4 && n >= 4) return done(7, [q, ...kick([q], 1)], q);
    if (n >= 5) {
      const t = top(3 - w); if (w < 2 && t >= 0) { const p = top(2, t); if (p >= 0) { const [a, b] = w && p > t ? [p, t] : [t, p]; return done(6, [a, b], a); } }
      const fl = []; for (let s = 0; s < 4; s++) if (sc[s] + w >= 5) { const a = []; let x = w; for (let r = 12; r >= 0 && a.length < 5; r--) { if (sm[s] >> r & 1) a.push(r); else if (x) { a.push(r); x--; } } fl.push([pack(0, a), a, s]); }
      const st = straight(mask, w, rule);
      if (fl.length) { fl.sort((a, b) => b[0] - a[0] || a[2] - b[2]); suitOf = fl[0][2]; return done(5, fl[0][1], fl[0][1][0]); }
      if (st >= 0) return done(4, [st], rule !== 'kr' ? st : st >= 12 ? 12 : st);
    }
    const t = w < 3 ? top(Math.max(1, 3 - w)) : -1; if (t >= 0 && cnt[t] + w >= 3) return done(3, [t, ...kick([t], 2)], t);
    if (!w) { const p = top(2); if (p >= 0) { const p2 = top(2, p); return p2 >= 0 ? done(2, [p, p2, ...kick([p, p2], 1)], p) : done(1, [p, ...kick([p], 3)], p); } }
    if (w) { const p = top(1); return p < 0 ? done(w > 1 ? 1 : 0, [12], 12) : done(1, [p, ...kick([p], 3)], p); }
    const k = kick([], 5); return done(0, k, k[0]);
  }
  // 로우: 에이스가 가장 낮고 스트레이트와 플러시는 따지지 않는다. 낮을수록 좋으므로 음수로 돌려준다
  function rateLow(cards) {
    const v = cards.map(c => c > 51 ? -1 : (c >> 2) + 1 === 13 ? 0 : (c >> 2) + 1), c = Array(13).fill(0); v.forEach(x => { if (x >= 0) c[x]++; }); let d = range(13).filter(x => c[x]);
    const need = Math.min(5, cards.length); if (d.length >= need) { d = d.slice(0, need).reverse(); let s = 0; for (let i = 0; i < 5; i++) s = s * 16 + (d[i] == null ? 0 : d[i] + 1); return -s; }
    let best = -Infinity; combos(cards, need).forEach(h => { const k = Array(13).fill(0); h.forEach(x => k[(x >> 2) + 1 === 13 ? 0 : (x >> 2) + 1]++); const g = range(13).filter(x => k[x]).sort((a, b) => k[b] - k[a] || b - a); const cat = k[g[0]] === 4 ? 7 : k[g[0]] === 3 ? (k[g[1]] >= 2 ? 6 : 3) : k[g[1]] >= 2 ? 2 : 1; best = Math.max(best, -pack(cat, g)); }); return best;
  }
  // 바둑이: 무늬와 숫자가 모두 다른 카드가 많을수록, 그다음엔 낮을수록 좋다
  const lowR = c => (c >> 2) === 12 ? 0 : (c >> 2) + 1;
  function badugi(cards) {
    let best = -1, set = []; for (let m = 1; m < 1 << cards.length; m++) { const h = cards.filter((_, i) => m >> i & 1); if (h.length > 4 || new Set(h.map(c => c & 3)).size < h.length || new Set(h.map(c => c >> 2)).size < h.length) continue; let s = 0; h.map(lowR).sort((a, b) => b - a).forEach(r => { s = s * 16 + r + 1; }); const v = h.length * 65536 * 2 - s; if (v > best) { best = v; set = h; } } return { v: best, set };
  }
  const memo = {}; function idx(n, k) { const key = n * 10 + k; if (memo[key]) return memo[key]; const o = []; (function go(s, a) { if (a.length === k) { o.push(a); return; } for (let i = s; i < n; i++) go(i + 1, a.concat(i)); })(0, []); return memo[key] = o; }
  const combos = (cards, k) => idx(cards.length, Math.min(k, cards.length)).map(a => a.map(i => cards[i]));
  function omaha(h, b, rule) { let v = -1; if (b.length < 3) return Math.max(...combos(h, 2).map(x => rate(x, rule))); for (const x of combos(h, 2)) for (const y of combos(b, 3)) { const s = rate(x.concat(y), rule); if (s > v) v = s; } return v; }
  // 점수를 읽기 좋은 이름으로
  const digit = (v, i) => Math.floor(v / 4 / 16 ** (4 - i)) % 16 - 1, catOf = (v, rule) => { const c = Math.floor(v / 4 / P5); return order(c, rule); };
  function name(v, rule = 'kr', short) {
    if (rule === 'low') { let s = -v; const cat = Math.floor(s / P5); if (cat) return `${CATS[cat]} (로우)`; const o = []; for (let i = 0; i < 5; i++) { const x = s % 16; s = Math.floor(s / 16); if (x) o.push(x === 1 ? 'A' : RANKS[x - 2]); } return short ? `${o[o.length - 1]} 탑` : o.reverse().join('-'); }
    if (rule === 'bad') { const n = Math.floor((v + 65536 * 2 - 1) / 131072); let s = n * 131072 - v; const o = []; while (s) { const x = s % 16; o.push(x === 1 ? 'A' : RANKS[x - 2]); s = Math.floor(s / 16); } const k = o.join(''); return n === 4 ? k === 'A234' ? '골프!' : k === 'A235' ? '세컨드' : k === 'A245' ? '서드' : `${o[3]} 메이드` : n === 3 ? `${o[2]} 베이스` : n === 2 ? `${o[1]} 투베이스` : '무늬 한 장'; }
    if (rule === 'one') return `${RANKS[v >> 2]}`;
    const c = catOf(v, rule), a = digit(v, 0), b = digit(v, 1), R = RANKS;
    if (c === 8 || c === 4) { const t = rule === 'kr' ? a === 13 ? ['로열 플러시', '마운틴'] : a === 12 ? ['백스트레이트 플러시', '백스트레이트'] : null : a === 12 ? ['로열 플러시', '마운틴'] : null; return t ? t[c === 8 ? 0 : 1] : short ? CATS[c] : `${R[a]} ${CATS[c]}`; }
    if (short) return CATS[c]; return c === 0 ? `${R[a]} 하이` : c === 2 ? `${R[a]}·${R[b]} 투페어` : `${R[a]} ${CATS[c]}`;
  }

  // ==================== 놀이 규칙 ====================
  // steps: d 뒤집어 받기, u 펼쳐 받기, b 바닥, bet 베팅, choice 한 장 버리고 한 장 열기, drop 한 장 버리기, draw 바꾸기, hilo 하이·로우 고르기
  const S7 = ['d4', 'choice', 'u1', 'bet', 'u1', 'bet', 'u1', 'bet', 'd1', 'bet'], HE = ['d2', 'bet', 'b3', 'bet', 'b1', 'bet', 'b1', 'bet'];
  const RULES = {
    std: { bet: 'kr', steps: S7, ev: 'kr' }, fast: { bet: 'kr', steps: ['d2', 'u3', 'bet', 'u1', 'd1', 'bet'], ev: 'kr' }, hilo: { bet: 'kr', steps: [...S7, 'hilo'], ev: 'kr', hl: 1 }, low: { bet: 'kr', steps: S7, ev: 'low' },
    badugi: { bet: 'kr', steps: ['d4', 'bet', 'draw', 'bet', 'draw', 'bet', 'draw', 'bet'], ev: 'bad', max: 4 }, draw: { bet: 'kr', steps: ['d5', 'bet', 'draw', 'bet'], ev: 'kr', max: 3 }, joker: { bet: 'kr', steps: S7, ev: 'kr', jk: 2 }, indian: { bet: 'kr', steps: ['d1', 'bet'], ev: 'one', blind: 1 },
    he: { bet: 'nl', steps: HE, ev: 'std' }, short: { bet: 'nl', steps: HE, ev: 'short', lo: 4 }, omaha: { bet: 'pl', steps: ['d4', ...HE.slice(1)], ev: 'std', om: 1 }, pine: { bet: 'nl', steps: ['d3', 'bet', 'b3', 'drop', ...HE.slice(3)], ev: 'std' },
    bomb: { bet: 'nl', steps: ['d2', 'b3', 'bet', 'b1', 'bet', 'b1', 'bet'], ev: 'std', two: 1, bombs: 1 }, push: { bet: 'nl', steps: ['d2', 'bet', 'b3', 'b1', 'b1'], ev: 'std', po: 1 }
  };
  const deckOf = r => range(52).filter(c => c >> 2 >= (r.lo || 0)).concat(r.jk ? [52, 53] : []);
  const val = (r, h, b) => r.ev === 'low' ? rateLow(h) : r.ev === 'bad' ? badugi(h).v : r.ev === 'one' ? h[0] >> 2 << 2 | 3 - (h[0] & 3) : r.om ? omaha(h, b, r.ev) : rate(b.length ? h.concat(b) : h, r.ev);
  
  // 새 판. o = { rule, seed, chips: 자리마다 가진 칩(0이면 쉬는 자리), btn, ante }
  function deal(o) {
    const r = RULES[o.rule], n = o.chips.length, st = { r, rule: o.rule, n, btn: o.btn, ante: o.ante, base: o.chips.slice(), chips: o.chips.slice(), put: Array(n).fill(0), sp: Array(n).fill(0), fold: o.chips.map(c => c <= 0), hands: range(n, () => []), ups: range(n, () => []), board: [], board2: [], muck: [], deck: shuffle(deckOf(r), rng(o.seed)), rnd: rng(o.seed ^ 0x5bd1e995),
      step: -1, phase: '', turn: -1, cur: 0, minr: o.ante, raises: 0, acted: Array(n).fill(false), act: Array(n).fill(null), agg: Array(n).fill(0), need: [], decl: Array(n).fill(0), marks: [], n0: 0, last: null, over: false, res: null, street: 0, drawn: Array(n).fill(-1) };
    const pay = (i, x) => { x = Math.min(x, st.chips[i]); st.chips[i] -= x; st.put[i] += x; return x; };
    if (r.bet === 'kr') st.base.forEach((c, i) => { if (c > 0) pay(i, o.ante); });
    else if (r.bombs) st.base.forEach((c, i) => { if (c > 0) pay(i, o.ante * 3); });
    else { const a = seats(st), hu = a.length === 2; st.sb = hu ? a.includes(o.btn) ? o.btn : next(st, o.btn) : next(st, o.btn); st.bb = next(st, st.sb); st.sp[st.sb] = pay(st.sb, Math.floor(o.ante / 2)); st.sp[st.bb] = pay(st.bb, o.ante); st.cur = o.ante; st.act[st.sb] = ['SB', st.sp[st.sb]]; st.act[st.bb] = ['BB', st.sp[st.bb]]; }
    run(st); return st;
  }
  const seats = st => range(st.n).filter(i => !st.fold[i]), canAct = st => seats(st).filter(i => st.chips[i] > 0);
  const next = (st, i, ok = j => !st.fold[j]) => { for (let k = 1; k <= st.n; k++) { const j = (i + k) % st.n; if (ok(j)) return j; } return -1; };
  const pot = st => sum(st.put);
  function draw1(st) { if (!st.deck.length) { st.deck = shuffle(st.muck.splice(0), st.rnd); } return st.deck.pop(); }
  const mark = st => st.marks.push({ b: st.board.length, h: Math.max(...seats(st).map(i => st.hands[i].length)) });
  function run(st) {
    for (;;) {
      const s = st.r.steps[++st.step]; if (!s) { showdown(st); return; }
      if (s[0] === 'd' && s !== 'draw' && s !== 'drop' || s[0] === 'u') { const k = +s.slice(1); for (let j = 0; j < k; j++) for (let x = 1; x <= st.n; x++) { const i = (st.btn + x) % st.n; if (st.fold[i]) continue; st.hands[i].push(draw1(st)); st.ups[i].push(s[0] === 'u'); } mark(st); }
      else if (s[0] === 'b' && s !== 'bet') { const k = +s.slice(1); for (let j = 0; j < k; j++) st.board.push(draw1(st)); if (st.r.two) for (let j = 0; j < k; j++) st.board2.push(draw1(st)); mark(st); }
      else if (s === 'bet') { if (openBet(st)) return; }
      else { st.phase = s; st.turn = -1; st.need = seats(st); if (s === 'draw') st.drawn.fill(-1); st.act = st.act.map((a, i) => st.fold[i] ? a : null); return; }
    }
  }
  function openBet(st) {
    const pre = st.r.bet !== 'kr' && !st.r.bombs && st.street === 0; st.street++; if (!pre) { st.sp.fill(0); st.cur = 0; st.act = st.act.map((a, i) => st.fold[i] ? a : null); } st.minr = st.ante; st.raises = 0; st.acted.fill(false);
    const c = canAct(st); if (!c.length || c.length === 1 && st.sp[c[0]] >= Math.max(...seats(st).filter(i => i !== c[0]).map(i => st.sp[i]))) return false;
    st.phase = 'bet'; const ok = j => !st.fold[j] && st.chips[j] > 0;
    if (pre) st.turn = next(st, st.bb, ok); else if (st.r.bet === 'kr' && st.ups.some(u => u.some(Boolean))) { st.boss = boss(st); st.turn = ok(st.boss) ? st.boss : next(st, st.boss, ok); } else st.turn = next(st, st.btn, ok); return true;
  }
  function boss(st) { let b = -1, bv = -1; seats(st).forEach(i => { const v = rate(st.hands[i].filter((_, k) => st.ups[i][k]), 'kr'); if (v > bv) { bv = v; b = i; } }); return b; } // 펼친 카드가 가장 높은 사람
  const callOf = (st, i) => Math.min(st.chips[i], Math.max(0, st.cur - st.sp[i]));
  const toMax = (st, i) => { const all = st.sp[i] + st.chips[i]; return st.r.bet === 'pl' ? Math.min(all, st.cur + pot(st) + st.cur - st.sp[i]) : all; };
  const canRaise = (st, i) => st.phase === 'bet' && st.sp[i] + st.chips[i] > st.cur && (st.r.bet !== 'kr' || st.raises < 4) && canAct(st).some(j => j !== i);
  const frac = (st, i, f) => { const x = st.cur + Math.floor(f * (pot(st) + st.cur - st.sp[i])); return Math.max(st.cur + (st.r.bet === 'kr' ? 1 : st.minr), Math.floor(x / 10) * 10); };
  // 지금 누를 수 있는 단추들: [수, 이름, 더 내는 돈]
  function options(st, i = st.turn) {
    if (st.phase !== 'bet' || i !== st.turn) return []; const call = st.cur - st.sp[i], o = [], all = st.sp[i] + st.chips[i], add = (k, nm, to) => { to = Math.min(to, toMax(st, i)); const a = to >= all; o.push([(a ? 'a' : k) + to.toString(36), nm, to - st.sp[i], a, k]); };
    if (call > 0) o.push(['f', '다이', 0]); o.push(['c', call > 0 ? st.chips[i] <= call ? '올인 콜' : '콜' : '체크', callOf(st, i)]);
    if (canRaise(st, i)) {
      if (st.r.po) add('a', '올인', all); else if (st.r.bet === 'kr') { if (st.cur) add('d', '따당', st.cur * 2); else add('b', '삥', st.ante); add('q', '쿼터', frac(st, i, .25)); add('h', '하프', frac(st, i, .5)); add('p', '풀', frac(st, i, 1)); }
      else { add('h', '½팟', frac(st, i, .5)); add('q', '¾팟', frac(st, i, .75)); add('p', '팟', frac(st, i, 1)); if (st.r.bet === 'nl') add('a', '올인', all); }
    } return o;
  }
  const ACT = { b: '삥', d: '따당', q: '쿼터', h: '하프', p: '풀', a: '올인', r: '레이즈' };
  function apply(st, a) {
    if (st.over || typeof a !== 'string') return false; let m = /^k(\d)x([0-9a-z]{1,2})$/.exec(a); if (m) return choose(st, +m[1], parseInt(m[2], 36)); if (st.phase !== 'bet') return false;
    const i = st.turn, call = callOf(st, i);
    if (a === 'f') { st.fold[i] = true; st.act[i] = ['다이', 0]; st.muck.push(...st.hands[i]); }
    else if (a === 'c') { st.act[i] = [call ? st.chips[i] <= call ? '올인' : '콜' : '체크', call]; st.chips[i] -= call; st.put[i] += call; st.sp[i] += call; st.acted[i] = true; }
    else {
      m = /^([bdqhpar])([0-9a-z]{1,8})$/.exec(a); if (!m || !canRaise(st, i)) return false; const to = parseInt(m[2], 36), all = st.sp[i] + st.chips[i], big = st.r.bet === 'kr' ? to > st.cur : to >= st.cur + st.minr; if (!(to > st.cur) || to > toMax(st, i) || !big && to !== all) return false; if (st.r.po && to !== all) return false;
      const x = to - st.sp[i]; if (to - st.cur > st.minr) st.minr = to - st.cur; st.chips[i] -= x; st.put[i] += x; st.sp[i] = to; st.cur = to; st.raises++; st.acted.fill(false); st.acted[i] = true; st.agg[i]++; st.act[i] = [st.chips[i] ? st.r.bet === 'kr' || m[1] === 'a' || m[1] === 'r' ? ACT[m[1]] : '레이즈' : '올인', x];
    }
    st.last = { who: i, act: st.act[i][0], v: st.act[i][1] }; st.n0++;
    if (seats(st).length === 1) { endFold(st); return true; }
    if (seats(st).every(j => st.chips[j] === 0 || st.acted[j] && st.sp[j] >= st.cur) || canAct(st).length === 1 && canAct(st).every(j => st.sp[j] >= Math.max(...seats(st).map(x => st.sp[x])))) { st.phase = ''; st.turn = -1; run(st); } else st.turn = next(st, i, j => !st.fold[j] && st.chips[j] > 0 && !(st.acted[j] && st.sp[j] >= st.cur));
    return true;
  }
  function choose(st, i, v) { // 카드 고르기는 순서 없이 다 같이 한다
    if (!st.need.includes(i)) return false; const h = st.hands[i], u = st.ups[i];
    if (st.phase === 'choice') { const d = v % 4, o = v >> 2; if (o > 3 || o === d) return false; st.muck.push(h[d]); u.fill(false); u[o] = true; h.splice(d, 1); u.splice(d, 1); const k = u.indexOf(true); h.push(h.splice(k, 1)[0]); u.push(u.splice(k, 1)[0]); }
    else if (st.phase === 'drop') { if (v >= h.length) return false; st.muck.push(h[v]); h.splice(v, 1); u.splice(v, 1); }
    else if (st.phase === 'draw') { if (v >= 1 << h.length || bits(v) > st.r.max) return false; st.drawn[i] = bits(v); st.want = st.want || {}; st.want[i] = v; st.act[i] = [v ? `${bits(v)}장 교환` : '패스', 0]; }
    else if (st.phase === 'hilo') { if (v < 1 || v > 3) return false; st.decl[i] = v; } else return false;
    st.need = st.need.filter(x => x !== i); st.n0++; st.last = { who: i, act: st.phase };
    if (!st.need.length) { if (st.phase === 'draw') { for (let x = 1; x <= st.n; x++) { const j = (st.btn + x) % st.n, w = (st.want || {})[j]; if (!w || st.fold[j]) continue; const out = []; for (let k = 0; k < st.hands[j].length; k++) if (w >> k & 1) { out.push(st.hands[j][k]); st.hands[j][k] = -1; } st.hands[j] = st.hands[j].map(c => c < 0 ? draw1(st) : c); st.muck.push(...out); } st.want = null; } st.phase = ''; run(st); }
    return true;
  }
  function endFold(st) { const w = seats(st)[0], g = Array(st.n).fill(0); g[w] = pot(st); st.chips[w] += g[w]; st.over = true; st.phase = 'over'; st.turn = -1; st.res = { fold: true, gain: g, win: [w], pots: [{ v: g[w], win: [w], in: [w] }] }; }
  function showdown(st) {
    const r = st.r, a = seats(st), v = {}, v2 = {}, lo = {}, g = Array(st.n).fill(0), pots = []; a.forEach(i => { v[i] = val(r, st.hands[i], st.board); if (r.two) v2[i] = val(r, st.hands[i], st.board2); if (r.hl) lo[i] = rateLow(st.hands[i]); });
    const top = (l, s) => { const m = Math.max(...l.map(i => s[i])); return l.filter(i => s[i] === m); }, give = (x, w, tag, inn) => { if (!x || !w.length) return; const e = Math.floor(x / w.length), k = w.slice().sort((p, q) => (p - st.btn - 1 + st.n) % st.n - (q - st.btn - 1 + st.n) % st.n); k.forEach((i, j) => { g[i] += e + (j === 0 ? x - e * w.length : 0); }); pots.push({ v: x, win: k, tag, in: inn }); };
    let was = 0; [...new Set(a.map(i => st.put[i]))].sort((x, y) => x - y).forEach(l => {
      const amt = sum(st.put.map(p => Math.max(0, Math.min(p, l) - was))), e = a.filter(i => st.put[i] >= l); was = l; if (!amt) return; if (e.length === 1) { give(amt, e, 'back', e); return; }
      if (r.two) { const h = Math.floor(amt / 2); give(amt - h, top(e, v), 'b1', e); give(h, top(e, v2), 'b2', e); return; }
      if (r.hl) { // 스윙은 하이와 로우를 다 이겨야(비겨도 됨) 하고, 하나라도 지면 아무것도 못 가진다
        let l1 = e.slice(), bad = l1.filter(i => st.decl[i] === 3 && l1.some(j => j !== i && (st.decl[j] & 1 && v[j] > v[i] || st.decl[j] & 2 && lo[j] > lo[i]))); l1 = l1.filter(i => !bad.includes(i)); const H = l1.filter(i => st.decl[i] & 1), L = l1.filter(i => st.decl[i] & 2);
        if (!l1.length) { const h = Math.floor(amt / 2); give(amt - h, top(e, v), 'hi', e); give(h, top(e, lo), 'lo', e); } else if (!L.length) give(amt, top(H, v), 'hi', e); else if (!H.length) give(amt, top(L, lo), 'lo', e); else { const h = Math.floor(amt / 2); give(amt - h, top(H, v), 'hi', e); give(h, top(L, lo), 'lo', e); } return;
      }
      give(amt, top(e, v), '', e);
    });
    const over = sum(st.put.map(p => Math.max(0, p - was))); if (over) give(over, top(a, v), '', a); // 다이한 사람이 더 낸 돈
    g.forEach((x, i) => { st.chips[i] += x; }); const real = pots.filter(p => p.tag !== 'back'); st.over = true; st.phase = 'over'; st.turn = -1; st.res = { gain: g, v, v2, lo, pots, win: [...new Set((real.length ? real : pots).flatMap(p => p.win))] };
  }
  function replay(o, log) { const st = deal(o); st.log = []; for (const a of log) { if (!apply(st, a)) break; st.log.push(a); } return st; }
  // 이름표: 지금 가진 패의 이름과 가장 좋은 다섯 장
  function label(st, i, short, two) { const r = st.r, h = st.hands[i], b = two ? st.board2 : st.board; if (!h.length) return ''; if (r.hl && st.over && st.decl[i] === 2) return name(rateLow(h), 'low', short); return name(val(r, h, b), r.ev, short); }
  function best5(st, i, tag) {
    const r = st.r, h = st.hands[i], b = tag === 'b2' ? st.board2 : st.board; if (r.ev === 'bad') return badugi(h).set; if (r.ev === 'one') return h.slice();
    if (r.om) { const v = omaha(h, b, r.ev); for (const x of combos(h, 2)) for (const y of combos(b, 3)) if (rate(x.concat(y), r.ev) === v) return x.concat(y); return h; }
    const low = tag === 'lo' || r.ev === 'low', all = h.concat(b), f = low ? rateLow : c => rate(c, r.ev); if (all.length <= 5) return all; const v = f(all); return combos(all, 5).find(c => f(c) === v) || all.slice(0, 5);
  }

  // ==================== 컴퓨터 상대 ====================
  // 상대의 뒤집힌 카드는 보지 않는다. 보이는 카드만 빼고 나머지를 무작위로 여러 번 나눠 보고 이길 확률을 어림한다
  const sees = (st, i, j, k) => st.r.blind ? i !== j : i === j || st.ups[j][k];
  function keepDraw(st, h) { // 바꿀 카드를 비트로
    if (st.r.ev === 'bad') { const s = badugi(h).set.filter(c => lowR(c) <= 8); let m = 0; h.forEach((c, i) => { if (!s.includes(c)) m |= 1 << i; }); return m; }
    const v = rate(h, 'kr'), c = catOf(v, 'kr'); let keep; if (c >= 4) return 0; if (c) { const n = {}; h.forEach(x => { n[x >> 2] = (n[x >> 2] || 0) + 1; }); keep = h.filter(x => n[x >> 2] > 1); }
    const fl = [0, 1, 2, 3].map(s => h.filter(x => (x & 3) === s)).find(x => x.length === 4); if (fl && c < 2) keep = fl; if (!keep) { const st4 = combos(h, 4).find(x => { const r = x.map(y => y >> 2).sort((a, b) => a - b); return r[3] - r[0] === 3 && r[0] > 0 && r[3] < 12; }); keep = st4 || h.slice().sort((a, b) => b - a).slice(0, 2); }
    let m = 0; h.forEach((x, i) => { if (!keep.includes(x)) m |= 1 << i; }); return m;
  }
  // 이길 확률(비기면 나눔). open: 모두의 패가 열린 뒤의 확률. hands0: 내 패를 바꿔 넣어 볼 때
  function equity(st, i, sims = 120, o = {}) {
    const r = st.r, a = seats(st), hands0 = o.hands || st.hands, seen = new Set(o.open && o.b != null ? st.board.slice(0, o.b).concat(st.board2.slice(0, o.b)) : st.board.concat(st.board2)), boards = o.open && o.b != null ? [st.board.slice(0, o.b), st.board2.slice(0, o.b)] : [st.board, st.board2], cut = o.h || 99;
    for (let j = 0; j < st.n; j++) st.hands[j].forEach((_, k) => { if (k < cut && hands0[j][k] != null && (o.open ? !st.fold[j] || st.ups[j][k] : sees(st, i, j, k))) seen.add(hands0[j][k]); });
    const rest = deckOf(r).filter(c => !seen.has(c)), full = sum(r.steps.map(s => /^[du]\d/.test(s) ? +s[1] : 0)) - (r.steps.includes('choice') ? 1 : 0), draws = r.steps.slice(st.step + (st.phase === 'draw' ? 0 : 1)).filter(s => s === 'draw').length, nb = r.steps.some(s => /^b\d/.test(s)) ? 5 : 0, win = Array(st.n).fill(0), hi = [0, 0], later = r.steps.slice(st.step).includes('drop');
    for (let s = 0; s < sims; s++) {
      let p = 0; const take = () => { if (p >= rest.length) p = 0; const q = p + Math.floor(Math.random() * (rest.length - p)); [rest[p], rest[q]] = [rest[q], rest[p]]; return rest[p++]; };
      const H = {}; for (const j of a) {
        const mk = () => { let h = hands0[j].slice(0, cut).map((c, k) => o.open || sees(st, i, j, k) ? c : take()); return h; };
        let h = mk(); if (!o.open && j !== i && o.smart && st.agg[j] && Math.random() < Math.min(.9, .45 * st.agg[j])) { const h2 = mk(), f = x => val(r, x, boards[0]); if (h.length && f(h2) > f(h)) h = h2; }
        while (h.length < full - (later && j === i && hands0[j].length < 3 ? 1 : 0) && !(st.phase === 'choice' && h.length >= 4)) h.push(take()); if (h.length > full) h = h.slice(0, full);
        for (let d = 0; d < draws; d++) { const m = keepDraw(st, h); h = h.map((c, k) => m >> k & 1 ? take() : c); } H[j] = h;
      }
      const b = boards[0].slice(); while (b.length < nb) b.push(take()); const b2 = r.two ? boards[1].slice() : null; if (b2) while (b2.length < nb) b2.push(take());
      const share = (f, w) => { let m = -Infinity, l = []; for (const j of a) { const v = f(H[j]); if (v > m) { m = v; l = [j]; } else if (v === m) l.push(j); } l.forEach(j => { win[j] += w / l.length; }); return l.includes(i); };
      const f = later ? h => h.length > 2 ? Math.max(...combos(h, 2).map(x => rate(x.concat(b), r.ev))) : rate(h.concat(b), r.ev) : h => val(r, h, b);
      if (r.hl) { if (share(f, .5)) hi[0]++; if (share(rateLow, .5)) hi[1]++; } else if (b2) { share(f, .5); share(h => val(r, h, b2), .5); } else share(f, 1);
    }
    return o.open ? win.map(x => x / sims) : { eq: win[i] / sims, hi: hi[0] / sims, lo: hi[1] / sims };
  }
  // 고르기 단계에서 둘 수. lv 1~10
  function botPick(st, i, lv = 5) {
    const h = st.hands[i], r = st.r, rest = deckOf(r).filter(c => !h.includes(c) && !st.board.includes(c)), dumb = Math.random() < (10 - lv) * .035, enc = v => `k${i}x${v.toString(36)}`, samp = (k, n, f) => { let s = 0; for (let t = 0; t < n; t++) { const x = []; for (let q = 0; q < k; q++) { let c; do c = rest[Math.floor(Math.random() * rest.length)]; while (x.includes(c)); x.push(c); } s += f(x); } return s / n; };
    if (st.phase === 'choice') {
      const f = k => { const left = h.filter((_, j) => j !== k); return r.ev === 'low' ? samp(4, 70, x => rateLow(left.concat(x)) / 1e5) : samp(4, 70, x => { const v = rate(left.concat(x), r.ev); return catOf(v, r.ev) ** 1.35 + digit(v, 0) / 20 + (r.hl ? Math.max(0, 1 + rateLow(left.concat(x)) / 7e5) * 2 : 0); }); };
      let d = [0, 1, 2, 3].map(k => [f(k), k]).sort((x, y) => y[0] - x[0])[dumb ? 1 : 0][1]; if (h[d] > 51) d = [0, 1, 2, 3].find(k => h[k] < 52); const left = [0, 1, 2, 3].filter(k => k !== d), cn = k => left.filter(j => h[j] >> 2 === h[k] >> 2).length, o = left.slice().sort((x, y) => (h[x] > 51) - (h[y] > 51) || cn(x) - cn(y) || h[x] - h[y])[0]; return enc(o * 4 + d);
    }
    if (st.phase === 'drop') { const s = h.map((_, k) => { const H = st.hands.slice(); H[i] = h.filter((_, j) => j !== k); return [samp(Math.max(0, 5 - st.board.length), 60, x => rate(H[i].concat(st.board, x), r.ev)), k]; }).sort((x, y) => y[0] - x[0]); return enc(s[dumb ? 1 : 0][1]); }
    if (st.phase === 'draw') { let m = keepDraw(st, h); if (dumb && bits(m) < r.max) m |= 1 << Math.floor(Math.random() * h.length); while (bits(m) > r.max) m &= m - 1; return enc(m); }
    const e = equity(st, i, 160), sw = e.hi > .85 && e.lo > .85; return enc(sw ? 3 : e.hi + (Math.random() - .5) * (10 - lv) * .05 >= e.lo ? 1 : 2);
  }
  // 베팅 단계에서 둘 수
  function bot(st, i, lv = 5) {
    if (st.phase !== 'bet') return botPick(st, i, lv);
    const op = options(st, i), call = callOf(st, i), P = pot(st), alive = seats(st).length, R = Math.random, e = equity(st, i, 50 + lv * 16, { smart: lv >= 4 }), noise = (R() + R() - 1) * (10 - lv) * .028;
    let eq = Math.max(.01, Math.min(.99, e.eq + noise)); if (lv >= 6) eq -= .02 * Math.min(3, st.raises); const odds = call / (P + call), fair = 1 / alive, up = op.filter(x => x[0] !== 'f' && x[0] !== 'c'), fin = !st.r.steps.slice(st.step + 1).includes('bet'), stack = call / (st.chips[i] + 1);
    const size = s => { if (!up.length) return 'c'; const kr = st.r.bet === 'kr', w = kr ? s > 2 ? ['p', 'h'] : s > 1 ? ['h', 'q'] : ['q', 'b', 'd'] : s > 2 ? ['p', 'q'] : ['h', 'q']; if (st.r.bet !== 'kr' && st.street === 1 && !st.r.bombs && !st.r.po) { const to = Math.min(toMax(st, i), Math.round(Math.max(st.cur * (st.raises ? 3 : 2.5), st.cur + st.minr) / 10) * 10); return (to >= st.sp[i] + st.chips[i] ? 'a' : 'r') + to.toString(36); } if (s > 3 && R() < .25) { const a = up.find(x => x[4] === 'a'); if (a) return a[0]; } for (const k of w) { const x = up.find(y => y[4] === k); if (x) return x[0]; } return up[0][0]; };
    if (st.r.po) { const go = eq > (call ? Math.max(odds + .02, .5 - .03 * lv / 10) : .5 - (lv >= 5 ? .06 : 0) * (alive < 4 ? 1 : 0)) || eq * alive > 1.5; if (!go) return call ? 'f' : 'c'; return up.length ? up[up.length - 1][0] : 'c'; }
    const bluff = (.03 + .011 * lv) * (alive <= 3 ? 1.5 : .6) * (fin ? 1 : .7), over = k => fair + (1 - fair) * k, want = .35 + .06 * lv; // over(k): 똑같이 나눴을 때보다 얼마나 앞서는가
    if (!call) { if (eq > over(.26) && R() < want || eq > over(.12) && R() < .22) return size(eq > over(.62) ? 3 : eq > over(.42) ? 2 : 1); if (R() < bluff) return size(2); return 'c'; }
    if (up.length && st.raises < 3 && eq > Math.max(over(.34), .3 + .55 * odds) && R() < want) return size(eq > .84 ? 4 : eq > .7 ? 2.5 : 1.5);
    const loose = (10 - lv) * .014, tight = lv >= 4 ? .05 * Math.min(1, stack) + (fin ? .01 : -.02) : 0; if (eq + loose > odds + tight) return 'c'; if (up.length && st.raises < 2 && stack < .3 && R() < bluff * .35) return size(2); return 'f';
  }

  // ==================== 혼자서도 하는 놀이 ====================
  // --- 포커 땅: 5×5 판에 카드를 놓아 가로세로 열 줄의 족보를 만든다 ---
  const GPT = [0, 2, 5, 10, 15, 20, 25, 50, 75, 100], LINES = range(5, r => range(5, c => r * 5 + c)).concat(range(5, c => range(5, r => r * 5 + c)));
  const lineScore = l => { if (l.length < 5) return 0; const v = rate(l, 'std'), c = catOf(v, 'std'); return c === 8 && digit(v, 0) === 12 ? 100 : GPT[c]; };
  const gridScore = b => sum(LINES.map(l => lineScore(l.map(i => b[i]).filter(c => c >= 0))));
  const gridDeck = seed => shuffle(range(52), rng(seed * 13 + 5)).slice(0, 25);
  function potential(l) { // 덜 채운 줄의 기대 점수
    const n = l.length; if (!n) return .6; if (n === 5) return lineScore(l) * 1.15; const k = {}, s = new Set(l.map(c => c & 3)).size; l.forEach(c => { k[c >> 2] = (k[c >> 2] || 0) + 1; }); const m = Object.values(k).sort((a, b) => b - a), r = l.map(c => c >> 2); let p = m[0] === 4 ? 50 : m[0] === 3 ? m[1] === 2 ? 25 : 14 : m[0] === 2 ? m[1] === 2 ? 9 : 4 : 1; if (s === 1) p = Math.max(p, [0, 1.6, 4, 8, 13][n]); const span = Math.max(...r) - Math.min(...r); if (m[0] === 1 && span <= 4 && n > 1) p = Math.max(p, [0, 0, 2.2, 4, 6][n]); return p;
  }
  function gridBot(seed, lv, who = 0) { const d = gridDeck(seed), b = Array(25).fill(-1), r = rng(seed * 7 + lv + who * 131), log = []; d.forEach(c => { let best = null; for (let i = 0; i < 25; i++) if (b[i] < 0) { b[i] = c; const v = LINES.filter(l => l.includes(i)).reduce((s, l) => { const has = l.map(x => b[x]).filter(x => x >= 0); return s + potential(has) - potential(has.filter(x => x !== c)); }, 0) + (r() - .5) * (10 - lv) * .8; b[i] = -1; if (!best || v > best[0]) best = [v, i]; } b[best[1]] = c; log.push(gridScore(b)); }); return log; }
  // --- 이길 패 고르기: 패 네 벌 가운데 끝까지 갔을 때 이길 패를 고른다. 일찍 고를수록 점수가 크다 ---
  const RPT = [100, 60, 30, 10];
  function race(seed, k) { const r = rng(seed * 31 + k * 101), d = shuffle(range(52), r), n = 4, hands = range(n, i => d.slice(i * 2, i * 2 + 2)), board = d.slice(8, 13), odds = []; for (const b of [0, 3, 4]) { const win = Array(n).fill(0), rest = d.slice(8 + b), S = 260; for (let t = 0; t < S; t++) { const x = shuffle(rest.slice(), r).slice(0, 5 - b), B = board.slice(0, b).concat(x), v = hands.map(h => rate(h.concat(B), 'std')), m = Math.max(...v), w = v.filter(y => y === m).length; v.forEach((y, i) => { if (y === m) win[i] += 1 / w; }); } odds.push(win.map(x => Math.round(x / S * 100))); } const v = hands.map(h => rate(h.concat(board), 'std')), m = Math.max(...v); return { hands, board, odds, win: range(n).filter(i => v[i] === m), names: v.map(x => name(x, 'std')) }; }
  // --- 족보 퀴즈 ---
  function quiz(seed, k, he) {
    const r = rng(seed * 17 + k * 211 + (he ? 9 : 0)), R = n => Math.floor(r() * n), rule = he ? 'std' : 'kr', type = he ? ['nuts', 'name', 'outs', 'nuts', 'win'][k % 5] : ['win', 'name', 'win', 'high', 'name'][k % 5];
    const pickCat = (n, want) => { for (let t = 0; ; t++) { const d = shuffle(range(52), r).slice(0, n); if (catOf(rate(d, rule), rule) === want || t > 4000) return d; } };
    if (type === 'name') { const d = pickCat(he ? 7 : 5 + R(3), [1, 2, 3, 4, 5, 6][R(6)]), c = catOf(rate(d, rule), rule), o = shuffle([...new Set([c, c + 1, Math.max(0, c - 1), c + 2, c + 3])].slice(0, 4), r); return { type, q: he ? '내 두 장과 바닥 다섯 장으로 만든 족보는?' : '이 카드로 만들 수 있는 가장 높은 족보는?', cards: he ? d.slice(2) : d, mine: he ? d.slice(0, 2) : null, opt: o.map(x => CATS[x]), a: o.indexOf(c), why: `정답은 ${name(rate(d, rule), rule)}` }; }
    if (type === 'high') { const l = [['백스트레이트', 'K 스트레이트', 0], ['마운틴', '백스트레이트', 0], ['풀하우스', '플러시', 0], ['트리플', '투페어', 0], ['플러시', '스트레이트', 0], ['포카드', '풀하우스', 0], ['백스트레이트 플러시', '포카드', 0], ['스트레이트', '트리플', 0]], x = l[R(l.length)], f = R(2); return { type, q: '한국식 세븐 포커에서 더 높은 족보는?', cards: [], opt: f ? [x[1], x[0]] : [x[0], x[1]], a: f ? 1 : 0, why: x[0].startsWith('백') ? '한국식에서는 백스트레이트가 마운틴 다음으로 높아요.' : `${x[0]} 쪽이 더 높아요.` }; }
    if (type === 'outs') { const s = R(4), rk = shuffle(range(13), r), my = [rk[0] * 4 + s, rk[1] * 4 + s], o = [1, 2, 3].map(x => (s + x) % 4), bd = shuffle([rk[2] * 4 + s, rk[3] * 4 + s, rk[4] * 4 + o[0], rk[5] * 4 + o[1]], r), op = shuffle([9, 13, 4, 11], r); return { type, q: `${SUITS[s]} 플러시가 될 카드는 몇 장 남았을까요?`, cards: bd, mine: my, opt: op.map(x => x + '장'), a: op.indexOf(9), why: '한 무늬는 13장이고 네 장이 보이니 9장이 남아요.' }; }
    const d = shuffle(range(52), r), n = type === 'nuts' ? 4 : 2, m = he ? 2 : 5, bd = he ? d.slice(n * m, n * m + 5) : [], H = range(n, i => d.slice(i * m, i * m + m)); if (!he && r() < .65) { const c = 1 + R(5); H[0] = pickCat(5, c); do H[1] = pickCat(5, Math.max(0, Math.min(6, c + R(3) - 1))); while (H[1].some(x => H[0].includes(x))); }
    const v = H.map(h => rate(h.concat(bd), rule)), mx = Math.max(...v); if (v.filter(x => x === mx).length > 1) return quiz(seed + 7919, k, he); return { type, q: n > 2 ? '가장 센 패를 고르세요' : '어느 쪽이 이길까요?', cards: bd, hands: H, opt: v.map((_, i) => 'ABCD'[i]), a: v.indexOf(mx), why: v.map((x, i) => `${'ABCD'[i]} ${name(x, rule)}`).join(' · '), rank: v };
  }
  // --- 포커 괴물: 여덟 장 가운데 다섯 장까지 내서 족보만큼 공격한다 ---
  const HIT = [10, 30, 70, 110, 180, 210, 260, 420, 800, 1000], CHARM = {
    heart: ['❤️', '붉은 마음', '하트 한 장마다 공격 +12'], spade: ['♠️', '검은 칼', '스페이드 한 장마다 공격 +12'], face: ['👑', '임금님', '낸 J, Q, K 한 장마다 공격 +15'], pair: ['👯', '쌍둥이', '원페어와 투페어 공격 두 배'], trip: ['🎲', '세 쌍둥이', '트리플과 풀하우스 공격 1.6배'], line: ['🌈', '무지개 길', '스트레이트와 플러시 공격 1.5배'], bin: ['♻️', '큰 휴지통', '괴물마다 버리기 두 번 더'], hand: ['✋', '넓은 손', '손패가 아홉 장이 돼요'], play: ['⚔️', '한 번 더', '괴물마다 공격 한 번 더'], five: ['🖐️', '다섯 장', '다섯 장을 내면 공격 +40'], last: ['🔥', '막판 힘', '마지막 공격은 두 배']
  };
  function hit(cards, ch = [], last) { const v = rate(cards, 'std'), c = catOf(v, 'std'), set = cards.length > 4 && [4, 5, 6, 8].includes(c) ? cards : cards.filter(x => { const n = cards.filter(y => y >> 2 === x >> 2).length; return c === 0 ? x === cards.slice().sort((a, b) => (b >> 2) - (a >> 2))[0] : c === 7 ? n === 4 : c === 3 ? n === 3 : n === 2; }); let p = c === 8 && digit(v, 0) === 12 ? 1200 : HIT[c]; p += sum(set.map(x => Math.min(10, (x >> 2) + 2) + (x >> 2 === 12 ? 3 : 0))); const has = k => ch.includes(k); if (has('heart')) p += 12 * cards.filter(x => (x & 3) === 2).length; if (has('spade')) p += 12 * cards.filter(x => (x & 3) === 0).length; if (has('face')) p += 15 * cards.filter(x => x >> 2 > 8 && x >> 2 < 12).length; if (has('five') && cards.length === 5) p += 40; if (has('pair') && (c === 1 || c === 2)) p *= 2; if (has('trip') && (c === 3 || c === 6)) p *= 1.6; if (has('line') && (c === 4 || c === 5 || c === 8)) p *= 1.5; if (has('last') && last) p *= 2; return { v: Math.round(p), c, name: name(v, 'std', true), set }; }
  function bestHit(h, ch, last) { let b = null; for (let k = 1; k <= 5; k++) for (const x of combos(h, k)) { const t = hit(x, ch, last); if (!b || t.v > b.v) b = Object.assign(t, { cards: x }); } return b; }
  const bossHp = (lv, k) => Math.round((170 + 34 * lv) * [1, 1.45, 2][k] / 10) * 10;

  const api = { VER, RANKS, SUITS, CATS, RULES, ACT, rng, shuffle, sum, range, rate, rateLow, badugi, val, name, catOf, digit, combos, deal, apply, replay, options, callOf, toMax, canRaise, frac, seats, canAct, next, pot, label, best5, equity, bot, botPick, keepDraw, bits, deckOf, GPT, LINES, lineScore, gridScore, gridDeck, gridBot, RPT, race, quiz, HIT, CHARM, hit, bestHit, bossHp };
  root.POKER = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
