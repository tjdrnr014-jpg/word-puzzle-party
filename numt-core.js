// 숫자 타일 마스터: 규칙, 컴퓨터 상대, 한 번에 털기 문제. 화면은 numt-ui.js, 진행은 club-table.js
// 타일 번호: 벌(0~1) * 52 + 색(0~3) * 13 + 숫자 - 1, 조커는 104부터. 지금 상태 전체를 짧은 글자(snap)로 주고받는다.
(function (G) {
  const VER = 1, JK = 104;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const num = t => t >= JK ? 0 : t % 13 + 1, col = t => t >= JK ? 4 : Math.floor(t % 52 / 13), pts = t => t >= JK ? 30 : num(t), sum = a => a.reduce((x, y) => x + y, 0);
  const RULES = { // max 가장 큰 숫자, jk 조커 수, hand 처음 받는 타일, open 첫 등록 점수
    std: { max: 13, jk: 2, hand: 14, open: 30 }, fast: { max: 13, jk: 2, hand: 10, open: 20 }, kid: { max: 9, jk: 2, hand: 9, open: 12 }, jok: { max: 13, jk: 4, hand: 14, open: 30 },
    open: { max: 13, jk: 2, hand: 14, open: 30, show: 1 }, three: { max: 13, jk: 2, hand: 10, open: 20, rounds: 3 }, team: { max: 13, jk: 2, hand: 12, open: 30 }, co: { max: 13, jk: 3, hand: 10, open: 0, co: 1 }, surv: { max: 13, jk: 2, hand: 12, open: 30 }, puz: { max: 13, jk: 2, hand: 0, open: 0 }
  };

  // ---------- 묶음 확인. 순서는 상관없고, 맞으면 보기 좋게 늘어놓은 차례와 점수를 돌려준다 ----------
  function check(set, max = 13) {
    const n = set.length; if (n < 3) return null; const js = set.filter(t => t >= JK), rs = set.filter(t => t < JK); let best = null;
    if (!rs.length) return { t: 'g', ids: set.slice(), v: max * n };
    if (n <= 4 && rs.every(t => num(t) === num(rs[0])) && new Set(rs.map(col)).size === rs.length) best = { t: 'g', ids: rs.slice().sort((a, b) => col(a) - col(b)).concat(js), v: num(rs[0]) * n };
    if (n <= max && rs.every(t => col(t) === col(rs[0])) && new Set(rs.map(num)).size === rs.length) {
      const r = rs.slice().sort((a, b) => num(a) - num(b)), lo = num(r[0]), hi = num(r[r.length - 1]); if (hi - lo + 1 <= n) {
        const top = Math.min(max, lo + n - 1), bot = top - n + 1, j = js.slice(), ids = []; let v = 0; for (let x = bot; x <= top; x++) { const k = r.find(t => num(t) === x); ids.push(k === undefined ? j.pop() : k); v += x; } if (!best || v > best.v) best = { t: 'r', ids, v };
      }
    }
    return best;
  }
  // 아직 안 맞는 묶음도 보기 좋게
  const tidy = set => { const c = check(set); if (c) return c.ids; const r = set.filter(t => t < JK), run = new Set(r.map(col)).size === 1; return r.sort((a, b) => run ? num(a) - num(b) : num(a) - num(b) || col(a) - col(b)).concat(set.filter(t => t >= JK)); };

  // ---------- 풀이: 판의 타일은 모두 쓰면서 손의 타일을 되도록 많이 쓰는 배치 ----------
  // 숫자 1부터 차례로, 색마다 이어지는 줄 두 개의 길이(0~3)와 쓴 조커 수를 상태로 두는 동적 계획법
  const PAIR = []; for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) PAIR.push([a, b]); const PI = PAIR.reduce((o, p, i) => { o[p[0] * 4 + p[1]] = i; return o; }, []);
  function options(pair, max, jmax) { // [새 상태, 실제 타일 수, 조커 수, 첫 줄, 둘째 줄] (0 멈춤, 1 타일, 2 조커)
    const [a, b] = PAIR[pair], out = [];
    for (let x = 0; x < 3; x++) { if (!x && a && a < 3) continue; for (let y = 0; y < 3; y++) { if (!y && b && b < 3) continue; if (a === b && y > x) continue; const r = (x === 1) + (y === 1), j = (x === 2) + (y === 2); if (r > max || j > jmax) continue; const p = x ? Math.min(3, a + 1) : 0, q = y ? Math.min(3, b + 1) : 0; out.push([PI[Math.min(p, q) * 4 + Math.max(p, q)], r, j, x, y]); } }
    return out;
  }
  const OPT = PAIR.map((_, i) => [0, 1, 2].map(m => [0, 1, 2].map(j => options(i, m, j))));
  function solve(table, rack, o = {}) { // o.value: 점수를 크게, o.jk: 손의 조커 하나를 쓰는 값, o.cap: 살펴볼 상태 수
    const max = o.max || 13, need = [], have = [], pool = [], jt = table.filter(t => t >= JK), jr = rack.filter(t => t >= JK), J = Math.min(jt.length + jr.length, 4), wj = o.jk == null ? 5 : o.jk;
    for (let c = 0; c < 4; c++) { need.push(Array(16).fill(0)); have.push(Array(16).fill(0)); pool.push(Array.from({ length: 16 }, () => [])); }
    table.forEach(t => { if (t < JK) { need[col(t)][num(t)]++; have[col(t)][num(t)]++; pool[col(t)][num(t)].push(t); } }); rack.forEach(t => { if (t < JK && have[col(t)][num(t)] < 2) { have[col(t)][num(t)]++; pool[col(t)][num(t)].push(t); } });
    let cur = new Map([[0, { p: [0, 0, 0, 0], j: 0, w: 0, from: null, a: null }]]), seen = 0; const cap = o.cap || 60000;
    for (let v = 1; v <= max + 1; v++) {
      const nx = new Map(), lim = [0, 1, 2, 3].map(c => v > max ? 0 : have[c][v]), nd = [0, 1, 2, 3].map(c => v > max ? 0 : need[c][v]);
      for (const s of cur.values()) {
        if (++seen > cap) return null; const free = v > max ? 0 : Math.min(2, J - s.j), L = s.p.map((p, c) => OPT[p][lim[c]][free]), g = [0, 0, 0, 0], ch = [null, null, null, null];
        const put = (np, j, w, jg) => { const k = (((np[0] * 10 + np[1]) * 10 + np[2]) * 10 + np[3]) * 8 + j, old = nx.get(k); if (!old || old.w < w) nx.set(k, { p: np, j, w, from: s, a: { v, ch: ch.slice(), g: g.slice(), jg } }); };
        const grp = (c, j) => { // 줄을 정한 다음, 남은 타일로 같은 숫자 묶음을 만든다
          if (c === 4) {
            const T = g[0] + g[1] + g[2] + g[3], np = ch.map(x => x[0]); let w = s.w; for (let k = 0; k < 4; k++) { const u = g[k] + ch[k][1]; w += o.value ? u * v : (u - nd[k]) * (100 + v); } const jw = o.value ? v : wj, base = w + (j - s.j) * jw;
            if (!T) { put(np, j, base, 0); return; } const two = g.some(x => x === 2);
            for (let jg = 0; jg <= J - j; jg++) { const t = T + jg; if (two ? t >= 6 && t <= 8 : t >= 3 && t <= 4 || t >= 6 && t <= 8) put(np, j + jg, base + jg * jw, jg); } return;
          }
          const r = ch[c][1]; for (let x = Math.max(0, nd[c] - r); x <= lim[c] - r; x++) { g[c] = x; grp(c + 1, j); } g[c] = 0;
        };
        const run = (c, j) => { if (c === 4) { grp(0, j); return; } for (const x of L[c]) { if (j + x[2] > J) continue; ch[c] = x; run(c + 1, j + x[2]); } };
        run(0, s.j);
      }
      cur = nx; if (!cur.size) return null;
    }
    let best = null; for (const s of cur.values()) if (s.j >= jt.length && s.p.every(x => x === 0) && (!best || s.w > best.w)) best = s; if (!best) return null;
    const path = []; for (let s = best; s.from; s = s.from) path.unshift(s); const sets = [], jk = jt.concat(jr), run = Array.from({ length: 4 }, () => [[], []]), len = Array.from({ length: 4 }, () => [0, 0]);
    path.forEach(({ a }) => {
      for (let c = 0; c < 4; c++) { // 짧은 줄이 언제나 앞에 오도록 맞춰 둔 상태를 그대로 따라간다
        const x = a.ch[c], R = run[c], l = len[c]; [x[3], x[4]].forEach((z, k) => { if (!z) { if (R[k].length) sets.push(R[k]); R[k] = []; l[k] = 0; } else { R[k].push(z === 1 ? pool[c][a.v].shift() : -1); l[k] = Math.min(3, l[k] + 1); } }); if (l[0] > l[1]) { R.reverse(); l.reverse(); }
      }
      const T = sum(a.g) + a.jg; if (T) { const two = T >= 6, A = [], B = []; for (let c = 0; c < 4; c++) if (a.g[c] === 2) { A.push(pool[c][a.v].shift()); B.push(pool[c][a.v].shift()); } for (let c = 0; c < 4; c++) if (a.g[c] === 1) (two && B.length < A.length ? B : A.length < 4 && (!two || A.length <= B.length) ? A : B).push(pool[c][a.v].shift()); for (let k = 0; k < a.jg; k++) (two && B.length < A.length ? B : A).push(-1); sets.push(A); if (B.length) sets.push(B); }
    });
    const res = sets.map(s => s.map(t => t === -1 ? jk.shift() : t)), used = new Set(res.flat()); if (res.some(s => !check(s, max)) || table.some(t => !used.has(t))) return null;
    return { sets: res.map(s => check(s, max).ids), used: rack.filter(t => used.has(t)), w: best.w };
  }
  // 풀이에서 달라지지 않은 묶음은 판의 제자리에 둔다
  function settle(old, sets) { const key = s => s.slice().sort((a, b) => a - b).join(), left = new Map(sets.map(s => [key(s), s])), out = []; old.forEach(s => { const k = key(s); if (left.has(k)) { out.push(s); left.delete(k); } }); return out.concat([...left.values()]); }

  // ---------- 판 ----------
  const allTiles = r => { const l = []; for (let k = 0; k < 2; k++) for (let c = 0; c < 4; c++) for (let n = 0; n < r.max; n++) l.push(k * 52 + c * 13 + n); for (let j = 0; j < r.jk; j++) l.push(JK + j); return l; };
  const poolOf = (cfg, rd) => shuffle(allTiles(cfg.r), rng(cfg.seed * 13 + rd * 977 + 7));
  const cfgOf = c => Object.assign({}, c, { r: RULES[c.rule] || RULES.std });
  function deal(cfg, st) {
    const p = poolOf(cfg, st.round), h = cfg.r.hand; st.hands = Array.from({ length: cfg.n }, (_, i) => p.slice(i * h, i * h + h)); st.pi = h * cfg.n; st.end = cfg.r.co ? Math.min(p.length, st.pi + cfg.n * 9 + 22 - cfg.lv) : p.length; st.table = []; st.opened = Array(cfg.n).fill(!cfg.r.open); st.pass = 0; st.turn = (Math.abs(cfg.seed) + st.round) % cfg.n; st.wait = 0; st.gain = null; return st;
  }
  const init = cfg => deal(cfg, { seq: 0, round: 0, total: Array(cfg.n).fill(0), last: null, over: false, win: [] });
  const copy = st => Object.assign({}, st, { hands: st.hands.map(h => h.slice()), table: st.table.map(s => s.slice()), opened: st.opened.slice(), total: st.total.slice(), win: st.win.slice() });
  const left = st => st.end - st.pi, handSum = h => sum(h.map(pts));
  function legal(cfg, st, seat, table) { // 맞으면 빈 글자, 아니면 까닭
    const old = st.table.flat(), now = table.flat(), set = new Set(now), hand = new Set(st.hands[seat]); if (set.size !== now.length || old.some(t => !set.has(t))) return '판에 있던 타일이 빠졌어요'; const was = new Set(old), add = now.filter(t => !was.has(t)); if (add.some(t => !hand.has(t))) return '내 타일이 아니에요'; if (!add.length) return '타일을 하나 이상 내야 해요';
    if (table.some(s => !check(s, cfg.r.max))) return '아직 안 맞는 묶음이 있어요';
    if (!st.opened[seat]) { let v = 0; for (const s of table) { const n = s.filter(t => hand.has(t)).length; if (n && n < s.length) return '첫 등록은 내 타일로만 해야 해요'; if (n) v += check(s, cfg.r.max).v; } if (v < cfg.r.open) return `첫 등록은 ${cfg.r.open}점부터예요 (지금 ${v}점)`; } return '';
  }
  const side = (cfg, i) => cfg.sd ? cfg.sd[i] : i;
  function close(cfg, st, by) { // 한 판 끝
    const n = cfg.n, left = st.hands.map(handSum), sides = [...new Set(st.hands.map((_, i) => side(cfg, i)))], tot = sides.map(s => sum(left.filter((_, i) => side(cfg, i) === s)));
    if (cfg.r.co) { st.over = true; st.win = by >= 0 ? st.hands.map((_, i) => i) : []; st.gain = left.map(x => -x); return st; }
    const w = by >= 0 ? side(cfg, by) : sides[tot.indexOf(Math.min(...tot))], base = by >= 0 ? 0 : Math.min(...tot); st.gain = left.map((x, i) => side(cfg, i) === w ? 0 : -(sides.length === n ? x - base : x)); const g = -sum(st.gain); st.gain = st.gain.map((x, i) => side(cfg, i) === w ? g : x); st.total = st.total.map((x, i) => x + st.gain[i]);
    if (st.round + 1 < (cfg.r.rounds || 1)) { st.wait = 1; return st; } st.over = true; if ((cfg.r.rounds || 1) > 1) { const top = Math.max(...st.total); st.win = st.total.map((x, i) => x === top ? i : -1).filter(i => i >= 0); } else st.win = st.hands.map((_, i) => i).filter(i => side(cfg, i) === w); return st;
  }
  const next = (cfg, st) => { for (let k = 1; k <= cfg.n; k++) { const i = (st.turn + k) % cfg.n; if (st.hands[i].length || !cfg.r.co) { st.turn = i; return; } } };
  function play(cfg, st0, a) { // a: { k: 'p', table } 내기, { k: 'd' } 가져오기(없으면 넘기기), { k: 'n' } 다음 판. 안 되면 null
    if (st0.over) return null; const st = copy(st0), i = st.turn; st.seq++;
    if (a.k === 'n') { if (!st.wait) return null; st.round++; deal(cfg, st); st.last = null; return st; } if (st.wait) return null;
    if (a.k === 'd') { if (left(st) > 0) { st.hands[i].push(poolOf(cfg, st.round)[st.pi++]); st.pass = 0; st.last = [i, 'd', 1]; } else { st.pass++; st.last = [i, 'x', 0]; if (st.pass >= st.hands.filter(h => h.length).length) return close(cfg, st, -1); } next(cfg, st); return st; }
    if (a.k !== 'p' || legal(cfg, st, i, a.table)) return null; const on = new Set(a.table.flat()), n = st.hands[i].length; st.table = a.table.map(s => check(s, cfg.r.max).ids); st.hands[i] = st.hands[i].filter(t => !on.has(t)); st.opened[i] = true; st.pass = 0; st.last = [i, 'p', n - st.hands[i].length];
    if (cfg.r.co ? st.hands.every(h => !h.length) : !st.hands[i].length) return close(cfg, st, i); next(cfg, st); return st;
  }

  // ---------- 주고받는 글자 ----------
  const e2 = l => l.map(t => t.toString(36).padStart(2, '0')).join(''), d2 = s => { const o = []; for (let i = 0; i < s.length; i += 2) o.push(parseInt(s.slice(i, i + 2), 36)); return o; };
  const snap = st => [st.turn, st.pi, st.pass, st.opened.map(x => x ? 1 : 0).join(''), st.round, st.total.join('.'), st.last ? st.last.join('.') : '', st.wait, st.over ? 1 : 0, st.win.join('.'), st.gain ? st.gain.join('.') : '', st.hands.map(e2).join('.'), st.table.map(e2).join('.')].join('|');
  function load(cfg, seq, s) { // 받은 글자를 믿지 않고 타일이 하나씩 다 있는지 확인한다
    if (typeof s !== 'string' || s.length > 1200) return null; const p = s.split('|'); if (p.length !== 13) return null; const n = cfg.n, ints = x => x ? x.split('.').map(Number) : [], tl = x => x.split('.').map(d2), base = deal(cfg, { round: Math.max(0, Math.min(9, +p[4] | 0)) });
    const st = { seq, turn: +p[0], pi: +p[1], end: base.end, pass: +p[2], opened: [...p[3]].map(x => x === '1'), round: +p[4], total: ints(p[5]), last: p[6] ? p[6].split('.').map((x, i) => i === 1 ? x : +x) : null, wait: +p[7], over: p[8] === '1', win: ints(p[9]), gain: p[10] ? ints(p[10]) : null, hands: tl(p[11]), table: p[12] ? tl(p[12]) : [] };
    if (!(st.turn >= 0 && st.turn < n) || st.hands.length !== n || st.opened.length !== n || st.total.length !== n || !st.total.every(Number.isFinite) || !(st.pi >= 0 && st.pi <= st.end) || !(st.pass >= 0) || st.win.some(i => !(i >= 0 && i < n)) || st.gain && (st.gain.length !== n || !st.gain.every(Number.isFinite))) return null; if (st.last && (!(st.last[0] >= 0 && st.last[0] < n) || !'dxp'.includes(st.last[1]) || !(st.last[2] >= 0))) return null;
    const all = st.hands.flat().concat(st.table.flat()).sort((a, b) => a - b), want = poolOf(cfg, st.round).slice(0, st.pi).sort((a, b) => a - b); return all.length === want.length && all.every((t, i) => t === want[i]) && st.table.every(x => check(x, cfg.r.max)) ? st : null;
  }

  // ---------- 컴퓨터 상대 ----------
  function attach(table, rack, max) { // 판의 묶음 끝에 하나씩 붙이기
    const tb = table.map(s => s.slice()), used = []; let go = true; while (go) { go = false; for (const t of rack) { if (used.includes(t) || t >= JK) continue; const k = tb.findIndex(s => { const c = check(s.concat(t), max); return c && c.ids.length <= max; }); if (k >= 0) { tb[k] = check(tb[k].concat(t), max).ids; used.push(t); go = true; } } } return { sets: tb, used };
  }
  function think(cfg, st, seat, lv, r) { // 내려놓을 판을 돌려준다. 낼 것이 없으면 null
    const max = cfg.r.max, hand = st.hands[seat], jk = hand.length <= 6 || cfg.r.co ? 90 : -160;
    if (!st.opened[seat]) { const s = solve([], hand, { value: 1, max }); if (!s) return null; const v = sum(s.sets.map(x => check(x, max).v)); return v >= cfg.r.open && !(lv < 4 && r() < .3) ? st.table.concat(s.sets) : null; }
    if (lv < 7 && !cfg.r.co && r() > .4 + lv * .09) return null; // 가끔은 낼 수 있어도 못 본다
    const own = solve([], hand, { max, jk }), a = attach(st.table.concat(own ? own.sets : []), hand.filter(t => !own || !own.used.includes(t)), max), n0 = (own ? own.used.length : 0) + a.used.length;
    if (lv >= 5 || cfg.r.co) { const f = solve(st.table.flat(), hand, { max, jk, cap: lv >= 8 ? 30000 : 9000 }); if (f && f.used.length > n0) return settle(st.table, f.sets); } return n0 ? a.sets : null;
  }
  const bot = (cfg, st, seat, lv) => { if (st.wait) return { k: 'n' }; const t = think(cfg, st, seat, lv, Math.random); return t && !legal(cfg, st, seat, t) ? { k: 'p', table: t } : { k: 'd' }; };
  function best(cfg, st, seat) { // 힌트: 낼 수 있는 가장 좋은 판
    const t = think(cfg, st, seat, 10, () => 0); return t && !legal(cfg, st, seat, t) ? t : null;
  }

  // ---------- 한 번에 털기: 판을 다시 짜서 손의 타일을 모두 내는 문제 ----------
  function puzzle(seed, lv) {
    const r = rng(seed * 31 + lv), want = lv < 3 ? 2 : lv < 6 ? 3 : lv < 9 ? 4 : 5, sets = 2 + Math.ceil(lv / 2); let keep = null;
    for (let tr = 0; tr < 40; tr++) {
      const bag = new Set(allTiles(RULES.std).filter(t => t < JK)), tb = [], take = (c, n) => { const t = [0, 52].map(k => k + c * 13 + n - 1).find(x => bag.has(x)); if (t === undefined) return -1; return t; };
      let gd = 0; while (tb.length < sets && gd++ < 80) { let s; if (r() < .62) { const c = Math.floor(r() * 4), L = 3 + Math.floor(r() * 3), a = 1 + Math.floor(r() * (14 - L)); s = Array.from({ length: L }, (_, i) => take(c, a + i)); } else { const n = 1 + Math.floor(r() * 13), no = r() < .4 ? 9 : Math.floor(r() * 4); s = [0, 1, 2, 3].filter(c => c !== no).map(c => take(c, n)); } if (s.includes(-1)) continue; s.forEach(t => bag.delete(t)); tb.push(s); }
      if (lv > 5 && r() < .6) { const s = tb.find(x => check(x).t === 'r'); if (s) { const k = 1 + Math.floor(r() * (s.length - 2)); bag.add(s[k]); s[k] = JK; } }
      const flat = tb.flat(), near = shuffle([...bag], r).filter((t, i, a) => a.findIndex(x => x % 52 === t % 52) === i && flat.some(x => x < JK && (num(x) === num(t) || col(x) === col(t) && Math.abs(num(x) - num(t)) < 3))), rack = [];
      for (const t of near) { if (rack.length >= want) break; if (attach(tb, rack.concat(t), 13).used.includes(t)) continue; const s = solve(flat, rack.concat(t), { cap: 6000 }); if (s && s.used.length === rack.length + 1) rack.push(t); }
      if (!keep || rack.length > keep.rack.length) keep = { table: tb.map(s => check(s).ids), rack }; if (rack.length >= want) break;
    }
    return keep;
  }
  const answer = p => { const s = solve(p.table.flat(), p.rack, {}); return s && s.used.length === p.rack.length ? settle(p.table, s.sets) : null; };

  G.NUMT = { VER, JK, RULES, num, col, pts, handSum, check, tidy, solve, settle, attach, cfgOf, init, play, legal, left, snap, load, bot, best, puzzle, answer, side, rng, shuffle, sum };
})(typeof self !== 'undefined' ? self : globalThis);
