// 주차장 빼기: 지붕의 화살표 쪽이 비어 있는 차를 눌러 모두 내보낸다
{
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  const PAINT = ['#e5383b', '#2f7de1', '#37a34a', '#ff8c1a', '#8a4fd3', '#f4b400', '#19a5a0', '#e85d9a'];
  const cells = c => Array.from({ length: c.l }, (_, k) => [c.x + DX[c.d] * k, c.y + DY[c.d] * k]); // (x, y)가 꽁무니, d가 앞
  // 차 앞에 남은 빈칸 수와 막은 차 (막은 차가 없으면 -1)
  function ahead(P, s, i) {
    const c = P.cars[i], occ = new Map(); P.cars.forEach((q, j) => { if (s[j] && j !== i) cells(q).forEach(([x, y]) => occ.set(y * P.n + x, j)); });
    let x = c.x + DX[c.d] * c.l, y = c.y + DY[c.d] * c.l, k = 0;
    while (x >= 0 && y >= 0 && x < P.n && y < P.n) { const j = occ.get(y * P.n + x); if (j !== undefined) return [k, j]; k++; x += DX[c.d]; y += DY[c.d]; }
    return [k, -1];
  }
  RACE.games.cars = {
    ahead,
    check(P) { const s = P.cars.map(() => 1); let n = 0; for (let go = true; go;) { go = false; s.forEach((v, i) => { if (v && ahead(P, s, i)[1] < 0) { s[i] = 0; n++; go = true; } }); } if (s.some(v => v)) throw 'stuck'; return n; },
    // 나중에 나갈 차부터 세운다. 새로 세우는 차는 이미 선 차들에 막히지 않아야 하므로, 세운 반대 차례로 빼면 반드시 다 나간다
    make(r, lv) {
      const n = [0, 6, 7, 8][lv], want = [0, 11, 16, 22][lv]; let best = null;
      for (let t = 0; t < 24 || !best; t++) {
        const P = { n, cars: [] }, used = new Set();
        for (let k = 0; k < 1500 && P.cars.length < want; k++) {
          const c = { x: Math.floor(r() * n), y: Math.floor(r() * n), d: Math.floor(r() * 4), l: r() < .22 ? 3 : 2 }, q = cells(c);
          if (q.some(([x, y]) => x < 0 || y < 0 || x >= n || y >= n || used.has(y * n + x))) continue;
          P.cars.push(c); if (ahead(P, P.cars.map(() => 1), P.cars.length - 1)[1] >= 0) { P.cars.pop(); continue; }
          q.forEach(([x, y]) => used.add(y * n + x));
        }
        if (P.cars.length < want - 2) continue;
        const s = P.cars.map(() => 1), free = s.filter((_, i) => ahead(P, s, i)[1] < 0).length / P.cars.length; // 처음부터 나갈 수 있는 차가 적을수록 좋은 문제
        if (!best || free < best[0]) best = [free, P];
      }
      best[1].cars.forEach((c, i) => { c.c = Math.floor(r() * PAINT.length); c.k = c.l === 3 ? (r() < .6 ? 'bus' : 'truck') : c.c === 5 ? 'taxi' : 'car'; });
      return best[1];
    },
    start: P => P.cars.map(() => 1),
    pct: (P, s) => s.filter(v => !v).length / s.length * 100,
    mount(box, R) {
      const P = R.P, n = P.n, cv = document.createElement('canvas'), bg = document.createElement('canvas'), g = cv.getContext('2d'); cv.className = 'cj'; box.appendChild(cv);
      const tip = document.createElement('p'); tip.className = 'cj-tip'; box.appendChild(tip);
      let W = 0, H = 0, A = 20, B = 14, Z = 20, cx = 0, cy = 0, dpr = 1, raf = 0, stall = 0, moving = [], shake = [], q = g;
      const pr = (x, y, z = 0) => [cx + (x - y) * A, cy + (x + y) * B - z * Z];
      const poly = (pts, fill, stroke, w = 1) => { q.beginPath(); pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](p[0], p[1])); q.closePath(); if (fill) { q.fillStyle = fill; q.fill(); } if (stroke) { q.strokeStyle = stroke; q.lineWidth = w; q.lineJoin = 'round'; q.stroke(); } };
      const flat = (x0, y0, x1, y1, f, s, w) => poly([pr(x0, y0), pr(x1, y0), pr(x1, y1), pr(x0, y1)], f, s, w);
      const mix = (c, k) => { const v = parseInt(c.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k), f = s => Math.round((v >> s & 255) * (1 - a) + t * a); return `rgb(${f(16)},${f(8)},${f(0)})`; };
      // 방향이 자유로운 상자. f: 앞뒤 시작~끝, s: 좌우 반폭, z: 높이. 위쪽(top)은 안으로 좁힐 수 있다
      function solid(x, y, th, f0, f1, s, z0, z1, col, o = {}) {
        const c = Math.cos(th), d = Math.sin(th), P3 = (f, w, z) => pr(x + f * c - w * d, y + f * d + w * c, z), t0 = f0 + (o.in0 || 0), t1 = f1 - (o.in1 || 0), ts = s - (o.ins || 0);
        const lo = [[f0, -s], [f1, -s], [f1, s], [f0, s]], hi = [[t0, -ts], [t1, -ts], [t1, ts], [t0, ts]], N = [[d, -c], [c, d], [-d, c], [-c, -d]], lw = o.round === undefined ? A * .1 : o.round;
        N.forEach(([nx, ny], i) => { // 보는 쪽을 향한 옆면만
          if (nx + ny <= .02) return; const j = (i + 1) % 4, sh = nx > ny ? -.3 : -.12, k = mix(col, sh);
          const a = lo[i], b = lo[j], u = hi[j], v = hi[i], Q = (p0, p1, t, h) => { const l = [p0[0], p0[1]], m = [p1[0], p1[1]]; return P3(l[0] + (m[0] - l[0]) * t, l[1] + (m[1] - l[1]) * t, h); };
          poly([P3(...a, z0), P3(...b, z0), P3(...u, z1), P3(...v, z1)], k, k, lw);
          if (o.win) { const lerp = (e, f, t) => [e[0] + (f[0] - e[0]) * t, e[1] + (f[1] - e[1]) * t], M = (t, h) => { const e = lerp(a, b, t), m = lerp(v, u, t), w = lerp(e, m, h); return P3(w[0], w[1], z0 + (z1 - z0) * h); }, side = i % 2 === 0, m = side ? o.win : 1; for (let w = 0; w < m; w++) { const t0 = .08 + w * (.84 / m) + .02, t1 = .08 + (w + 1) * (.84 / m) - .02; poly([M(t0, o.wl || .18), M(t1, o.wl || .18), M(t1, o.wh || .86), M(t0, o.wh || .86)], side ? '#33475e' : '#3f5873'); poly([M(t0, o.wl || .18), M(t0 + (t1 - t0) * .35, o.wl || .18), M(t0 + (t1 - t0) * .65, o.wh || .86), M(t0 + (t1 - t0) * .3, o.wh || .86)], '#a9d4ef55'); } }
        });
        poly(hi.map(p => P3(...p, z1)), mix(col, o.top === undefined ? .14 : o.top), mix(col, o.top === undefined ? .2 : o.top), lw);
        return P3;
      }
      function car(c, x, y, th, lift = 0) { // (x, y)는 차 가운데
        const L = c.l / 2 - .1, col = c.k === 'truck' ? '#f2f2ee' : c.k === 'taxi' ? '#ffc21a' : PAINT[c.c], w = .34, C = Math.cos(th), S = Math.sin(th);
        const sh = [[-L, -w - .04], [L, -w - .04], [L, w + .04], [-L, w + .04]].map(([f, s]) => { const p = pr(x + f * C - s * S, y + f * S + s * C); return [p[0] + A * .12, p[1] + B * .18]; }); poly(sh, '#0000004d', '#0000004d', A * .16);
        const side = (S + C > 0 || true) && (-S + C > 0 ? 1 : -1); // 보이는 옆면 쪽 바퀴
        const wheel = f => { const p = pr(x + f * C - side * (w + .02) * S, y + f * S + side * (w + .02) * C, .13 + lift); q.fillStyle = '#191b20'; q.beginPath(); q.ellipse(p[0], p[1], A * .17, A * .19, 0, 0, 7); q.fill(); q.fillStyle = '#c9ced6'; q.beginPath(); q.ellipse(p[0], p[1], A * .075, A * .085, 0, 0, 7); q.fill(); };
        let F, zt;
        if (c.k === 'bus') { F = solid(x, y, th, -L, L, w, .16 + lift, .5 + lift, col); wheel(-L * .6); wheel(L * .62); F = solid(x, y, th, -L, L, w, .5 + lift, 1 + lift, col, { win: 5, wl: .12, wh: .8, ins: .02 }); zt = 1 + lift; }
        else if (c.k === 'truck') { F = solid(x, y, th, -L, L, w, .14 + lift, .34 + lift, '#565d68'); wheel(-L * .6); wheel(L * .66); const back = () => solid(x, y, th, -L, L * .38, w + .02, .34 + lift, 1.08 + lift, col), head = () => solid(x, y, th, L * .45, L, w - .02, .3 + lift, .8 + lift, PAINT[c.c], { win: 1, wl: .42, wh: .9, in1: .08 }); if (C + S > 0) { back(); head(); } else { head(); back(); } zt = 1.08 + lift; }
        else { F = solid(x, y, th, -L, L, w, .14 + lift, .46 + lift, col, { ins: .02, in0: .03, in1: .03 }); wheel(-L * .56); wheel(L * .58); F = solid(x, y, th, -L * .72, L * .42, w - .03, .46 + lift, .78 + lift, col, { win: 2, ins: .07, in0: .12, in1: .2, round: A * .06 }); zt = .78 + lift; if (c.k === 'taxi') solid(x, y, th, -.16, .02, .13, zt, zt + .13, '#fff7d6', { round: 1 }); }
        for (const s of [-1, 1]) { const f = C + S > 0 ? L : -L, p = F(f, s * (w - .09), .34 + lift); q.fillStyle = C + S > 0 ? '#fff6c4' : '#ff5a4d'; q.beginPath(); q.ellipse(p[0], p[1], A * .07, A * .06, 0, 0, 7); q.fill(); }
        // 지붕(보닛) 위 화살표: 어느 쪽으로 나가는지
        const m = c.k === 'truck' ? -.3 : c.k === 'bus' ? 0 : -.16, k = c.l === 3 ? .5 : .25, a = c.l === 3 ? .2 : .17, z = zt + .02, sh2 = c.k === 'taxi' ? .0 : 0;
        poly([[m - k + sh2, -.07], [m + k - a, -.07], [m + k - a, -.19], [m + k + .05, 0], [m + k - a, .19], [m + k - a, .07], [m - k + sh2, .07]].map(([f, s]) => F(f, s, z)), c.k === 'truck' || c.k === 'taxi' ? '#1f2937' : '#fff', c.k === 'truck' || c.k === 'taxi' ? '#ffffff88' : '#00000055', A * .035);
      }
      const tree = (x, y, k = 1) => { const p = pr(x, y), r = A * .62 * k; q.fillStyle = '#0003'; q.beginPath(); q.ellipse(p[0] + r * .3, p[1] + r * .1, r, r * .45, 0, 0, 7); q.fill(); q.fillStyle = '#8a5a32'; q.fillRect(p[0] - r * .13, p[1] - r * .9, r * .26, r); [[0, -1.9, 1, '#3f8f3c'], [-.45, -1.4, .75, '#4ea648'], [.45, -1.35, .72, '#3c8a3a'], [-.15, -2.1, .6, '#7cc968']].forEach(([a, b, s, c]) => { q.fillStyle = c; q.beginPath(); q.arc(p[0] + a * r, p[1] + b * r, r * s, 0, 7); q.fill(); }); };
      const house = (x, y, w, d, wall, roof) => { solid(x, y, 0, -w, w, d, 0, 1.5, wall, { win: 2, wl: .25, wh: .7, round: 1 }); solid(x, y, 0, -w - .15, w + .15, d + .15, 1.5, 2.5, roof, { in0: w * .5, in1: w * .5, ins: d * .75, round: 1 }); };
      function scene() {
        q = bg.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0);
        const gr = q.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9fd47f'); gr.addColorStop(1, '#7fbf63'); q.fillStyle = gr; q.fillRect(0, 0, W, H);
        q.fillStyle = '#ffffff22'; for (let i = 0; i < 70; i++) q.fillRect(i * 97 % W, i * 173 % H, 3, 2);
        const far = 40, walk = '#d9d6cc', road = '#5b6069';
        for (const o of [.35, 0]) { const c = o ? walk : road; flat(-far, -2 - o, n + 2 + o, o, c); flat(-o, -far, -2 - o, n + 2 + o, c); flat(-2 - o, n - o, far, n + 2 + o, c); flat(n - o, -2 - o, n + 2 + o, far, c); } // 둘레 길과 네 갈래 길
        q.strokeStyle = '#ffe08a'; q.lineWidth = Math.max(1.2, A * .07); q.setLineDash([A * .5, A * .45]); const ln = (a, b) => { q.beginPath(); q.moveTo(...a); q.lineTo(...b); q.stroke(); };
        ln(pr(-far, -1), pr(n + 1, -1)); ln(pr(-1, -far), pr(-1, n + 1)); ln(pr(-1, n + 1), pr(far, n + 1)); ln(pr(n + 1, -1), pr(n + 1, far)); q.setLineDash([]);
        for (let i = 0; i < 5; i++) { const t = .18 + i * .38; flat(-3.1, -2 + t, -2.3, -1.8 + t, '#fff'); flat(-2 + t, -3.1, -1.8 + t, -2.3, '#fff'); flat(n + 2.3, n + t, n + 3.1, n + .2 + t, '#fff'); flat(n + t, n + 2.3, n + .2 + t, n + 3.1, '#fff'); } // 건널목
        flat(-.12, -.12, n + .12, n + .12, '#f3f0e6'); flat(0, 0, n, n, '#484c55');
        q.strokeStyle = '#ffffff4d'; q.lineWidth = 1; for (let i = 1; i < n; i++) { ln(pr(i, 0), pr(i, n)); ln(pr(0, i), pr(n, i)); }
        const m = n + 2; house(-5.2, -5, 1.5, 1.2, '#f7e3c0', '#d8553f'); tree(-3.6, -5.6); tree(-5.8, -3.3, .9); tree(-4, -3.6, .8); tree(-8, -4, 1.1); tree(-4.4, -8.2, 1);
        tree(-6.6, .9, .8); house(-4.6, 2.6, 1.1, 1, '#f2cfa4', '#3f8fb5'); tree(-3, 4.6, .8); tree(-5.4, 4.9, .9);
        tree(.9, -6.6, .8); house(2.6, -4.6, 1, 1.1, '#fbe9d0', '#e08a2e'); tree(4.7, -3, .8); tree(4.9, -5.3, .9);
        tree(n - 2.2, m + 1.2, .8); tree(n - 3.4, m + 2.6, 1); tree(n - 1.1, m + 2.5, .8); tree(m + 1.2, n - 2.2, .8); tree(m + 2.6, n - 3.4, 1); tree(m + 2.5, n - 1.1, .8);
        tree(m + 1.3, m + 1.3, 1); tree(m + 2.8, m + 1.5, .85); tree(m + 1.5, m + 2.9, .85); tree(m + 3.4, m + 3.4, 1.15); tree(m + 5.4, m + 4.2, .9); tree(m + 4.2, m + 5.6, .95);
        q = g;
      }
      const mid = c => [c.x + .5 + DX[c.d] * (c.l - 1) / 2, c.y + .5 + DY[c.d] * (c.l - 1) / 2], TH = d => d * Math.PI / 2;
      // 나가는 길: 곧장 둘레 길까지 → 부드럽게 돌아 → 갈래 길로
      const TURN = { 0: 1, 1: 0, 2: 3, 3: 2 };
      function route(c, dist) {
        const [mx, my] = mid(c), d = c.d, e = TURN[d], lane = d < 2 ? n + 1 : -1, C = d % 2 ? [mx, lane] : [lane, my], r = .9, s1 = Math.abs(d % 2 ? C[1] - my : C[0] - mx) - r, arc = r * 1.62;
        if (dist <= s1) return [mx + DX[d] * dist, my + DY[d] * dist, TH(d)];
        if (dist <= s1 + arc) { const t = (dist - s1) / arc, a = [C[0] - DX[d] * r, C[1] - DY[d] * r], b = [C[0] + DX[e] * r, C[1] + DY[e] * r], u = 1 - t, vx = 2 * u * (C[0] - a[0]) + 2 * t * (b[0] - C[0]), vy = 2 * u * (C[1] - a[1]) + 2 * t * (b[1] - C[1]); return [u * u * a[0] + 2 * u * t * C[0] + t * t * b[0], u * u * a[1] + 2 * u * t * C[1] + t * t * b[1], Math.atan2(vy, vx)]; }
        const k = dist - s1 - arc + r; return [C[0] + DX[e] * k, C[1] + DY[e] * k, TH(e)];
      }
      function paint(now) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const L = []; P.cars.forEach((c, i) => {
          const mv = moving.find(m => m.i === i), sk = shake.find(m => m.i === i);
          if (!R.s[i] && !mv) return;
          let [x, y] = mid(c), th = TH(c.d), w = c.d % 2 ? .4 : c.l / 2, h = c.d % 2 ? c.l / 2 : .4;
          if (mv) { const t = (now - mv.t0) / mv.T; if (mv.back) { const k = t < .45 ? (t / .45) ** 2 : 1 - ((t - .45) / .55) * (2 - (t - .45) / .55); x += DX[c.d] * mv.gap * k; y += DY[c.d] * mv.gap * k; } else { [x, y, th] = route(c, mv.len * Math.min(1, t) ** 1.55); if (Math.abs(Math.sin(th)) > .7) { w = .4; h = c.l / 2; } else { w = c.l / 2; h = .4; } } }
          if (sk) { const t = (now - sk.t0) / sk.T; if (t > 0 && t < 1) { const k = Math.sin(t * 22) * .07 * (1 - t); x += k; y -= k; } }
          L.push({ c, x, y, th, x0: x - w, x1: x + w, y0: y - h, y1: y + h });
        });
        // 뒤에 있는 차부터 그린다
        const behind = (a, b) => a.x1 <= b.x0 + .05 || a.y1 <= b.y0 + .05 ? !(b.x1 <= a.x0 + .05 || b.y1 <= a.y0 + .05) || a.x + a.y < b.x + b.y : false;
        while (L.length) { let k = L.findIndex(a => !L.some(b => b !== a && behind(b, a))); if (k < 0) { k = 0; L.forEach((a, i) => { if (a.x + a.y < L[k].x + L[k].y) k = i; }); } const o = L.splice(k, 1)[0]; car(o.c, o.x, o.y, o.th); }
      }
      const loop = () => { const now = performance.now(); moving = moving.filter(m => now - m.t0 < m.T); shake = shake.filter(m => now - m.t0 < m.T); paint(now); raf = moving.length || shake.length ? requestAnimationFrame(loop) : 0; };
      const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
      const draw = () => { moving = []; shake = []; paint(performance.now()); };
      const size = () => {
        W = box.clientWidth; H = box.clientHeight; if (!W || !H) return; dpr = Math.min(2, devicePixelRatio || 1);
        A = Math.min((W - 8) / (2 * n + 1.1), H / ((2 * n + 7) * .74), 40); B = A * .74; Z = A * 1.02; cx = W / 2; cy = H / 2 - n * B + A * .2;
        for (const c of [cv, bg]) { c.width = W * dpr; c.height = H * dpr; } cv.style.cssText = `width:${W}px;height:${H}px`; scene(); draw();
      };
      const say = t => { tip.textContent = t; tip.classList.remove('on'); void tip.offsetWidth; tip.classList.add('on'); };
      const pick = (px, py) => { // 지붕 높이에서 먼저 찾고, 없으면 바닥에서, 그래도 없으면 가장 가까운 차
        let best = -1, bd = 1e9;
        P.cars.forEach((c, i) => { if (!R.s[i]) return; for (const [x, y] of cells(c)) for (const z of [.25, .7]) { const p = pr(x + .5, y + .5, z), d = Math.hypot((p[0] - px) / A, (p[1] - py) / A) + (z === .7 ? 0 : .08); if (d < bd) { bd = d; best = i; } } });
        return bd < 1 ? best : -1;
      };
      cv.addEventListener('pointerdown', e => {
        if (R.idle) return; e.preventDefault(); const now = performance.now(); if (now < stall) { R.sfx('slideNo'); return; }
        const r = cv.getBoundingClientRect(), i = pick(e.clientX - r.left, e.clientY - r.top); if (i < 0 || moving.some(m => m.i === i)) return;
        const [gap, by] = ahead(P, R.s, i);
        if (by >= 0) { const T = R.ms(360 + gap * 60); moving.push({ i, t0: now, T, back: true, gap: gap + .12 }); shake.push({ i: by, t0: now + T * .45, T: R.ms(380) }); stall = now + 1000; setTimeout(() => R.sfx('carBump'), T * .45); say('쿵! 앞이 막혔어요'); wake(); return; }
        R.mark(); R.s[i] = 0; const len = n + 15; moving.push({ i, t0: now, T: R.ms(1500), len }); R.sfx('carGo', P.cars[i].l); wake(); R.change();
      });
      size();
      return { draw, size, close: () => cancelAnimationFrame(raf), at: i => { const [x, y] = mid(P.cars[i]), p = pr(x, y, .7), r = cv.getBoundingClientRect(); return [r.left + p[0], r.top + p[1]]; } };
    }
  };
  RACE.add('cars', '주차장 빼기', '🚗', '막힌 차를 차례대로 내보내기', '차를 누르면 지붕의 화살표 쪽으로 나가요. 앞이 막힌 차를 누르면 쿵 부딪히고 1초 동안 멈춰요. 모든 차를 내보내면 끝나요. 여럿이 하면 모두 같은 주차장으로 겨루고, 먼저 다 뺀 사람이 이겨요.');
}
