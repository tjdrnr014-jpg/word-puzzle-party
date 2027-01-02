// 공 색깔 맞추기: 유리관 맨 위의 공을 옮겨 한 관에 한 가지 색만 모은다
{
  const CAP = 4, COL = ['#e8262d', '#ff8a14', '#ffd21c', '#27b43e', '#1fc4d8', '#2b62e8', '#8b35e0', '#f04bb4', '#8a5a2b', '#5b6675'];
  const run = t => { let k = 0; while (k < t.length && t[t.length - 1 - k] === t[t.length - 1]) k++; return k; };
  const full = t => t.length === CAP && run(t) === CAP;
  // from에서 to로 옮길 수 있는 공의 수. 같은 색이 이어져 있으면 들어가는 만큼 함께 간다
  const can = (s, a, b) => a === b || !s[a].length || s[b].length >= CAP || full(s[a]) || (s[b].length && s[b][s[b].length - 1] !== s[a][s[a].length - 1]) ? 0 : Math.min(run(s[a]), CAP - s[b].length);
  const pour = (s, a, b, n) => { for (let i = 0; i < n; i++) s[b].push(s[a].pop()); };
  // 끝까지 풀리는 길을 찾는다. 못 찾으면 null (그런 판은 내지 않는다)
  function solve(start, limit = 12000) {
    const seen = new Set(), path = []; let left = limit;
    const go = s => {
      if (s.every(t => !t.length || full(t))) return true;
      const key = s.map(t => t.join('')).sort().join('|'); if (seen.has(key) || --left < 0) return false; seen.add(key);
      const mv = [];
      for (let a = 0; a < s.length; a++) {
        let emp = false;
        for (let b = 0; b < s.length; b++) {
          const n = can(s, a, b); if (!n) continue;
          if (!s[b].length) { if (emp || run(s[a]) === s[a].length) continue; emp = true; }
          mv.push([a, b, n, (s[b].length ? 10 : 0) + (n === run(s[a]) ? 5 : 0) + n]);
        }
      }
      mv.sort((x, y) => y[3] - x[3]);
      for (const [a, b, n] of mv) { const t = s.map(q => q.slice()); pour(t, a, b, n); path.push([a, b]); if (go(t)) return true; path.pop(); }
      return false;
    };
    return go(start.map(t => t.slice())) ? path : null;
  }
  RACE.games.balls = {
    solve,
    make(r, lv) {
      const c = [0, 4, 7, 10][lv];
      for (let k = 0; ; k++) {
        const a = RACE.shuffle(Array.from({ length: c * CAP }, (_, i) => i % c), r), t = Array.from({ length: c + 2 }, (_, i) => a.slice(i * CAP, i * CAP + CAP));
        if (t.some(x => x.length && run(x) >= 3)) continue;
        if (solve(t)) return { c, t };
      }
    },
    start: P => P.t.map(t => t.slice()),
    pct: (P, s) => s.reduce((n, t) => { let k = 0; while (k < t.length && t[k] === t[0]) k++; return n + Math.max(0, k - 1); }, 0) / (P.c * (CAP - 1)) * 100,
    mount(box, R) {
      const N = R.P.t.length, cols = Math.ceil(N / 2);
      box.innerHTML = `<div class="bl">${Array.from({ length: N }, (_, i) => `<button class="bq-t" data-t="${i}" aria-label="${i + 1}번 관"></button>`).join('')}</div>`;
      const root = box.firstChild, T = [...root.children], B = R.s.map(t => t.map(mk));
      let D = 40, sel = -1;
      function mk(c) { const e = document.createElement('i'); e.className = 'bq-b'; e.style.setProperty('--c', COL[c]); e.c = c; root.appendChild(e); return e; }
      const at = (t, i) => { const r = Math.floor(t / cols), nr = r ? N - cols : cols, gap = root.clientWidth / cols, x = (root.clientWidth - gap * nr) / 2 + gap * (t - r * cols + .5) - D / 2, top = r * (D * 6.1) + D * 1.25; return [x, i < 0 ? top - D * 1.05 : top + D * (CAP - i - .62)]; };
      const tr = p => `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
      const caps = () => T.forEach((e, i) => { const f = full(R.s[i]); if (f && !e.classList.contains('full')) { e.classList.add('full'); e.style.setProperty('--c', COL[R.s[i][0]]); } else if (!f) e.classList.remove('full'); });
      const put = (t, i) => { B[t][i].style.transform = tr(at(t, i === B[t].length - 1 && t === sel ? -1 : i)); };
      const draw = () => { // 되돌리기 뒤: 같은 색 공끼리 짝지어 제자리로 보낸다
        sel = -1; const pool = B.flat(); R.s.forEach((t, a) => { B[a] = t.map((c, i) => { const keep = B[a] && B[a][i] && B[a][i].c === c && pool.includes(B[a][i]) ? B[a][i] : null; if (keep) pool.splice(pool.indexOf(keep), 1); return keep; }); });
        R.s.forEach((t, a) => t.forEach((c, i) => { if (!B[a][i]) B[a][i] = pool.splice(pool.findIndex(e => e.c === c), 1)[0]; B[a][i].getAnimations().forEach(x => x.cancel()); put(a, i); })); caps(); mark();
      };
      const mark = () => T.forEach((e, i) => { e.classList.toggle('sel', i === sel); e.classList.toggle('to', sel >= 0 && can(R.s, sel, i) > 0); });
      const size = () => {
        const w = Math.min(box.clientWidth - 12, 620); D = Math.floor(Math.min(w / cols / 1.32, (box.clientHeight - 8) / 12.1, 54));
        root.style.cssText = `width:${w}px;height:${D * 12}px;--d:${D}px;--dt:${R.ms(170)}ms`;
        T.forEach((e, i) => { const p = at(i, 0); e.style.transform = tr([p[0] - D * .09, p[1] - D * 3.38]); }); B.forEach((t, a) => t.forEach((_, i) => put(a, i)));
      };
      root.addEventListener('pointerdown', e => {
        if (R.idle) return; e.preventDefault();
        const q = root.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top; let t = -1, bd = 1e9; // 관 둘레를 눌러도 가장 가까운 관으로 본다
        for (let i = 0; i < N; i++) { const p = at(i, 1.5), dx = Math.abs(p[0] + D / 2 - x), dy = Math.abs(p[1] + D / 2 - y); if (dy < D * 3.1 && dx < bd && dx < D) { bd = dx; t = i; } }
        if (t < 0) return;
        const old = sel;
        if (old < 0) { if (!R.s[t].length || full(R.s[t])) { R.sfx('slideNo'); return; } sel = t; R.sfx('ballUp'); put(t, B[t].length - 1); mark(); return; }
        const n = can(R.s, old, t); sel = -1;
        if (!n) { put(old, B[old].length - 1); if (t !== old && R.s[t].length && !full(R.s[t])) { sel = t; R.sfx('ballUp'); put(t, B[t].length - 1); } else R.sfx(t === old ? 'ball' : 'slideNo', 0); mark(); return; }
        R.mark(); const from = B[old].length;
        for (let k = 0; k < n; k++) {
          const el = B[old].pop(), a = k ? at(old, from - 1 - k) : at(old, -1), i = B[t].length, z = at(t, i), m0 = at(old, -1), m1 = at(t, -1), dur = R.ms(430), wait = R.ms(k * 95), top = Math.min(m0[1], m1[1]) - D * .7, c = el.c;
          B[t].push(el); el.style.transform = tr(z); el.style.zIndex = 6;
          const an = el.animate([{ transform: tr(a) }, { transform: tr(m0), offset: k ? .2 : .04 }, { transform: tr([(m0[0] + m1[0]) / 2, top]), offset: .42, easing: 'ease-in' }, { transform: tr(m1), offset: .62, easing: 'ease-in' }, { transform: tr(z), offset: .86 }, { transform: tr([z[0], z[1] - D * .16]), offset: .93 }, { transform: tr(z) }], { duration: dur, delay: wait, fill: 'backwards' });
          an.onfinish = () => { el.style.zIndex = ''; }; setTimeout(() => R.sfx('ball', c), wait + dur * .86);
        }
        pour(R.s, old, t, n); mark();
        const done = full(R.s[t]), last = R.s.every(q => !q.length || full(q));
        setTimeout(() => { caps(); if (done) R.sfx('ballDone'); }, R.ms(430 + n * 95));
        if (last) setTimeout(() => R.change(), R.ms(700 + n * 95)); else R.change();
      });
      size(); draw();
      return { draw, size };
    }
  };
  RACE.add('balls', '공 색깔 맞추기', '🧪', '유리관마다 같은 색 공만 모으기', '관을 누르면 맨 위의 공이 떠오르고, 다른 관을 누르면 그리로 옮겨요. 빈 관이나 맨 위가 같은 색인 관에만 넣을 수 있어요. 모든 관을 한 가지 색으로 채우면 끝나요. 여럿이 하면 모두 같은 문제로 겨루고, 먼저 끝낸 사람이 이겨요.'); MG.games.balls.s = '공 색깔';
}
