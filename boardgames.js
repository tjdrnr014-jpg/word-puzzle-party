// 만칼라 · 돌담길(벽 세우기) · 윷놀이: 규칙, 컴퓨터 상대, 판 그리기.
// minigames.js와 같은 방식(수 목록을 처음부터 다시 두어 판을 만든다)으로 MG.games에 더한다.
// 수 900+자리 = 기권. ui.fx = 지금 연출 중인 수 { mv, last }, ui.el = 연출이 시작된 뒤 지난 시간(ms), ui.busy = 연출 중.
{
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const isResign = (spec, m) => m >= 900 && m < 900 + spec.pl.length && spec.pl.length === 2;
  const resign = (spec, st, m) => { const s = m - 900; st.over = true; st.resigned = s; st.turn = -1; st.winners = [spec.pl[1 - s]]; };

  // ---------- 만칼라 ----------
  // 칸 0~5: 첫째 사람 구멍, 6: 첫째 창고, 7~12: 둘째 사람 구멍, 13: 둘째 창고. 수 0~5 = 내 구멍 번호
  const STORE = [6, 13];
  function sow(b, side, pit) { // 판을 바꾸고 { path, again, took } 을 돌려준다
    const at0 = side * 7 + pit, path = [];
    let n = b[at0], at = at0;
    b[at0] = 0;
    while (n > 0) {
      at = (at + 1) % 14;
      if (at === STORE[1 - side]) continue; // 상대 창고는 건너뛴다
      b[at]++; n--; path.push(at);
    }
    let took = 0;
    const mine = at >= side * 7 && at < side * 7 + 6;
    if (mine && b[at] === 1 && b[12 - at] > 0) {
      took = b[12 - at] + 1;
      b[STORE[side]] += took; b[at] = 0; b[12 - at] = 0;
    }
    return { path, again: at === STORE[side], took };
  }
  const rowSum = (b, s) => b.slice(s * 7, s * 7 + 6).reduce((a, x) => a + x, 0);
  const sweep = b => { // 한쪽이 비면 남은 구슬은 그 줄 주인에게
    if (rowSum(b, 0) && rowSum(b, 1)) return false;
    for (const s of [0, 1]) { b[STORE[s]] += rowSum(b, s); for (let i = 0; i < 6; i++) b[s * 7 + i] = 0; }
    return true;
  };
  function search(b, turn, me, depth, al, be) {
    if (!depth) return b[STORE[me]] - b[STORE[1 - me]];
    let best = turn === me ? -1e9 : 1e9;
    for (let p = 5; p >= 0; p--) {
      if (!b[turn * 7 + p]) continue;
      const c = b.slice(), r = sow(c, turn, p);
      const v = sweep(c) ? (c[STORE[me]] - c[STORE[1 - me]]) * 3 : search(c, r.again ? turn : 1 - turn, me, depth - 1, al, be);
      if (turn === me) { best = Math.max(best, v); al = Math.max(al, v); } else { best = Math.min(best, v); be = Math.min(be, v); }
      if (be <= al) break;
    }
    return best;
  }
  const beads = (n, at) => `<span class="beads">${Array.from({ length: Math.min(n, 26) }, (_, i) => { // 구멍 안에 자연스럽게 쌓인 구슬
    const big = at === 6 || at === 13, a = i * 2.4 + at, d = Math.sqrt(i + .4) * (big ? 4.9 : 6);
    return `<i class="bd${(i + at) % 4}" style="left:${(Math.cos(a) * d).toFixed(1)}px;top:${(Math.sin(a) * d * (big ? 3.1 : 2)).toFixed(1)}px"></i>`;
  }).join('')}</span>`;
  const mancala = {
    name: '만칼라', max: 2, min: 2, icon: '🫘', desc: '구슬을 나눠 담아 더 많이 모으기', canResign: true, flatRows: true, reserve: 176,
    rule: '내 구멍을 하나 누르면 구슬을 시계 반대 방향으로 하나씩 나눠 담아요. 마지막 구슬이 내 창고에 들어가면 한 번 더(첫 수는 제외)! 비어 있던 내 구멍에서 끝나면 맞은편 구슬까지 가져와요. 한쪽이 모두 비면 끝나고, 구슬이 많은 쪽이 이겨요.',
    replay(spec, moves) {
      const b = Array(14).fill(4); b[6] = b[13] = 0;
      const st = { b, turn: 0, over: false, winners: [], resigned: -1, n: 0, last: null, log: '' };
      for (const m of moves) {
        if (!mancala.legal(st, m, spec)) break;
        if (m >= 900) { resign(spec, st, m); break; }
        const side = st.turn, r = sow(b, side, m);
        if (st.n === 0) r.again = false; // 먼저 하는 쪽이 너무 유리하지 않게 첫 수에는 '한 번 더'가 없다
        st.n++; st.last = { from: side * 7 + m, path: r.path, took: r.took, again: r.again };
        st.log = r.again ? '창고에 쏙! 한 번 더' : r.took ? `구슬 ${r.took}개 획득!` : '';
        if (sweep(b)) { st.over = true; st.turn = -1; st.winners = b[6] === b[13] ? [] : [spec.pl[b[6] > b[13] ? 0 : 1]]; break; }
        if (!r.again) st.turn = 1 - side;
      }
      return st;
    },
    legal: (st, m, spec) => !st.over && (m === 900 || m === 901 || (Number.isInteger(m) && m >= 0 && m < 6 && st.b[st.turn * 7 + m] > 0)),
    cpu(st) {
      let best = 0, bs = -1e9;
      for (let p = 0; p < 6; p++) {
        if (!st.b[st.turn * 7 + p]) continue;
        const c = st.b.slice(), r = sow(c, st.turn, p);
        if (st.n === 0) r.again = false;
        const v = (sweep(c) ? (c[STORE[st.turn]] - c[STORE[1 - st.turn]]) * 3 : search(c, r.again ? st.turn : 1 - st.turn, st.turn, 4, -1e9, 1e9)) + Math.random() * 1.5;
        if (v > bs) { bs = v; best = p; }
      }
      return best;
    },
    rowVal: (st, i) => st.b[STORE[i]] + '개',
    msg: (st, spec, me, nameOf) => st.over ? null : (st.log ? st.log + ' · ' : '') + (st.turn === me ? '구멍을 고르세요!' : `${nameOf(spec.pl[st.turn])} 차례예요…`),
    resultSub: st => st.resigned >= 0 ? '' : `구슬 ${st.b[6]} : ${st.b[13]}`,
    view(st, spec, mySide, nameOf, colorOf, ui) {
      const me = mySide === 1 ? 1 : 0, op = 1 - me, now = ui.fx ? BFX.mancalaAt(st.b, ui.fx.last, ui.el) : { b: st.b, hit: -1 }, b = now.b;
      const pit = (at, can) => {
        return `<button class="mpit${can ? ' can' : ''}${now.hit === at ? ' got' : ''}" data-at="${at}" ${can ? `data-mv="${at % 7}"` : 'tabindex="-1"'} style="--pc:${colorOf(spec.pl[at > 6 ? 1 : 0])}" aria-label="구슬 ${b[at]}개">${beads(b[at], at)}<b>${b[at]}</b></button>`;
      };
      const store = s => { return `<div class="mstore${s === me ? ' mine' : ''}${now.hit === STORE[s] ? ' got' : ''}" data-at="${STORE[s]}" style="--pc:${colorOf(spec.pl[s])}"><small>${s === me && mySide >= 0 ? '내 창고' : '창고'}</small>${beads(b[STORE[s]], STORE[s])}<b>${b[STORE[s]]}</b></div>`; };
      const mine = !ui.busy && st.turn === mySide && mySide >= 0;
      return `<div class="mcb${ui.busy ? ' busy' : ''}">${store(op)}<div class="mrows"><div class="mrow">${[5, 4, 3, 2, 1, 0].map(p => pit(op * 7 + p, false)).join('')}</div><div class="mrow">${[0, 1, 2, 3, 4, 5].map(p => pit(me * 7 + p, mine && st.b[me * 7 + p] > 0)).join('')}</div></div>${store(me)}</div>`;
    },
    side: () => ''
  };

  // ---------- 돌담길 (벽 세우기) ----------
  // 7×7 마당. 수 0~48 = 말 옮길 칸, 100+i = 가로 담, 200+i = 세로 담 (i = 줄*6+칸, 두 칸 길이)
  const WN = 7, WG = WN - 1, WALLS = 6, WMAX = 240;
  const goalRow = s => s === 0 ? 0 : WG;
  const blocked = (st, r, c, nr, nc) => { // 이웃한 두 칸 사이에 담이 있나
    if (nr !== r) { const a = Math.min(r, nr); return (c < WG && st.h[a * WG + c]) || (c > 0 && st.h[a * WG + c - 1]); }
    const a = Math.min(c, nc); return (r < WG && st.v[r * WG + a]) || (r > 0 && st.v[(r - 1) * WG + a]);
  };
  const D4 = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const inside = (r, c) => r >= 0 && c >= 0 && r < WN && c < WN;
  const open = (st, r, c, dr, dc) => inside(r + dr, c + dc) && !blocked(st, r, c, r + dr, c + dc);
  function dist(st, side) { // 목표 줄까지 걸음 수, 길이 없으면 -1
    const q = [st.at[side]], d = Array(WN * WN).fill(-1); d[q[0]] = 0;
    for (let i = 0; i < q.length; i++) {
      const r = Math.floor(q[i] / WN), c = q[i] % WN;
      if (r === goalRow(side)) return d[q[i]];
      for (const [dr, dc] of D4) if (open(st, r, c, dr, dc)) { const k = (r + dr) * WN + c + dc; if (d[k] < 0) { d[k] = d[q[i]] + 1; q.push(k); } }
    }
    return -1;
  }
  function steps(st, side) { // 갈 수 있는 칸 (상대와 붙으면 뛰어넘고, 뒤가 막혔으면 옆으로)
    const r = Math.floor(st.at[side] / WN), c = st.at[side] % WN, op = st.at[1 - side], out = [];
    for (const [dr, dc] of D4) {
      if (!open(st, r, c, dr, dc)) continue;
      const nr = r + dr, nc = c + dc;
      if (nr * WN + nc !== op) { out.push(nr * WN + nc); continue; }
      if (open(st, nr, nc, dr, dc)) { out.push((nr + dr) * WN + nc + dc); continue; }
      for (const [er, ec] of [[dc, dr], [-dc, -dr]]) if (open(st, nr, nc, er, ec)) out.push((nr + er) * WN + nc + ec);
    }
    return out.length ? out : [st.at[side]]; // 상대 말과 담에 갇히면 제자리에서 한 번 쉰다
  }
  function wallOk(st, side, m) {
    const vert = m >= 200, i = m % 100;
    if (!Number.isInteger(m) || m < 100 || m >= 300 || i >= WG * WG || st.left[side] <= 0 || st.h[i] || st.v[i]) return false;
    const c = i % WG, a = vert ? st.v : st.h;
    if (vert ? (a[i - WG] || a[i + WG]) : ((c > 0 && a[i - 1]) || (c < WG - 1 && a[i + 1]))) return false;
    a[i] = 1;
    const ok = dist(st, 0) >= 0 && dist(st, 1) >= 0;
    a[i] = 0;
    return ok;
  }
  const wallMoves = (st, side) => { const out = []; if (st.left[side] > 0) for (const k of [100, 200]) for (let i = 0; i < WG * WG; i++) if (wallOk(st, side, k + i)) out.push(k + i); return out; };
  const wdo = (st, side, m) => { const c = { h: st.h.slice(), v: st.v.slice(), at: st.at.slice(), left: st.left.slice() }; if (m < 100) c.at[side] = m; else { (m >= 200 ? c.v : c.h)[m % 100] = 1; c.left[side]--; } return c; };
  const weval = (c, me) => { const a = dist(c, me), b = dist(c, 1 - me); return a === 0 ? 1000 : b === 0 ? -1000 : (b - a) * 10 + (c.left[me] - c.left[1 - me]) * 2; };
  const wall = {
    name: '돌담길', max: 2, min: 2, icon: '🧱', desc: '벽 세우기! 길을 막으며 먼저 건너가기', canResign: true, flatRows: true, reserve: 176,
    rule: '내 말을 먼저 맞은편 끝줄에 보내면 이겨요. 차례마다 한 칸 움직이거나 두 칸짜리 돌담을 하나 세워요. 돌담은 6개씩이고, 길을 완전히 막을 수는 없어요. 상대 말과 붙으면 뛰어넘어요.',
    replay(spec, moves) {
      const st = { h: Array(WG * WG).fill(0), v: Array(WG * WG).fill(0), at: [WG * WN + 3, 3], left: [WALLS, WALLS], turn: 0, over: false, winners: [], resigned: -1, n: 0, last: -1, prev: -1 };
      for (const m of moves) {
        if (!wall.legal(st, m)) break;
        if (m >= 900) { resign(spec, st, m); break; }
        const s = st.turn;
        st.n++; st.last = m; st.prev = m < 100 ? st.at[s] : -1;
        if (m < 100) st.at[s] = m; else { (m >= 200 ? st.v : st.h)[m % 100] = s + 1; st.left[s]--; }
        if (m < 100 && Math.floor(m / WN) === goalRow(s)) { st.over = true; st.turn = -1; st.winners = [spec.pl[s]]; break; }
        if (st.n >= WMAX) { st.over = true; st.turn = -1; break; } // 끝없이 왔다 갔다 하면 무승부
        st.turn = 1 - s;
      }
      return st;
    },
    legal: (st, m) => !st.over && (m === 900 || m === 901 || (m < 100 ? steps(st, st.turn).includes(m) : wallOk(st, st.turn, m))),
    cpu(st) {
      const me = st.turn, all = steps(st, me).concat(wallMoves(st, me));
      const first = all.map(m => { const c = wdo(st, me, m); return { m, c, s: weval(c, me) + (m < 100 ? 3 : 0) + Math.random() * 2 }; }).sort((a, b) => b.s - a.s);
      if (first[0].s > 900) return first[0].m;
      let best = first[0].m, bs = -1e9;
      for (const f of first.slice(0, 7)) { // 상대의 가장 아픈 응수까지 본다
        let worst = 1e9;
        for (const r of steps(f.c, 1 - me).concat(wallMoves(f.c, 1 - me))) worst = Math.min(worst, weval(wdo(f.c, 1 - me, r), me));
        const s = worst + f.s * 0.2;
        if (s > bs) { bs = s; best = f.m; }
      }
      return best;
    },
    // 담은 누르면 미리 보이고, 같은 곳을 또 누르면 돌아가고, [세우기]를 눌러야 놓인다
    tap(m, v) {
      if (v < 100) return true;
      const i = v % 100, h = 100 + i, w = 200 + i, okH = wallOk(m.st, m.st.turn, h), okV = wallOk(m.st, m.st.turn, w);
      m.pending = m.pending === h && okV ? w : m.pending === w && okH ? h : okH ? h : okV ? w : -1;
      return false;
    },
    ui(m, val) { m.tool = val; m.pending = -1; },
    rowVal: (st, i) => `담 ${st.left[i]}개`,
    msg: (st, spec, me, nameOf) => st.over ? null : st.turn === me ? '내 차례예요. 움직이거나 담을 세우세요!' : `${nameOf(spec.pl[st.turn])} 차례예요…`,
    resultSub: st => st.resigned >= 0 ? '' : `${st.n}수 만에 끝났어요`,
    view(st, spec, mySide, nameOf, colorOf, ui) {
      const flip = mySide === 1, mine = !ui.busy && mySide >= 0 && st.turn === mySide, tool = mine && ui.tool === 'wall' && st.left[mySide] > 0;
      const u = 100 / WN, at = k => (flip ? WN * WN - 1 - k : k);
      const can = new Set(mine && !tool ? steps(st, mySide) : []);
      let h = '<div class="wb">';
      for (let p = 0; p < WN * WN; p++) { // p = 화면 위치, k = 실제 칸
        const k = at(p), r = Math.floor(p / WN), gr = Math.floor(k / WN), who = st.at.indexOf(k), walking = ui.fx && ui.fx.mv < 49 && who === st.turn;
        h += `<button class="wc${gr === 0 ? ' g0' : gr === WG ? ' g1' : ''}${can.has(k) ? ' can' : ''}${k === st.prev ? ' prev' : ''}" ${can.has(k) ? `data-mv="${k}"` : 'tabindex="-1"'} style="left:${p % WN * u}%;top:${r * u}%;--g0:${colorOf(spec.pl[0])};--g1:${colorOf(spec.pl[1])}" aria-label="${r + 1}행 ${p % WN + 1}열">${who >= 0 && !walking ? `<i class="pawn${who === st.turn ? ' now' : ''}" style="--pc:${colorOf(spec.pl[who])}"><img src="img/emo/${ui.ch(spec.pl[who])}-5.webp" alt="" draggable="false">${who === mySide ? '<b>나</b>' : ''}</i>` : ''}</button>`;
      }
      const bar = (i, vert, cls, col) => { const j = flip ? WG * WG - 1 - i : i, r = Math.floor(j / WG), c = j % WG; return `<i class="wl ${vert ? 'v' : 'h'} ${cls}" style="left:${(vert ? c + 1 : c) * u}%;top:${(vert ? r : r + 1) * u}%;--pc:${col}"></i>`; };
      for (let i = 0; i < WG * WG; i++) {
        if (st.h[i]) h += bar(i, false, st.last === 100 + i ? 'new' : '', colorOf(spec.pl[st.h[i] - 1]));
        if (st.v[i]) h += bar(i, true, st.last === 200 + i ? 'new' : '', colorOf(spec.pl[st.v[i] - 1]));
      }
      if (tool) {
        const ok = new Set(wallMoves(st, mySide).map(m => m % 100));
        if (ui.pending >= 100) h += bar(ui.pending % 100, ui.pending >= 200, 'pend', colorOf(spec.pl[mySide]));
        for (const i of ok) { const j = flip ? WG * WG - 1 - i : i; h += `<button class="wd" data-mv="${100 + i}" style="left:${(j % WG + .5) * u}%;top:${(Math.floor(j / WG) + .5) * u}%" aria-label="담 자리"></button>`; }
      }
      return h + '</div>';
    },
    controls(st, spec, mySide, ui, resignBtn) {
      const mine = !st.over && !ui.busy && mySide >= 0 && st.turn === mySide, w = ui.tool === 'wall' && mine && st.left[mySide] > 0;
      return `<div class="confirmbar">${w
        ? `<button class="btn ok" data-confirm="1" ${ui.pending >= 100 ? '' : 'disabled'}>${ui.pending >= 100 ? '담 세우기' : '담 놓을 점을 누르세요'}</button><button class="btn cancel" data-mgui="move">취소</button>`
        : `<button class="btn ok" data-mgui="wall" ${mine && st.left[mySide] > 0 ? '' : 'disabled'}>🧱 담 놓기${mySide >= 0 ? ` (${st.left[mySide]}개 남음)` : ''}</button>`}${resignBtn}</div><p class="lift-hint">${w ? (ui.pending >= 100 ? '같은 점을 한 번 더 누르면 방향이 바뀌어요' : '') : mine ? '표시된 칸을 누르면 바로 움직여요' : ''}</p>`;
    },
    side: () => ''
  };

  // ---------- 윷놀이 ----------
  // 자리: 0 = 대기, 1~19 바깥 길, 20 = 참먹이, 21·22 / 24·25 = 오른쪽 위 지름길, 26·27 / 28·29 = 왼쪽 위 지름길, 23 = 방, 99 = 났음
  // 수: 50 = 윷 던지기, 100 + 끗*10 + 말번호 = 말 쓰기 (끗 1~5, 6은 빽도)
  const YN = 4, YMAX = 450, YNAME = ['', '도', '개', '걸', '윷', '모', '빽도'];
  const YF = { 20: 99, 21: 22, 22: 23, 24: 25, 25: 15, 26: 27, 27: 23, 28: 29, 29: 20, 99: 99 };
  const YB = { 1: 20, 21: 5, 26: 10, 23: 27, 24: 23, 28: 23 };
  const fwd = (at, from, first) => {
    if (at === 23) return first || from === 27 ? 28 : 24;  // 방에 멈췄다가 나가면 가장 짧은 길
    if (first && at === 5) return 21;
    if (first && at === 10) return 26;
    return YF[at] || at + 1;
  };
  function ywalk(p, v) { // 말 하나가 v만큼 갔을 때 { path, at, from }
    if (v === 6) { const at = p.from || YB[p.at] || p.at - 1; return { path: [at], at, from: 0 }; }
    let at = p.at, from = p.from; const path = [];
    for (let i = 0; i < v && at !== 99; i++) { const n = fwd(at, from, i === 0); from = at; at = n; path.push(at); }
    return { path, at, from: at === 23 || at === 15 || at === 20 ? from : 0 };
  }
  const yprog = at => at === 99 ? 24 : at === 0 ? 0 : ({ 5: 9, 21: 10, 22: 11, 23: 14, 24: 13, 25: 14, 10: 13, 26: 13.5, 27: 14, 28: 18, 29: 19, 20: 20 })[at] || at;
  function ylist(st) { // 지금 쓸 수 있는 말 [{ m, v, i, to, path }] (업힌 말은 대표 하나만)
    if (st.over || st.th > 0) return [];
    const ps = st.ps[st.turn], out = [];
    for (const v of new Set(st.rolls)) {
      const seen = new Set();
      ps.forEach((p, i) => {
        if (p.at === 99 || seen.has(p.at) || (v === 6 && p.at === 0)) return;
        seen.add(p.at);
        const w = ywalk(p, v);
        out.push({ m: 100 + v * 10 + i, v, i, at: p.at, to: w.at, path: w.path, from: w.from });
      });
    }
    return out;
  }
  function yturn(st) { // 던질 것도 쓸 끗도 없으면 다음 사람
    if (st.over || st.th > 0) return;
    st.can = ylist(st);
    if (st.can.length) return;
    if (st.rolls.length) st.log += ' · 움직일 말이 없어요';
    st.rolls = []; st.turn = (st.turn + 1) % st.ps.length; st.th = 1;
  }
  const yut = {
    name: '윷놀이', max: 4, min: 2, icon: '🎋', desc: '업고 잡고 지름길로! 말 네 개 먼저 나기', canResign: true,
    rule: '말 네 개가 모두 먼저 나면 이겨요. 윷·모가 나오거나 상대 말을 잡으면 한 번 더 던져요. 같은 자리의 내 말은 업고 함께 가고, 모서리나 가운데에 멈추면 지름길로 가요. 빽도는 한 칸 뒤로!',
    replay(spec, moves) {
      const st = { ps: spec.pl.map(() => Array.from({ length: YN }, () => ({ at: 0, from: 0 }))), turn: 0, th: 1, rolls: [], can: [], sticks: null, over: false, winners: [], resigned: -1, n: 0, nt: 0, log: '', kind: '', mv: null };
      for (const m of moves) {
        if (!yut.legal(st, m, spec)) break;
        if (m >= 900) { resign(spec, st, m); break; }
        st.n++;
        if (m === 50) {
          const r = rng((spec.seed | 0) + (++st.nt) * 7919 + 31), sticks = [0, 1, 2, 3].map(() => r() < 0.58 ? 1 : 0), f = sticks.reduce((a, b) => a + b, 0);
          const v = f === 0 ? 5 : f === 1 && sticks[0] ? 6 : f; // 첫 가락에 표시가 있어 그것만 젖혀지면 빽도
          st.sticks = sticks; st.rolls.push(v); st.th--; st.kind = 'throw'; st.mv = null;
          if (v === 4 || v === 5) st.th++;
          st.log = YNAME[v] + '!' + (v === 4 || v === 5 ? ' 한 번 더' : '');
          yturn(st);
          continue;
        }
        const x = st.can.find(c => c.m === m), me = st.turn;
        st.rolls.splice(st.rolls.indexOf(x.v), 1);
        st.ps[me].forEach((p, i) => { if (i === x.i || (x.at !== 0 && p.at === x.at)) { p.at = x.to; p.from = x.from; } });
        st.kind = 'move'; st.mv = { who: me, path: x.path, to: x.to }; st.log = x.to === 99 ? '났어요!' : '';
        if (x.to !== 99) {
          let hit = 0;
          st.ps.forEach((ps, s) => { if (s !== me) ps.forEach(p => { if (p.at === x.to) { p.at = 0; p.from = 0; hit++; } }); });
          if (hit) { st.th++; st.kind = 'catch'; st.log = '잡았다! 한 번 더'; }
          else if (st.ps[me].filter(p => p.at === x.to).length > 1 && x.path.length) st.log = '업었어요';
        }
        if (st.ps[me].every(p => p.at === 99)) { st.over = true; st.turn = -1; st.winners = [spec.pl[me]]; st.can = []; break; }
        st.can = [];
        yturn(st);
        if (st.n >= YMAX) { // 방 정보 크기 제한 때문에 아주 긴 판은 가장 앞선 사람이 이긴다
          const sc = st.ps.map(ps => ps.reduce((a, p) => a + yprog(p.at), 0)), top = Math.max(...sc);
          st.over = true; st.turn = -1; st.winners = spec.pl.filter((_, i) => sc[i] === top); st.log = '판이 길어져 앞선 쪽 승리';
        }
      }
      if (st.over) st.can = [];
      return st;
    },
    legal: (st, m, spec) => !st.over && (m >= 900 ? m < 900 + st.ps.length && st.ps.length === 2 : m === 50 ? st.th > 0 : st.can.some(c => c.m === m)),
    cpu(st) {
      if (st.th > 0) return 50;
      const me = st.turn, foes = st.ps.filter((_, s) => s !== me).flat().filter(p => p.at > 0 && p.at < 99);
      let best = st.can[0].m, bs = -1e9;
      for (const c of st.can) {
        const n = c.at ? st.ps[me].filter(p => p.at === c.at).length : 1;
        let s = (yprog(c.to) - yprog(c.at)) * n + Math.random();
        if (c.to === 99) s += 8 * n;
        else {
          s += foes.filter(p => p.at === c.to).reduce((a, p) => a + 14 + yprog(p.at), 0);
          s += st.ps[me].some(p => p.at === c.to) ? 4 : 0;
          s -= foes.filter(p => [1, 2, 3].some(v => ywalk(p, v).at === c.to)).length * 2 * n; // 잡힐 위험
        }
        if (s > bs) { bs = s; best = c.m; }
      }
      return best;
    },
    ui(m, val) { m.pick = +val; },
    rowVal: (st, i) => `${st.ps[i].filter(p => p.at === 99).length}/${YN}`,
    msg: (st, spec, me, nameOf) => st.over ? null : (st.log ? st.log + ' · ' : '') + (st.turn !== me ? `${nameOf(spec.pl[st.turn])} 차례예요…` : st.th > 0 ? '윷을 던지세요!' : '옮길 말을 누르세요!'),
    resultSub: (st, spec, nameOf) => st.resigned >= 0 ? '' : spec.pl.map((s, i) => `${nameOf(s)} ${st.ps[i].filter(p => p.at === 99).length}개`).join(' · '),
    picked: (st, ui) => st.rolls.includes(ui.pick) && st.can.some(c => c.v === ui.pick) ? ui.pick : (st.can[0] ? st.can[0].v : 0),
    // 그림(756×1344)에서 잰 칸 가운데. 그림 속 길이는 모두 이 단위(--u)로 적는다
    spots: {1:[628,752],2:[618,665],3:[610,584],4:[602,508],5:[595,435],6:[508,435],7:[421,435],8:[334.5,435],9:[249,435],10:[161,435],11:[153,508],12:[144,584],13:[136.5,665],14:[128,752],15:[118.5,845],16:[222.5,845],17:[326.5,845],18:[430,845],19:[533,845],20:[638,845],21:[521,496],22:[454,556],23:[378,622],24:[298,690],25:[219,753],26:[236,496],27:[301,557],28:[457,690],29:[537,753]},
    // 얼굴 액자: [가운데 x, y, 반지름]. 앞의 둘은 그림에 있고 셋째, 넷째는 멍석 옆에 작게 놓는다
    seats: [[212, 197, 132], [545, 197, 132], [658, 1052, 64], [98, 1052, 64]],
    pos: k => yut.spots[k] || [704, 888], // 아직 안 나온 말은 출발 칸 옆에서 들어온다
    size: y => .84 + (y - 435) / 410 * .2, // 먼 쪽(위)은 조금 작게
    scene(st, spec, mySide, x) {
      const ui = x.ui, at = (X, Y) => `left:calc(${X}*var(--u));top:calc(${Y}*var(--u))`, going = ui.fx && ui.fx.mv !== 50 ? st.can.find(c => c.m === ui.fx.mv) : null;
      const mine = !st.over && !ui.busy && mySide >= 0 && st.turn === mySide, v = mine ? yut.picked(st, ui) : 0, can = mine ? st.can.filter(c => c.v === v) : [], fresh = can.find(c => c.at === 0);
      let h = '<div class="yb">';
      spec.pl.forEach((s, i) => {
        const [X, Y, R] = yut.seats[i], ps = st.ps[i], out = ps.filter(p => p.at === 99).length, left = ps.filter(p => p.at === 0).length - (going && going.at === 0 && i === st.turn ? 1 : 0);
        h += `<div class="ys${i > 1 ? ' small' : ''}${s === x.turnSlot ? ' turn' : ''}" style="${at(X, Y)};--r:${R};--pc:${x.colorOf(s)}"><span class="yface">${ui.face(s)}</span>
          <span class="ytag"><b>${x.name(s)}</b><span class="yhome" aria-label="남은 말 ${left}개, 난 말 ${out}개">${ps.map((_, k) => `<i class="${k < out ? 'out' : k < out + left ? 'wait' : ''}"></i>`).join('')}</span></span></div>`;
      });
      h += `<p class="ymsg${mine ? ' mine' : ''}">${x.msg}</p><span class="ystart" style="${at(638, 845)}">출발</span>`;
      for (const k of new Set(can.map(c => c.to))) if (k !== 99) { const [X, Y] = yut.pos(k); h += `<i class="yn" style="${at(X, Y)}"></i>`; }
      const list = [];
      st.ps.forEach((ps, s) => {
        for (const k of new Set(ps.map(p => p.at))) {
          if (k === 0 || k === 99 || (going && s === st.turn && k === going.at) || (going && s !== st.turn && k === going.to)) continue;
          const [X, Y] = yut.pos(k), n = ps.filter(p => p.at === k).length, c = s === mySide ? can.find(c => c.at === k) : null;
          list.push([Y, `<button class="yp${c ? ' can' : ''}" ${c ? `data-mv="${c.m}"` : 'tabindex="-1"'} style="${at(X, Y)};--pc:${x.colorOf(spec.pl[s])};--k:${yut.size(Y).toFixed(3)}" aria-label="${s === mySide ? '내 말' : '상대 말'} ${n}개">${Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join('')}${n > 1 ? `<b>${n}</b>` : ''}</button>`]);
        }
      });
      h += list.sort((a, b) => a[0] - b[0]).map(a => a[1]).join('');
      if (st.sticks && !(ui.fx && ui.fx.mv === 50) && window.BFX) h += `<img class="ystill" src="${BFX.yutStill(spec, st)}" alt="">`;
      if (st.rolls.length) h += `<div class="ychips">${st.rolls.map(r => mine && !st.th ? `<button class="ychip${r === v ? ' on' : ''}" data-mgui="${r}" ${st.can.some(c => c.v === r) ? '' : 'disabled'}>${YNAME[r]}</button>` : `<span class="ychip">${YNAME[r]}</span>`).join('')}</div>`;
      const wait = mySide >= 0 ? st.ps[mySide].filter(p => p.at === 0).length : 0, go = mine && st.th > 0;
      h += `<button class="ygo${go || fresh ? ' on' : ''}" ${go ? 'data-mv="50"' : fresh ? `data-mv="${fresh.m}"` : 'disabled'}>${go ? `던지기${st.th > 1 ? `<small>${st.th}번</small>` : ''}` : fresh ? `새 말<small>${wait}개 남음</small>` : mine ? '말을<br>누르세요' : st.over ? '끝' : ''}</button>`;
      return h + (spec.pl.length === 2 ? x.resignBtn : '') + '</div>';
    },
    fxMsg: mv => mv === 50 ? '윷이 날아가요!' : '',
    side: () => ''
  };

  Object.assign(window.MG.games, { yut, wall }); // 만칼라는 목록에서 뺐다 (코드는 그대로 둔다)
}
