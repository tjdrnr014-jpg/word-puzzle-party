// 꽃밭 채우기(칸 조각으로 빈칸 모두 채우기)와 숲길 잇기(길 조각으로 토끼를 집까지 잇기)
{
  // ---------- 꽃밭 채우기 ----------
  const S = { o1: '0,0', i2: '0,0 1,0', i3: '0,0 1,0 2,0', v3: '0,0 0,1 1,1', i4: '0,0 1,0 2,0 3,0', o4: '0,0 1,0 0,1 1,1', t4: '0,0 1,0 2,0 1,1', l4: '0,0 0,1 0,2 1,2', s4: '0,0 1,0 1,1 2,1', p5: '0,0 1,0 0,1 1,1 0,2', v5: '0,0 0,1 0,2 1,2 2,2', u5: '0,0 2,0 0,1 1,1 2,1' };
  const COL = { o1: '#f4f0ff', i2: '#c98a5a', i3: '#ff9f43', v3: '#d16ad8', i4: '#8d6e5b', o4: '#3fa34d', t4: '#f7cf3c', l4: '#35b8c9', s4: '#ea5455', p5: '#4b7be5', v5: '#f27aa5', u5: '#8fc93a' };
  const ORI = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, RACE.turns(v.split(' ').map(a => a.split(',').map(Number)), true)]));
  const SET = [null, [5, 4, ['o1', 'i2', 'i3', 'v3', 'o4', 't4', 'l4']], [6, 7, ['o1', 'i2', 'i3', 'v3', 'i4', 'o4', 't4', 'l4', 's4']], [7, 5, ['o1', 'i2', 'i3', 'v3', 'i4', 'o4', 't4', 'l4', 's4', 'p5', 'v5', 'u5']]];
  function plant(r, n, stones, kinds) { // 빈칸을 차례로 아무 조각이나 돌로 채워 본다. 다 채워지면 그때의 돌 자리가 문제다
    for (; ;) {
      const b = Array(n * n).fill(-1), left = kinds.map((_, i) => i), rock = [], put = []; let tries = 4000;
      const fill = () => {
        const at = b.indexOf(-1); if (at < 0) return !left.length; if (--tries < 0) return false; const x = at % n, y = Math.floor(at / n), opt = [];
        for (const i of left) ORI[kinds[i]].forEach((c, o) => { const dx = x - c[0][0]; if (c.every(([a, e]) => dx + a >= 0 && dx + a < n && y + e < n && b[(y + e) * n + dx + a] < 0)) opt.push([i, o, dx, r() - c.length * .12]); });
        if (rock.length < stones) opt.push([-1, 0, 0, r() * 2.4 - .8]); opt.sort((p, q) => p[3] - q[3]);
        for (const [i, o, dx] of opt) {
          if (i < 0) { b[at] = 99; rock.push(at); if (fill()) return true; rock.pop(); b[at] = -1; continue; }
          const c = ORI[kinds[i]][o], ks = c.map(([a, e]) => (y + e) * n + dx + a); ks.forEach(k => { b[k] = i; }); left.splice(left.indexOf(i), 1); put[i] = [o, dx, y];
          if (fill()) return true; ks.forEach(k => { b[k] = -1; }); left.push(i); if (tries < 0) return false;
        }
        return false;
      };
      if (fill()) return { rock, put };
    }
  }
  const flower = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map(a => `<circle r="11" cy="-14" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="8" fill="#ffd75e"/></g>`;
  const bed = (kind, c) => { const [hi, lo] = RACE.edges(c), col = COL[kind]; return c.map(([x, y]) => `<rect x="${x * 100 - .5}" y="${y * 100 - .5}" width="101" height="101" fill="${col}"/><rect x="${x * 100 + 9}" y="${y * 100 + 9}" width="82" height="82" rx="20" fill="#fff" opacity=".2"/>${flower(x * 100 + 50, y * 100 + 50, kind === 'o1' ? '#f27aa5' : '#fffdf5')}`).join('') + `<path d="${hi}" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round"/><path d="${lo}" stroke="#000" stroke-opacity=".34" stroke-width="8" stroke-linecap="round"/>`; };
  const rock = '<svg viewBox="0 0 100 100"><ellipse cx="52" cy="80" rx="36" ry="10" fill="#0004"/><path d="M14 66q-2-26 18-38 20-12 38 0 20 14 16 38-4 16-36 16T14 66Z" fill="#a9adb5" stroke="#5f646e" stroke-width="3"/><path d="M26 44q10-14 28-12" fill="none" stroke="#e6e9ee" stroke-width="7" stroke-linecap="round"/><path d="M60 62l12-4M34 66l8 4" stroke="#7d838e" stroke-width="4" stroke-linecap="round"/></svg>';
  RACE.games.garden = {
    plant, ORI,
    make(r, lv) { const [n, k, kinds] = SET[lv], g = plant(r, n, k, kinds); return { n, kinds, rock: g.rock, put: g.put, o: kinds.map(x => Math.floor(r() * ORI[x].length)) }; },
    start: P => P.o.map(o => [o, -1, -1]),
    pct: (P, s) => { let a = 0, all = 0; s.forEach((p, i) => { const k = ORI[P.kinds[i]][0].length; all += k; if (p[1] >= 0) a += k; }); return a / all * 100; },
    mount: (box, R) => RACE.poly(box, R, {
      n: R.P.n, O: R.P.kinds.map(k => ORI[k]), block: new Set(R.P.rock), pic: (i, c) => bed(R.P.kinds[i], c), tip: '조각을 누르면 돌아가요 · 끌어서 놓아요',
      back: `<div class="gd-cells" style="--n:${R.P.n}">${Array.from({ length: R.P.n ** 2 }, (_, i) => `<i>${R.P.rock.includes(i) ? rock : ''}</i>`).join('')}</div>`
    })
  };
  RACE.add('garden', '꽃밭 채우기', '🌷', '돌을 피해 꽃 조각으로 빈칸 채우기', '꽃 조각을 끌어다 꽃밭의 빈칸을 모두 채우세요. 상자에 있는 조각을 누르면 돌아가고 뒤집혀요. 꽃밭에 놓은 조각을 누르면 상자로 돌아와요. 돌이 있는 칸에는 놓을 수 없어요. 여럿이 하면 모두 같은 꽃밭으로 겨루고, 먼저 다 채운 사람이 이겨요.');

  // ---------- 숲길 잇기 ----------
  const X = RACE.DX, Y = RACE.DY, inN = (n, x, y) => x >= 0 && y >= 0 && x < n && y < n;
  // 토끼에서 집까지 이어지고 모든 조각을 지나는지. 돌려주는 값: [이어진 칸 수, 다 이었나]
  function trace(P, s) {
    const n = P.n, M = new Map(); let all = 0; P.pcs.forEach((c, i) => { all += c.length; const p = s[i]; if (p[1] >= 0) OR(P, i)[p[0]].forEach(([x, y, m]) => M.set((p[2] + y) * n + p[1] + x, m)); });
    let best = 0;
    for (let d = 0; d < 4; d++) {
      let x = P.a % n, y = Math.floor(P.a / n), e = d, k = 0;
      for (; ;) { x += X[e]; y += Y[e]; if (!inN(n, x, y)) break; const c = y * n + x; if (c === P.b) { if (k === all) return [k, true]; break; } const m = M.get(c), back = 1 << (e + 2) % 4; if (!m || !(m & back)) break; k++; e = [1, 2, 4, 8].indexOf(m & ~back); if (k > all) break; }
      best = Math.max(best, k);
    }
    return [best, false];
  }
  const OR = (P, i) => (P.pcs[i].O = P.pcs[i].O || RACE.turns(P.pcs[i], false));
  const trail = {
    trace, OR,
    make(r, lv) {
      const n = [0, 4, 5, 6][lv], want = [0, [2, 2, 3], [2, 3, 2, 3], [3, 2, 3, 2, 3, 3]][lv], len = want.reduce((a, b) => a + b, 0) + 2, trees = [0, 3, 6, 8][lv];
      for (; ;) {
        const w = [Math.floor(r() * n * n)], turns = []; 
        while (w.length < len) { const c = w[w.length - 1], o = RACE.shuffle([0, 1, 2, 3], r).filter(d => { const x = c % n + X[d], y = Math.floor(c / n) + Y[d]; return inN(n, x, y) && !w.includes(y * n + x); }); if (!o.length) break; const d = o[0]; turns.push(d); w.push((Math.floor(c / n) + Y[d]) * n + c % n + X[d]); }
        if (w.length < len || turns.filter((d, i) => i && d !== turns[i - 1]).length < len * .45) continue;
        const ax = w[0] % n, ay = Math.floor(w[0] / n), bx = w[len - 1] % n, by = Math.floor(w[len - 1] / n); if (Math.abs(ax - bx) + Math.abs(ay - by) < 2) continue;
        let k = 1; const cut = RACE.shuffle(want.slice(), r), pcs = [], put = []; // 길을 잘라 조각을 만든다
        for (const l of cut) { const c = []; for (let j = k; j < k + l; j++) c.push([w[j] % n, Math.floor(w[j] / n), 1 << (turns[j - 1] + 2) % 4 | 1 << turns[j]]); put.push([Math.min(...c.map(a => a[0])), Math.min(...c.map(a => a[1]))]); pcs.push(RACE.fixCells(c)); k += l; }
        const order = RACE.shuffle(cut.map((_, i) => i), r), free = RACE.shuffle(Array.from({ length: n * n }, (_, i) => i).filter(i => !w.includes(i)), r);
        const o = order.map(() => Math.floor(r() * 4));
        return { n, a: w[0], b: w[len - 1], tree: free.slice(0, trees), pcs: order.map(i => pcs[i]), put: order.map(i => put[i]), o };
      }
    },
    start: P => P.pcs.map((_, i) => [P.o[i] % OR(P, i).length, -1, -1]),
    pct: (P, s) => { const [k, ok] = trace(P, s); return ok ? 100 : Math.min(90, k / P.pcs.reduce((a, c) => a + c.length, 0) * 90); },
    mount(box, R) {
      const P = R.P, n = P.n, E = [[50, 0], [100, 50], [50, 100], [0, 50]];
      const road = c => c.map(([x, y, m]) => { const e = [0, 1, 2, 3].filter(d => m >> d & 1).map(d => [E[d][0] + x * 100, E[d][1] + y * 100]); return `M${e[0]}Q${x * 100 + 50} ${y * 100 + 50} ${e[1]}`; }).join('');
      const pic = (i, c) => { const [hi, lo] = RACE.edges(c), d = road(c); return c.map(([x, y, m]) => `<rect x="${x * 100 - .5}" y="${y * 100 - .5}" width="101" height="101" fill="#b9dc5c"/>${flower(x * 100 + (m & 2 ? 20 : 80), y * 100 + (m & 4 ? 20 : 80), ['#fff', '#ffb3c8', '#c5b3ff'][i % 3], .55)}`).join('') + `<g fill="none"><path d="${d}" stroke="#8a5f3a" stroke-width="42"/><path d="${d}" stroke="#d9ad78" stroke-width="32"/><path d="${d}" stroke="#f0d1a2" stroke-width="5" stroke-dasharray="3 17" stroke-linecap="round"/><path d="${hi}" stroke="#f3ffc4" stroke-width="6" stroke-linecap="round"/><path d="${lo}" stroke="#4d6b16" stroke-opacity=".7" stroke-width="7" stroke-linecap="round"/></g>`; };
      const v = RACE.poly(box, R, {
        n, O: P.pcs.map((_, i) => OR(P, i)), block: new Set([P.a, P.b, ...P.tree]), pic, tip: '조각을 모두 써서 이어요 · 누르면 돌아가요',
        back: `<div class="gd-cells wood" style="--n:${n}">${Array.from({ length: n * n }, (_, i) => `<i>${i === P.a ? RACE.pet.rabbit : i === P.b ? RACE.pet.home : P.tree.includes(i) ? RACE.pet.tree : ''}</i>`).join('')}</div>`
      });
      return v;
    }
  };
  RACE.games.trail = RACE.multi(trail, [2, 2, 1]);
  RACE.add('trail', '숲길 잇기', '🐰', '길 조각을 이어 토끼를 집까지', '길 조각을 끌어다 토끼와 집을 길로 이어 주세요. 조각을 누르면 돌아가고, 나무가 있는 칸에는 놓을 수 없어요. 주어진 조각을 모두 써야 해요. 길이 이어지면 다음 숲으로 넘어가요. 여럿이 하면 모두 같은 문제로 겨루고, 먼저 끝낸 사람이 이겨요.');
}
