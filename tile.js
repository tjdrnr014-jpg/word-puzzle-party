// 타일 맞추기: 쌓기 모양, 문제 만들기, 규칙, 판 그리기.
// 판은 "행동 기록"을 처음부터 다시 돌려서(replay) 만든다. 같이하기에서는 모두의 기록을 합치기만 하면 같은 판이 된다.
// 기록 한 줄 = [순서, 자리번호, 행동]. 행동: 0~199 타일 집기, 200~399 그 타일 되돌리기, 400 섞기, 401 힌트
{
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const UNDO = 200, SHUFFLE = 400, HINT = 401, HELPS = 3, REWARD = 3000;

  // 맨 아래층 모양 (가로 7칸 이하). 위층은 아래 타일 네 장에 걸치는 자리마다 반 칸씩 어긋나게 올라간다.
  const LAYOUTS = [
    ['다이아몬드', '..XXX..|.XXXXX.|XXXXXXX|XXXXXXX|.XXXXX.|..XXX..'],
    ['하트', '.XX.XX.|XXXXXXX|XXXXXXX|.XXXXX.|..XXX..|...X...'],
    ['모래시계', 'XXXXXXX|.XXXXX.|..XXX..|..XXX..|.XXXXX.|XXXXXXX'],
    ['왕관', 'X..X..X|X..X..X|XX.X.XX|XXXXXXX|XXXXXXX|XXXXXXX'],
    ['고양이', 'X.....X|XX...XX|XXXXXXX|XXXXXXX|XXXXXXX|.XXXXX.|..XXX..'],
    ['탑', '...X...|..XXX..|..XXX..|.XXXXX.|.XXXXX.|XXXXXXX|XXXXXXX'],
    ['십자', '..XXX..|..XXX..|XXXXXXX|XXXXXXX|XXXXXXX|..XXX..|..XXX..'],
    ['우물', '.XX.XX.|XXXXXXX|XXXXXXX|.XX.XX.|.XX.XX.|XXXXXXX|XXXXXXX|.XX.XX.'],
    ['물고기', '..XXX.X|.XXXXXX|XXXXXXX|XXXXXXX|.XXXXXX|..XXX.X'],
    ['창문', 'XXXXXXX|XXXXXXX|XX...XX|XX...XX|XX...XX|XXXXXXX|XXXXXXX'],
    ['꽃', '.XX.XX.|XXXXXXX|XXX.XXX|.XXXXX.|XXX.XXX|XXXXXXX|.XX.XX.'],
    ['나비', 'XX...XX|XXX.XXX|XXXXXXX|.XXXXX.|XXXXXXX|XXX.XXX|XX...XX']
  ];
  // 난이도: 층수, 그림 종류 비율, 정답 풀이에서 받침에 동시에 쥐는 개수
  const LEVELS = [null, { name: '쉬움', z: 2, kinds: .4, hold: 1 }, { name: '보통', z: 3, kinds: .65, hold: 2 }, { name: '어려움', z: 3, kinds: 1, hold: 3 }];

  function buildTiles(lay, depth) { // 좌표는 반 칸 단위. 타일 한 장은 2×2
    let layer = [];
    LAYOUTS[lay][1].split('|').forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') layer.push([x * 2, y * 2]); }));
    const tiles = [];
    for (let z = 0; z < depth && layer.length; z++) {
      layer.forEach(([x, y]) => tiles.push({ x, y, z }));
      const has = new Set(layer.map(p => p.join())), up = new Set();
      layer.forEach(([x, y]) => { if (has.has([x + 2, y].join()) && has.has([x, y + 2].join()) && has.has([x + 2, y + 2].join())) up.add([x + 1, y + 1].join()); });
      layer = [...up].map(s => s.split(',').map(Number));
    }
    if (tiles.length % 2) { // 짝이 맞게 맨 위층에서 가운데 한 장을 뺀다
      const top = tiles[tiles.length - 1].z, cx = 6;
      let bi = -1;
      tiles.forEach((t, i) => { if (t.z === top && (bi < 0 || Math.abs(t.x - cx) < Math.abs(tiles[bi].x - cx))) bi = i; });
      tiles.splice(bi, 1);
    }
    return tiles;
  }

  // 남은 타일(ids)에 그림을 나눠 준다. 실제로 풀어 나가는 순서를 만들며 붙이기 때문에 반드시 풀 수 있다.
  function assign(ids, above, pairs, r, hold) {
    const left = new Set(ids), kind = {}, tray = [];
    pairs = pairs.slice();
    const take = k => { const open = [...left].filter(i => !above[i].some(j => left.has(j))); const id = open[Math.floor(r() * open.length)]; left.delete(id); kind[id] = k; };
    while (left.size) {
      const oi = tray.length < hold ? pairs.findIndex(k => !tray.includes(k)) : -1;
      if (oi >= 0 && (!tray.length || r() < .6)) { const k = pairs.splice(oi, 1)[0]; tray.push(k); take(k); }
      else take(tray.splice(Math.floor(r() * tray.length), 1)[0]);
    }
    return kind;
  }

  function create({ lay, lv, seed, cap }) {
    const L = LEVELS[lv], tiles = buildTiles(lay, L.z), ids = tiles.map((_, i) => i), r = rng(seed);
    const above = tiles.map(a => ids.filter(j => tiles[j].z > a.z && Math.abs(tiles[j].x - a.x) < 2 && Math.abs(tiles[j].y - a.y) < 2));
    const np = tiles.length / 2, nk = Math.max(6, Math.min(window.TileArt.KINDS, Math.ceil(np * L.kinds)));
    const kinds = shuffle(Array.from({ length: window.TileArt.KINDS }, (_, i) => i), r).slice(0, nk);
    const pairs = shuffle(Array.from({ length: np }, (_, i) => kinds[i % nk]), r);
    return { tiles, above, cap, seed, hold: L.hold, first: assign(ids, above, pairs, r, L.hold) };
  }

  function replay(core, log, base) {
    const n = core.tiles.length;
    const st = { on: Array(n).fill(true), kind: Object.assign({}, core.first), tray: [], pair: {}, who: {}, left: n, full: false, by: {}, used: Object.assign({ undo: 0, shuffle: 0, hint: 0 }, base), shuffles: 0, seq: [] };
    log.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, slot, act]) => { if (can(core, st, act)) apply(core, st, slot, act); });
    return st;
  }
  const isFree = (core, st, id) => st.on[id] && !core.above[id].some(j => st.on[j]);
  function can(core, st, act) {
    if (act < UNDO) return !st.full && act < core.tiles.length && isFree(core, st, act);
    if (act < SHUFFLE) return st.used.undo < HELPS && st.tray.includes(act - UNDO);
    if (act === SHUFFLE) return st.used.shuffle < HELPS && st.left + st.tray.length > 0;
    return act === HINT && st.used.hint < HELPS;
  }
  function apply(core, st, slot, act) {
    if (act < UNDO) {
      st.on[act] = false; st.left--; st.who[act] = slot; st.seq.push(act);
      const mate = st.tray.findIndex(i => st.kind[i] === st.kind[act]);
      if (mate >= 0) { const m = st.tray.splice(mate, 1)[0]; st.pair[m] = act; st.pair[act] = m; st.by[slot] = (st.by[slot] || 0) + 1; }
      else { st.tray.push(act); st.full = st.tray.length >= core.cap; }
    } else if (act < SHUFFLE) {
      const id = act - UNDO;
      st.used.undo++; st.tray.splice(st.tray.indexOf(id), 1); st.on[id] = true; st.left++; st.full = false;
    } else if (act === SHUFFLE) { // 받침에 있던 타일도 판으로 돌려놓고 전부 다시 섞는다
      st.used.shuffle++; st.shuffles++;
      st.tray.forEach(id => { st.on[id] = true; st.left++; });
      st.tray = []; st.full = false;
      const ids = core.tiles.map((_, i) => i).filter(i => st.on[i]), r = rng(core.seed + st.shuffles * 7919 + ids.length);
      const cnt = {}; ids.forEach(i => { cnt[st.kind[i]] = (cnt[st.kind[i]] || 0) + 1; });
      const pairs = []; Object.keys(cnt).forEach(k => { for (let c = 0; c < cnt[k] / 2; c++) pairs.push(+k); });
      Object.assign(st.kind, assign(ids, core.above, shuffle(pairs, r), r, 1));
    } else st.used.hint++;
  }
  // 지금 집으면 좋은 타일: 받침과 짝이 되는 한 장, 없으면 판 위의 한 쌍
  function hint(core, st) {
    const free = core.tiles.map((_, i) => i).filter(i => isFree(core, st, i));
    const one = !st.full && free.find(i => st.tray.some(j => st.kind[j] === st.kind[i]));
    if (one !== false && one !== undefined) return [one];
    if (st.tray.length <= core.cap - 2) for (const a of free) { const b = free.find(j => j !== a && st.kind[j] === st.kind[a]); if (b !== undefined) return [a, b]; }
    return [];
  }

  const pack = log => log.map(e => e.map(v => v.toString(36)).join('.')).join('|');
  function unpack(s) {
    if (typeof s !== 'string' || s.length > 5000) return [];
    return s.split('|').map(x => /^([0-9a-z]{1,4})\.([0-3])\.([0-9a-z]{1,3})$/.exec(x)).filter(Boolean).map(m => [parseInt(m[1], 36), +m[2], parseInt(m[3], 36)]).filter(e => e[2] <= HINT);
  }

  // ---------- 판 그리기: 타일 한 장이 판 → 받침 → 사라짐까지 같은 요소로 움직인다 ----------
  const RATIO = 1.25;
  function View(stage, core, opt) {
    const { colorOf, multi, onMatch } = opt;
    const n = core.tiles.length, face = window.TileArt.face;
    const where = Array(n).fill('b'), timers = new Set();
    let vt = [], st = null, shown = {}, shuf = 0, dead = false, lastKey = '';
    stage.innerHTML = `<div class="tg-tray">${'<i></i>'.repeat(core.cap)}</div>` + core.tiles.map((t, i) => `<button class="tt" data-tp="${i}"></button>`).join('');
    const tray = stage.firstElementChild, el = [...stage.querySelectorAll('.tt')];
    const xs = core.tiles.map(t => t.x), ys = core.tiles.map(t => t.y);
    const minX = Math.min(...xs), minY = Math.min(...ys), bw = (Math.max(...xs) - minX) / 2 + 1, bh = (Math.max(...ys) - minY) / 2 + 1;
    const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) f(); }, ms); timers.add(t); };
    let geo = null;
    function measure() {
      const W = stage.clientWidth, H = stage.clientHeight;
      const sw = Math.min(60, (W - 28) / core.cap, H * .13 / RATIO), trayH = sw * RATIO + 16;
      const top = trayH + 14, w = Math.max(18, Math.min(84, (W - 14) / (bw + .1), (H - top - 8) / ((bh + .12) * RATIO)));
      geo = { sw, w, h: w * RATIO, ox: (W - bw * w) / 2, oy: top + (H - top - bh * w * RATIO) / 2, tx: (W - sw * core.cap) / 2, ty: 9 };
      stage.style.setProperty('--w', w + 'px');
      tray.style.cssText = `width:${sw * core.cap + 16}px;height:${trayH}px;--sw:${sw}px`;
    }
    function place() {
      core.tiles.forEach((t, i) => {
        const e = el[i], g = geo;
        if (where[i] === 'g') { e.hidden = true; return; }
        e.hidden = false;
        if (where[i] === 'b') {
          e.style.transform = `translate(${(g.ox + (t.x - minX) / 2 * g.w - t.z * g.w * .05).toFixed(1)}px,${(g.oy + (t.y - minY) / 2 * g.h - t.z * g.w * .07).toFixed(1)}px)`;
          e.style.zIndex = 1 + t.z * 1000 + t.y * 20 + t.x;
        } else {
          e.style.transform = `translate(${(g.tx + Math.min(core.cap - 1, Math.max(0, vt.indexOf(i))) * g.sw).toFixed(1)}px,${g.ty}px) scale(${(g.sw * .97 / g.w).toFixed(3)})`;
          e.style.zIndex = 9000 + vt.indexOf(i);
        }
      });
    }
    function burst(a, b) { // 짝이 모이면 반짝이며 사라진다
      if (where[a] !== 't' || where[b] !== 't' || st.pair[a] !== b) return;
      [a, b].forEach(i => {
        const s = document.createElement('span');
        s.className = 'tg-spark';
        s.style.cssText = `left:${geo.tx + (Math.min(core.cap - 1, vt.indexOf(i)) + .5) * geo.sw}px;top:${geo.ty + geo.sw * RATIO / 2}px`;
        s.innerHTML = Array.from({ length: 8 }, (_, k) => `<i style="--a:${k * 45}deg"></i>`).join('');
        stage.appendChild(s); setTimeout(() => s.remove(), 520);
        where[i] = 'g';
      });
      vt = vt.filter(i => i !== a && i !== b);
      if (onMatch) onMatch();
      place();
    }
    function sync(next) {
      const first = !st; st = next;
      const gone = i => !st.on[i] && !st.tray.includes(i);
      st.seq.forEach(i => { // 새로 집힌 타일을 집은 차례대로 받침에 올린다
        if (st.on[i] || where[i] !== 'b') return;
        if (first && gone(i)) { where[i] = 'g'; return; }
        where[i] = 't'; if (!vt.includes(i)) vt.push(i);
      });
      core.tiles.forEach((_, i) => {
        if (st.on[i] && where[i] !== 'b') { where[i] = 'b'; vt = vt.filter(j => j !== i); }
        else if (where[i] === 'g' && st.tray.includes(i)) { where[i] = 't'; vt.push(i); }
      });
      const seen = new Set();
      vt.slice().forEach(i => { const m = st.pair[i]; if (m === undefined || !gone(i) || seen.has(m)) return; seen.add(i); if (where[m] === 'g') { where[i] = 'g'; vt = vt.filter(j => j !== i); } else later(() => burst(i, m), 270); });
      const key = [st.seq.length, st.used.undo, st.shuffles, st.left].join(), moved = key !== lastKey; lastKey = key;
      const flip = !first && st.shuffles !== shuf; shuf = st.shuffles;
      core.tiles.forEach((_, i) => {
        const e = el[i], k = st.kind[i];
        if (shown[i] !== k) { shown[i] = k; e.innerHTML = face(k); e.setAttribute('aria-label', window.TileArt.name(k)); }
        e.classList.toggle('cov', st.on[i] && !isFree(core, st, i));
        e.classList.toggle('tr', where[i] === 't');
        e.style.setProperty('--pc', multi && where[i] === 't' ? colorOf(st.who[i]) : 'transparent');
        if (flip && st.on[i]) { e.classList.remove('flip'); void e.offsetWidth; e.classList.add('flip'); }
        if (moved) e.classList.remove('hint');
      });
      tray.classList.toggle('warn', !st.full && st.tray.length === core.cap - 1);
      tray.classList.toggle('full', st.full);
      place();
    }
    return {
      sync,
      resize() { stage.classList.add('still'); measure(); if (st) place(); void stage.offsetWidth; stage.classList.remove('still'); },
      hint(ids) { el.forEach(e => e.classList.remove('hint')); void stage.offsetWidth; ids.forEach(i => el[i].classList.add('hint')); },
      shake(i) { const e = el[i]; if (!e) return; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); },
      size: () => [stage.clientWidth, stage.clientHeight].join('x'),
      destroy() { dead = true; timers.forEach(clearTimeout); }
    };
  }

  window.TileGame = { LAYOUTS, LEVELS, HELPS, REWARD, UNDO, SHUFFLE, HINT, create, replay, can, isFree, hint, pack, unpack, View, capFor: n => 3 + Math.max(1, Math.min(4, n)) };
  window.MG.games.tile = { name: '타일 맞추기', max: 4, min: 1, icon: '🀄', desc: '같은 그림 타일을 두 장씩 모아 치워요' };
}
