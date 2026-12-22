// 타일 여행: 쌓기 모양, 특별한 타일, 문제 만들기, 규칙. 화면은 trip-ui.js, 기록과 모으기는 trip-meta.js
// 판은 "행동 기록"을 처음부터 다시 돌려서(replay) 만든다. 여럿이 할 때는 모두의 기록을 합치기만 하면 같은 판이 된다.
// 기록 한 줄 = [순서, 자리번호, 행동]. 자리 90은 컴퓨터.
(function (root) {
  const VER = 1;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const KINDS = 36;
  // 행동 번호: 0~199 타일 집기, 200~399 그 타일 되돌리기, 1000부터는 두 장 짝짓기(1000 + 첫째×200 + 둘째)
  const ACT = { UNDO: 200, SHUFFLE: 400, HINT: 401, MAGNET: 402, SLOT: 403, DUMP: 404, PAIR: 1000 };

  // ---------- 쌓기 모양: 맨 아래층. 위층은 아래 타일 네 장에 걸치는 자리마다 반 칸 어긋나게 올라간다 ----------
  const SHAPES = [
    ['다이아몬드', '..XXX..|.XXXXX.|XXXXXXX|XXXXXXX|.XXXXX.|..XXX..'], ['하트', '.XX.XX.|XXXXXXX|XXXXXXX|.XXXXX.|..XXX..|...X...'],
    ['모래시계', 'XXXXXXX|.XXXXX.|..XXX..|..XXX..|.XXXXX.|XXXXXXX'], ['왕관', 'X..X..X|X..X..X|XX.X.XX|XXXXXXX|XXXXXXX|XXXXXXX'],
    ['고양이', 'X.....X|XX...XX|XXXXXXX|XXXXXXX|XXXXXXX|.XXXXX.|..XXX..'], ['탑', '...X...|..XXX..|..XXX..|.XXXXX.|.XXXXX.|XXXXXXX|XXXXXXX'],
    ['십자', '..XXX..|..XXX..|XXXXXXX|XXXXXXX|XXXXXXX|..XXX..|..XXX..'], ['우물', '.XX.XX.|XXXXXXX|XXXXXXX|.XX.XX.|.XX.XX.|XXXXXXX|XXXXXXX|.XX.XX.'],
    ['물고기', '..XXX.X|.XXXXXX|XXXXXXX|XXXXXXX|.XXXXXX|..XXX.X'], ['창문', 'XXXXXXX|XXXXXXX|XX...XX|XX...XX|XX...XX|XXXXXXX|XXXXXXX'],
    ['꽃', '.XX.XX.|XXXXXXX|XXX.XXX|.XXXXX.|XXX.XXX|XXXXXXX|.XX.XX.'], ['나비', 'XX...XX|XXX.XXX|XXXXXXX|.XXXXX.|XXXXXXX|XXX.XXX|XX...XX'],
    ['눈사람', '..XXX..|..XXX..|..XXX..|.XXXXX.|XXXXXXX|XXXXXXX|.XXXXX.'], ['집', '...X...|..XXX..|.XXXXX.|XXXXXXX|.XXXXX.|.XX.XX.|.XX.XX.'],
    ['돛단배', '...X...|...XX..|...XXX.|...XXXX|XXXXXXX|XXXXXXX|.XXXXX.'], ['로켓', '...X...|..XXX..|..XXX..|..XXX..|.XXXXX.|XXXXXXX|XX.X.XX'],
    ['찻잔', 'XXXXX..|XXXXXXX|XXXXX.X|XXXXXXX|XXXXX..|.XXX...|XXXXX..'], ['거북이', '...XX..|.XXXXX.|XXXXXXX|XXXXXXX|.XXXXX.|XX...XX'],
    ['버섯', '..XXX..|.XXXXX.|XXXXXXX|XXXXXXX|..XXX..|..XXX..|.XXXXX.'], ['산', '.X...X.|XXX.XXX|XXXXXXX|XXXXXXX|XXXXXXX'],
    ['리본', 'XX...XX|XXXXXXX|XXXXXXX|XXXXXXX|XX...XX|XX...XX'], ['나무', '...X...|..XXX..|.XXXXX.|..XXX..|.XXXXX.|XXXXXXX|..XXX..'],
    ['계단', 'XX.....|XXX....|XXXX...|XXXXX..|XXXXXX.|XXXXXXX|XXXXXXX'], ['토끼', '.X...X.|.XX.XX.|.XX.XX.|.XXXXX.|XXXXXXX|XXXXXXX|.XXXXX.'],
    // 여기부터는 가로 5칸 이하: '큰 타일' 설정에서 쓴다
    ['작은 마름모', '..X..|.XXX.|XXXXX|XXXXX|.XXX.|..X..'], ['작은 하트', 'XX.XX|XXXXX|XXXXX|.XXX.|..X..'], ['네모', 'XXXXX|XXXXX|XXXXX|XXXXX|XXXXX'], ['작은 탑', '..X..|.XXX.|.XXX.|XXXXX|XXXXX|XXXXX'],
    ['작은 꽃', '.XXX.|XXXXX|XX.XX|XXXXX|.XXX.'], ['작은 시계', 'XXXXX|.XXX.|.XXX.|.XXX.|XXXXX|XXXXX'], ['작은 십자', '.XXX.|XXXXX|XXXXX|XXXXX|.XXX.|.XXX.'], ['사다리', 'XX.XX|XXXXX|XX.XX|XXXXX|XX.XX|XXXXX']
  ];
  const BIG = 24; // SHAPES 에서 '큰 타일' 모양이 시작하는 자리
  // 난이도: z 층수, nk 그림 종류, h3/h2 정답 풀이에서 받침에 동시에 쥐는 최대 장수
  const LEVELS = [null, { name: '쉬움', z: 2, nk: 8, h3: 3, h2: 1 }, { name: '보통', z: 3, nk: 11, h3: 4, h2: 2 }, { name: '어려움', z: 3, nk: 15, h3: 5, h2: 3 }, { name: '고수', z: 4, nk: 20, h3: 6, h2: 3 }];
  const GRID = { link: [null, [6, 7], [7, 8], [8, 8], [8, 9]], mem: [null, [4, 4], [4, 5], [5, 6], [6, 6]] };

  function randomShape(r) { // 좌우가 같은 새 모양
    for (;;) {
      const h = 6 + Math.floor(r() * 2), rows = [];
      let w = 1 + Math.floor(r() * 3);
      for (let y = 0; y < h; y++) { w = Math.max(1, Math.min(4, w + Math.floor(r() * 3) - 1 + (y === 1 ? 1 : 0))); const hole = w > 2 && r() < .22 ? Math.floor(r() * (w - 1)) : -1; const half = Array.from({ length: 4 }, (_, i) => i < w && i !== hole ? 'X' : '.'); rows.push(half.slice(1).reverse().join('') + half.join('')); }
      const n = rows.join('').split('X').length - 1; if (n >= 28 && n <= 44) return rows.join('|');
    }
  }
  function stack(mask, depth, m) { // 좌표는 반 칸 단위. 타일 한 장은 2×2
    let layer = []; const tiles = [];
    mask.split('|').forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') layer.push([x * 2, y * 2]); }));
    for (let z = 0; z < depth && layer.length; z++) {
      layer.forEach(([x, y]) => tiles.push({ x, y, z }));
      const has = new Set(layer.map(p => p.join())), up = [];
      layer.forEach(([x, y]) => { if (has.has([x + 2, y].join()) && has.has([x, y + 2].join()) && has.has([x + 2, y + 2].join())) up.push([x + 1, y + 1]); });
      layer = up;
    }
    while (tiles.length % m) { // 장수가 맞게 맨 위층 가운데부터 뺀다
      const top = tiles[tiles.length - 1].z; let bi = -1;
      tiles.forEach((t, i) => { if (t.z === top && (bi < 0 || Math.abs(t.x - 6) < Math.abs(tiles[bi].x - 6))) bi = i; });
      tiles.splice(bi, 1);
    }
    return tiles;
  }

  // ---------- 지금 집을 수 있는 타일인가 ----------
  const covered = (c, st, i) => c.above[i].some(j => st.on[j]);
  const sideShut = (c, st, i) => c.left[i].some(j => st.on[j]) && c.right[i].some(j => st.on[j]);
  function blockOf(c, st, i) { // 덮이지 않았는데도 못 집는 까닭
    if (st.off) return '';
    if (st.ice[i] > 0) return 'ice';
    if (c.lock[i] != null && st.on[c.lock[i]]) return 'lock';
    if (c.chain[i] && c.nb[i].length && c.nb[i].every(j => st.on[j])) return 'chain';
    return '';
  }
  const isOpen = (c, st, i) => st.on[i] && !covered(c, st, i) && (c.rule === 'maj' ? !sideShut(c, st, i) : c.rule !== 'stack' || !blockOf(c, st, i) && st.frog !== i);

  // ---------- 그림 나눠 주기: 실제로 풀어 가며 붙이므로 반드시 풀 수 있다 ----------
  function dealStack(c, st, sets, r) {
    const s = { on: st.on.slice(), ice: Object.assign({}, st.ice), off: st.off, frog: -1 }, kind = {}, tray = new Map(), ids = c.tiles.map((_, i) => i);
    let n = 0, left = ids.filter(i => s.on[i]).length; sets = sets.slice();
    const H = c.hold, add = k => {
      const open = ids.filter(i => isOpen(c, s, i)); if (!open.length) return false;
      const i = open[Math.floor(r() * open.length)], v = (tray.get(k) || 0) + 1; s.on[i] = false; kind[i] = k; left--;
      if (v === c.m) { tray.delete(k); n -= c.m - 1; ids.forEach(j => { if (s.on[j] && s.ice[j] > 0 && !covered(c, s, j)) s.ice[j]--; }); } else { tray.set(k, v); n++; }
      return true;
    };
    while (left > 0) {
      const last = [...tray.keys()].filter(k => tray.get(k) === c.m - 1), one = c.m > 2 && n + 1 <= H ? [...tray.keys()].filter(k => tray.get(k) < c.m - 1) : [];
      const fresh = n + 1 <= (c.m > 2 ? H - 1 : H) || !tray.size ? sets.findIndex(k => !tray.has(k)) : -1;
      const x = r(); let k;
      if (fresh >= 0 && (!tray.size || x < .5)) k = sets.splice(fresh, 1)[0];
      else { const l = one.length && (x < .8 || !last.length) ? one : last.length ? last : [...tray.keys()]; k = l[Math.floor(r() * l.length)]; }
      if (!add(k)) return null;
    }
    return kind;
  }
  function dealMaj(c, st, pairs, r) {
    const s = { on: st.on.slice() }, kind = {}, ids = c.tiles.map((_, i) => i); pairs = pairs.slice();
    let left = ids.filter(i => s.on[i]).length;
    while (left > 0) {
      const open = shuffle(ids.filter(i => isOpen(c, s, i)), r); if (open.length < 2) return null;
      open.sort((a, b) => c.tiles[b].z - c.tiles[a].z + (r() - .5) * 2.4); // 높은 층부터 헐어야 막히지 않는다
      const k = pairs.pop(); [open[0], open[1]].forEach(i => { kind[i] = k; s.on[i] = false; }); left -= 2;
    }
    return kind;
  }
  function dealLink(c, st, kinds, r) {
    const ids = c.tiles.map((_, i) => i).filter(i => st.on[i]), kind = {};
    for (let t = 0; t < 30; t++) { const k = shuffle(kinds.slice(), r); ids.forEach((i, x) => { kind[i] = k[x]; }); if (findPair(c, { on: st.on, kind })) return kind; }
    for (const a of ids) for (const b of ids) if (a < b && path(c, st, a, b)) { // 이을 수 있는 두 자리에 같은 그림을 놓는다
      const x = ids.find(i => i !== a && i !== b && kind[i] === kind[a]); if (x == null) return kind; [kind[x], kind[b]] = [kind[b], kind[x]]; return kind;
    }
    return kind;
  }

  // ---------- 사천성: 두 번까지 꺾어서 이을 수 있는 길 ----------
  function path(c, st, a, b) {
    const W = c.W, H = c.H, A = c.tiles[a], B = c.tiles[b], ax = A.x / 2, ay = A.y / 2, bx = B.x / 2, by = B.y / 2;
    const free = (x, y) => x < 0 || y < 0 || x >= W || y >= H || !st.on[y * W + x] || x === ax && y === ay || x === bx && y === by;
    const line = (x1, y1, x2, y2) => { const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1); for (let x = x1, y = y1; ; x += dx, y += dy) { if (!free(x, y)) return false; if (x === x2 && y === y2) return true; } };
    let best = null; const len = p => p.slice(1).reduce((s, q, i) => s + Math.abs(q[0] - p[i][0]) + Math.abs(q[1] - p[i][1]), 0);
    const put = p => { if (!best || len(p) < len(best)) best = p; };
    for (let x = -1; x <= W; x++) if (line(ax, ay, x, ay) && line(x, ay, x, by) && line(x, by, bx, by)) put([[ax, ay], [x, ay], [x, by], [bx, by]]);
    for (let y = -1; y <= H; y++) if (line(ax, ay, ax, y) && line(ax, y, bx, y) && line(bx, y, bx, by)) put([[ax, ay], [ax, y], [bx, y], [bx, by]]);
    return best;
  }
  function pairOk(c, st, a, b) {
    if (a === b || !st.on[a] || !st.on[b] || st.kind[a] !== st.kind[b]) return false;
    return c.rule === 'mem' || (c.rule === 'maj' ? isOpen(c, st, a) && isOpen(c, st, b) : !!path(c, st, a, b));
  }
  function findPair(c, st) {
    const by = {}; let ids = c.tiles.map((_, i) => i).filter(i => st.on[i]); if (c.rule === 'maj') ids = ids.filter(i => isOpen(c, st, i));
    for (const i of ids) { const l = by[st.kind[i]] = by[st.kind[i]] || []; for (const j of l) if (c.rule !== 'link' || path(c, st, j, i)) return [j, i]; l.push(i); }
    return null;
  }

  // ---------- 판 만들기 ----------
  // p = { rule: stack|maj|link|mem, m, cap, lv, seed, shape, obs: {mys,ice,lock,chain,frog,bomb}, own: 받침을 따로 쓰는지 }
  function create(p) {
    const r = rng(p.seed), L = LEVELS[p.lv], ids = n => Array.from({ length: n }, (_, i) => i);
    const c = { rule: p.rule, m: p.rule === 'stack' ? p.m : 2, cap: p.cap, own: !!p.own, seed: p.seed, lock: {}, chain: {}, ice: {}, bomb: {}, mys: {}, frog: false, gold: -1, name: '' };
    if (p.rule === 'link' || p.rule === 'mem') { [c.W, c.H] = GRID[p.rule][p.lv]; c.tiles = ids(c.W * c.H).map(i => ({ x: i % c.W * 2, y: Math.floor(i / c.W) * 2, z: 0 })); }
    else { const s = SHAPES[p.shape]; c.name = s ? s[0] : '새 모양'; c.tiles = stack(s ? s[1] : randomShape(r), p.shape >= BIG ? L.z + 1 : p.rule === 'maj' ? Math.min(3, L.z) : L.z, c.m); }
    const T = c.tiles, N = ids(T.length), near = (a, f) => c.rule === 'link' || c.rule === 'mem' ? [] : N.filter(j => j !== a && f(T[j], T[a]));
    c.above = N.map(i => near(i, (b, a) => b.z > a.z && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2));
    c.left = N.map(i => near(i, (b, a) => b.z === a.z && b.x - a.x === -2 && Math.abs(b.y - a.y) < 2));
    c.right = N.map(i => near(i, (b, a) => b.z === a.z && b.x - a.x === 2 && Math.abs(b.y - a.y) < 2));
    c.nb = N.map(i => near(i, (b, a) => b.z === a.z && Math.abs(b.x - a.x) + Math.abs(b.y - a.y) === 2));
    c.hold = Math.min(p.cap - 1, c.m === 3 ? L.h3 : L.h2);
    const sets = T.length / c.m, nk = Math.max(3, Math.min(KINDS, sets, p.rule === 'mem' ? sets : p.rule === 'link' ? L.nk + 4 : c.m === 2 ? Math.round(L.nk * 1.3) : L.nk));
    const pool = shuffle(ids(KINDS), r).slice(0, nk), list = shuffle(ids(sets).map(i => pool[i % nk]), r); c.gold = pool[0];
    const st = { on: Array(T.length).fill(true), ice: {}, off: false, frog: -1 };
    if (p.rule === 'stack') {
      const o = p.obs || {}, hid = shuffle(N.filter(i => c.above[i].length), r), low = shuffle(N.slice(), r);
      hid.slice(0, o.mys || 0).forEach(i => { c.mys[i] = 1; });
      const used = new Set(), take = (n, ok) => { const out = []; for (const i of low) if (out.length < n && !used.has(i) && ok(i)) { out.push(i); used.add(i); } return out; };
      take(o.ice || 0, () => true).forEach(i => { c.ice[i] = 2; });
      take(o.chain || 0, i => c.nb[i].length > 1).forEach(i => { c.chain[i] = 1; });
      take(o.lock || 0, () => true).forEach(i => { const k = take(1, j => T[j].z >= T[i].z)[0]; if (k != null) c.lock[i] = k; });
      take(o.bomb || 0, i => c.above[i].length > 0).forEach(i => { c.bomb[i] = 12; });
      c.frog = !!o.frog;
      for (let t = 0; !c.first; t++) { // 못 푸는 배치가 나오면 막는 타일을 하나씩 줄인다
        st.ice = Object.assign({}, c.ice); c.first = dealStack(c, st, list, r);
        if (!c.first && t % 4 === 3) { const g = [c.lock, c.chain, c.ice].find(x => Object.keys(x).length); if (g) delete g[Object.keys(g)[0]]; }
      }
    } else if (p.rule === 'maj') { for (let t = 0; t < 60 && !c.first; t++) c.first = dealMaj(c, st, list, r); if (!c.first) return create(Object.assign({}, p, { shape: (p.shape + 5) % BIG, seed: p.seed + 1 })); }
    else { const k = shuffle(list.concat(list), r); c.first = p.rule === 'link' ? dealLink(c, st, k, r) : Object.fromEntries(N.map(i => [i, k[i]])); }
    return c;
  }

  // ---------- 규칙 ----------
  function begin(c, base) {
    const st = { on: Array(c.tiles.length).fill(true), kind: Object.assign({}, c.first), ice: Object.assign({}, c.ice), bomb: Object.assign({}, c.bomb), trays: {}, off: false, frog: -1, left: c.tiles.length, sets: [], by: {}, who: {}, seq: [], extra: 0, boom: 0, picks: 0, shuffles: 0, autos: 0, gave: 0, dumps: {}, used: Object.assign({ undo: 0, hint: 0, shuffle: 0, magnet: 0, slot: 0 }, base) };
    hop(c, st); return st;
  }
  const trayOf = (c, st, slot) => { const k = c.own ? slot : 's'; return st.trays[k] = st.trays[k] || []; };
  const capOf = (c, st) => Math.max(c.m, c.cap + st.extra - Math.min(st.boom, 2));
  const isFull = (c, st, slot) => c.rule === 'stack' && trayOf(c, st, slot).length >= capOf(c, st);
  function hop(c, st) { // 개구리는 누가 타일을 집을 때마다 다른 열린 타일로 뛴다. 열린 타일이 적으면 떠난다
    if (!c.frog || st.off) return; const was = st.frog; st.frog = -1;
    const l = c.tiles.map((_, i) => i).filter(i => isOpen(c, st, i) && i !== was); if (st.left > 8 && l.length > 3) st.frog = l[Math.floor(rng(c.seed + st.picks * 131)() * l.length)];
  }
  const HELPS = { undo: 5, hint: 5, shuffle: 4, magnet: 3, slot: 1 };
  function can(c, st, slot, a) {
    const n = c.tiles.length, stackRule = c.rule === 'stack';
    if (a >= ACT.PAIR) { if (stackRule) return false; const x = Math.floor((a - ACT.PAIR) / 200), y = (a - ACT.PAIR) % 200; return x < n && y < n && pairOk(c, st, x, y); }
    if (a < ACT.UNDO) return stackRule && a < n && !isFull(c, st, slot) && isOpen(c, st, a);
    if (a < ACT.SHUFFLE) return stackRule && !c.own && st.used.undo < HELPS.undo && trayOf(c, st, slot).includes(a - ACT.UNDO);
    if (a === ACT.SHUFFLE) return c.rule !== 'mem' && !c.own && st.used.shuffle < HELPS.shuffle && st.left > 0;
    if (a === ACT.HINT) return st.used.hint < HELPS.hint;
    if (a === ACT.MAGNET) return st.used.magnet < HELPS.magnet && !c.own && c.rule !== 'mem' && (st.left > 0);
    if (a === ACT.SLOT) return stackRule && !c.own && st.used.slot < HELPS.slot;
    return a === ACT.DUMP && c.own && trayOf(c, st, slot).length > 0;
  }
  const put = (st, i) => { st.on[i] = true; st.left++; delete st.who[i]; };
  const lift = (st, i, slot) => { st.on[i] = false; st.left--; st.who[i] = slot; st.seq.push(i); };
  function score(c, st, ids, slot, k, how) { st.sets.push({ ids, s: slot, k, how }); st.by[slot] = (st.by[slot] || 0) + 1; }
  function reshuffle(c, st) {
    const ids = c.tiles.map((_, i) => i).filter(i => st.on[i]); if (!ids.length) return; const r = rng(c.seed + (st.shuffles + st.autos) * 7919 + ids.length);
    let kind = null;
    if (c.rule === 'link') kind = dealLink(c, st, ids.map(i => st.kind[i]), r);
    else {
      const cnt = {}, sets = []; ids.forEach(i => { cnt[st.kind[i]] = (cnt[st.kind[i]] || 0) + 1; }); Object.keys(cnt).forEach(k => { for (let x = 0; x < Math.floor(cnt[k] / c.m); x++) sets.push(+k); }); shuffle(sets, r);
      for (let t = 0; t < 12 && !kind; t++) kind = c.rule === 'maj' ? dealMaj(c, st, sets, r) : dealStack(c, st, sets, r);
      if (!kind && c.rule === 'stack') { st.off = true; st.frog = -1; kind = dealStack(c, st, sets, r); }
      if (!kind) { ids.forEach(i => lift(st, i, -1)); st.gave = ids.length; return; } // 마작에서 더는 짝을 만들 수 없는 자리만 남으면 그냥 치워 준다
    }
    Object.assign(st.kind, kind);
  }
  function apply(c, st, slot, a) {
    const all = c.tiles.map((_, i) => i);
    if (a >= ACT.PAIR) { const x = Math.floor((a - ACT.PAIR) / 200), y = (a - ACT.PAIR) % 200, way = c.rule === 'link' ? path(c, st, x, y) : null; lift(st, x, slot); lift(st, y, slot); score(c, st, [x, y], slot, st.kind[x]); st.sets[st.sets.length - 1].way = way; relax(c, st); }
    else if (a < ACT.UNDO) {
      const t = trayOf(c, st, slot), k = st.kind[a]; lift(st, a, slot); delete st.ice[a]; delete st.bomb[a]; st.picks++;
      t.push(a); const same = t.filter(i => st.kind[i] === k);
      if (same.length === c.m) { st.trays[c.own ? slot : 's'] = t.filter(i => st.kind[i] !== k); score(c, st, same, slot, k); melt(c, st); }
      all.forEach(i => { if (st.bomb[i] > 0 && st.on[i] && !covered(c, st, i) && !--st.bomb[i]) { delete st.bomb[i]; st.boom++; } });
      hop(c, st);
    } else if (a < ACT.SHUFFLE) { const i = a - ACT.UNDO, t = trayOf(c, st, slot); st.used.undo++; t.splice(t.indexOf(i), 1); put(st, i); if (st.frog >= 0 && !isOpen(c, Object.assign({}, st, { frog: -1 }), st.frog)) hop(c, st); }
    else if (a === ACT.SHUFFLE) { st.used.shuffle++; st.shuffles++; if (c.rule === 'stack') { trayOf(c, st, slot).forEach(i => put(st, i)); st.trays.s = []; } reshuffle(c, st); hop(c, st); }
    else if (a === ACT.HINT) st.used.hint++;
    else if (a === ACT.SLOT) { st.used.slot++; st.extra++; }
    else if (a === ACT.DUMP) { trayOf(c, st, slot).forEach(i => put(st, i)); st.trays[slot] = []; st.dumps[slot] = (st.dumps[slot] || 0) + 1; }
    else { // 자석: 받침에 가장 많이 모인 그림(없으면 맨 앞 열린 타일)의 짝을 덮인 것까지 끌어온다
      st.used.magnet++; const t = c.rule === 'stack' ? trayOf(c, st, slot) : [], cnt = {}; t.forEach(i => { cnt[st.kind[i]] = (cnt[st.kind[i]] || 0) + 1; });
      const o = all.filter(i => isOpen(c, st, i)), k = t.length ? +Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x] || x - y)[0] : st.kind[o.length ? o[0] : all.find(i => st.on[i])];
      const need = all.filter(i => st.on[i] && st.kind[i] === k).sort((x, y) => isOpen(c, st, y) - isOpen(c, st, x) || x - y).slice(0, c.m - (cnt[k] || 0)); need.forEach(i => { lift(st, i, slot); delete st.ice[i]; delete st.bomb[i]; });
      if (c.rule === 'stack') st.trays.s = t.filter(i => st.kind[i] !== k);
      score(c, st, t.filter(i => st.kind[i] === k).concat(need), slot, k, 'magnet'); if (c.rule === 'stack') { melt(c, st); hop(c, st); } else relax(c, st);
    }
  }
  // 얼음 · 자물쇠 · 쇠사슬 때문에 집을 타일이 하나도 없으면 막는 것을 모두 풀어 준다
  const thaw = (c, st) => { if (c.rule === 'stack' && !st.off && st.left > 0 && !c.tiles.some((_, i) => isOpen(c, st, i))) { st.off = true; st.frog = -1; } };
  const melt = (c, st) => c.tiles.forEach((_, i) => { if (st.on[i] && st.ice[i] > 0 && !covered(c, st, i)) st.ice[i]--; });
  const relax = (c, st) => { if (c.rule !== 'mem' && st.left > 0 && !findPair(c, st)) { st.autos++; reshuffle(c, st); } }; // 이을 짝이 없으면 저절로 섞는다
  function replay(c, log, base) {
    const st = begin(c, base);
    log.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, s, a]) => { if (can(c, st, s, a)) { apply(c, st, s, a); thaw(c, st); } });
    return st;
  }
  const done = (c, st) => !st.left && (c.own || !Object.values(st.trays).some(t => t.length));

  // 지금 하면 좋은 것: 힌트와 컴퓨터 상대가 쓴다
  function hint(c, st, slot) {
    if (c.rule !== 'stack') return findPair(c, st) || (c.rule === 'mem' ? c.tiles.map((_, i) => i).filter(i => st.on[i] && st.kind[i] === st.kind[st.on.indexOf(true)]).slice(0, 2) : []);
    if (isFull(c, st, slot)) return [];
    const open = c.tiles.map((_, i) => i).filter(i => isOpen(c, st, i)), t = trayOf(c, st, slot), room = capOf(c, st) - t.length, by = {};
    open.forEach(i => { (by[st.kind[i]] = by[st.kind[i]] || []).push(i); });
    let best = [], bv = -1;
    Object.keys(by).forEach(k => { const h = t.filter(i => st.kind[i] === +k).length, need = c.m - h; if (by[k].length >= need && (need <= room)) { const v = h * 10 - need; if (v > bv || !best.length) { bv = v; best = by[k].slice(0, need); } } });
    if (best.length) return best;
    const half = open.filter(i => t.some(j => st.kind[j] === st.kind[i])); if (half.length && room > 1) return [half[0]];
    return [];
  }
  function cpuPick(c, st, slot, r) {
    const h = hint(c, st, slot); if (h.length) return h[0];
    const open = c.tiles.map((_, i) => i).filter(i => isOpen(c, st, i)); if (!open.length || isFull(c, st, slot)) return -1;
    return open[Math.floor(r() * open.length)];
  }

  const pack = log => log.map(e => e.map(v => v.toString(36)).join('.')).join('|');
  function unpack(s) {
    if (typeof s !== 'string' || s.length > 4200) return [];
    return s.split('|').map(x => /^([0-9a-z]{1,4})\.([0-9a-z]{1,2})\.([0-9a-z]{1,4})$/.exec(x)).filter(Boolean).map(m => m.slice(1).map(v => parseInt(v, 36))).filter(e => (e[1] < 4 || e[1] === 90) && e[2] < 41000);
  }

  // ---------- 여행 지도 ----------
  const STOPS = [['서울', '🏙️', 215], ['전주', '🍚', 28], ['경주', '🏯', 160], ['부산', '🌉', 200], ['제주', '🍊', 25], ['오사카', '🐙', 350], ['교토', '⛩️', 5], ['홋카이도', '⛄', 205], ['타이베이', '🧋', 30], ['홍콩', '🌃', 265], ['상하이', '🥟', 345], ['베이징', '🐉', 8], ['울란바토르', '🐎', 95], ['하노이', '🍜', 140], ['방콕', '🐘', 45], ['싱가포르', '🦁', 175], ['발리', '🏝️', 185], ['시드니', '🦘', 22], ['오클랜드', '🥝', 100], ['뉴델리', '🕌', 35], ['두바이', '🏜️', 38], ['카이로', '🐫', 42], ['케이프타운', '🐧', 210], ['나이로비', '🦒', 55], ['이스탄불', '🎈', 320], ['아테네', '🏛️', 200], ['로마', '🍕', 12], ['베네치아', '🛶', 190], ['취리히', '🏔️', 220], ['파리', '🗼', 285], ['런던', '🎡', 230], ['암스테르담', '🌷', 330], ['베를린', '🥨', 40], ['오슬로', '🌌', 170], ['레이캬비크', '🌋', 10], ['뉴욕', '🗽', 165], ['토론토', '🍁', 5], ['멕시코시티', '🌮', 130], ['리우', '🎭', 300], ['달나라', '🌙', 250]];
  const NEWS = { 5: 'mys', 9: 'ice', 14: 'lock', 19: 'chain', 25: 'frog', 32: 'bomb' }; // 이 단계에서 처음 나오는 특별한 타일
  const OBS = { mys: ['❓', '물음표 타일', '위에 덮인 타일을 치워야 그림이 보여요.'], ice: ['❄️', '얼음 타일', '열린 뒤에 다른 그림을 두 번 모으면 녹아요.'], lock: ['🔒', '자물쇠 타일', '열쇠가 그려진 타일을 집으면 열려요.'], chain: ['⛓️', '쇠사슬 타일', '바로 옆 타일을 하나 치우면 풀려요.'], frog: ['🐸', '개구리', '개구리가 앉은 타일은 못 집어요. 다른 타일을 집으면 뛰어가요.'], bomb: ['💣', '폭탄 타일', '숫자가 0이 되기 전에 집으세요. 터지면 받침이 한 칸 줄어요.'] };
  function obstacles(n, r) { // n: 여행 단계. 처음 나오는 단계에서는 그 타일만 나온다
    const o = {}; if (NEWS[n]) { o[NEWS[n]] = { mys: 8, ice: 2, lock: 1, chain: 2, frog: 1, bomb: 1 }[NEWS[n]]; return o; }
    const know = Object.keys(NEWS).filter(k => +k < n).map(k => NEWS[k]); if (!know.length) return o;
    shuffle(know, r).slice(0, n % 5 === 4 ? 3 : 1 + (n > 12 && r() < .5 ? 1 : 0)).forEach(k => { o[k] = { mys: 10, ice: 3, lock: 2, chain: 3, frog: 1, bomb: 2 }[k]; });
    return o;
  }
  function stage(n) {
    const r = rng(n * 9176 + 77), hard = n % 5 === 4;
    const m = n % 10 === 9 ? 'boss' : n % 10 === 6 ? 'maj' : n % 10 === 3 ? 'pair' : 'trio';
    return { m, lv: Math.min(4, 1 + Math.floor(n / 12) + (hard && n > 5 ? 1 : 0)), hard, seed: n * 6151 + 11, shape: n < 24 ? n : r() < .4 ? -1 : Math.floor(r() * BIG), obs: m === 'maj' ? {} : obstacles(n, r) };
  }
  root.TRIP = { VER, KINDS, ACT, HELPS, SHAPES, BIG, LEVELS, STOPS, NEWS, OBS, rng, shuffle, create, begin, replay, can, isOpen, covered, sideShut, blockOf, trayOf, capOf, isFull, done, hint, cpuPick, findPair, path, pairOk, pack, unpack, stage, obstacles };
})(typeof window === 'undefined' ? globalThis : window);
