// 강아지 골프: 잔디판을 밀고, 강아지가 공을 밀어 구멍에 넣는다. 문제는 race-bank.js에 있다
{
  const X = RACE.DX, Y = RACE.DY;
  // P = { m: 판마다 길 모양(3×3칸, 9비트), t: 판 자리(0~8), d: 강아지, b: 공, h: 구멍 } · 강아지·공·구멍은 판*9+칸이라 판과 함께 움직인다
  const xy = (t, c) => { const s = t[Math.floor(c / 9)], k = c % 9; return [s % 3 * 3 + k % 3, Math.floor(s / 3) * 3 + Math.floor(k / 3)]; };
  const next = (P, t, c, d) => { const [x0, y0] = xy(t, c), x = x0 + X[d], y = y0 + Y[d]; if (x < 0 || y < 0 || x > 8 || y > 8) return -1; const i = t.indexOf(Math.floor(y / 3) * 3 + Math.floor(x / 3)), k = y % 3 * 3 + x % 3; return i < 0 || !(P.m[i] >> k & 1) ? -1 : i * 9 + k; };
  const walk = (P, s) => { const q = [s.d], seen = new Set(q); for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) { const c = next(P, s.t, q[i], d); if (c >= 0 && c !== s.b && c !== P.h && !seen.has(c)) { seen.add(c); q.push(c); } } return seen; };
  const pushes = (P, s, near) => { const r = near || walk(P, s), out = []; if (s.b === P.h) return out; for (let d = 0; d < 4; d++) { const to = next(P, s.t, s.b, d), from = next(P, s.t, s.b, (d + 2) % 4); if (to >= 0 && from >= 0 && r.has(from)) out.push([d, to, from]); } return out; };
  const slides = (t, i) => [0, 1, 2, 3].filter(d => { const x = t[i] % 3 + X[d], y = Math.floor(t[i] / 3) + Y[d]; return x >= 0 && y >= 0 && x < 3 && y < 3 && !t.includes(y * 3 + x); });
  const moved = (t, i, d) => t.map((v, j) => j === i ? v + X[d] + 3 * Y[d] : v);
  // 판 밀기와 공 밀기를 한 번씩으로 세어 가장 짧은 길을 찾는다. 돌려주는 값: [수, 공을 민 수] 또는 null
  function solve(P, cap = 150000) {
    const key = (s, r) => s.t.join('') + '.' + Math.min(...r) + '.' + s.b, s0 = { t: P.t, d: P.d, b: P.b }, q = [[s0, 0, null, null]], seen = new Set();
    for (let i = 0; i < q.length; i++) {
      const [s, n] = q[i]; if (s.b === P.h) { const path = []; for (let z = q[i]; z[2]; z = z[2]) path.unshift(z[3]); return path; } const r = walk(P, s), k = key(s, r); if (seen.has(k)) continue; seen.add(k); if (seen.size > cap) return null;
      for (const [d, to] of pushes(P, s, r)) q.push([{ t: s.t, d: s.b, b: to }, n + 1, q[i], ['b', d]]);
      // 강아지가 어느 판에 서 있느냐에 따라 판이 움직인 뒤의 자리가 달라진다
      for (const on of new Set([...r].map(c => Math.floor(c / 9)))) { const d0 = [...r].find(c => Math.floor(c / 9) === on); for (let j = 0; j < s.t.length; j++) for (const d of slides(s.t, j)) q.push([{ t: moved(s.t, j, d), d: d0, b: s.b }, n + 1, q[i], ['t', j, d, d0]]); }
    }
    return null;
  }
  const turnSlot = k => (k % 3) * 3 + 2 - Math.floor(k / 3), flipSlot = k => Math.floor(k / 3) * 3 + 2 - k % 3; // 오른쪽으로 90도, 좌우 뒤집기
  const change = (P, f) => { const c = v => Math.floor(v / 9) * 9 + f(v % 9); return { m: P.m.map(m => { let o = 0; for (let k = 0; k < 9; k++) if (m >> k & 1) o |= 1 << f(k); return o; }), t: P.t.map(f), d: c(P.d), b: c(P.b), h: c(P.h) }; };
  const read = z => { const [m, t, d, b, h] = z.split(':').pop().split('/'); return { m: m.split(',').map(v => parseInt(v, 36)), t: [...t].map(Number), d: +d, b: +b, h: +h }; };
  const one = {
    solve, pushes, walk, slides, moved, next, read,
    save: P => [P.m.map(v => v.toString(36)).join(), P.t.join(''), P.d, P.b, P.h].join('/'),
    make(r, lv) { const L = RACE.BANK.golf[lv - 1]; let P = read(L[Math.floor(r() * L.length)]); const k = Math.floor(r() * 8); for (let i = 0; i < (k & 3); i++) P = change(P, turnSlot); return k > 3 ? change(P, flipSlot) : P; },
    start: P => ({ t: P.t.slice(), d: P.d, b: P.b }),
    pct: (P, s) => { if (s.b === P.h) return 100; const f = (t, b) => { const a = xy(t, b), h = xy(t, P.h); return Math.abs(a[0] - h[0]) + Math.abs(a[1] - h[1]); }, z = Math.max(1, f(P.t, P.b)); return Math.max(0, Math.min(80, (z - f(s.t, s.b)) / z * 80)); },
    mount(box, R) {
      const P = R.P, N = P.m.length;
      const face = m => { // 길은 파인 모래길, 나머지는 도톰한 잔디
        const on = (x, y) => x >= 0 && y >= 0 && x < 3 && y < 3 && m >> y * 3 + x & 1; let a = '', b = '', g = '';
        for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const X0 = x * 100, Y0 = y * 100; if (on(x, y)) { a += `<rect x="${X0 - .5}" y="${Y0 - .5}" width="101" height="101"/>`; if (y && !on(x, y - 1)) b += `<rect x="${X0}" y="${Y0}" width="100" height="20" fill="#3d6b22"/>`; if (x && !on(x - 1, y)) b += `<rect x="${X0}" y="${Y0}" width="9" height="100" fill="#3d6b2288"/>`; } else g += `<path d="M${X0 + 24} ${Y0 + 62}l6-16 6 16M${X0 + 62} ${Y0 + 36}l6-16 6 16" stroke="#a7d66d" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; }
        return `<svg viewBox="0 0 300 300"><rect width="300" height="300" rx="16" fill="#6fae3f"/>${g}<g fill="#eec98d">${a}</g>${b}<rect x="3" y="3" width="294" height="294" rx="14" fill="none" stroke="#3d6b22" stroke-width="6"/><path d="M8 290V14q0-6 6-6h276" fill="none" stroke="#c8ec94" stroke-width="5" opacity=".8"/></svg>`;
      };
      box.innerHTML = `<div class="gf"><div class="gf-in">${Array.from({ length: 9 }, (_, i) => `<i class="gf-s" style="left:${i % 3 * 100 / 3}%;top:${Math.floor(i / 3) * 100 / 3}%"></i>`).join('')}${P.m.map((m, i) => `<div class="gf-t" data-i="${i}">${face(m)}</div>`).join('')}
        <i class="gf-a hole"><svg viewBox="0 0 100 100"><ellipse cx="50" cy="56" rx="38" ry="34" fill="#22150c"/><ellipse cx="50" cy="50" rx="38" ry="32" fill="none" stroke="#fff" stroke-width="4" opacity=".7"/><path d="M50 54V-18" stroke="#f4f4f4" stroke-width="6" stroke-linecap="round"/><path d="M52-18 92-4 52 12Z" fill="#e5383b" stroke="#8f1d20" stroke-width="2"/></svg></i>
        <i class="gf-a ball"></i><i class="gf-a dog">${RACE.pet.dog}</i>${[0, 1, 2, 3].map(d => `<button class="gf-a go" data-d="${d}" aria-label="공 ${['위로', '오른쪽으로', '아래로', '왼쪽으로'][d]} 밀기"><svg viewBox="0 0 100 100" style="transform:rotate(${d * 90}deg)"><path d="M50 14 84 52H64v32H36V52H16Z"/></svg></button>`).join('')}</div></div>`;
      const inn = box.querySelector('.gf-in'), T = [...inn.querySelectorAll('.gf-t')], dog = inn.querySelector('.dog'), ball = inn.querySelector('.ball'), hole = inn.querySelector('.hole'), A = [...inn.querySelectorAll('.go')];
      let drag = null, lock = 0;
      const put = (e, c, ms) => { const [x, y] = xy(R.s.t, c); e.style.transitionDuration = R.ms(ms) + 'ms'; e.style.transform = `translate(${x * 100}%,${y * 100}%)`; };
      const arrows = () => { const l = R.won() ? [] : pushes(P, R.s); A.forEach((a, d) => { const p = l.find(x => x[0] === d); a.classList.toggle('on', !!p); if (p) put(a, p[1], 0); }); };
      const draw = (w, ms = 180) => { T.forEach((e, i) => { const s = R.s.t[i]; e.style.transitionDuration = R.ms(ms) + 'ms'; e.style.transform = `translate(${s % 3 * 100}%,${Math.floor(s / 3) * 100}%)`; }); put(dog, R.s.d, ms); put(ball, R.s.b, ms); put(hole, P.h, ms); ball.classList.toggle('in', R.s.b === P.h); arrows(); };
      const push = d => { const p = pushes(P, R.s).find(x => x[0] === d); if (!p) return; R.mark(); const far = p[2] !== R.s.d; R.s.d = p[2]; if (far) put(dog, p[2], 130); lock = Date.now() + R.ms(far ? 300 : 170); A.forEach(a => a.classList.remove('on')); // 강아지가 공 뒤로 가서 민다
        setTimeout(() => { draw('', 170); R.sfx('ball', 2); if (R.s.b === P.h) setTimeout(() => R.sfx('ballDone'), R.ms(200)); }, far ? R.ms(140) : 0); R.s.d = R.s.b; R.s.b = p[1]; R.change(far ? 600 : 450); };
      const slide = (i, d) => { if (!slides(R.s.t, i).includes(d)) { R.sfx('slideNo'); T[i].classList.remove('no'); void T[i].offsetWidth; T[i].classList.add('no'); return; } R.mark(); R.s.t = moved(R.s.t, i, d); R.sfx('slide', 1, R.ms(170) / 1000); draw(); R.change(); };
      const spot = e => { const q = inn.getBoundingClientRect(), x = Math.floor((e.clientX - q.left) / q.width * 9), y = Math.floor((e.clientY - q.top) / q.height * 9), i = x < 0 || y < 0 || x > 8 || y > 8 ? -1 : R.s.t.indexOf(Math.floor(y / 3) * 3 + Math.floor(x / 3)); return [i, i < 0 ? -1 : i * 9 + y % 3 * 3 + x % 3]; };
      inn.addEventListener('pointerdown', e => { if (R.idle || drag || Date.now() < lock) return; e.preventDefault(); const [i, c] = spot(e); if (i < 0) return; drag = { id: e.pointerId, i, c, x: e.clientX, y: e.clientY }; try { inn.setPointerCapture(e.pointerId); } catch {} });
      inn.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; if (Math.max(Math.abs(x), Math.abs(y)) < 18) return; const i = drag.i; drag = null; if (!R.idle) slide(i, Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0); });
      const end = e => {
        if (!drag || e.pointerId !== drag.id) return; const { i, c } = drag; drag = null; if (e.type !== 'pointerup' || R.idle) return;
        const p = pushes(P, R.s).find(x => x[1] === c); if (p) { push(p[0]); return; }
        if (c !== R.s.d && walk(P, R.s).has(c)) { R.mark(); R.s.d = c; R.sfx('hop'); put(dog, c, 180); arrows(); R.change(); return; }
        const l = slides(R.s.t, i); if (!(P.m[i] >> c % 9 & 1) && l.length === 1) slide(i, l[0]); // 갈 곳이 하나뿐인 판은 잔디를 눌러도 밀린다
      };
      inn.addEventListener('pointerup', end); inn.addEventListener('pointercancel', end);
      const size = () => { const w = Math.floor(Math.min(box.clientWidth - 30, box.clientHeight - 30, 540)); box.firstChild.style.setProperty('--w', Math.max(160, w) + 'px'); };
      size(); draw('', 0);
      return { draw, size, at: c => { const q = inn.getBoundingClientRect(), [x, y] = xy(R.s.t, c); return [q.left + (x + .5) * q.width / 9, q.top + (y + .5) * q.height / 9]; } };
    }
  };
  RACE.games.golf = RACE.multi(one, [2, 2, 1]);
  RACE.add('golf', '강아지 골프', '⛳', '잔디판을 밀고 공을 밀어 구멍에 쏙', '잔디판을 빈자리로 밀어 길을 이어요. 판 위의 공과 강아지도 함께 움직여요. 화살표를 누르면 강아지가 공 뒤로 가서 한 칸 밀어요. 길을 누르면 강아지가 걸어가요. 공이 구석에 끼면 [되돌리기]를 누르세요. 공을 구멍에 넣으면 끝나요. 여럿이 하면 모두 같은 코스로 겨루고, 먼저 끝낸 사람이 이겨요.');
}
