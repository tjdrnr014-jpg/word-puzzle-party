// 오목 · 오셀로 · 빙고: 규칙, 컴퓨터 상대, 판 그리기.
// 판은 "수 목록"을 처음부터 다시 두어서(replay) 만든다. 그래서 온라인에서는 수 목록만 주고받으면 된다.
// spec = { gid, kind, pl: [자리번호…] (9는 컴퓨터), opt: {}, seed }
{
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- 오목 (15×15, 다섯 개 이상 이으면 승리) ----------
  const ON = 15, DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const omok = {
    name: '오목', max: 2, min: 2, icon: '⚫', desc: '다섯 알을 먼저 이으면 승리',
    replay(spec, moves) {
      const b = Array(ON * ON).fill(-1);
      const st = { b, turn: 0, over: false, winners: [], line: [], last: -1, n: 0, resigned: -1 };
      for (const m of moves) {
        if (st.over) break;
        if (m === 900 || m === 901) {
          const rs = m - 900;
          st.over = true; st.resigned = rs; st.winners = [spec.pl[1 - rs]]; st.turn = -1; break;
        }
        if (!(m >= 0 && m < ON * ON) || b[m] >= 0) break;
        b[m] = st.turn; st.last = m; st.n++;
        const line = omokLine(b, m);
        if (line) { st.over = true; st.winners = [spec.pl[st.turn]]; st.line = line; st.turn = -1; break; }
        if (st.n === ON * ON) { st.over = true; st.turn = -1; break; }
        st.turn = 1 - st.turn;
      }
      return st;
    },
    legal: (st, m) => !st.over && (m === 900 || m === 901 || (m >= 0 && m < ON * ON && st.b[m] < 0)),
    cpu(st) {
      const b = st.b, me = st.turn, op = 1 - me;
      if (st.n === 0) return 7 * ON + 7;
      let best = -1, bs = -1;
      for (let i = 0; i < ON * ON; i++) {
        if (b[i] >= 0 || !near(b, i)) continue;
        const s = cellScore(b, i, me) * 1.1 + cellScore(b, i, op) + Math.random();
        if (s > bs) { bs = s; best = i; }
      }
      return best;
    },
    view(st, spec, mySide, nameOf, colorOf, ui) {
      const win = new Set(st.line);
      const pending = ui && ui.pending >= 0 && st.b[ui.pending] < 0 && !st.over ? ui.pending : -1;
      const lifted = ui && ui.lifted;
      // 확대 뷰: 처음엔 가운데 9×9만 크게, 돌이 보이는 영역 가장자리 1칸 안에 놓이면 그쪽으로 2칸씩 넓힌다 (최대 15×15)
      // 보이는 영역은 판 위의 돌로만 정해지므로 저장할 필요가 없고, 칸 번호(data-mv)는 언제나 15×15 기준이다
      const vw = omokView(st.b);
      const sc = ON / vw.size;
      let h = `<div class="omokvp"><div class="mgb omok" style="--n:${ON};transform:scale(${sc.toFixed(4)}) translate(${(-vw.c0 * 100 / ON).toFixed(4)}%,${(-vw.r0 * 100 / ON).toFixed(4)}%)">`;
      for (let i = 0; i < ON * ON; i++) {
        const v = st.b[i], r = Math.floor(i / ON), c = i % ON;
        const cls = ['pt', r === 0 ? 't' : '', r === ON - 1 ? 'b' : '', c === 0 ? 'l' : '', c === ON - 1 ? 'r' : '', (r === 3 || r === 7 || r === 11) && (c === 3 || c === 7 || c === 11) ? 'star' : ''].join(' ');
        let stone = '';
        if (v >= 0) stone = `<i class="st${v}${i === st.last ? ' last placed' : ''}${win.has(i) ? ' win' : ''}"></i>`;
        else if (i === pending && mySide === st.turn) stone = `<i class="st${mySide} pending${lifted ? ' lifted' : ''}"></i>`;
        const outV = r < vw.r0 || r >= vw.r0 + vw.size || c < vw.c0 || c >= vw.c0 + vw.size;
        h += `<button class="${cls}" data-mv="${i}" ${v >= 0 || st.over || outV ? 'tabindex="-1"' : ''} aria-label="${r + 1}행 ${c + 1}열">${stone}</button>`;
      }
      return h + '</div></div>';
    },
    side: i => i === 0 ? '흑' : '백'
  };
  // 오목 확대 영역 계산: { r0, c0, size }
  function omokView(b) {
    let r0 = 3, c0 = 3, r1 = 11, c1 = 11; // 가운데 9×9 (포함 범위)
    for (let guard = 0; guard < 8; guard++) {
      let gr0 = false, gr1 = false, gc0 = false, gc1 = false;
      for (let i = 0; i < ON * ON; i++) {
        if (b[i] < 0) continue;
        const r = Math.floor(i / ON), c = i % ON;
        if (r <= r0 + 1 && r0 > 0) gr0 = true;
        if (r >= r1 - 1 && r1 < ON - 1) gr1 = true;
        if (c <= c0 + 1 && c0 > 0) gc0 = true;
        if (c >= c1 - 1 && c1 < ON - 1) gc1 = true;
      }
      if (!gr0 && !gr1 && !gc0 && !gc1) break;
      if (gr0) r0 = Math.max(0, r0 - 2);
      if (gr1) r1 = Math.min(ON - 1, r1 + 2);
      if (gc0) c0 = Math.max(0, c0 - 2);
      if (gc1) c1 = Math.min(ON - 1, c1 + 2);
      // 정사각형 유지: 짧은 쪽을 넓힌다 (판 밖으로 나가면 반대쪽으로)
      let size = Math.max(r1 - r0, c1 - c0) + 1;
      while (r1 - r0 + 1 < size) { if (r1 < ON - 1) r1++; else r0--; }
      while (c1 - c0 + 1 < size) { if (c1 < ON - 1) c1++; else c0--; }
    }
    return { r0, c0, size: r1 - r0 + 1 };
  }
  function omokLine(b, m) {
    const v = b[m], r0 = Math.floor(m / ON), c0 = m % ON;
    for (const [dr, dc] of DIRS) {
      const line = [m];
      for (const s of [1, -1]) {
        let r = r0 + dr * s, c = c0 + dc * s;
        while (r >= 0 && r < ON && c >= 0 && c < ON && b[r * ON + c] === v) { line.push(r * ON + c); r += dr * s; c += dc * s; }
      }
      if (line.length >= 5) return line;
    }
    return null;
  }
  function near(b, i) {
    const r0 = Math.floor(i / ON), c0 = i % ON;
    for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) if (r >= 0 && r < ON && c >= 0 && c < ON && b[r * ON + c] >= 0) return true;
    return false;
  }
  function cellScore(b, i, who) {
    const r0 = Math.floor(i / ON), c0 = i % ON;
    let total = 0;
    for (const [dr, dc] of DIRS) {
      let len = 1, open = 0;
      for (const s of [1, -1]) {
        let r = r0 + dr * s, c = c0 + dc * s;
        while (r >= 0 && r < ON && c >= 0 && c < ON && b[r * ON + c] === who) { len++; r += dr * s; c += dc * s; }
        if (r >= 0 && r < ON && c >= 0 && c < ON && b[r * ON + c] < 0) open++;
      }
      if (len >= 5) total += 1e6;
      else if (len === 4) total += open === 2 ? 5e4 : open === 1 ? 6000 : 0;
      else if (len === 3) total += open === 2 ? 4000 : open === 1 ? 300 : 0;
      else if (len === 2) total += open === 2 ? 200 : open === 1 ? 30 : 0;
      else total += open * 4;
    }
    return total;
  }

  // ---------- 오셀로 (8×8, 돌이 많은 쪽이 승리) ----------
  const RN = 8, RD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const WEIGHT = [100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5, 5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100];
  function flips(b, m, who) {
    if (b[m] >= 0) return [];
    const r0 = Math.floor(m / RN), c0 = m % RN, out = [];
    for (const [dr, dc] of RD) {
      const run = [];
      let r = r0 + dr, c = c0 + dc;
      while (r >= 0 && r < RN && c >= 0 && c < RN && b[r * RN + c] === 1 - who) { run.push(r * RN + c); r += dr; c += dc; }
      if (run.length && r >= 0 && r < RN && c >= 0 && c < RN && b[r * RN + c] === who) out.push(...run);
    }
    return out;
  }
  const movesFor = (b, who) => b.map((_, i) => i).filter(i => flips(b, i, who).length);
  const othello = {
    name: '오셀로', max: 2, min: 2, icon: '⚪', desc: '상대 돌을 끼워 뒤집어요',
    replay(spec, moves) {
      const b = Array(RN * RN).fill(-1);
      b[27] = b[36] = 1; b[28] = b[35] = 0;
      const st = { b, turn: 0, over: false, winners: [], last: -1, passed: false, count: [2, 2], resigned: -1 };
      for (const m of moves) {
        if (st.over) break;
        if (m === 900 || m === 901) {
          const rs = m - 900;
          st.over = true; st.resigned = rs; st.winners = [spec.pl[1 - rs]]; st.turn = -1; break;
        }
        const f = flips(b, m, st.turn);
        if (!f.length) break;
        b[m] = st.turn; f.forEach(i => { b[i] = st.turn; }); st.last = m;
        const nx = 1 - st.turn;
        if (movesFor(b, nx).length) { st.turn = nx; st.passed = false; }
        else if (movesFor(b, st.turn).length) st.passed = true;
        else { st.over = true; break; }
      }
      st.count = [b.filter(v => v === 0).length, b.filter(v => v === 1).length];
      if (st.over && st.resigned < 0) { st.turn = -1; st.winners = st.count[0] === st.count[1] ? [] : [spec.pl[st.count[0] > st.count[1] ? 0 : 1]]; }
      st.can = st.over ? [] : movesFor(b, st.turn);
      return st;
    },
    legal: (st, m) => !st.over && (m === 900 || m === 901 || st.can.includes(m)),
    cpu(st) {
      let best = st.can[0], bs = -1e9;
      for (const m of st.can) { const s = WEIGHT[m] + flips(st.b, m, st.turn).length * 2 + Math.random(); if (s > bs) { bs = s; best = m; } }
      return best;
    },
    view(st, spec, mySide, nameOf, colorOf, ui) {
      // 원클릭 착수: 둘 수 있는 칸(.can)에 은은한 점만 표시하고, 누르면 바로 놓인다
      const can = new Set(mySide === st.turn && !st.over ? st.can : []);
      const flipped = (ui && ui.flipped) || new Set();
      let h = `<div class="mgb oth" style="--n:${RN}">`;
      for (let i = 0; i < RN * RN; i++) {
        const v = st.b[i];
        let stone = '';
        if (v >= 0) stone = `<i class="st${v}${i === st.last ? ' last placed' : ''}${flipped.has(i) ? ' flipped' : ''}"></i>`;
        h += `<button class="sq${can.has(i) ? ' can' : ''}" data-mv="${i}" aria-label="${Math.floor(i / RN) + 1}행 ${i % RN + 1}열">${stone}</button>`;
      }
      return h + '</div>';
    },
    side: i => i === 0 ? '흑' : '백'
  };

  // ---------- 빙고 (5×5, 숫자를 돌아가며 부르고 먼저 N줄이면 승리) ----------
  const BL = [];
  for (let i = 0; i < 5; i++) { BL.push([0, 1, 2, 3, 4].map(j => i * 5 + j)); BL.push([0, 1, 2, 3, 4].map(j => j * 5 + i)); }
  BL.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  const bingoBoard = (spec, idx) => shuffle(Array.from({ length: 25 }, (_, i) => i + 1), rng((spec.seed | 0) + idx * 7919 + 13));
  const linesOf = (board, called) => BL.filter(l => l.every(i => called.has(board[i])));
  const bingo = {
    name: '빙고', max: 4, min: 2, icon: '🔢', desc: '숫자를 돌아가며 불러 먼저 줄을 채워요',
    replay(spec, moves) {
      const goal = spec.opt && spec.opt.lines === 5 ? 5 : 3;
      const boards = spec.pl.map((_, i) => bingoBoard(spec, i));
      const called = new Set(), st = { boards, called, turn: 0, over: false, winners: [], last: 0, lines: boards.map(() => 0), goal };
      for (const m of moves) {
        if (st.over || !(m >= 1 && m <= 25) || called.has(m)) break;
        called.add(m); st.last = m;
        st.lines = boards.map(b => linesOf(b, called).length);
        const w = spec.pl.filter((_, i) => st.lines[i] >= goal);
        if (w.length) { st.over = true; st.winners = w; st.turn = -1; break; }
        st.turn = (st.turn + 1) % spec.pl.length;
      }
      return st;
    },
    legal: (st, m) => !st.over && m >= 1 && m <= 25 && !st.called.has(m),
    cpu(st) {
      const b = st.boards[st.turn];
      let best = 0, bs = -1;
      for (let i = 0; i < 25; i++) {
        if (st.called.has(b[i])) continue;
        let s = Math.random();
        for (const l of BL) if (l.includes(i)) { const k = l.filter(j => st.called.has(b[j])).length; s += k * k + 1; }
        if (s > bs) { bs = s; best = b[i]; }
      }
      return best;
    },
    view(st, spec, mySide, nameOf, colorOf, ui) {
      const idx = mySide >= 0 ? mySide : 0, b = st.boards[idx];
      const done = new Set(linesOf(b, st.called).flat());
      const hit = ui && ui.bingoHit;
      let h = `<div class="mgb bingo" style="--n:5">`;
      for (let i = 0; i < 25; i++) {
        const on = st.called.has(b[i]);
        h += `<button class="bc${on ? ' on' : ''}${done.has(i) ? ' ln' : ''}${b[i] === st.last ? ' last' : ''}${b[i] === hit ? ' bingo-hit' : ''}" data-mv="${b[i]}">${b[i]}</button>`;
      }
      return h + '</div>';
    },
    side: () => ''
  };

  window.MG = {
    games: {
      word: { name: '낱말 퍼즐', max: 4, min: 1, icon: '가', desc: '글자 블록으로 십자 낱말 채우기' },
      omok, othello, bingo,
      mole: { name: '캐릭터 두더지 잡기', max: 2, min: 1, icon: '🎯', desc: '혼자서는 두더지 잡기, 둘이서는 서로의 캐릭터 잡기!' }
    },
    linesOf, bingoBoard, flips
  };
}
