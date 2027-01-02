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
  // 조각 둘레 (칸 하나 = 100). 위·왼쪽은 밝게, 아래·오른쪽은 어둡게 그릴 수 있게 나눠 준다
  RACE.edges = c => { const has = (x, y) => c.some(a => a[0] === x && a[1] === y); let hi = '', lo = ''; for (const [x, y] of c) { const a = x * 100, b = y * 100; if (!has(x, y - 1)) hi += `M${a} ${b}h100`; if (!has(x - 1, y)) hi += `M${a} ${b}v100`; if (!has(x, y + 1)) lo += `M${a} ${b + 100}h100`; if (!has(x + 1, y)) lo += `M${a + 100} ${b}v100`; } return [hi, lo]; };

  // cfg: { n, O: 조각마다 [돌린 모양들], block: Set(막힌 칸), back(판 그림 HTML), pic(i, cells) → SVG 안쪽, tip }
  // 상태 s[i] = [모양 번호, x, y] (x가 -1이면 상자 속)
  RACE.poly = (box, R, cfg) => {
    const n = cfg.n, N = cfg.O.length;
    box.innerHTML = `<div class="py"><div class="py-board">${cfg.back}<div class="py-hl"></div></div><p class="py-tip">${cfg.tip}</p><div class="py-tray"></div>${Array.from({ length: N }, (_, i) => `<div class="py-p" data-p="${i}"></div>`).join('')}</div>`;
    const root = box.firstChild, bd = root.querySelector('.py-board'), hl = root.querySelector('.py-hl'), tray = root.querySelector('.py-tray'), E = [...root.querySelectorAll('.py-p')];
    let u = 40, ts = .5, bx = 0, by = 0, slot = [], drag = null; const shown = [];
    const cells = i => cfg.O[i][R.s[i][0]], dim = c => [Math.max(...c.map(a => a[0])) + 1, Math.max(...c.map(a => a[1])) + 1];
    const taken = skip => { const t = new Map(); R.s.forEach((p, i) => { if (i !== skip && p[1] >= 0) cells(i).forEach(([x, y]) => t.set((p[2] + y) * n + p[1] + x, i)); }); return t; };
    const fits = (i, x, y) => { const t = taken(i); return cells(i).every(([a, b]) => { const X = x + a, Y = y + b, k = Y * n + X; return X >= 0 && Y >= 0 && X < n && Y < n && !cfg.block.has(k) && !t.has(k); }); };
    const put = (i, x, y, k) => { E[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`; };
    const skin = i => { const c = cells(i), [w, h] = dim(c), key = R.s[i][0] + '/' + u; if (shown[i] === key) return; shown[i] = key; E[i].style.width = w * u + 'px'; E[i].style.height = h * u + 'px'; E[i].innerHTML = `<svg viewBox="-3 -3 ${w * 100 + 6} ${h * 100 + 6}">${cfg.pic(i, c)}</svg>`; };
    const draw = () => R.s.forEach((p, i) => {
      if (drag && drag.i === i && drag.on) return; skin(i); const [w, h] = dim(cells(i)), on = p[1] >= 0; E[i].classList.toggle('set', on);
      if (on) put(i, bx + p[1] * u, by + p[2] * u, 1); else { const q = slot[i]; put(i, q[0] + (q[2] - w * u * ts) / 2, q[1] + (q[3] - h * u * ts) / 2, ts); }
    });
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
      if (!drag.on) { if (Math.hypot(x - drag.sx, y - drag.sy) < 8) return; drag.on = true; E[drag.i].classList.add('drag'); R.sfx('woodPick'); }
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

  // ---------- 동물 그림 (100×100) ----------
  const eye = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#2b1a12"/><circle cx="${x - r * .3}" cy="${y - r * .35}" r="${r * .35}" fill="#fff"/>`;
  const svg = s => `<svg viewBox="0 0 100 100">${s}</svg>`;
  RACE.pet = {
    cat: svg(`<path d="M18 50 20 10 42 28ZM82 50 80 10 58 28Z" fill="#f08c2e" stroke="#8a4510" stroke-width="3" stroke-linejoin="round"/><path d="M25 32 26 20 35 29ZM75 32 74 20 65 29Z" fill="#ffc9b5"/><ellipse cx="50" cy="57" rx="37" ry="33" fill="#f79a3c" stroke="#8a4510" stroke-width="3"/><path d="M50 25v13M39 27l3 10M61 27l-3 10" stroke="#c9671a" stroke-width="5" stroke-linecap="round"/><ellipse cx="50" cy="69" rx="18" ry="13" fill="#fff3e2"/>${eye(34, 53, 6)}${eye(66, 53, 6)}<path d="M45 62h10l-5 6Z" fill="#e8596b"/><path d="M50 68q-5 8-11 3M50 68q5 8 11 3" fill="none" stroke="#8a4510" stroke-width="2.6" stroke-linecap="round"/><path d="M6 60l18 2M7 72l17-3M94 60l-18 2M93 72l-17-3" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`),
    mouse: svg(`<path d="M50 84q28 14 36-4" fill="none" stroke="#e79aa5" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="30" r="19" fill="#b9c0cf" stroke="#5d667c" stroke-width="3"/><circle cx="76" cy="30" r="19" fill="#b9c0cf" stroke="#5d667c" stroke-width="3"/><circle cx="24" cy="30" r="11" fill="#ffc2cf"/><circle cx="76" cy="30" r="11" fill="#ffc2cf"/><path d="M50 26c24 0 34 16 34 32S66 88 50 88 16 74 16 58s10-32 34-32Z" fill="#d3d8e4" stroke="#5d667c" stroke-width="3"/>${eye(36, 54, 6)}${eye(64, 54, 6)}<ellipse cx="50" cy="68" rx="6" ry="5" fill="#f0748c"/><path d="M50 73v6" stroke="#5d667c" stroke-width="2.5"/><path d="M45 78h10v7H45Z" fill="#fff" stroke="#5d667c" stroke-width="1.6"/>`),
    dog: svg(`<path d="M22 24Q4 30 10 60q8 10 18 2ZM78 24q18 6 12 36-8 10-18 2Z" fill="#8a5a34" stroke="#4a2c14" stroke-width="3"/><ellipse cx="50" cy="52" rx="33" ry="35" fill="#f4dcb4" stroke="#4a2c14" stroke-width="3"/><path d="M56 20q26 4 24 30-12 10-22-4-5-12-2-26Z" fill="#b57a48"/><ellipse cx="50" cy="69" rx="19" ry="14" fill="#fffaf0"/>${eye(36, 48, 6)}${eye(64, 48, 6)}<ellipse cx="50" cy="61" rx="8" ry="6" fill="#2b1a12"/><path d="M50 67v5q-5 6-11 2M50 72q5 6 11 2" fill="none" stroke="#4a2c14" stroke-width="2.6" stroke-linecap="round"/><path d="M46 77h9q0 10-4.500 10T46 77Z" fill="#f0748c"/>`),
    rabbit: svg(`<path d="M30 46Q16 4 32 3q14 1 13 38ZM70 46Q84 4 68 3q-14 1-13 38Z" fill="#fff" stroke="#8d7b74" stroke-width="3"/><path d="M33 36Q26 12 33 11q7 2 6 26ZM67 36q7-24 0-25-7 2-6 26Z" fill="#ffc2cf"/><ellipse cx="50" cy="64" rx="34" ry="30" fill="#fff" stroke="#8d7b74" stroke-width="3"/>${eye(35, 60, 6)}${eye(65, 60, 6)}<path d="M45 69h10l-5 6Z" fill="#f0748c"/><path d="M50 75q-5 7-10 2M50 75q5 7 10 2" fill="none" stroke="#8d7b74" stroke-width="2.6" stroke-linecap="round"/><circle cx="25" cy="71" r="6" fill="#ffc2cf99"/><circle cx="75" cy="71" r="6" fill="#ffc2cf99"/>`),
    home: svg(`<path d="M68 16h12v24H68Z" fill="#a9583f"/><path d="M18 46h64v46H18Z" fill="#fff1d2" stroke="#7a4a2a" stroke-width="3"/><path d="M50 10 94 50H6Z" fill="#4e9fd1" stroke="#25577a" stroke-width="3" stroke-linejoin="round"/><path d="M40 92V70q10-14 20 0v22Z" fill="#8f5a30" stroke="#5a3519" stroke-width="2.5"/><circle cx="56" cy="80" r="2" fill="#ffe08a"/><path d="M24 56h12v12H24ZM64 56h12v12H64Z" fill="#bfe6ff" stroke="#7a4a2a" stroke-width="2.5"/>`),
    tree: svg(`<ellipse cx="50" cy="88" rx="30" ry="8" fill="#0003"/><path d="M44 66h12v22H44Z" fill="#8a5a32"/><circle cx="50" cy="34" r="24" fill="#4da447"/><circle cx="30" cy="50" r="20" fill="#3f8f3c"/><circle cx="70" cy="50" r="20" fill="#378338"/><circle cx="50" cy="55" r="20" fill="#47993f"/><circle cx="42" cy="28" r="10" fill="#83cc6e"/><circle cx="30" cy="48" r="3.500" fill="#f2564f"/><circle cx="62" cy="40" r="3.500" fill="#f2564f"/><circle cx="54" cy="60" r="3.500" fill="#f2564f"/>`)
  };
}
