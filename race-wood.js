// 나무 조각 맞추기: 동물 모양 홈에 나무 조각을 끌어다 채운다
{
  // 윤곽(100×100)은 직접 그린 점이다. 점 사이를 둥글게 깎아 쓴다
  const SHAPES = {
    고래:[[4,46],[8,34],[20,26],[36,22],[52,26],[64,36],[74,46],[82,40],[82,28],[76,18],[88,20],[92,28],[98,18],[99,32],[94,44],[92,58],[84,70],[70,78],[50,82],[28,80],[12,72],[5,60]],
    오리:[[8,28],[18,26],[20,16],[30,8],[42,8],[51,16],[52,28],[48,40],[52,48],[66,48],[80,44],[92,34],[97,40],[95,58],[86,74],[70,84],[46,86],[28,80],[18,66],[20,50],[26,42],[18,36],[8,35]],
    고양이:[[14,8],[26,16],[40,16],[52,6],[56,22],[56,38],[50,46],[62,54],[72,68],[76,76],[84,66],[82,50],[86,40],[95,44],[96,62],[90,82],[78,94],[56,95],[30,95],[18,92],[20,76],[24,60],[20,48],[11,38],[10,22]],
    코끼리:[[10,92],[4,80],[5,60],[8,44],[14,30],[26,20],[40,18],[52,22],[64,18],[80,20],[92,30],[97,46],[96,64],[94,92],[78,92],[76,76],[58,76],[56,92],[40,92],[38,72],[28,66],[20,64],[18,76],[20,84],[18,93]],
    토끼:[[28,4],[38,6],[42,22],[46,8],[56,4],[59,16],[54,32],[62,40],[62,50],[74,52],[88,62],[95,74],[92,92],[74,95],[44,95],[24,94],[26,84],[36,76],[34,62],[22,56],[16,46],[20,36],[30,30],[26,18]],
    사슴:[[16,26],[10,12],[18,4],[24,14],[34,12],[40,4],[46,14],[42,26],[48,36],[54,48],[74,48],[88,46],[93,38],[97,48],[92,60],[92,94],[80,94],[78,76],[58,76],[54,94],[41,94],[38,72],[30,54],[26,44],[12,44],[4,38],[8,30]],
    거북이:[[3,40],[8,28],[20,26],[28,36],[38,24],[56,20],[74,26],[86,40],[90,52],[98,60],[92,66],[86,66],[88,82],[74,84],[70,70],[46,70],[44,84],[30,84],[28,66],[20,54],[8,50]],
    공룡:[[6,18],[14,8],[30,6],[42,12],[44,26],[42,38],[52,40],[68,46],[80,60],[88,74],[98,84],[96,91],[82,88],[72,80],[70,94],[56,94],[54,80],[44,80],[42,94],[28,94],[28,76],[24,58],[16,60],[14,52],[24,46],[26,34],[10,32]]};
  const EYE = { 고래: [20, 48], 오리: [30, 21], 고양이: [[24, 29], [44, 29]], 코끼리: [20, 42], 토끼: [33, 43], 사슴: [22, 27], 거북이: [14, 39], 공룡: [22, 19] };
  const smooth = p => { for (let k = 0; k < 3; k++) { const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; q.push([a[0] * .78 + b[0] * .22, a[1] * .78 + b[1] * .22], [a[0] * .22 + b[0] * .78, a[1] * .22 + b[1] * .78]); }); p = q; } return p; };
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // 칸마다 윤곽 안에 든 넓이와, 이웃 칸과 살이 이어졌는지를 잰다
  function grid(name, n) {
    const p = smooth(SHAPES[name]), c = 100 / n, area = [], link = (i, j) => { const ax = i % n, ay = (i - ax) / n, right = j === i + 1; let k = 0; for (let t = 0; t < 10; t++) { const f = (t + .5) / 10; if (right ? inside(p, (ax + 1) * c, (ay + f) * c) : inside(p, (ax + f) * c, (ay + 1) * c)) k++; } return k; };
    for (let i = 0; i < n * n; i++) { const x = i % n, y = (i - x) / n; let k = 0; for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) if (inside(p, (x + (a + .5) / 10) * c, (y + (b + .5) / 10) * c)) k++; area.push(k / 100); }
    const L = []; for (let i = 0; i < n * n; i++) { if (!area[i]) continue; if (i % n < n - 1 && area[i + 1]) { const k = link(i, i + 1); if (k) L.push([i, i + 1, k]); } if (i < n * n - n && area[i + n]) { const k = link(i, i + n); if (k) L.push([i, i + n, k]); } }
    return { area, L };
  }
  const shapeKey = (area, n, pc) => pc.every(i => area[i] > .995) ? (x0 => pc.map(i => i - x0).join())(Math.min(...pc)) : ''; // 네모반듯하고 똑같이 생긴 조각끼리는 자리를 바꿔 놓아도 된다
  RACE.games.blocks = {
    check(P) { // 시험용: 조각이 윤곽을 빠짐없이, 겹치지 않게 덮는지
      const { area } = grid(P.name, P.n), all = P.pcs.flat(); if (new Set(all).size !== all.length || area.some((a, i) => a > .03 && !all.includes(i))) throw 'hole ' + P.name; return P.pcs.length;
    },
    make(r, lv) {
      const names = Object.keys(SHAPES), name = names[Math.floor(r() * names.length)], n = [0, 6, 8, 9][lv], want = [0, 6, 10, 14][lv], { area, L } = grid(name, n);
      let pcs = []; area.forEach((a, i) => { if (a > .01) pcs.push([i]); });
      const size = p => p.reduce((s, i) => s + area[i], 0), near = (a, b) => L.reduce((s, [i, j, k]) => s + ((a.includes(i) && b.includes(j)) || (a.includes(j) && b.includes(i)) ? k : 0), 0);
      const join = (a, b) => { pcs = pcs.filter(p => p !== a && p !== b); pcs.push(a.concat(b).sort((x, y) => x - y)); };
      for (; ;) { // 아주 얇은 부스러기는 가장 넓게 맞닿은 이웃에 붙인다
        const s = pcs.filter(p => size(p) < .4).sort((a, b) => size(a) - size(b)).map(p => [p, pcs.filter(q => q !== p).map(q => [q, near(p, q)]).sort((a, b) => b[1] - a[1])[0]]).find(x => x[1] && x[1][1] > 0);
        if (!s) break; join(s[0], s[1][0]);
      }
      while (pcs.length > want) { // 작은 조각부터 이웃과 합쳐 알맞은 수로 만든다
        const o = pcs.map(p => [p, size(p) + r() * 1.2]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
        const a = o.find(p => pcs.some(q => q !== p && near(p, q) > 3)); if (!a) break;
        join(a, pcs.filter(q => q !== a && near(a, q) > 3).map(q => [q, size(q) + r() * 1.2]).sort((x, y) => x[1] - y[1])[0][0]);
      }
      pcs = pcs.filter(p => size(p) >= .1);
      return { name, n, pcs: RACE.shuffle(pcs, r) };
    },
    start: P => P.pcs.map(() => -1), // 조각마다 놓인 자리 번호 (-1은 아직 상자에)
    pct: (P, s) => s.filter(v => v >= 0).length / s.length * 100,
    mount(box, R) {
      const { name, n, pcs } = R.P, c = 100 / n, sil = 'M' + smooth(SHAPES[name]).map(a => a.map(v => v.toFixed(2)).join()).join('L') + 'Z', area = grid(name, n).area, key = pcs.map(p => shapeKey(area, n, p));
      const bb = pcs.map(p => { const x = p.map(i => i % n), y = p.map(i => Math.floor(i / n)); return [Math.min(...x) * c, Math.min(...y) * c, (Math.max(...x) + 1) * c, (Math.max(...y) + 1) * c]; });
      const rects = p => p.map(i => `<rect x="${i % n * c - .05}" y="${Math.floor(i / n) * c - .05}" width="${c + .1}" height="${c + .1}"/>`).join('');
      const edges = p => { let a = '', b = '', g = ''; p.forEach(i => { const x = i % n * c, y = Math.floor(i / n) * c, has = (d, ok) => ok && p.includes(i + d); (has(-n, true) ? 0 : a += `M${x} ${y}h${c}`); (has(-1, i % n) ? 0 : a += `M${x} ${y}v${c}`); (has(n, true) ? g += `M${x} ${y + c}h${c}` : b += `M${x} ${y + c}h${c}`); (has(1, i % n < n - 1) ? g += `M${x + c} ${y}v${c}` : b += `M${x + c} ${y}v${c}`); }); return `<path d="${g}" stroke="#7a4a1c" stroke-opacity=".38" stroke-width=".5"/><path d="${g}" transform="translate(.45 .45)" stroke="#fff" stroke-opacity=".4" stroke-width=".4"/><path d="${a}" stroke="#fff3d6" stroke-opacity=".85" stroke-width="1.5"/><path d="${b}" stroke="#5a3210" stroke-opacity=".75" stroke-width="1.6"/>`; };
      const TONE = ['#ffffff00', '#a8622e66', '#fff0cc66', '#7f441c59', '#d9965244'], eyes = [].concat(Array.isArray(EYE[name][0]) ? EYE[name] : [EYE[name]]);
      const cuts = pcs.map(edges).join('');
      box.innerHTML = `<div class="wk"><div class="wk-board"><svg viewBox="-5 -5 110 110"><defs><clipPath id="wdS"><path d="${sil}"/></clipPath><filter id="wdIn" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter></defs>
        <path d="${sil}" fill="none" stroke="#fff0cf" stroke-width="2.4" transform="translate(.7 1)" opacity=".7"/><path d="${sil}" fill="#4b2a13" stroke="#3a1e0c" stroke-width="1.2"/>
        <g clip-path="url(#wdS)"><path d="${Array.from({ length: n - 1 }, (_, i) => `M${(i + 1) * c} 0V100M0 ${(i + 1) * c}H100`).join('')}" stroke="#7a4a26" stroke-width=".4" opacity=".6"/>${R.lv === 1 ? `<g opacity=".38" fill="none">${cuts}</g>` : ''}<path d="${sil}" fill="none" stroke="#1d0d04" stroke-width="5" filter="url(#wdIn)" opacity=".85"/></g></svg></div><div class="wk-tray"></div>
        ${pcs.map((p, i) => { const [x, y, X, Y] = bb[i]; return `<svg class="wk-p" data-p="${i}" viewBox="${x - 2} ${y - 2} ${X - x + 4} ${Y - y + 4}"><defs><clipPath id="wdC${i}">${rects(p)}</clipPath></defs><g clip-path="url(#wdC${i})"><g clip-path="url(#wdS)"><image href="img/bg/wood-light.webp" x="${-10 - i * 7 % 30}" y="${-10 - i * 13 % 30}" width="150" height="150" preserveAspectRatio="xMidYMid slice"/><rect width="100" height="100" fill="${TONE[i % 5]}"/><g fill="none">${edges(p)}</g></g><path d="${sil}" fill="none" stroke="#5a3210" stroke-width="1.5"/></g></svg>`; }).join('')}
        <svg class="wk-eye" viewBox="-5 -5 110 110">${eyes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.7" fill="#2a1608"/><circle cx="${x - .8}" cy="${y - .9}" r=".9" fill="#fff"/>`).join('')}</svg></div>`;
      const root = box.firstChild, bd = root.querySelector('.wk-board'), tray = root.querySelector('.wk-tray'), E = [...root.querySelectorAll('.wk-p')], eye = root.querySelector('.wk-eye');
      let u = 3, bx = 0, by = 0, ts = .5, drag = null, slot = [];
      const home = i => [bx + (bb[i][0] - 2) * u, by + (bb[i][1] - 2) * u];
      const put = (i, x, y, k) => { E[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k})`; };
      const draw = () => {
        const W = tray.offsetWidth - 16, H = tray.offsetHeight - 12, left = pcs.map((_, i) => i).filter(i => R.s[i] < 0), w = i => (bb[i][2] - bb[i][0] + 4) * u, h = i => (bb[i][3] - bb[i][1] + 4) * u;
        let rows; for (ts = .72; ts > .2; ts -= .03) { rows = []; let row = null; for (const i of left) { const a = w(i) * ts + 8; if (!row || row.w + a > W) rows.push(row = { w: 0, h: 0, a: [] }); row.a.push(i); row.w += a; row.h = Math.max(row.h, h(i) * ts); } if (rows.reduce((s, r) => s + r.h + 6, 0) <= H && rows.every(r => r.w <= W + 8)) break; }
        slot = []; let y = tray.offsetTop + 6 + (H - rows.reduce((s, r) => s + r.h + 6, 0)) / 2;
        for (const r of rows) { let x = tray.offsetLeft + 8 + (W - r.w) / 2 + 4; for (const i of r.a) { slot[i] = [x, y + (r.h - h(i) * ts) / 2, w(i) * ts, h(i) * ts]; x += w(i) * ts + 8; } y += r.h + 6; }
        pcs.forEach((_, i) => { if (drag && drag.i === i) return; const on = R.s[i] >= 0; E[i].classList.toggle('set', on); if (on) put(i, ...home(R.s[i]), 1); else put(i, slot[i][0], slot[i][1], ts); });
        eye.classList.toggle('on', !left.length);
      };
      const size = () => {
        const W = box.clientWidth, H = box.clientHeight, b = Math.floor(Math.min(W - 20, H * .66, 560)), th = Math.min(H - b - 18, 300);
        root.style.cssText = `width:${Math.min(W - 16, 620)}px;height:${b + th + 12}px`; bd.style.cssText = `width:${b}px;height:${b}px`; tray.style.height = th + 'px';
        u = b / 110; bx = bd.offsetLeft + 5 * u; by = bd.offsetTop + 5 * u; eye.style.cssText = `width:${b}px;height:${b}px;left:${bd.offsetLeft}px;top:${bd.offsetTop}px`;
        E.forEach((e, i) => { e.style.width = (bb[i][2] - bb[i][0] + 4) * u + 'px'; e.style.height = (bb[i][3] - bb[i][1] + 4) * u + 'px'; }); root.style.setProperty('--dt', R.ms(200) + 'ms'); draw();
      };
      const pt = e => { const q = root.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
      const follow = e => { const [x, y] = pt(e), i = drag.i, w = E[i].clientWidth || parseFloat(E[i].style.width), h = parseFloat(E[i].style.height); drag.x = x - w / 2; drag.y = y - h / 2 - (drag.touch ? h / 2 + 26 : 0); put(i, drag.x, drag.y, 1); };
      root.addEventListener('pointerdown', e => {
        if (R.idle || drag) return; const [x, y] = pt(e); let b = null; // 손가락에서 가장 가까운 상자 속 조각을 집는다
        slot.forEach((q, i) => { if (!q || R.s[i] >= 0) return; const dx = Math.max(q[0] - x, 0, x - q[0] - q[2]), dy = Math.max(q[1] - y, 0, y - q[1] - q[3]), d = Math.hypot(dx, dy) * 9 + Math.hypot(q[0] + q[2] / 2 - x, q[1] + q[3] / 2 - y); if (Math.hypot(dx, dy) < 16 && (!b || d < b[0])) b = [d, i]; });
        if (!b) return; e.preventDefault(); drag = { i: b[1], id: e.pointerId, touch: e.pointerType === 'touch' }; try { root.setPointerCapture(e.pointerId); } catch {}
        E[b[1]].classList.add('drag'); R.sfx('woodPick'); follow(e);
      });
      root.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) follow(e); });
      const end = e => {
        if (!drag || e.pointerId !== drag.id) return; const d = drag, i = d.i; drag = null; E[i].classList.remove('drag');
        let hit = -1, bd2 = c * u * .62; if (e.type === 'pointerup' && !R.idle) pcs.forEach((_, j) => { if (R.s.includes(j) || !(j === i || (key[i] && key[i] === key[j]))) return; const q = home(j), t = Math.hypot(q[0] - d.x, q[1] - d.y); if (t < bd2) { bd2 = t; hit = j; } });
        if (hit < 0) { const over = d.y + parseFloat(E[i].style.height) / 2 < bd.offsetTop + bd.offsetHeight; R.sfx(over ? 'slideNo' : 'woodBack'); draw(); return; }
        R.mark(); R.s[i] = hit; draw(); setTimeout(() => { R.sfx('woodSet'); E[i].classList.remove('glow'); void E[i].getBoundingClientRect(); E[i].classList.add('glow'); }, R.ms(120)); R.change();
      };
      root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
      size();
      return { draw, size, home, slot: i => slot[i] };
    }
  };
  RACE.add('blocks', '나무 조각 맞추기', '🧩', '동물 모양 홈에 나무 조각 채우기', '아래 상자의 나무 조각을 끌어다 동물 모양 홈의 맞는 자리에 놓으세요. 조각은 돌리지 않아도 돼요. 홈을 빈틈없이 채우면 끝나요. 여럿이 하면 모두 같은 그림으로 겨루고, 먼저 다 채운 사람이 이겨요.'); MG.games.blocks.s = '나무 조각';
}
