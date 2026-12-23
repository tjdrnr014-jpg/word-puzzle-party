// 오셀로 마스터 · 오목 마스터: 규칙, 컴퓨터 상대, 묘수 찾기. 화면은 club-ui.js
// 판은 언제나 "수 목록"을 처음부터 다시 두어서(replay) 만든다. 온라인에서는 수 목록만 주고받는다.
// 이 파일은 웹 워커로도 열린다. 컴퓨터가 생각하는 동안 화면이 멈추지 않게 하려는 것이다.
(function (G) {
  const VER = 1, HOLE = -2, UNDO = 1201, OUT = 1202;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const D8 = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]]; // d 와 d+4 가 서로 반대쪽

  // ---------- 판 모양 ----------
  const shapes = {};
  function shape(w, h) { // rays[칸][방향] = 그 방향으로 판 끝까지의 칸들
    const k = w + 'x' + h; if (shapes[k]) return shapes[k];
    const rays = [];
    for (let i = 0; i < w * h; i++) rays.push(D8.map(([dr, dc]) => { const o = []; let r = Math.floor(i / w) + dr, c = i % w + dc; while (r >= 0 && r < h && c >= 0 && c < w) { o.push(r * w + c); r += dr; c += dc; } return o; }));
    return shapes[k] = { w, h, rays };
  }
  // cfg = { g: 'oth'|'omok', rule, w, h, sides, goal, holes: [칸], stars: [칸], start: { b: '문자열', turn } }
  function config(g, rule, seed, sides) {
    const r = rng(seed * 7 + 5), c = { g, rule, w: 15, h: 15, sides: sides || 2, goal: 5, holes: [], stars: [], start: null };
    if (g === 'oth') {
      const n = rule === 'mini' ? 6 : rule === 'wide' ? 10 : 8, m = n / 2; c.w = c.h = n; c.goal = 0; if (rule === 'four') c.sides = 4;
      // 네 귀퉁이 대칭으로 놓아서 누구에게도 유리하지 않게 한다
      const quad = (y, x) => [y * n + x, y * n + n - 1 - x, (n - 1 - y) * n + x, (n - 1 - y) * n + n - 1 - x];
      const far = [], edge = []; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { if (y >= m - 2 && x >= m - 2 || y < 2 && x < 2) continue; (y && x ? far : edge).push([y, x]); }
      if (rule === 'hole') { shuffle(far.concat(edge), r).slice(0, 2).forEach(p => c.holes.push(...quad(...p))); }
      if (rule === 'star') { c.stars.push(...quad(0, 0)); shuffle(far.concat(edge), r).slice(0, 2).forEach(p => c.stars.push(...quad(...p))); }
    } else {
      if (rule === 'drop') { c.w = 7; c.h = 6; c.goal = 4; }
      if (rule === 'small') c.w = c.h = 9;
      if (rule === 'six') c.goal = 6;
      if (rule === 'many') { c.w = c.h = 8; c.goal = 3; c.sides = Math.max(3, Math.min(4, c.sides)); }
      if (rule === 'hole') { const mid = 7 * 15 + 7, set = new Set(); while (set.size < 14) { const y = 2 + Math.floor(r() * 11), x = 2 + Math.floor(r() * 11), i = y * 15 + x; if (i !== mid) { set.add(i); set.add(224 - i); } } c.holes = [...set]; }
    }
    return c;
  }
  const CH = '.01234#';
  function init(cfg) {
    const S = shape(cfg.w, cfg.h), n = cfg.w * cfg.h, b = Array(n).fill(-1); cfg.holes.forEach(i => { b[i] = HOLE; });
    const st = { b, turn: 0, n: 0, made: Array(cfg.sides).fill(0), over: false, win: [], why: '', last: -1, fresh: [], line: [], caps: [0, 0], left: 1, passed: -1, count: null, can: null };
    if (cfg.start) { [...cfg.start.b].forEach((ch, i) => { b[i] = ch === '#' ? HOLE : ch === '.' ? -1 : +ch; }); st.turn = cfg.start.turn; }
    else if (cfg.g === 'oth') { const w = cfg.w, m = w / 2, a = (m - 1) * w + m - 1; if (cfg.sides === 4) { b[a] = 0; b[a + 1] = 1; b[a + w] = 3; b[a + w + 1] = 2; } else { b[a] = b[a + w + 1] = 1; b[a + 1] = b[a + w] = 0; } }
    if (cfg.rule === 'many') st.count = Array(cfg.sides).fill(0);
    if (cfg.g === 'oth') { st.can = movesOf(cfg, b, st.turn); st.count = tally(cfg, b); }
    st.S = S; return st;
  }

  // ---------- 오셀로 ----------
  function flips(S, b, m, who) {
    const out = []; if (b[m] !== -1) return out; const rs = S.rays[m];
    for (let d = 0; d < 8; d++) { const r = rs[d]; let k = 0; while (k < r.length && b[r[k]] >= 0 && b[r[k]] !== who) k++; if (k && k < r.length && b[r[k]] === who) for (let j = 0; j < k; j++) out.push(r[j]); }
    return out;
  }
  function canFlip(S, b, m, who) { const rs = S.rays[m]; for (let d = 0; d < 8; d++) { const r = rs[d]; let k = 0; while (k < r.length && b[r[k]] >= 0 && b[r[k]] !== who) k++; if (k && k < r.length && b[r[k]] === who) return true; } return false; }
  function movesOf(cfg, b, who) { const S = shape(cfg.w, cfg.h), o = []; for (let i = 0; i < b.length; i++) if (b[i] === -1 && canFlip(S, b, i, who)) o.push(i);
    // 넷이서 오셀로: 돌을 모두 잃은 사람은 다른 돌 옆 빈칸 어디에나 놓고 다시 살아난다
    if (!o.length && cfg.sides > 2 && !b.includes(who)) for (let i = 0; i < b.length; i++) if (b[i] === -1 && S.rays[i].some(r => r.length && b[r[0]] >= 0)) o.push(i); return o; }
  const tally = (cfg, b) => { const c = Array(cfg.sides).fill(0); b.forEach(v => { if (v >= 0) c[v]++; }); cfg.stars.forEach(i => { if (b[i] >= 0) c[b[i]] += 2; }); return c; };

  // ---------- 오목: 잇기와 렌주 금수 ----------
  function runLine(S, b, m, d) { const v = b[m], o = [m]; for (const r of [S.rays[m][d], S.rays[m][d + 4]]) for (const i of r) { if (b[i] !== v) break; o.push(i); } return o; }
  const exact = (cfg, who) => cfg.rule === 'renju' && who === 0;
  function winLine(cfg, S, b, m) { for (let d = 0; d < 4; d++) { const l = runLine(S, b, m, d); if (exact(cfg, b[m]) ? l.length === 5 : l.length >= cfg.goal) return l; } return null; }
  // 렌주: 흑이 이 자리에 두면 안 되는 까닭 ('' = 둬도 된다)
  function ban(cfg, S, b, m) {
    if (cfg.rule !== 'renju' || b[m] !== -1) return '';
    b[m] = 0; let long = false, four = 0, three = 0, five = false;
    for (let d = 0; d < 4 && !five; d++) {
      const n = runLine(S, b, m, d).length; if (n === 5) { five = true; break; } if (n > 5) { long = true; continue; }
      const cells = [...S.rays[m][d + 4].slice(0, 5).reverse(), m, ...S.rays[m][d].slice(0, 5)], at = cells.indexOf(m), v = cells.map(i => b[i]);
      const span = (x, y) => { let a = x, z = x; while (a > 0 && v[a - 1] === 0) a--; while (z < v.length - 1 && v[z + 1] === 0) z++; return at >= a && at <= z && y >= a && y <= z ? z - a + 1 : 0; };
      const fives = () => { const o = []; for (let e = 0; e < v.length; e++) if (v[e] === -1) { v[e] = 0; if (span(e, e) === 5) o.push(e); v[e] = -1; } return o; };
      const f = fives();
      if (f.length) { four += f.length === 2 && f[1] - f[0] !== 5 ? 2 : 1; continue; }
      for (let e = 0; e < v.length; e++) if (v[e] === -1) { v[e] = 0; const ok = span(e, e) === 4, g = ok ? fives() : []; v[e] = -1; if (ok && g.length === 2 && g[1] - g[0] === 5) { three++; break; } }
    }
    b[m] = -1; return five ? '' : long ? '육목' : four > 1 ? '사사' : three > 1 ? '삼삼' : '';
  }
  const captures = (S, b, m, who) => { const o = []; S.rays[m].forEach(r => { if (r.length > 2 && b[r[0]] >= 0 && b[r[0]] !== who && b[r[1]] === b[r[0]] && b[r[2]] === who) o.push(r[0], r[1]); }); return o; };
  // 여럿이 오목: 셋을 이으면 1점, 넷 3점, 다섯 6점, 여섯부터 10점. 이미 받은 점수는 빼고 늘어난 만큼만 준다
  const LP = n => n < 3 ? 0 : n > 5 ? 10 : [1, 3, 6][n - 3];
  function gain(S, b, m, who) { let g = 0; for (let d = 0; d < 4; d++) { const n = [d, d + 4].map(k => { const r = S.rays[m][k]; let c = 0; while (c < r.length && b[r[c]] === who) c++; return c; }); g += LP(n[0] + n[1] + 1) - LP(n[0]) - LP(n[1]); } return g; }
  const landing = (cfg, b, c) => { for (let r = cfg.h - 1; r >= 0; r--) if (b[r * cfg.w + c] === -1) return r * cfg.w + c; return -1; };

  // ---------- 두기 ----------
  function illegal(cfg, st, m) { // 둘 수 없는 까닭. '' 이면 둘 수 있다
    if (st.over || !(m >= 0 && m < st.b.length) || st.b[m] !== -1) return '여기';
    if (cfg.g === 'oth') return st.can.includes(m) ? '' : '여기';
    if (cfg.rule === 'drop' && landing(cfg, st.b, m % cfg.w) !== m) return '여기';
    return st.turn === 0 ? ban(cfg, st.S, st.b, m) : '';
  }
  function play(cfg, st, m) {
    if (illegal(cfg, st, m)) return false;
    const S = st.S, who = st.turn, b = st.b; st.n++; st.made[who]++; st.last = m; st.passed = -1; b[m] = who;
    if (cfg.g === 'oth') {
      b[m] = -1; st.fresh = flips(S, b, m, who); b[m] = who; st.fresh.forEach(i => { b[i] = who; }); st.count = tally(cfg, b);
      for (let k = 1; k <= cfg.sides; k++) { const t = (who + k) % cfg.sides, can = movesOf(cfg, b, t); if (can.length) { if (k > 1) st.passed = (who + 1) % cfg.sides; st.turn = t; st.can = can; return true; } }
      st.over = true; st.can = []; st.turn = -1; const best = (cfg.rule === 'anti' ? Math.min : Math.max)(...st.count); st.win = st.count.map((c, i) => c === best ? i : -1).filter(i => i >= 0); if (st.win.length === cfg.sides) st.win = []; return true;
    }
    st.fresh = [];
    if (cfg.rule === 'pente') { const c = captures(S, b, m, who); c.forEach(i => { b[i] = -1; }); st.fresh = c; st.caps[who] += c.length / 2; }
    if (cfg.rule === 'many') {
      const g = gain(S, b, m, who); st.count[who] += g; st.got = g; if (g) for (let d = 0; d < 4; d++) { const x = runLine(S, b, m, d); if (x.length > 2) st.fresh.push(...x); }
      if (b.includes(-1)) st.turn = (who + 1) % cfg.sides; else { st.over = true; st.turn = -1; const best = Math.max(...st.count); st.win = st.count.map((c, i) => c === best ? i : -1).filter(i => i >= 0); if (st.win.length === cfg.sides) st.win = []; }
      return true;
    }
    const l = winLine(cfg, S, b, m);
    if (l || st.caps[who] >= 5) { st.over = true; st.win = [who]; st.line = l || []; st.why = l ? '' : 'cap'; st.turn = -1; return true; }
    if (!b.includes(-1)) { st.over = true; st.turn = -1; return true; }
    if (cfg.rule === 'six') { if (--st.left <= 0) { st.turn = 1 - who; st.left = 2; } } else st.turn = (who + 1) % cfg.sides;
    return true;
  }
  // 수 목록: [수, 생각한 시간(0.2초 단위)]. UNDO 는 바로 앞의 수를 지우고, OUT 은 차례인 사람의 시간이 다 된 것이다
  function moves(log) { const o = []; for (const e of log) { if (e[0] === UNDO) o.pop(); else o.push(e); } return o; }
  function replay(cfg, log) {
    const st = init(cfg), ms = moves(log); st.used = Array(cfg.sides).fill(0); st.log = [];
    for (const e of ms) {
      if (st.over) break; const t = st.turn;
      if (e[0] === OUT) { st.over = true; st.why = 'time'; st.out = t; st.win = cfg.sides === 2 ? [1 - t] : []; st.turn = -1; st.log.push(e); break; }
      if (!play(cfg, st, e[0])) break; st.used[t] += e[1] * 200; st.log.push(e);
    }
    return st;
  }
  const two = n => Math.max(0, Math.min(1295, Math.round(n))).toString(36).padStart(2, '0');
  const pack = log => log.map(e => two(e[0]) + two(e[1])).join('');
  const unpack = s => { const o = []; if (typeof s === 'string' && s.length <= 4400 && /^[0-9a-z]*$/.test(s)) for (let i = 0; i + 4 <= s.length; i += 4) o.push([parseInt(s.slice(i, i + 2), 36), parseInt(s.slice(i + 2, i + 4), 36)]); return o; };

  // ---------- 컴퓨터: 오셀로 ----------
  const LATE = new Error('time'); let deadline = 0, nodes = 0;
  const tickNode = () => { if ((++nodes & 511) === 0 && Date.now() > deadline) throw LATE; };
  const weights = {};
  function weightOf(cfg) {
    const k = cfg.w + '|' + cfg.holes + '|' + cfg.stars; if (weights[k]) return weights[k]; const n = cfg.w, w = Array(n * n).fill(0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const y = Math.min(r, n - 1 - r), x = Math.min(c, n - 1 - c), a = Math.min(y, x), z = Math.max(y, x); w[r * n + c] = a === 0 ? (z === 0 ? 100 : z === 1 ? -22 : z === 2 ? 12 : 6) : a === 1 ? (z === 1 ? -45 : -4) : 1; }
    cfg.stars.forEach(i => { w[i] += 25; }); return weights[k] = w;
  }
  function othEval(cfg, S, b, me) { // 자리 점수와 움직일 수 있는 자리 수
    const W = weightOf(cfg), n = cfg.w, op = 1 - me; let s = 0, empty = 0, disc = 0;
    for (let i = 0; i < b.length; i++) { const v = b[i]; if (v === -1) empty++; else if (v === me) { s += W[i]; disc++; } else if (v === op) { s -= W[i]; disc--; } }
    [[0, 1, n, n + 1], [n - 1, n - 2, 2 * n - 1, 2 * n - 2], [n * (n - 1), n * (n - 1) + 1, n * (n - 2), n * (n - 2) + 1], [n * n - 1, n * n - 2, n * (n - 1) - 1, n * (n - 1) - 2]].forEach(q => { const o = b[q[0]]; if (o >= 0) for (let j = 1; j < 4; j++) { const v = b[q[j]]; if (v >= 0) s += (v === me ? 1 : -1) * ((j < 3 ? 22 : 45) + (v === o ? 14 : 0)); } });
    let mob = 0; for (let i = 0; i < b.length; i++) if (b[i] === -1) { if (canFlip(S, b, i, me)) mob++; if (canFlip(S, b, i, op)) mob--; }
    s += mob * 7; if (empty < 14) s += disc * (14 - empty) * .6; return cfg.rule === 'anti' ? -s * .5 - disc * 2 + mob * 6 : s;
  }
  const othEnd = (cfg, b, me) => { let d = 0; for (let i = 0; i < b.length; i++) if (b[i] >= 0) d += b[i] === me ? 1 : -1; cfg.stars.forEach(i => { if (b[i] >= 0) d += b[i] === me ? 2 : -2; }); return cfg.rule === 'anti' ? -d : d; };
  function othSearch(cfg, S, b, me, depth, al, be, passed, end) {
    tickNode(); if (!end && depth <= 0) return othEval(cfg, S, b, me);
    const W = weightOf(cfg), list = [];
    for (let i = 0; i < b.length; i++) if (b[i] === -1 && canFlip(S, b, i, me)) list.push(i);
    if (!list.length) { if (passed) { const d = othEnd(cfg, b, me); return end ? d : d * 1000; } return -othSearch(cfg, S, b, 1 - me, depth, -be, -al, true, end); }
    if (list.length > 1) { if (end && depth > 4) { const key = {}; list.forEach(m => { const f = flips(S, b, m, me); b[m] = me; f.forEach(i => { b[i] = me; }); let n = 0; for (let i = 0; i < b.length; i++) if (b[i] === -1 && canFlip(S, b, i, 1 - me)) n++; b[m] = -1; f.forEach(i => { b[i] = 1 - me; }); key[m] = n * 8 - W[m]; }); list.sort((x, y) => key[x] - key[y]); } else list.sort((x, y) => W[y] - W[x]); }
    let best = -1e9;
    for (const m of list) {
      const f = flips(S, b, m, me); b[m] = me; for (const i of f) b[i] = me; let v;
      try { v = -othSearch(cfg, S, b, 1 - me, depth - 1, -be, -al, false, end); } finally { b[m] = -1; for (const i of f) b[i] = 1 - me; }
      if (v > best) best = v; if (v > al) al = v; if (al >= be) break;
    }
    return best;
  }
  // 모든 수의 점수. end 면 끝까지 읽은 돌 차이
  // sign 이면 이기는지 지는지만 빨리 알아본다
  function othScores(cfg, st, depth, end, sign) {
    const S = st.S, b = st.b.slice(), me = st.turn;
    return st.can.map(m => { const f = flips(S, b, m, me); b[m] = me; f.forEach(i => { b[i] = me; }); let v; try { v = -othSearch(cfg, S, b, 1 - me, depth - 1, sign ? -1 : -1e9, sign ? 1 : 1e9, false, end); } finally { b[m] = -1; f.forEach(i => { b[i] = 1 - me; }); } return { m, v }; }).sort((x, y) => y.v - x.v);
  }
  const holesLeft = b => { let n = 0; for (const v of b) if (v === -1) n++; return n; };
  const OD = [1, 1, 2, 2, 3, 4, 5, 6, 7, 9], ON = [70, 45, 40, 24, 16, 10, 5, 2, 0, 0], OE = [0, 0, 4, 6, 7, 8, 9, 10, 11, 12];
  function othPick(cfg, st, lv, ms) {
    if (cfg.sides > 2) { const W = weightOf(cfg); return st.can.map(m => ({ m, v: W[m] + flips(st.S, st.b, m, st.turn).length * (holesLeft(st.b) < 16 ? 9 : 2) + Math.random() * ON[lv - 1] })).sort((x, y) => y.v - x.v); }
    if (lv === 1) return st.can.map(m => ({ m, v: (cfg.rule === 'anti' ? -1 : 1) * flips(st.S, st.b, m, st.turn).length + Math.random() * 6 })).sort((x, y) => y.v - x.v); // 병아리는 많이 뒤집는 자리를 좋아한다
    deadline = Date.now() + 9000; let best = othScores(cfg, st, 1, false); deadline = Date.now() + ms;
    try { if (holesLeft(st.b) <= OE[lv - 1]) return othScores(cfg, st, 60, true); } catch (e) { if (e !== LATE) throw e; }
    deadline = Date.now() + ms;
    for (let d = 2; d <= OD[lv - 1]; d++) try { best = othScores(cfg, st, d, false); } catch (e) { if (e !== LATE) throw e; break; }
    if (ON[lv - 1]) best = best.map(x => ({ m: x.m, v: x.v + Math.random() * ON[lv - 1] })).sort((x, y) => y.v - x.v);
    return best;
  }

  // ---------- 컴퓨터: 오목 ----------
  // 이을 수 있는 "창"(goal 칸짜리 줄)마다 돌 수를 세어 두고, 돌을 놓을 때마다 바뀐 창만 고친다
  const wins = {};
  function windows(cfg) {
    const k = cfg.w + 'x' + cfg.h + 'g' + cfg.goal + '|' + cfg.holes; if (wins[k]) return wins[k];
    const S = shape(cfg.w, cfg.h), hole = new Set(cfg.holes), list = [], at = Array.from({ length: cfg.w * cfg.h }, () => []);
    for (let i = 0; i < cfg.w * cfg.h; i++) for (let d = 0; d < 4; d++) { const r = S.rays[i][d]; if (r.length < cfg.goal - 1) continue; const c = [i, ...r.slice(0, cfg.goal - 1)]; if (c.some(x => hole.has(x))) continue; c.forEach(x => at[x].push(list.length)); list.push(c); }
    return wins[k] = { list, at };
  }
  const PV = { 4: [1, 14, 170, 1e6], 5: [1, 12, 130, 1500, 1e6], 6: [1, 8, 60, 900, 1e5, 1e6] }, PE = { 4: [0, 1, 9, 60, 0], 5: [0, 1, 9, 60, 420, 0], 6: [0, 1, 5, 30, 300, 900, 0] };
  function Board(cfg, st) {
    const S = st.S, L = cfg.goal, W = windows(cfg), sides = cfg.sides, b = st.b.slice(), cnt = new Int8Array(W.list.length * sides), V = PV[L], E = PE[L], caps = st.caps.slice();
    const sum = [0, 0, 0, 0], hot = [0, 0, 0, 0]; let stones = 0;
    const only = (w, s) => { for (let k = 0; k < sides; k++) if (k !== s && cnt[w * sides + k]) return false; return true; };
    const add = (i, s, by) => { b[i] = by > 0 ? s : -1; stones += by; for (const w of W.at[i]) { for (let k = 0; k < sides; k++) { const c = cnt[w * sides + k]; if (c && only(w, k)) { sum[k] -= E[c]; if (c === L - 1) hot[k]--; } } cnt[w * sides + s] += by; for (let k = 0; k < sides; k++) { const c = cnt[w * sides + k]; if (c && only(w, k)) { sum[k] += E[c]; if (c === L - 1) hot[k]++; } } } };
    for (let i = 0; i < b.length; i++) if (b[i] >= 0) { const s = b[i]; b[i] = -1; add(i, s, 1); }
    const B = {
      b, S, cfg, caps, sum, hot, get stones() { return stones; },
      put(i, s) { add(i, s, 1); if (cfg.rule !== 'pente') return null; const c = captures(S, b, i, s); c.forEach(x => add(x, 1 - s, -1)); caps[s] += c.length / 2; return c; },
      take(i, s, c) { if (c && c.length) { c.forEach(x => add(x, 1 - s, 1)); caps[s] -= c.length / 2; } add(i, s, -1); },
      value(i, s) { let v = 0; for (const w of W.at[i]) if (only(w, s)) v += V[cnt[w * sides + s]]; return v; },
      // 한 수만 더 두면 끝나는 자리
      ends(s) { const o = new Set(); if (hot[s]) for (let w = 0; w < W.list.length; w++) if (cnt[w * sides + s] === L - 1 && only(w, s)) for (const i of W.list[w]) if (b[i] === -1) { if (exact(cfg, s) && !B.wins(i, s)) continue; o.add(i); } if (cfg.rule === 'pente' && caps[s] === 4) for (let i = 0; i < b.length; i++) if (b[i] === -1 && captures(S, b, i, s).length) o.add(i); return [...o]; },
      endsAt(i, s) { const o = new Set(); for (const w of W.at[i]) if (cnt[w * sides + s] === L - 1 && only(w, s)) for (const x of W.list[w]) if (b[x] === -1 && (!exact(cfg, s) || B.wins(x, s))) o.add(x); return [...o]; },
      wins(i, s) { b[i] = s; const l = winLine(cfg, S, b, i); b[i] = -1; return !!l; },
      ok: (i, s) => s !== 0 || !ban(cfg, S, b, i),
      threes(s) { const o = new Set(); for (let w = 0; w < W.list.length; w++) if (cnt[w * sides + s] === L - 2 && only(w, s)) for (const i of W.list[w]) if (b[i] === -1) o.add(i); return [...o]; },
      cells() { if (cfg.rule === 'drop') { const o = []; for (let c = 0; c < cfg.w; c++) { const i = landing(cfg, b, c); if (i >= 0) o.push(i); } return o; } if (!stones) return [Math.floor(b.length / 2)]; const o = []; for (let i = 0; i < b.length; i++) { if (b[i] !== -1) continue; const rs = S.rays[i]; for (let d = 0; d < 8; d++) if (rs[d].length && b[rs[d][0]] >= 0 || rs[d].length > 1 && b[rs[d][1]] >= 0) { o.push(i); break; } } return o.length ? o : b.map((v, i) => v === -1 ? i : -1).filter(i => i >= 0); }
    };
    return B;
  }
  // 넷을 이어서 만들며 이기는 길(사 연속 공격)을 찾는다. 찾으면 공격하는 쪽의 수 목록
  function vcf(B, me, depth, lim) {
    if (depth <= 0 || lim.n-- <= 0) return null; const op = 1 - me, mine = B.ends(me); if (mine.length) return [mine[0]];
    const must = B.ends(op); if (must.length > 1) return null;
    const list = (must.length ? B.threes(me).filter(i => i === must[0]) : B.threes(me)).map(i => ({ i, v: B.value(i, me) + B.value(i, op) * .1 })).sort((x, y) => y.v - x.v);
    for (const { i } of list) {
      if (!B.ok(i, me)) continue; B.put(i, me); const e = B.endsAt(i, me); let r = null;
      if (e.length > 1) r = [i]; else if (e.length === 1 && B.ok(e[0], op)) { B.put(e[0], op); const x = vcf(B, me, depth - 1, lim); if (x) r = [i, ...x]; B.take(e[0], op); } else if (e.length === 1) r = [i];
      B.take(i, me); if (r) return r;
    }
    return null;
  }
  const canVcf = cfg => cfg.g === 'omok' && cfg.goal === 5 && cfg.sides === 2 && cfg.rule !== 'pente';
  const sideAt = (cfg, n) => cfg.rule === 'six' ? Math.floor((n + 1) / 2) % 2 : n % cfg.sides;
  function omokSearch(B, ply, depth, al, be, wide) {
    tickNode(); const cfg = B.cfg, me = sideAt(cfg, ply), op = 1 - me, flip = sideAt(cfg, ply + 1) !== me;
    if (B.ends(me).some(i => cfg.rule !== 'drop' || landing(cfg, B.b, i % cfg.w) === i)) return 1e6 - ply;
    if (cfg.rule === 'six' && B.sum[me] - B.sum[op] > 0 && !flip && B.threes(me).length) return 9e5 - ply;
    if (depth <= 0) return B.sum[me] * 1.25 - B.sum[op] + (B.caps[me] - B.caps[op]) * 90;
    let list = B.cells(); const must = B.ends(op).filter(i => list.includes(i)); if (must.length && flip) list = must;
    if (!list.length) return 0;
    if (cfg.rule === 'drop') list.sort((x, y) => Math.abs(x % 7 - 3) - Math.abs(y % 7 - 3)); else list = list.map(i => ({ i, v: B.value(i, me) * 1.2 + B.value(i, op) + (cfg.rule === 'pente' ? captures(B.S, B.b, i, me).length * 220 + captures(B.S, B.b, i, op).length * 160 : 0) })).sort((x, y) => y.v - x.v).slice(0, wide).map(x => x.i);
    let best = -1e9;
    for (const i of list) { if (!B.ok(i, me)) continue; const c = B.put(i, me); let v; try { v = B.caps[me] >= 5 ? 1e6 - ply : flip ? -omokSearch(B, ply + 1, depth - 1, -be, -al, wide) : omokSearch(B, ply + 1, depth - 1, al, be, wide); } finally { B.take(i, me, c); } if (v > best) best = v; if (v > al) al = v; if (al >= be) break; }
    return best === -1e9 ? 0 : best;
  }
  function manyPick(cfg, st, lv) {
    const S = st.S, me = st.turn, k = [6, 4, 3, 2, 1.4, 1, .7, .4, .2, .1][lv - 1], o = [];
    st.b.forEach((v, i) => {
      if (v !== -1) return; let s = gain(S, st.b, i, me) * 3 + Math.random() * k; for (let t = 1; t < cfg.sides; t++) s += gain(S, st.b, i, (me + t) % cfg.sides) * (t === 1 ? 2.2 : 1.6);
      S.rays[i].forEach(r => { if (r.length && st.b[r[0]] === me) s += r.length > 1 && st.b[r[1]] === -1 ? .8 : .3; if (r.length && st.b[r[0]] === -1) s += .06; }); o.push({ m: i, v: s });
    }); return o.sort((x, y) => y.v - x.v);
  }
  function sixUrgent(cfg, st) { // 육목: 이번 차례에 끝낼 수 있거나, 상대가 다음 차례에 끝낼 수 있는 줄
    const W = windows(cfg), me = st.turn, b = st.b, hit = {}; let win = -1;
    W.list.forEach(c => { let a = 0, z = 0; c.forEach(i => { if (b[i] === me) a++; else if (b[i] >= 0) z++; }); if (!z && a >= 6 - st.left) win = c.find(i => b[i] === -1); if (!a && z >= 4) c.forEach(i => { if (b[i] === -1) hit[i] = (hit[i] || 0) + (z > 4 ? 20 : 1); }); });
    if (win >= 0) return win; const k = Object.keys(hit).sort((x, y) => hit[y] - hit[x]); return k.length ? +k[0] : -1;
  }
  const MD = [0, 0, 1, 2, 2, 3, 4, 5, 6, 8], MN = [1.6, 1, .7, .4, .25, .12, .05, 0, 0, 0], SLIP = [.4, .22, .1, .04, .01, 0, 0, 0, 0, 0], VD = [0, 0, 0, 2, 3, 4, 6, 8, 12, 16];
  function omokPick(cfg, st, lv, ms) {
    if (cfg.rule === 'many') return manyPick(cfg, st, lv);
    if (cfg.rule === 'six' && Math.random() >= SLIP[lv - 1]) { const u = sixUrgent(cfg, st); if (u >= 0) return [{ m: u, v: 1e6 }]; }
    const B = Board(cfg, st), me = st.turn, op = 1 - me, slip = () => Math.random() < SLIP[lv - 1], k = lv - 1, drop = cfg.rule === 'drop'; let cells = B.cells().filter(i => B.ok(i, me)); if (!cells.length) cells = st.b.map((v, i) => v === -1 && B.ok(i, me) ? i : -1).filter(i => i >= 0); if (!cells.length) return []; // 둘 곳이 모두 금수일 때
    const one = i => [{ m: i, v: 1e6 }], win = B.ends(me).filter(i => cells.includes(i)); if (win.length && !slip()) return one(win[0]);
    for (let s = 1; s < cfg.sides; s++) { const must = B.ends((me + s) % cfg.sides).filter(i => cells.includes(i)); if (must.length && !slip()) { if (must.length === 1 || cfg.sides > 2) return one(must[0]); cells = must; break; } }
    let need = null;
    if (canVcf(cfg) && VD[k]) {
      const w = vcf(B, me, VD[k], { n: 4000 }); if (w) return one(w[0]);
      if (lv >= 7 && cells.length > 1) { const t = vcf(B, op, 8, { n: 2500 }); if (t) { need = cells.map(i => ({ i, v: B.value(i, me) + B.value(i, op) })).sort((x, y) => y.v - x.v).slice(0, 24).map(x => x.i).filter(i => { B.put(i, me); const x = B.endsAt(i, me).length || !vcf(B, op, 8, { n: 900 }); B.take(i, me); return x; }); if (!need.length) need = null; } }
    }
    const jit = () => 1 + (Math.random() - .5) * MN[k], mid = i => { const y = Math.floor(i / cfg.w) - (cfg.h - 1) / 2, x = i % cfg.w - (cfg.w - 1) / 2; return -(x * x + y * y) * .02; };
    const quick = i => { let v = B.value(i, me) * 1.15 + mid(i); for (let s = 1; s < cfg.sides; s++) v += B.value(i, (me + s) % cfg.sides) * (cfg.sides > 2 && s > 1 ? .7 : 1); if (cfg.rule === 'pente') v += captures(B.S, B.b, i, me).length * 220 + captures(B.S, B.b, i, op).length * 160; return v * jit(); };
    let list = (need || cells).map(i => ({ m: i, v: quick(i) })).sort((x, y) => y.v - x.v);
    if (cfg.sides > 2 || !MD[k]) { if (drop && lv > 1) list = safeDrop(list); return list; }
    const wide = lv > 7 ? 10 : 8; list = list.slice(0, drop ? 7 : lv > 7 ? 14 : 10); deadline = Date.now() + ms; const ply = st.n, left = cfg.rule === 'six' ? st.left : 1;
    for (let d = 1; d <= MD[k] + (drop ? 1 : 0) - (cfg.rule === 'six' && lv > 6 ? 2 : 0); d++) try {
      let al = -1e9; const flip = left === 1, out = list.map(({ m }) => { const c = B.put(m, me); let v; try { v = B.caps[me] >= 5 ? 1e6 : flip ? -omokSearch(B, ply + 1, d - 1, -1e9, -al + 1, wide) : omokSearch(B, ply + 1, d - 1, al - 1, 1e9, wide); } finally { B.take(m, me, c); } if (v > al) al = v; return { m, v: v + mid(m) }; });
      list = out.sort((x, y) => y.v - x.v); if (Math.abs(list[0].v) > 9e5) break;
    } catch (e) { if (e !== LATE) throw e; break; }
    if (MN[k] && Math.abs(list[0].v) < 5e5) list = list.map(x => ({ m: x.m, v: x.v + (Math.random() - .5) * MN[k] * 160 })).sort((x, y) => y.v - x.v);
    return list;
    function safeDrop(l) { const good = l.filter(({ m }) => { B.put(m, me); const x = B.ends(op).some(i => landing(cfg, B.b, i % cfg.w) === i); B.take(m, me); return !x; }); return good.length ? good : l; }
  }

  // ---------- 밖에서 부르는 것 ----------
  const pick = (cfg, st, lv, ms = 700) => (cfg.g === 'oth' ? othPick : omokPick)(cfg, st, Math.max(1, Math.min(10, lv)), ms);
  // 묘수풀이: 둔 수가 이기는 길 위에 있는지 확인하고, 상대의 대답까지 돌려준다
  function judge(cfg, st, m) {
    if (cfg.g === 'oth') {
      deadline = Date.now() + 9000; const all = othScores(cfg, st, 60, true, true), me = st.turn, v = all.find(x => x.m === m); if (!v || v.v <= 0) return { ok: false };
      const out = [], z = clone(st); play(cfg, z, m); while (!z.over && z.turn !== me) { deadline = Date.now() + 9000; const r = othScores(cfg, z, 60, true)[0].m; out.push(r); play(cfg, z, r); } return { ok: true, reply: out, done: z.over };
    }
    const z = clone(st), me = st.turn; if (!play(cfg, z, m)) return { ok: false }; if (z.over) return { ok: true, reply: [], done: true };
    const B = Board(cfg, z), e = B.endsAt(m, me); if (B.ends(1 - me).length) return { ok: false }; if (!e.length) return { ok: false, why: '넷을 만드는 수가 아니에요' }; if (e.length > 1) return { ok: true, reply: [], done: true };
    if (!B.ok(e[0], 1 - me)) return { ok: true, reply: [], done: true }; B.put(e[0], 1 - me); return vcf(B, me, 14, { n: 20000 }) ? { ok: true, reply: [e[0]], done: false } : { ok: false };
  }
  function answer(cfg, st) { if (cfg.g === 'oth') { deadline = Date.now() + 9000; return othScores(cfg, st, 60, true, true)[0].m; } const w = vcf(Board(cfg, st), st.turn, 14, { n: 30000 }); return w ? w[0] : -1; }
  const clone = st => Object.assign({}, st, { b: st.b.slice(), made: st.made.slice(), caps: st.caps.slice(), can: st.can && st.can.slice(), fresh: [], line: [] });
  // 복기: 이 수가 가장 좋은 수보다 얼마나 아쉬웠는지
  function rate(cfg, st, m) { const l = pick(cfg, st, 8, 260), best = l[0], mine = l.find(x => x.m === m); return { best: best.m, loss: best.m === m ? 0 : cfg.g === 'oth' ? best.v - (mine ? mine.v : best.v - 40) : Math.min(1e6, best.v - (mine ? mine.v : best.v - 400)) }; }
  // 위험 알림: 상대가 다음에 두면 끝나는 자리
  const danger = (cfg, st) => { if (cfg.g !== 'omok' || cfg.rule === 'many' || st.over) return []; const B = Board(cfg, st), o = new Set(); for (let s = 0; s < cfg.sides; s++) if (s !== st.turn) B.ends(s).forEach(i => { if (cfg.rule !== 'drop' || landing(cfg, st.b, i % cfg.w) === i) o.add(i); }); return [...o]; };
  function work(q) {
    const st = replay(q.cfg, q.log); if (st.over) return { m: -1 };
    if (q.what === 'judge') return judge(q.cfg, st, q.m); if (q.what === 'answer') return { m: answer(q.cfg, st) }; if (q.what === 'rate') return rate(q.cfg, st, q.m);
    const l = pick(q.cfg, st, q.lv, q.ms); return { m: l.length ? l[0].m : -1 };
  }
  // 워커가 있으면 워커에게, 없으면 여기서 바로 생각한다
  let wk = null, id = 0; const wait = {};
  function think(q) {
    return new Promise(ok => {
      const local = () => setTimeout(() => ok(work(q)), 10); if (wk === false) { local(); return; }
      try { if (!wk) { wk = new Worker('duel.js'); wk.onmessage = e => { const f = wait[e.data.id]; delete wait[e.data.id]; if (f) f.ok(e.data.r); }; wk.onerror = e => { if (e.preventDefault) e.preventDefault(); wk = false; Object.keys(wait).forEach(k => { const f = wait[k]; delete wait[k]; f.local(); }); }; } id++; wait[id] = { ok, local }; wk.postMessage({ id, q }); } catch { wk = false; local(); }
    });
  }
  G.DUEL = { VER, UNDO, OUT, rng, shuffle, config, init, play, illegal, replay, moves, pack, unpack, think, work, pick, judge, vcf, Board, canVcf, danger, flips, landing, clone, othScores, sideAt, setDeadline: ms => { deadline = Date.now() + ms; } };
  if (typeof document === 'undefined' && typeof importScripts === 'function') G.onmessage = e => { let r; try { r = work(e.data.q); } catch (x) { r = { m: -1, ok: false, err: String(x) }; } G.postMessage({ id: e.data.id, r }); };
})(typeof self !== 'undefined' ? self : globalThis);
