// 강아지 골프와 구급차 길 트기의 문제를 만들어 race-bank.js에 쓴다.  node tools/puzzle-bank.js [문제 수] [초]
// 모든 문제는 컴퓨터가 끝까지 풀어 본 것만 넣는다. 마구 만든 판에서 고르므로 다른 게임의 문제와 상관없다.
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const fs = require('fs'), path = require('path'), vm = require('vm'), dir = path.join(__dirname, '..');
const w = { MG: { games: {} } }; w.window = w; const ctx = vm.createContext(Object.assign(w, { console }));
for (const f of ['race.js', 'race-kit.js', 'race-golf.js', 'race-rescue.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const JOB = workerData || {}, R = w.RACE, r = R.rng(20270102 + (JOB.no || 0)), int = n => Math.floor(r() * n), WANT = +process.argv[2] || 60, SEC = (+process.argv[3] || 90) * 1000;
const G = R.games.golf.one, V = R.games.rescue, t0 = Date.now(), log = m => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', m);

// 구급차: 차를 마구 세운 뒤, 이어진 모든 모양 가운데 출구에서 가장 먼 모양을 문제로 쓴다
function farthest(C, cap) {
  const n = C.length, q = [C.map(c => c[3])], key = s => { let a = 0; for (let i = 0; i < n; i++) a = a * 5 + s[i]; return a; }, id = new Map([[key(q[0]), 0]]), adj = [], g = new Uint8Array(36);
  for (let i = 0; i < q.length; i++) {
    const s = q[i], e = adj[i] = []; g.fill(0); for (let c = 0; c < n; c++) for (let k = 0; k < C[c][1]; k++) g[C[c][0] ? (s[c] + k) * 6 + C[c][2] : C[c][2] * 6 + s[c] + k] = 1;
    for (let c = 0; c < n; c++) { const [v, l, ln] = C[c], at = p => v ? p * 6 + ln : ln * 6 + p; for (const d of [-1, 1]) for (let p = s[c] + d; p >= 0 && p + l <= 6 && !g[at(d < 0 ? p : p + l - 1)]; p += d) { const t = s.slice(); t[c] = p; const k = key(t); let j = id.get(k); if (j === undefined) { j = q.length; if (j >= cap) return null; id.set(k, j); q.push(t); } e.push(j); } }
  }
  const d = new Int16Array(q.length).fill(-1), w = []; q.forEach((s, i) => { if (s[0] === 4) { d[i] = 0; w.push(i); } }); if (!w.length) return null;
  for (const i of w) for (const j of adj[i]) if (d[j] < 0) { d[j] = d[i] + 1; w.push(j); } return { q, d };
}
const RANGE = [[6, 10], [12, 17], [19, 40]], out = [], seen = new Set(), end = Date.now() + SEC;
function rescue(lv, want) {
  const [a, b] = RANGE[lv];
  while (out.length < want && Date.now() < end) {
    const C = [[0, 2, 2, 0]], used = new Set([12, 13]), cars = 8 + int(6);
    for (let k = 0; k < 200 && C.length < cars; k++) { const v = r() < .55 ? 1 : 0, l = r() < .35 ? 3 : 2, n = int(6), p = int(7 - l); if (!v && n === 2) continue; const c = Array.from({ length: l }, (_, i) => v ? (p + i) * 6 + n : n * 6 + p + i); if (c.some(x => used.has(x))) continue; c.forEach(x => used.add(x)); C.push([v, l, n, p]); }
    const z = farthest(C, 6000); if (!z) continue; const top = Math.max(...z.d); if (top < a) continue;
    const goal = Math.min(b, top), s = z.q[z.d.indexOf(goal)], k = C.map((c, i) => [c[0], c[1], c[2], s[i]].join('')).join(''); if (!seen.has(k)) { seen.add(k); out.push([goal, k]); }
  }
}
// 골프: 이어진 길이 있는 판을 마구 놓고, 알맞은 수에 풀리는 것만 고른다
const joined = m => { const on = []; for (let k = 0; k < 9; k++) if (m >> k & 1) on.push(k); const q = [on[0]], s = new Set(q); for (const k of q) for (const [a, ok] of [[k - 3, k > 2], [k + 3, k < 6], [k - 1, k % 3], [k + 1, k % 3 < 2]]) if (ok && m >> a & 1 && !s.has(a)) { s.add(a); q.push(a); } return s.size === on.length; };
const MASK = []; for (let m = 1; m < 512; m++) { const k = m.toString(2).split('1').length - 1; if (k >= (JOB.lv ? 4 : 3) && k <= 7 && joined(m) && (m & 0b010101010)) MASK.push(m); }
const GR = [[6, 8], [9, 12], [13, 30]], CAP = [6000, 15000, 40000];
// 구멍 없이 갈 수 있는 모든 모양을 훑어, 공이 칸마다 처음 닿는 수를 잰다. 먼 칸을 구멍으로 삼는다
function reach(m, t0, dog, ball, cap) {
  const n = m.length, D = [-9, 1, 9, -1], g = new Int16Array(81), far = new Map(), seen = new Set(), q = [[t0, dog, ball, 0, 0]], mark = new Int32Array(n * 9).fill(-1), px = new Int16Array(n * 9);
  for (let i = 0; i < q.length; i++) {
    const [t, d0, b, k, ps] = q[i]; g.fill(-1); for (let a = 0; a < n; a++) for (let c = 0; c < 9; c++) if (m[a] >> c & 1) { const p = (Math.floor(t[a] / 3) * 3 + Math.floor(c / 3)) * 9 + t[a] % 3 * 3 + c % 3; g[p] = a * 9 + c; px[a * 9 + c] = p; }
    const go = (c, d) => { const p = px[c]; if (d === 1 && p % 9 === 8 || d === 3 && p % 9 === 0) return -1; const z = p + D[d]; return z < 0 || z > 80 ? -1 : g[z]; };
    const r = [d0]; mark[d0] = i; let lo = d0; for (const c of r) for (let d = 0; d < 4; d++) { const e = go(c, d); if (e >= 0 && e !== b && mark[e] !== i) { mark[e] = i; r.push(e); if (e < lo) lo = e; } }
    let key = 0; for (const s of t) key = key * 9 + s; key = (key * 36 + lo) * 36 + b; if (seen.has(key)) continue; seen.add(key); if (seen.size > cap) break; if (!far.has(b)) far.set(b, [k, ps]);
    for (let d = 0; d < 4; d++) { const e = go(b, d), f = go(b, (d + 2) % 4); if (e >= 0 && f >= 0 && mark[f] === i) q.push([t, b, e, k + 1, ps + 1]); }
    const on = []; for (const c of r) { const a = Math.floor(c / 9); if (!on.some(x => Math.floor(x / 9) === a)) on.push(c); }
    for (let j = 0; j < n; j++) for (const d of G.slides(t, j)) { const z = G.moved(t, j, d); for (const c of on) q.push([z, c, b, k + 1, ps]); }
  }
  return far;
}
function golf(lv, want) {
  while (out.length < want && Date.now() < end) {
    const n = r() < .8 ? 3 : 4, m = Array.from({ length: n }, () => MASK[int(MASK.length)]), slots = R.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], r).slice(0, n), c = R.shuffle(m.flatMap((x, i) => Array.from({ length: 9 }, (_, k) => x >> k & 1 ? i * 9 + k : -1).filter(v => v >= 0)), r);
    const far = [...reach(m, slots, c[0], c[1], CAP[lv])].filter(([h, [k]]) => h !== c[0] && Math.floor(h / 9) !== Math.floor(c[1] / 9) && k >= GR[lv][0] - 1 && k <= GR[lv][1]).sort((x, y) => y[1][1] * 2 + y[1][0] - x[1][1] * 2 - x[1][0]);
    for (const [h] of far.slice(0, 2)) {
      const P = { m, t: slots, d: c[0], b: c[1], h }, a = G.solve(P, CAP[lv]); if (!a || a.length < GR[lv][0] || a.length > GR[lv][1]) continue;
      const push = a.filter(x => x[0] === 'b').length, slide = a.length - push; if (slide < 2 + lv || push < 3) continue;
      const s = G.save(P); if (!seen.has(s)) { seen.add(s); out.push([a.length, s]); } break;
    }
  }
}
if (!isMainThread) { (JOB.kind === 'golf' ? golf : rescue)(JOB.lv, JOB.want); parentPort.postMessage(out); } else {
  const job = (kind, lv, no, want) => new Promise((ok, no_) => new Worker(__filename, { argv: process.argv.slice(2), workerData: { kind, lv, no, want } }).on('message', ok).on('error', no_));
  const many = (kind, lv, k, want, no) => Promise.all(Array.from({ length: k }, (_, i) => job(kind, lv, lv * 100 + i * 7 + (kind === 'golf' ? 1000 : 0) + no, Math.ceil(want / k)))).then(l => l.flat());
  (async () => {
    // 이미 있는 문제는 그대로 두고 모자란 만큼만 더 만든다. 새로 만들려면 race-bank.js를 지운다
    const res = { golf: [[], [], []], rescue: [[], [], []] }, file = path.join(dir, 'race-bank.js'), need = { golf: Math.ceil(WANT / 3), rescue: WANT };
    if (fs.existsSync(file)) { vm.runInContext(fs.readFileSync(file, 'utf8'), ctx); for (const k in res) res[k] = R.BANK[k].map(l => l.slice(0, need[k]).map(s => [parseInt(s), s.split(':')[1]])); }
    const todo = ['golf', 'rescue'].flatMap(k => [0, 1, 2].map(lv => [k, lv, need[k] - res[k][lv].length])).filter(x => x[2] > 0), each = Math.max(1, Math.floor(4 / Math.max(1, todo.length)));
    await Promise.all(todo.map(async ([k, lv, n]) => { const old = new Set(res[k][lv].map(x => x[1])); res[k][lv].push(...(await many(k, lv, each, n, res[k][lv].length * 13 + Date.now() % 100000)).filter(x => !old.has(x[1]))); }));
    for (const k in res) log(k + ' ' + res[k].map(l => `${l.length}개 [${Math.min(...l.map(x => x[0]))}~${Math.max(...l.map(x => x[0]))}수]`).join(' '));
    const text = l => '[\n    ' + l.sort((a, b) => a[0] - b[0]).map(x => `'${x[0]}:${x[1]}'`).join(', ') + ']';
    fs.writeFileSync(path.join(dir, 'race-bank.js'), `// 강아지 골프와 구급차 길 트기의 문제 (쉬움, 보통, 어려움). tools/puzzle-bank.js가 만들고 모두 풀어 본 것이다. 앞의 수는 가장 적은 움직임. 손으로 고치지 않는다\nRACE.BANK = {\n  golf: [${res.golf.map(text).join(', ')}],\n  rescue: [${res.rescue.map(text).join(', ')}]\n};\n`);
  })();
}
