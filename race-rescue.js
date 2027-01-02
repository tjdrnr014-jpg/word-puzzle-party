// 구급차 길 트기: 막고 있는 차를 앞뒤로 밀어 구급차를 오른쪽 출구로 내보낸다. 문제는 race-bank.js에 있다
{
  const N = 6, COL = ['#3b82e6', '#34a853', '#f59f00', '#8f56d8', '#0fa3a3', '#e8689f', '#8b6b4a', '#5c6b86'];
  // 차 = [세로인가, 길이, 줄, 처음 자리]. 0번이 구급차. 상태는 차마다의 자리
  const cells = (c, p) => Array.from({ length: c[1] }, (_, k) => c[0] ? (p + k) * N + c[2] : c[2] * N + p + k);
  const grid = (C, s, skip = -1) => { const g = new Int8Array(N * N).fill(-1); C.forEach((c, i) => { if (i !== skip) cells(c, s[i]).forEach(k => { g[k] = i; }); }); return g; };
  const range = (C, s, i) => { const g = grid(C, s, i), c = C[i], free = p => cells(c, p).every(k => g[k] < 0); let a = s[i], b = s[i]; while (a > 0 && free(a - 1)) a--; while (b < N - c[1] && free(b + 1)) b++; return [a, b]; };
  function solve(C, s0) { // 가장 적은 수로 나가는 길 [[차, 자리], ...]
    const key = s => s.reduce((a, v) => a * 5 + v, 0), q = [s0], from = new Map([[key(s0), null]]);
    for (const s of q) { const k0 = key(s); if (s[0] === N - 2) { const out = []; for (let k = k0; from.get(k); k = from.get(k)[0]) out.unshift(from.get(k)[1]); return out; } for (let c = 0; c < C.length; c++) { const [a, b] = range(C, s, c); for (let p = a; p <= b; p++) { const t = s.slice(); t[c] = p; const k = key(t); if (p !== s[c] && !from.has(k)) { from.set(k, [k0, [c, p]]); q.push(t); } } } }
    return null;
  }
  const read = z => z.split(':').pop().match(/.{4}/g).map(x => [...x].map(Number));
  const car = (i, c) => { // 오른쪽을 보는 차를 위에서 본 그림 (길이×100, 높이 100)
    const L = c[1] * 100, k = COL[i % COL.length], wheel = x => `<rect x="${x}" y="7" width="26" height="86" rx="7" fill="#22262e"/>`;
    if (!i) return `${wheel(30)}${wheel(142)}<rect x="8" y="13" width="184" height="74" rx="17" fill="#fff" stroke="#c9ced8" stroke-width="3"/><path d="M12 42H132M12 58H132" stroke="#e5383b" stroke-width="7"/><path d="M140 20h22q16 30 0 60h-22q10-30 0-60Z" fill="#4b6b8a"/><path d="M146 26h12q8 12 9 20h-17Z" fill="#a9d4ef"/><rect x="104" y="24" width="18" height="24" rx="5" fill="#ff4d4d" class="lamp a"/><rect x="104" y="52" width="18" height="24" rx="5" fill="#4d8dff" class="lamp b"/><circle cx="56" cy="50" r="24" fill="#fff" stroke="#e5383b" stroke-width="3"/><path d="M50 34h12v10h10v12H62v10H50V56H40V44h10Z" fill="#e5383b"/><path d="M184 26v12M184 62v12" stroke="#ffe27a" stroke-width="9" stroke-linecap="round"/>`;
    if (c[1] === 3) return `${wheel(34)}${wheel(92)}${wheel(238)}<rect x="6" y="10" width="206" height="80" rx="9" fill="${k}" stroke="#0005" stroke-width="3"/><path d="M40 14v72M74 14v72M108 14v72M142 14v72M176 14v72" stroke="#0002" stroke-width="5"/><path d="M12 18h194" stroke="#fff8" stroke-width="5" stroke-linecap="round"/><rect x="218" y="15" width="74" height="70" rx="15" fill="#f3f4f0" stroke="#0005" stroke-width="3"/><path d="M252 22h16q14 28 0 56h-16q8-28 0-56Z" fill="#3c5570"/><path d="M256 27h9q7 10 8 18h-14Z" fill="#a9d4ef"/><path d="M286 28v10M286 62v10" stroke="#ffe27a" stroke-width="8" stroke-linecap="round"/>`;
    return `${wheel(30)}${wheel(142)}<rect x="8" y="13" width="184" height="74" rx="25" fill="${k}" stroke="#0006" stroke-width="3"/><rect x="46" y="21" width="98" height="58" rx="17" fill="#2f4358"/><rect x="66" y="23" width="50" height="54" rx="11" fill="${k}"/><path d="M70 30h42" stroke="#fff9" stroke-width="6" stroke-linecap="round"/><path d="M122 27q14 10 15 20h-15Z" fill="#a9d4ef"/><path d="M184 29v11M184 60v11" stroke="#ffe9a0" stroke-width="9" stroke-linecap="round"/><path d="M15 32v10M15 58v10" stroke="#ff5a4d" stroke-width="7" stroke-linecap="round"/>`;
  };
  RACE.games.rescue = {
    solve, range, read,
    make(r, lv) { const L = RACE.BANK.rescue[lv - 1], C = read(L[Math.floor(r() * L.length)]); return { C: r() < .5 ? C : C.map(([v, l, n, p]) => v ? [v, l, n, N - l - p] : [v, l, N - 1 - n, p]), c: RACE.shuffle(COL.map((_, i) => i), r) }; },
    start: P => P.C.map(c => c[3]),
    pct(P, s) { // 처음보다 길이 얼마나 트였는지
      if (s[0] === N - 2) return 100; const y = P.C[0][2] * N, bad = s => { const g = grid(P.C, s); let b = (N - 2 - s[0]) * 4; for (let x = s[0] + 2; x < N; x++) if (g[y + x] >= 0) b += 22; return b; }, z = bad(P.C.map(c => c[3]));
      return Math.max(0, Math.min(90, (z - bad(s)) / z * 90));
    },
    mount(box, R) {
      const P = R.P, C = P.C, row = C[0][2];
      box.innerHTML = `<div class="rs" style="--row:${row}"><div class="rs-in"><i class="rs-gate">출구</i>${C.map((c, i) => `<div class="rs-c${c[0] ? ' v' : ''}${i ? '' : ' amb'}" data-i="${i}" style="--l:${c[1]};${c[0] ? `left:${c[2] * 100 / N}%;top:0` : `top:${c[2] * 100 / N}%;left:0`}"><svg viewBox="0 0 ${c[1] * 100} 100">${car(i && 1 + P.c[i % 8], c)}</svg></div>`).join('')}</div></div>`;
      const inn = box.querySelector('.rs-in'), E = [...inn.querySelectorAll('.rs-c')]; let u = 50, drag = null;
      const put = (i, p, ms = 150) => { E[i].style.transitionDuration = R.ms(ms) + 'ms'; E[i].style.transform = C[i][0] ? `translateY(${p * u}px)` : `translateX(${p * u}px)`; };
      const draw = () => { const out = R.s[0] === N - 2; C.forEach((_, i) => put(i, R.s[i])); E[0].classList.toggle('out', out); };
      inn.addEventListener('pointerdown', e => {
        if (R.idle || drag) return; const q = inn.getBoundingClientRect(), x = Math.floor((e.clientX - q.left) / u), y = Math.floor((e.clientY - q.top) / u), i = x < 0 || y < 0 || x >= N || y >= N ? -1 : grid(C, R.s)[y * N + x]; if (i < 0) return;
        e.preventDefault(); const [a, b] = range(C, R.s, i); drag = { i, a, b, id: e.pointerId, z: C[i][0] ? e.clientY : e.clientX, p: R.s[i], hit: false }; E[i].classList.add('hold'); try { inn.setPointerCapture(e.pointerId); } catch {}
      });
      inn.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const d = drag, want = R.s[d.i] + ((C[d.i][0] ? e.clientY : e.clientX) - d.z) / u; d.p = Math.max(d.a, Math.min(d.b, want)); const hit = want < d.a - .12 || want > d.b + .12; if (hit && !d.hit) R.sfx('slideNo'); d.hit = hit; put(d.i, d.p, 0); });
      const end = e => {
        if (!drag || e.pointerId !== drag.id) return; const d = drag, i = d.i; drag = null; E[i].classList.remove('hold'); let p = Math.round(d.p); if (e.type !== 'pointerup' || R.idle) { put(i, R.s[i]); return; }
        if (p === R.s[i] && Math.abs(d.p - p) < .05 && !d.hit && d.a + 1 === d.b) p = d.a === p ? d.b : d.a; // 한 칸만 움직일 수 있는 차는 눌러도 간다
        if (p === R.s[i]) { put(i, p); return; }
        R.mark(); R.s[i] = p; put(i, p); R.sfx('slide', C[i][1], R.ms(120) / 1000);
        if (!i && p === N - 2) { R.sfx('carGo', 2); setTimeout(() => E[0].classList.add('out'), R.ms(160)); setTimeout(() => R.change(), R.ms(900)); return; } R.change();
      };
      inn.addEventListener('pointerup', end); inn.addEventListener('pointercancel', end);
      const size = () => { u = Math.max(26, Math.floor(Math.min((box.clientWidth - 62) / N, (box.clientHeight - 44) / N, 88))); box.firstChild.style.setProperty('--u', u + 'px'); draw(); };
      size(); if (R.s[0] === N - 2 && !R.done) setTimeout(() => R.change(), 0);
      return { draw, size, at: (i, p) => { const q = inn.getBoundingClientRect(), c = C[i], m = (p + c[1] / 2) * u, z = (c[2] + .5) * u; return c[0] ? [q.left + z, q.top + m] : [q.left + m, q.top + z]; } };
    }
  };
  RACE.add('rescue', '구급차 길 트기', '🚑', '차를 비켜 구급차를 내보내기', '차를 끌어서 앞뒤로 움직여요. 옆으로는 갈 수 없어요. 앞을 막은 차들을 비켜서 구급차를 오른쪽 출구로 내보내면 끝나요. 여럿이 하면 모두 같은 길로 겨루고, 먼저 내보낸 사람이 이겨요.'); MG.games.rescue.s = '구급차';
}
