// 색종이 겹치기: 색 모양이 그려진 투명 종이를 돌리고 겹쳐 본보기와 똑같이 만든다
{
  const circ = (x, y, r, k = 40) => Array.from({ length: k }, (_, i) => [x + Math.cos(i / k * 2 * Math.PI) * r, y + Math.sin(i / k * 2 * Math.PI) * r]);
  const star = (x, y, a, b, k) => Array.from({ length: k * 2 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / k, r = i % 2 ? b : a; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
  const heart = Array.from({ length: 44 }, (_, i) => { const t = i / 44 * 2 * Math.PI; return [50 + 2.55 * 16 * Math.sin(t) ** 3, 45 - 2.55 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
  const all = [[0, 0], [100, 0], [100, 100], [0, 100]];
  // [이름, 색, 둘레들]. 둘레가 둘이면 안쪽은 구멍이다 (직접 그린 모양)
  const SHEET = [
    ['반쪽', '#2f7de1', [[[0, 50], [100, 50], [100, 100], [0, 100]]]], ['세모', '#ff9a1f', [[[0, 0], [100, 0], [0, 100]]]], ['동그라미', '#e5383b', [circ(50, 50, 33)]],
    ['마름모', '#12a594', [[[50, 3], [97, 50], [50, 97], [3, 50]]]], ['십자', '#ffd21f', [[[36, 6], [64, 6], [64, 36], [94, 36], [94, 64], [64, 64], [64, 94], [36, 94], [36, 64], [6, 64], [6, 36], [36, 36]]]],
    ['액자', '#7b4fd6', [[[4, 4], [96, 4], [96, 96], [4, 96]], [[24, 24], [76, 24], [76, 76], [24, 76]]]], ['부채', '#6cc24a', [[[0, 100], [0, 10], ...circ(0, 100, 90, 48).slice(37, 48), [90, 100]]]],
    ['띠', '#274690', [[[0, 37], [100, 37], [100, 63], [0, 63]]]], ['하트', '#f0569a', [heart]], ['별', '#ffb703', [star(50, 52, 46, 20, 5)]],
    ['구멍 종이', '#fff6e0', [all, circ(50, 50, 30)]], ['산', '#2d8a4e', [[[0, 100], [0, 72], [28, 34], [50, 66], [72, 20], [100, 62], [100, 100]]]], ['모서리', '#19b5d8', [[[0, 0], [34, 0], [34, 66], [100, 66], [100, 100], [0, 100]]]], ['나비', '#d6336c', [[[4, 10], [50, 50], [96, 10], [96, 90], [50, 50], [4, 90]]]]];
  const G = 24, spin = (p, o) => { for (let i = 0; i < o; i++) p = p.map(([x, y]) => [100 - y, x]); return p; };
  const memo = {}, bits = (i, o) => memo[i + '.' + o] || (memo[i + '.' + o] = (() => { // 24×24 자리마다 색이 덮이는지
    const P = SHEET[i][2].map(p => spin(p, o)), b = new Uint8Array(G * G);
    for (let k = 0; k < G * G; k++) { const x = (k % G + .37) * 100 / G, y = (Math.floor(k / G) + .58) * 100 / G; let c = 0; for (const p of P) for (let a = 0, z = p.length - 1; a < p.length; z = a++) { const A = p[a], B = p[z]; if ((A[1] > y) !== (B[1] > y) && x < (B[0] - A[0]) * (y - A[1]) / (B[1] - A[1]) + A[0]) c ^= 1; } b[k] = c; }
    return b;
  })());
  const look = l => { const a = new Int8Array(G * G).fill(-1); for (const [i, o] of l) { const b = bits(i, o); for (let k = 0; k < a.length; k++) if (b[k]) a[k] = i; } return a; }; // 맨 위에 보이는 종이
  const same = (a, b) => { const x = look(a), y = look(b); return x.every((v, k) => v === y[k]); };
  const path = (i, o) => SHEET[i][2].map(p => 'M' + spin(p, 0).map(a => a.map(v => +v.toFixed(1)).join()).join('L') + 'Z').join('');
  // 구김이 있는 종이를 모양대로 오려 겹친다. 그림자는 돌려도 늘 오른쪽 아래로 진다
  let uid = 0; const pic = (i, o) => { const id = 'pp' + ++uid, d = path(i); return `<g class="sh"><g transform="rotate(${o * 90} 50 50)"><clipPath id="${id}"><path d="${d}" clip-rule="evenodd"/></clipPath><path d="${d}" fill="${SHEET[i][1]}" fill-rule="evenodd"/><image href="img/puzzle/paper.webp" x="${-i * 7 % 30}" y="${-i * 11 % 30}" width="130" height="130" clip-path="url(#${id})" style="mix-blend-mode:multiply"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/></g></g>`; };
  const one = {
    look, SHEET, same,
    make(r, lv) {
      const use = [0, 2, 3, 4][lv], show = [0, 6, 8, 10][lv];
      for (; ;) {
        const ids = RACE.shuffle(SHEET.map((_, i) => i), r).slice(0, show), t = ids.slice(0, use).map(i => [i, Math.floor(r() * 4)]), a = look(t), c = {}; a.forEach(v => { c[v] = (c[v] || 0) + 1; });
        if (t.some(([i]) => (c[i] || 0) < G * G * .07)) continue; // 쓰인 종이는 모두 눈에 보여야 한다
        if (t.some((_, i) => i && same(t, t.map((x, j) => j === i ? t[i - 1] : j === i - 1 ? t[i] : x))) && r() < .8) continue; // 놓는 차례가 중요한 문제를 고른다
        return { t, ids: RACE.shuffle(ids, r) };
      }
    },
    start: () => [], // [[종이, 돌린 수], ...] 아래에서 위로
    pct: (P, s) => { if (s.length && same(P.t, s)) return 100; return Math.min(80, s.filter(([i]) => P.t.some(t => t[0] === i)).length / P.t.length * 80); },
    mount(box, R) {
      const P = R.P; let sel = R.s.length ? R.s[R.s.length - 1][0] : -1;
      box.innerHTML = `<div class="pp"><div class="pp-top"><div class="pp-goal"><small>본보기 · 종이 ${P.t.length}장</small><svg viewBox="0 0 100 100">${P.t.map(([i, o]) => pic(i, o)).join('')}</svg></div><div class="pp-work"><small>내 종이</small><svg viewBox="0 0 100 100"></svg></div></div>
        <div class="pp-act"><button data-a="turn"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.500-5.400M17 2v5h-5"/></svg>돌리기</button><button data-a="up"><svg viewBox="0 0 24 24"><path d="M12 20V5M5 12l7-7 7 7"/></svg>맨 위로</button><button data-a="out"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>빼기</button></div><div class="pp-tray">${P.ids.map(i => `<button data-i="${i}" aria-label="${SHEET[i][0]}"><svg viewBox="0 0 100 100"></svg><b></b></button>`).join('')}</div></div>`;
      const root = box.firstChild, work = root.querySelector('.pp-work svg'), T = [...root.querySelectorAll('.pp-tray button')], A = [...root.querySelectorAll('.pp-act button')], of = i => R.s.findIndex(x => x[0] === i);
      const draw = w => {
        if (w || of(sel) < 0) sel = R.s.length ? R.s[R.s.length - 1][0] : -1;
        work.innerHTML = R.s.map(([i, o]) => pic(i, o)).join('');
        T.forEach(b => { const i = +b.dataset.i, k = of(i); b.firstChild.innerHTML = pic(i, k < 0 ? 0 : R.s[k][1]); b.classList.toggle('on', k >= 0); b.classList.toggle('sel', i === sel); b.lastChild.textContent = k < 0 ? '' : k + 1; });
        const k = of(sel); A.forEach(b => { b.disabled = k < 0 || b.dataset.a === 'up' && k === R.s.length - 1; });
      };
      const act = a => {
        const k = of(sel); if (R.idle || k < 0) return; R.mark();
        if (a === 'turn') { R.s[k] = [sel, (R.s[k][1] + 1) % 4]; R.sfx('woodPick'); } else { const x = R.s.splice(k, 1)[0]; if (a === 'up') R.s.push(x); R.sfx(a === 'up' ? 'woodSet' : 'unplace'); }
        draw(); R.change(250);
      };
      root.addEventListener('click', e => {
        const a = e.target.closest('[data-a]'), t = e.target.closest('[data-i]'); if (R.idle) return;
        if (a) { act(a.dataset.a); return; } if (e.target.closest('.pp-work')) { act('turn'); return; } if (!t) return;
        const i = +t.dataset.i; if (of(i) >= 0) { if (sel === i) { act('turn'); return; } sel = i; R.sfx('wsTick'); draw(); return; } // 고른 종이를 또 누르면 돌아간다
        if (R.s.length >= P.t.length) { R.sfx('slideNo'); root.classList.remove('full'); void root.offsetWidth; root.classList.add('full'); return; }
        R.mark(); R.s.push([i, 0]); sel = i; R.sfx('woodSet'); draw(); R.change(250);
      });
      const size = () => { // 폭이 좁으면 본보기와 내 종이를 나란히 작게
        const W = Math.min(box.clientWidth - 16, 620), H = box.clientHeight - 6, n = P.ids.length, cols = n > 8 ? 5 : n > 6 ? 4 : 3, rows = Math.ceil(n / cols), c = Math.min((W - 8 * (cols - 1)) / cols, 96, (H * .44 - 8 * rows) / rows), g = Math.min((W - 36) / 2, H - rows * (c + 8) - 104);
        root.style.cssText = `width:${W}px;--g:${Math.floor(g)}px;--c:${Math.floor(c)}px;--n:${cols}`;
      };
      size(); draw();
      return { draw, size };
    }
  };
  RACE.games.paper = RACE.multi(one, [3, 3, 3]);
  RACE.add('paper', '색종이 겹치기', '🔶', '투명 색종이를 겹쳐 본보기와 똑같이', '아래의 색종이를 누르면 내 종이 위에 올라가요. 고른 종이를 또 누르면 돌아가고, 나중에 올린 종이가 위에 보여요. 위쪽 본보기와 똑같이 만들면 다음 문제로 넘어가고, 세 문제를 풀면 끝나요. 여럿이 하면 모두 같은 문제로 겨루고, 먼저 끝낸 사람이 이겨요.'); MG.games.paper.s = '색종이';
}
