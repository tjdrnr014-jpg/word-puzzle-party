// 구급차 길 트기: 막고 있는 차를 앞뒤로 밀어 구급차를 오른쪽 출구로 내보낸다. 문제는 race-bank.js에 있다
{
  const N = 6;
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
  RACE.games.rescue = {
    solve, range, read,
    make(r, lv) { const L = RACE.BANK.rescue[lv - 1], C = read(L[Math.floor(r() * L.length)]); return { C: r() < .5 ? C : C.map(([v, l, n, p]) => v ? [v, l, n, N - l - p] : [v, l, N - 1 - n, p]), c: RACE.shuffle([0, 1, 2, 3, 4, 5, 6, 7], r) }; },
    start: P => P.C.map(c => c[3]),
    pct(P, s) { // 처음보다 길이 얼마나 트였는지
      if (s[0] === N - 2) return 100; const y = P.C[0][2] * N, bad = s => { const g = grid(P.C, s); let b = (N - 2 - s[0]) * 4; for (let x = s[0] + 2; x < N; x++) if (g[y + x] >= 0) b += 22; return b; }, z = bad(P.C.map(c => c[3]));
      return Math.max(0, Math.min(90, (z - bad(s)) / z * 90));
    },
    mount(box, R) {
      const P = R.P, C = P.C, row = C[0][2];
      box.innerHTML = `<div class="rs" style="--row:${row}"><div class="rs-in"><i class="rs-gate">출구</i>${C.map((c, i) => `<div class="rs-c${c[0] ? ' v' : ''}${i ? '' : ' amb'}" data-i="${i}" style="--l:${c[1]};${c[0] ? `left:${c[2] * 100 / N}%;top:0` : `top:${c[2] * 100 / N}%;left:0`}">${i ? RACE.pic((c[1] === 3 ? 'truck' : 'car') + (c[0] ? 'v' : 'h') + P.c[i % 8], 0, 0, c[0] ? 1 : c[1], c[0] ? c[1] : 1) : RACE.pic('amb', 0, 0, 2, 1) + '<b class="lamp a"></b><b class="lamp b"></b>'}</div>`).join('')}</div></div>`;
      const inn = box.querySelector('.rs-in'), E = [...inn.querySelectorAll('.rs-c')]; let u = 50, drag = null;
      const put = (i, p, ms = 150) => { E[i].style.zIndex = C[i][0] ? Math.round(p) + C[i][1] : C[i][2] + 1; // 아래쪽 차가 앞에 보인다
        E[i].style.transitionDuration = R.ms(ms) + 'ms'; E[i].style.transform = C[i][0] ? `translateY(${p * u}px)` : `translateX(${p * u}px)`; };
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
