// 생쥐 몰기: 고양이를 움직여 생쥐를 굴로 몬다
{
  const X = RACE.DX, Y = RACE.DY;
  // 울타리 번호: 칸*2 = 칸의 오른쪽, 칸*2+1 = 칸의 아래쪽
  const wallId = (n, c, d) => d === 1 ? c * 2 : d === 2 ? c * 2 + 1 : d === 3 ? (c - 1) * 2 : (c - n) * 2 + 1;
  const wall = P => { if (!P.z) { P.z = new Uint8Array(P.n * P.n * 2); P.w.forEach(i => { P.z[i] = 1; }); } return P.z; };
  const step = (P, c, d) => { const n = P.n, x = c % n + X[d], y = Math.floor(c / n) + Y[d]; return x < 0 || y < 0 || x >= n || y >= n || wall(P)[wallId(n, c, d)] ? -1 : y * n + x; };
  // 고양이를 d쪽으로 한 칸. 생쥐 바로 옆(울타리 없음)에 서면 생쥐는 반대쪽으로 막힐 때까지 달린다
  // 돌려주는 값: [고양이, 생쥐], -1 = 막힘, -2 = 생쥐가 도망갈 데가 없어서 못 감
  function go(P, s, d) {
    const c = step(P, s[0], d); if (c < 0 || c === s[1]) return -1; let m = s[1];
    for (let e = 0; e < 4; e++) if (step(P, c, e) === m) { let k = 0; for (let t; m !== P.g && (t = step(P, m, e)) >= 0; k++) m = t; return k ? [c, m] : -2; }
    return [c, m];
  }
  function solve(P) { // 가장 짧은 걸음 수의 길 (없으면 null)
    const N = P.n * P.n, q = [[P.c, P.m]], from = new Map([[P.c * N + P.m, null]]);
    for (let i = 0; i < q.length; i++) { const s = q[i], k = s[0] * N + s[1]; if (s[1] === P.g) { const out = []; for (let t = k; from.get(t); t = from.get(t)[0]) out.unshift(from.get(t)[1]); return out; } for (let d = 0; d < 4; d++) { const t = go(P, s, d); if (typeof t === 'number') continue; const z = t[0] * N + t[1]; if (!from.has(z)) { from.set(z, [k, d]); q.push(t); } } }
    return null;
  }
  const one = {
    go, solve, step,
    make(r, lv) {
      const n = [0, 5, 6, 7][lv], [lo, hi] = [[], [5, 9], [10, 15], [16, 26]][lv], N = n * n; let best = null;
      for (let t = 0; t < 250; t++) {
        const P = { n, w: [], g: Math.floor(r() * N), c: Math.floor(r() * N), m: Math.floor(r() * N) }, k = Math.floor(N * (.3 + r() * .25)); if (P.g === P.c || P.g === P.m || P.c === P.m || [0, 1, 2, 3].some(d => step(P, P.c, d) === P.m)) continue;
        const ids = []; for (let c = 0; c < N; c++) { if (c % n < n - 1) ids.push(c * 2); if (c < N - n) ids.push(c * 2 + 1); } P.w = RACE.shuffle(ids, r).slice(0, k).sort((a, b) => a - b); P.z = null;
        const a = solve(P); if (!a) continue; let runs = 0, s = [P.c, P.m]; for (const d of a) { const z = go(P, s, d); if (z[1] !== s[1]) runs++; s = z; } // 생쥐가 여러 번 달리는 문제가 재미있다
        const gap = a.length < lo ? lo - a.length : a.length > hi ? a.length - hi : 0, v = runs * 2 - gap * 3; if (!best || v > best[0]) best = [v, P]; if (!gap && runs >= lv + 2) break;
      }
      return best[1];
    },
    start: P => [P.c, P.m],
    pct: (P, s) => { if (s[1] === P.g) return 100; const d = a => Math.abs(a % P.n - P.g % P.n) + Math.abs(Math.floor(a / P.n) - Math.floor(P.g / P.n)), z = d(P.m); return Math.max(0, Math.min(80, (z - d(s[1])) / z * 80)); },
    mount(box, R) {
      const P = R.P, n = P.n, at = (c, k = 1) => `left:${c % n * 100 / n}%;top:${Math.floor(c / n) * 100 / n}%`;
      box.innerHTML = `<div class="ms"><div class="ms-in" style="--n:${n}">${Array.from({ length: n * n }, (_, c) => `<button class="ms-c" data-c="${c}" style="${at(c)}" aria-label="${Math.floor(c / n) + 1}행 ${c % n + 1}열"></button>`).join('')}
        <i class="ms-hole" style="${at(P.g)}"><svg viewBox="0 0 100 100"><path d="M8 92V58a42 44 0 0 1 84 0v34Z" fill="#c98b52" stroke="#6b4020" stroke-width="4"/><path d="M26 92V62a24 27 0 0 1 48 0v30Z" fill="#2a160b"/><path d="M4 92h92" stroke="#6b4020" stroke-width="6" stroke-linecap="round"/><path d="M42 20h20l8 9-20 8Z" fill="#ffd34d" stroke="#a87410" stroke-width="2.500"/></svg></i>
        ${P.w.map(w => { const c = w >> 1, v = !(w & 1); return `<i class="ms-w ${v ? 'v' : 'h'}" style="left:${(c % n + (v ? 1 : 0)) * 100 / n}%;top:${(Math.floor(c / n) + (v ? 0 : 1)) * 100 / n}%"></i>`; }).join('')}
        <i class="ms-a mouse">${RACE.pet.mouse}</i><i class="ms-a cat">${RACE.pet.cat}</i></div></div><p class="cj-tip"></p>`;
      const root = box.firstChild, inn = root.firstChild, C = [...inn.querySelectorAll('.ms-c')], cat = inn.querySelector('.cat'), mouse = inn.querySelector('.mouse'), tip = box.querySelector('.cj-tip');
      const put = (e, c, ms) => { e.style.transitionDuration = R.ms(ms) + 'ms'; e.style.transform = `translate(${c % n * 100}%,${Math.floor(c / n) * 100}%)`; };
      const dirs = () => [0, 1, 2, 3].map(d => [d, step(P, R.s[0], d)]).filter(x => x[1] >= 0 && x[1] !== R.s[1]);
      const mark = () => { const to = R.won() ? [] : dirs().map(x => x[1]); C.forEach((e, c) => e.classList.toggle('can', to.includes(c))); mouse.classList.toggle('home', R.s[1] === P.g); };
      const draw = () => { put(cat, R.s[0], 150); put(mouse, R.s[1], 200); mark(); };
      const say = t => { tip.textContent = t; tip.classList.remove('on'); void tip.offsetWidth; tip.classList.add('on'); };
      inn.addEventListener('pointerdown', e => {
        const q = inn.getBoundingClientRect(), x = Math.floor((e.clientX - q.left) / q.width * n), y = Math.floor((e.clientY - q.top) / q.height * n); if (R.idle) return; e.preventDefault();
        const t = y * n + x, c = R.s[0], cx = c % n, cy = Math.floor(c / n); if (t === c) return;
        const d = x === cx ? (y > cy ? 2 : 0) : y === cy ? (x > cx ? 1 : 3) : -1; if (d < 0) { R.sfx('slideNo'); return; }
        const z = go(P, R.s, d); // 같은 줄의 먼 칸을 눌러도 그쪽으로 한 칸 간다
        if (typeof z === 'number') { R.sfx('slideNo'); if (z === -2) say('생쥐가 도망갈 곳이 없어요'); cat.classList.remove('no'); void cat.offsetWidth; cat.classList.add('no'); return; }
        R.mark(); const old = R.s[1]; R.s = z; R.sfx('hop'); put(cat, z[0], 150); mark(); let wait = 150;
        if (z[1] !== old) { const k = Math.abs(z[1] % n - old % n) + Math.abs(Math.floor(z[1] / n) - Math.floor(old / n)); wait = 130 + k * 95; setTimeout(() => R.sfx('beadScoop'), R.ms(70)); put(mouse, z[1], wait); }
        R.change(wait + 120);
      });
      const size = () => { const w = Math.floor(Math.min(box.clientWidth - 30, box.clientHeight - 30, 540)); root.style.setProperty('--w', Math.max(160, w) + 'px'); };
      size(); draw();
      return { draw, size, cell: c => { const q = inn.getBoundingClientRect(); return [q.left + (c % n + .5) * q.width / n, q.top + (Math.floor(c / n) + .5) * q.height / n]; } };
    }
  };
  RACE.games.mouse = RACE.multi(one, [3, 3, 2]);
  RACE.add('mouse', '생쥐 몰기', '🐭', '고양이로 생쥐를 굴까지 몰기', '고양이 옆의 칸을 누르면 한 칸 움직여요. 고양이가 바로 옆에 오면 생쥐는 반대쪽으로 막힐 때까지 달아나요. 울타리 너머에 있으면 생쥐가 모르고 가만히 있어요. 생쥐를 굴에 넣으면 다음 문제로 넘어가요. 여럿이 하면 모두 같은 문제로 겨루고, 먼저 끝낸 사람이 이겨요.');
}
