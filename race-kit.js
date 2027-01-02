// 겨루기 퍼즐을 만드는 도구. race-paper, race-mouse, race-garden, race-golf, race-rescue가 함께 쓴다.
//   RACE.multi(one, n): 작은 문제 n개를 이어 푸는 퍼즐. one = { make(r, 단계), start(P), pct(P, s), mount(무대, R) }
//   RACE.poly(무대, R, cfg): 칸 조각을 끌어다 놓는 판 (꽃밭 채우기, 숲길 잇기)
{
  const X = [0, 1, 0, -1], Y = [-1, 0, 1, 0];
  RACE.DX = X; RACE.DY = Y; // 0 위, 1 오른쪽, 2 아래, 3 왼쪽

  // 상태는 { k: 지금 몇 번째, q: 그 문제의 상태 }. [처음부터]는 지금 문제만 되돌린다 (restart)
  RACE.multi = (one, count) => ({
    one,
    make: (r, lv) => ({ q: Array.from({ length: count[lv - 1] }, (_, i) => one.make(r, lv, i)) }),
    start: P => ({ k: 0, q: one.start(P.q[0]) }),
    restart: (P, s) => ({ k: s.k, q: one.start(P.q[s.k]) }),
    pct: (P, s) => { const p = one.pct(P.q[s.k], s.q); return (s.k + (p >= 100 ? 1 : Math.min(.95, p / 100))) / P.q.length * 100; },
    mount(box, R) {
      const N = R.P.q.length; let view = null, off = false;
      box.innerHTML = `<div class="pz-dots"${N < 2 ? ' hidden' : ''}></div><div class="pz-in"></div>`;
      const [dots, inn] = box.children, won = () => one.pct(R.P.q[R.s.k], R.s.q) >= 100;
      const C = {
        get P() { return R.P.q[R.s.k]; }, get s() { return R.s.q; }, set s(v) { R.s.q = v; }, get lv() { return R.lv; },
        get idle() { return R.idle || won(); }, ms: R.ms, sfx: R.sfx, mark: () => R.mark(), won,
        change(wait = 0) { // wait: 마지막 움직임이 보일 시간
          const k = R.s.k; if (!won()) { R.change(); return; }
          setTimeout(() => {
            if (off || R.s.k !== k || !won()) return; R.change(); if (k + 1 >= N) return;
            R.sfx('slideOk'); inn.classList.add('pass'); paint();
            setTimeout(() => { if (off || R.s.k !== k || !won()) return; next(); }, R.ms(650));
          }, R.ms(wait));
        }
      };
      const paint = () => { const d = R.s.k + (won() ? 1 : 0); dots.innerHTML = Array.from({ length: N }, (_, i) => `<i class="${i < d ? 'ok' : i === R.s.k ? 'on' : ''}">${i < d ? '✓' : i + 1}</i>`).join(''); };
      const open = () => { if (view && view.close) view.close(); inn.classList.remove('pass'); inn.innerHTML = ''; view = one.mount(inn, C); paint(); };
      const next = () => { R.hist.length = 0; R.s = { k: R.s.k + 1, q: one.start(R.P.q[R.s.k + 1]) }; open(); R.change(); };
      if (won() && R.s.k + 1 < N) { R.s = { k: R.s.k + 1, q: one.start(R.P.q[R.s.k + 1]) }; }
      open();
      return { draw: w => { inn.classList.remove('pass'); view.draw(w); paint(); }, size: () => view.size && view.size(), close() { off = true; if (view && view.close) view.close(); }, get view() { return view; }, C };
    }
  });

  // 칸 모양 돌리기. 조각은 [[x, y, 길 방향 비트], ...]. 비트: 1 위, 2 오른쪽, 4 아래, 8 왼쪽
  const fix = c => { const x = Math.min(...c.map(a => a[0])), y = Math.min(...c.map(a => a[1])); return c.map(a => [a[0] - x, a[1] - y, a[2] || 0]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const turn = c => fix(c.map(([x, y, m]) => [-y, x, (m << 1 | m >> 3) & 15])), flip = c => fix(c.map(([x, y, m]) => [-x, y, m & 5 | (m & 2) << 2 | (m & 8) >> 2]));
  RACE.turns = (c, both) => { const out = [], seen = new Set(); for (let f = 0; f < (both ? 2 : 1); f++) { let p = f ? flip(c) : fix(c); for (let i = 0; i < 4; i++) { const k = JSON.stringify(p); if (!seen.has(k)) { seen.add(k); out.push(p); } p = turn(p); } } return out; };
  RACE.fixCells = fix;


  // cfg: { n, O: 조각마다 [돌린 모양들], block: Set(막힌 칸), back(판 바닥 HTML), pic(i, 칸) → 그 칸의 그림 이름, things: [[x, y, 그림 이름]] 판에 처음부터 있는 것, tip }
  // 상태 s[i] = [모양 번호, x, y] (x가 -1이면 상자 속)
  RACE.poly = (box, R, cfg) => {
    const n = cfg.n, N = cfg.O.length;
    box.innerHTML = `<div class="py"><div class="py-board">${cfg.back}<div class="py-on"></div><div class="py-hl"></div></div><p class="py-tip">${cfg.tip}</p><div class="py-tray"></div>${Array.from({ length: N }, (_, i) => `<div class="py-p" data-p="${i}"></div>`).join('')}</div>`;
    const root = box.firstChild, bd = root.querySelector('.py-board'), hl = root.querySelector('.py-hl'), onB = root.querySelector('.py-on'), tray = root.querySelector('.py-tray'), E = [...root.querySelectorAll('.py-p')];
    let u = 40, ts = .5, bx = 0, by = 0, slot = [], drag = null; const shown = [];
    const cells = i => cfg.O[i][R.s[i][0]], dim = c => [Math.max(...c.map(a => a[0])) + 1, Math.max(...c.map(a => a[1])) + 1];
    const taken = skip => { const t = new Map(); R.s.forEach((p, i) => { if (i !== skip && p[1] >= 0) cells(i).forEach(([x, y]) => t.set((p[2] + y) * n + p[1] + x, i)); }); return t; };
    const fits = (i, x, y) => { const t = taken(i); return cells(i).every(([a, b]) => { const X = x + a, Y = y + b, k = Y * n + X; return X >= 0 && Y >= 0 && X < n && Y < n && !cfg.block.has(k) && !t.has(k); }); };
    const put = (i, x, y, k) => { E[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`; };
    const skin = i => { const c = cells(i), [w, h] = dim(c), key = R.s[i][0] + '/' + u; if (shown[i] === key) return; shown[i] = key; E[i].style.width = w * u + 'px'; E[i].style.height = h * u + 'px'; E[i].innerHTML = `<span>${order(c).map(a => RACE.pic(cfg.pic(i, a), a[0], a[1], w, h)).join('')}</span>`; };
    // 놓인 조각은 판 위에서 칸마다 뒤에서 앞으로 그려야 높이와 그림자가 맞는다
    const order = l => l.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const board = () => { const l = cfg.things.slice(); R.s.forEach((p, i) => { if (p[1] >= 0 && !(drag && drag.i === i && drag.on)) cells(i).forEach(a => l.push([p[1] + a[0], p[2] + a[1], cfg.pic(i, a)])); }); const h = order(l).map(a => RACE.pic(a[2], a[0], a[1], n, n)).join(''); if (h !== onB.h) onB.innerHTML = onB.h = h; };
    const draw = () => { board(); R.s.forEach((p, i) => {
      if (drag && drag.i === i && drag.on) return; skin(i); const [w, h] = dim(cells(i)), on = p[1] >= 0; E[i].classList.toggle('set', on);
      if (on) put(i, bx + p[1] * u, by + p[2] * u, 1); else { const q = slot[i]; put(i, q[0] + (q[2] - w * u * ts) / 2, q[1] + (q[3] - h * u * ts) / 2, ts); }
    }); };
    const size = () => {
      const W = Math.min(box.clientWidth - 16, 600), H = box.clientHeight - 6; if (W < 50 || H < 50) return;
      const big = Math.max(...cfg.O.map(o => Math.max(...dim(o[0])))); let best = null;
      for (let c = Math.min(N, 3); c <= N; c++) { // 상자를 몇 줄로 나눌지: 판과 조각이 가장 크게 보이는 쪽
        const rows = Math.ceil(N / c), sw = (W - 12) / c, b = Math.min(W - 12, H - 40 - rows * Math.min(sw, 76)), th = Math.min(H - b - 40, rows * 104), k = Math.min((sw - 8) / big, (th - 12) / rows / big - 1, b / n * .78), v = Math.min(b / n, 60) + k * 1.4;
        if (k > 0 && (!best || v > best.v)) best = { v, c, rows, sw, b, th, k };
      }
      if (!best) return; u = Math.floor((best.b - 20) / n); ts = Math.min(.8, best.k / u); const B = u * n;
      root.style.cssText = `width:${W}px;--dt:${R.ms(170)}ms`; bd.style.cssText = `width:${B}px;height:${B}px;--u:${u}px`; tray.style.height = best.th + 'px';
      bx = bd.offsetLeft + bd.clientLeft; by = bd.offsetTop + bd.clientTop; const rh = (best.th - 12) / best.rows;
      slot = cfg.O.map((_, i) => { const r = Math.floor(i / best.c), inRow = r === best.rows - 1 ? N - r * best.c : best.c; return [tray.offsetLeft + (W - inRow * best.sw) / 2 + (i % best.c) * best.sw, tray.offsetTop + 6 + r * rh, best.sw, rh]; });
      shown.length = 0; draw();
    };
    const pt = e => { const q = root.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
    const at = () => [Math.round((drag.x - bx) / u), Math.round((drag.y - by) / u)];
    const glow = () => { const [x, y] = at(), ok = drag && fits(drag.i, x, y); hl.innerHTML = ok ? cells(drag.i).map(([a, b]) => `<i style="left:${(x + a) * u}px;top:${(y + b) * u}px"></i>`).join('') : ''; };
    const follow = e => { const [x, y] = pt(e), [w, h] = dim(cells(drag.i)); drag.x = x - w * u / 2; drag.y = y - h * u / 2 - (drag.touch ? h * u / 2 + 24 : 0); put(drag.i, drag.x, drag.y, 1); glow(); };
    root.addEventListener('pointerdown', e => {
      if (R.idle || drag) return; const [x, y] = pt(e); let i = -1;
      const cx = Math.floor((x - bx) / u), cy = Math.floor((y - by) / u); if (cx >= 0 && cy >= 0 && cx < n && cy < n) { const t = taken(-1).get(cy * n + cx); if (t !== undefined) i = t; }
      if (i < 0) i = slot.findIndex((q, j) => R.s[j][1] < 0 && x >= q[0] && x < q[0] + q[2] && y >= q[1] && y < q[1] + q[3]);
      if (i < 0) return; e.preventDefault(); drag = { i, id: e.pointerId, touch: e.pointerType === 'touch', sx: x, sy: y, on: false }; try { root.setPointerCapture(e.pointerId); } catch {}
    });
    root.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return; const [x, y] = pt(e);
      if (!drag.on) { if (Math.hypot(x - drag.sx, y - drag.sy) < 8) return; drag.on = true; E[drag.i].classList.add('drag'); board(); R.sfx('woodPick'); }
      follow(e);
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return; const d = drag, i = d.i, p = R.s[i], was = p[1] >= 0; 
      if (!d.on) { // 살짝 누름: 상자 속은 돌리고, 판 위는 상자로
        drag = null; if (e.type !== 'pointerup' || R.idle) return;
        if (was) { R.mark(); R.s[i] = [p[0], -1, -1]; R.sfx('woodBack'); draw(); R.change(); }
        else if (cfg.O[i].length > 1) { R.s[i] = [(p[0] + 1) % cfg.O[i].length, -1, -1]; R.sfx('woodPick'); draw(); E[i].classList.remove('spin'); void E[i].offsetWidth; E[i].classList.add('spin'); }
        return;
      }
      const [x, y] = at(), ok = e.type === 'pointerup' && !R.idle && fits(i, x, y), over = d.y + u / 2 < by + n * u; drag = null; hl.innerHTML = ''; E[i].classList.remove('drag');
      if (e.type === 'pointerup' && !R.idle) {
        if (ok) { if (x !== p[1] || y !== p[2]) { R.mark(); R.s[i] = [p[0], x, y]; } draw(); R.sfx('woodSet'); R.change(350); return; }
        if (!over && was) { R.mark(); R.s[i] = [p[0], -1, -1]; draw(); R.sfx('woodBack'); R.change(); return; }
        R.sfx(over ? 'slideNo' : 'woodBack');
      }
      draw();
    };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    size();
    // where: 시험할 때 조각을 끌어 볼 자리 (화면 좌표)
    return { draw, size, where(i, x, y) { const q = root.getBoundingClientRect(), [w, h] = dim(cells(i)), s = slot[i]; return { from: [q.left + s[0] + s[2] / 2, q.top + s[1] + s[3] / 2], to: [q.left + bx + (x + w / 2) * u, q.top + by + (y + h / 2) * u] }; } };
  };

  // ---------- 입체 그림 (img/puzzle, tools/puzzle-art가 뽑는다) ----------
  // 그림 한 장의 둘레에는 그림자가 들어갈 1/4칸의 여백이 있다. pic(이름, x, y, 온 가로 칸, 온 세로 칸) → 자리까지 잡힌 조각
  const SHEETS = { cube: [4, 3, 1, 1], road: [6, 2, 1, 1], thing: [4, 4, 1, 1], carh: [2, 4, 2, 1], carv: [8, 1, 1, 2], truckh: [2, 4, 3, 1], truckv: [8, 1, 1, 3], amb: [1, 1, 2, 1] }, AT = {};
  'o1 i2 i3 v3 i4 o4 t4 l4 s4 p5 v5 u5'.split(' ').forEach((k, i) => { AT[k] = ['cube', i]; }); 'stone stone2 stone3 cat mouse dog rabbit house tree pine burrow flag ball turf'.split(' ').forEach((k, i) => { AT[k] = ['thing', i]; });
  [5, 10, 3, 6, 12, 9].forEach((m, i) => { for (const d of [0, 1]) AT[`road${m}-${d}`] = ['road', i + d * 6]; }); for (let i = 0; i < 8; i++) for (const k of ['carh', 'carv', 'truckh', 'truckv']) AT[k + i] = [k, i]; AT.amb = ['amb', 0];
  RACE.pic = (name, x = 0, y = 0, W = 1, H = 1, cls = '') => {
    const [f, i] = AT[name], [c, r, w, h] = SHEETS[f], q = (v, n) => n < 2 ? 0 : v / (n - 1) * 100;
    return `<i class="p3 ${cls}" style="left:${((x - .25) / W * 100).toFixed(3)}%;top:${((y - .25) / H * 100).toFixed(3)}%;width:${((w + .5) / W * 100).toFixed(3)}%;height:${((h + .5) / H * 100).toFixed(3)}%;background:url(img/puzzle/${f}.webp) ${q(i % c, c).toFixed(3)}% ${q(Math.floor(i / c), r).toFixed(3)}%/${c * 100}% ${r * 100}%"></i>`;
  };
}
