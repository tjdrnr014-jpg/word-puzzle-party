// 보드게임 연출: 윷 던지기, 구슬 나눠 담기, 말 걷기, 담 쌓기.
// 화면 위에 투명한 그림판(canvas)을 하나 얹어 그린다. 결과는 수 목록에서 이미 정해져 있어서
// 두 사람 화면에 같은 결과가 나온다. 시간은 모두 MG.fx(연출 속도 설정)를 거친다.
{
  const ms = b => (window.MG && MG.fx) ? MG.fx.ms(b) : b;
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sfx = (name, ...a) => { const s = window.SFX; if (s && s[name]) s[name](...a); };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const out = t => 1 - (1 - t) ** 3;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pics = {};
  const pic = src => pics[src] || (pics[src] = Object.assign(new Image(), { src }));
  const face = c => pic(`img/emo/${c}-5.webp`);
  const ready = i => i.complete && i.naturalWidth > 0;

  let cv = null, raf = 0, job = null, timers = [];
  function stop() {
    cancelAnimationFrame(raf); raf = 0; job = null;
    timers.forEach(clearTimeout); timers = [];
    if (cv) { cv.remove(); cv = null; }
  }
  const at = (t, f) => timers.push(setTimeout(f, t));
  // draw(g, 지난 시간, 판 위치)를 화면이 바뀔 때마다 부른다. 좌표는 판의 왼쪽 위가 (0,0)
  function run(dur, sel, draw) {
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:6;pointer-events:none';
    document.body.appendChild(cv);
    const g = cv.getContext('2d'), t0 = performance.now(), me = job = {};
    const frame = now => {
      if (job !== me || !cv) return;
      const el = Math.max(0, now - t0), box = document.querySelector(sel), dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
      if (box && el < dur) {
        let r = box.getBoundingClientRect(); const tf = getComputedStyle(box).transform, flat = tf === 'none';
        if (!flat) { const p = box.offsetParent.getBoundingClientRect(); r = { left: p.left + box.offsetLeft, top: p.top + box.offsetTop, width: box.offsetWidth, height: box.offsetHeight }; } // 눕힌 판: 그림판도 똑같이 눕힌다
        cv.style.transform = flat ? '' : tf; cv.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height}px`;
        g.translate(r.left, r.top); draw(g, el, r);
      }
      if (el < dur) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  // ---------- 그림 조각 ----------
  function shadow(g, x, y, rx, ry, a) { g.save(); g.fillStyle = `rgba(30,15,0,${a})`; g.filter = 'blur(3px)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.restore(); }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // 윷가락 하나: roll 0 = 평평한 면이 위(젖혀짐), π = 둥근 등이 위. pitch = 앞뒤로 도는 각
  function stick(g, x, y, len, wid, yaw, roll, pitch, mark) {
    const L = Math.max(wid * 1.1, len * Math.abs(Math.cos(pitch))), c = Math.cos(roll), s = Math.sin(roll);
    g.save(); g.translate(x, y); g.rotate(yaw);
    rrect(g, -L / 2, -wid / 2, L, wid, wid * .42); g.save(); g.clip();
    const b = g.createLinearGradient(0, -wid / 2, 0, wid / 2);
    b.addColorStop(0, '#8a5526'); b.addColorStop(.3, '#c98a49'); b.addColorStop(.62, '#8b5423'); b.addColorStop(1, '#4a280c');
    g.fillStyle = b; g.fillRect(-L / 2, -wid / 2, L, wid);
    if (c < .25) { // 등에 새긴 × 무늬
      const k = clamp(-c + .25), yy = -s * wid * .4;
      g.strokeStyle = `rgba(52,24,6,${.9 * k})`; g.lineWidth = wid * .11; g.lineCap = 'round';
      for (const q of [-.27, 0, .27]) { const d = wid * .22, X = L * q; g.beginPath(); g.moveTo(X - d, yy - d * k); g.lineTo(X + d, yy + d * k); g.moveTo(X + d, yy - d * k); g.lineTo(X - d, yy + d * k); g.stroke(); }
    }
    if (c > 0) { // 평평한 속살
      const h = wid * c * .94, yy = s * wid * .46;
      const f = g.createLinearGradient(0, yy - h / 2, 0, yy + h / 2);
      f.addColorStop(0, '#fff0c9'); f.addColorStop(.5, '#f3d79c'); f.addColorStop(1, '#dcb673');
      g.fillStyle = f; rrect(g, -L / 2 + wid * .07, yy - h / 2, L - wid * .14, h, Math.min(h / 2, wid * .36)); g.fill();
      g.strokeStyle = 'rgba(160,104,40,.35)'; g.lineWidth = .8;
      for (const q of [-.24, .02, .27]) { g.beginPath(); g.moveTo(-L * .44, yy + h * q); g.bezierCurveTo(-L * .1, yy + h * (q + .1), L * .1, yy + h * (q - .1), L * .44, yy + h * q); g.stroke(); }
      if (mark && c > .3) { g.fillStyle = '#d6322b'; g.beginPath(); g.ellipse(0, yy, wid * .2, wid * .2 * c, 0, 0, 7); g.fill(); }
    }
    g.restore();
    g.strokeStyle = 'rgba(48,24,6,.75)'; g.lineWidth = 1.2; rrect(g, -L / 2, -wid / 2, L, wid, wid * .42); g.stroke();
    g.restore();
  }
  const GLASS = ['#ff5d7a', '#3aa0ff', '#ffc42e', '#35c46a'];
  function bead(g, x, y, r, i) {
    const f = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r), c = GLASS[i % 4];
    f.addColorStop(0, '#fff'); f.addColorStop(.25, c); f.addColorStop(.8, c); f.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - r * .35, y - r * .42, r * .24, r * .15, -.6, 0, 7); g.fill();
  }
  function puff(g, x, y, p, r, col) { if (p <= 0 || p >= 1) return; g.save(); g.globalAlpha = (1 - p) * .6; g.fillStyle = col; for (let i = 0; i < 7; i++) { const a = i * .9 + 3.3; g.beginPath(); g.arc(x + Math.cos(a) * r * (.4 + p), y + Math.sin(a) * r * .45 * (.3 + p), r * .2 * (1 - p * .5), 0, 7); g.fill(); } g.restore(); }
  function shout(g, text, x, y, size, p, col) { // 글자가 튀어나왔다가 멈춘다
    const k = p < .5 ? lerp(.2, 1.25, out(p * 2)) : lerp(1.25, 1, out(Math.min(1, p * 2 - 1)));
    g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = clamp(p * 4);
    g.font = `${size}px Jua,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = size * .22; g.strokeStyle = '#4a280c'; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore();
  }

  // ---------- 윷 던지기 ----------
  // 좌표는 윷놀이 그림(756×1344)의 단위를 그대로 쓴다. 가락은 판 위로 날아올라 아래 멍석에 떨어진다
  const YN = ['', '도', '개', '걸', '윷', '모', '빽도'], YW = 756, SL = 188, SB = 45;
  function lay(spec, after) { // 네 가락이 멈추는 자리. 두 사람 화면에서 같다
    const R = rng((spec.seed | 0) + after.nt * 131 + 5), order = [0, 1, 2, 3].sort(() => R() - .5);
    return after.sticks.map((flat, i) => ({
      flat, x: 231 + order[i] * 98 + (R() - .5) * 26, y: 1050 + (R() - .5) * 20, yaw: Math.PI / 2 + (R() - .5) * 1.05,
      spin: (R() < .5 ? -1 : 1) * (4 + Math.floor(R() * 3)) * Math.PI * 2, turn: (R() - .5) * 7, flip: (R() < .5 ? -1 : 1) * (1.5 + Math.floor(R() * 2)) * Math.PI,
      land: .47 + R() * .07, up: .62 + R() * .22
    }));
  }
  function stickShadow(g, o) { g.save(); g.translate(o.x + 5 + o.z * 90, o.y + SB * .3 + o.z * 60); g.rotate(o.yaw); g.filter = `blur(${2 + o.z * 9}px)`; g.fillStyle = `rgba(40,18,0,${.5 - o.z * .3})`; const l = SL * Math.max(.2, Math.abs(Math.cos(o.pitch))); rrect(g, -l / 2, -SB / 2, l, SB, SB * .4); g.fill(); g.restore(); }
  let still = ['', ''];
  function yutStill(spec, st) { // 멈춘 윷가락 그림 (다시 그릴 때마다 만들지 않게 하나 기억해 둔다)
    const k = spec.seed + '|' + st.nt; if (still[0] === k) return still[1];
    const c = document.createElement('canvas'); c.width = YW; c.height = 260; const g = c.getContext('2d'); g.translate(0, -920);
    const S = lay(spec, st).map(s => ({ ...s, z: 0, pitch: 0 }));
    S.forEach(o => stickShadow(g, o)); S.forEach((o, i) => stick(g, o.x, o.y, SL, SB, o.yaw, o.flat ? 0 : Math.PI, 0, i === 0));
    still = [k, c.toDataURL()]; return still[1];
  }
  function yutThrow(x) {
    const T = ms(2500), S = lay(x.spec, x.after), st = x.after.sticks, mine = x.mySide === x.before.turn;
    const f = st.reduce((a, b) => a + b, 0), v = f === 0 ? 5 : f === 1 && st[0] ? 6 : f, big = v === 4 || v === 5, seat = MG.games.yut.seats[x.before.turn];
    const from = mine ? [378, 1235] : [seat[0], seat[1]], GO = .1; // 나는 단추에서, 상대는 자기 액자에서 던진다
    sfx('yutRattle'); at(T * GO, () => sfx('yutWhoosh'));
    at(T * .22, () => sfx('yutClack', .35)); at(T * .29, () => sfx('yutClack', .25));
    S.forEach(s => { at(T * s.land, () => sfx('yutClack', 1)); at(T * (s.land + .11), () => sfx('yutClack', .5)); at(T * (s.land + .17), () => sfx('yutClack', .22)); });
    at(T * .76, () => { sfx(big ? 'yutBig' : 'yutCall'); if (window.VOICE) VOICE.say('yut' + v, x.charOf(x.before.turn)); });
    run(T, '.yb', (g, el, r) => {
      const p = el / T; g.scale(r.width / YW, r.width / YW);
      const state = S.map(s => {
        const q = clamp((p - GO) / (s.land - GO)), b1 = clamp((p - s.land) / .11), b2 = clamp((p - s.land - .11) / .06), rest = clamp((p - s.land) / .17);
        const z = q < 1 ? 4 * s.up * q * (1 - q) + (1 - q) * .12 : b1 < 1 ? 4 * .11 * b1 * (1 - b1) : 4 * .03 * b2 * (1 - b2);
        const k = out(q) * .92 + rest * .08, back = 1 - (q * .86 + out(rest) * .14), shake = q === 0 ? Math.sin(el / 22 + s.x) * 9 : 0;
        return { s, z, x: lerp(from[0] + (s.x - 378) * .25, s.x, k) + shake, y: lerp(from[1], s.y, k), yaw: s.yaw + s.turn * back, roll: (s.flat ? 0 : Math.PI) + s.spin * back, pitch: q < 1 ? s.flip * (1 - q) : Math.sin(b1 * Math.PI) * .32 * Math.sign(s.flip) };
      }).sort((m, n) => m.z - n.z);
      for (const o of state) stickShadow(g, o);
      for (const o of state) { const k = 1 + o.z * .9; stick(g, o.x, o.y - o.z * 560, SL * k, SB * k, o.yaw, o.roll, o.pitch, o.s === S[0]); }
      if (p > .74) {
        const a = clamp((1 - p) / .06); g.globalAlpha = a;
        if (big) { g.save(); g.beginPath(); g.arc(378, 640, 255, 0, 7); g.clip(); g.translate(378, 640); g.rotate(p * 2); g.globalAlpha = a * .4; g.fillStyle = '#fff3b0'; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(520, -50); g.lineTo(520, 50); g.fill(); } g.restore(); }
        g.save(); shout(g, YN[v] + '!', 378, 620, 190, clamp((p - .74) / .1), big ? '#ffd23f' : v === 6 ? '#ffb3a8' : '#fff'); g.restore();
        if (big) shout(g, '한 번 더!', 378, 775, 72, clamp((p - .8) / .08), '#fff');
      }
    });
    return T;
  }

  // ---------- 윷말 걷기 ----------
  const discs = {};
  function disc(g, x, y, k, col, n) { // 그림에서 떼어 낸 나무 말에 색을 입혀 n개 쌓는다. 가운데가 (x, y)
    const im = pic('img/yut/disc.webp');
    if (!discs[col] && ready(im)) {
      const c = discs[col] = document.createElement('canvas'), q = c.getContext('2d'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height); q.globalAlpha = .76; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); q.globalAlpha = 1; q.globalCompositeOperation = 'multiply'; q.drawImage(im, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0);
    }
    const w = 64 * k, h = 58.7 * k;
    for (let i = 0; i < n; i++) if (discs[col]) g.drawImage(discs[col], x - w / 2, y - h / 2 - 4 - i * 13 * k, w, h); else { g.fillStyle = col; g.beginPath(); g.arc(x, y - 4 - i * 13 * k, w / 2, 0, 7); g.fill(); }
  }
  function yutMove(x) {
    const Y = MG.games.yut, c = x.before.can.find(k => k.m === x.mv), who = x.before.turn, n = c.at ? x.before.ps[who].filter(p => p.at === c.at).length : 1;
    const hop = ms(230), walk = c.path.length * hop, hit = x.after.kind === 'catch', goal = c.to === 99, tail = hit ? ms(650) : goal ? ms(650) : ms(120), T = walk + tail;
    const pts = [c.at, ...c.path].map(Y.pos), foes = x.before.ps.map((ps, s) => s === who ? 0 : ps.filter(p => p.at === c.to).length);
    c.path.forEach((_, i) => at((i + 1) * hop, () => sfx('yutStep', i)));
    at(walk, () => { if (hit) { sfx('yutCatch'); if (window.VOICE) VOICE.say('ycatch', x.charOf(who)); } else if (goal) sfx('yutGoal'); else if (x.after.ps[who].filter(p => p.at === c.to).length > n) sfx('yutCarry'); });
    const fly = (g, a, b, s, p, k) => { const [X, Z] = Y.seats[s], u = p * p * (3 - 2 * p); disc(g, lerp(a, X, u), lerp(b, Z, u) - Math.sin(u * Math.PI) * 130, 1 - u * .45, x.colorOf(x.spec.pl[s]), k); };
    run(T, '.yb', (g, el, r) => {
      g.scale(r.width / YW, r.width / YW);
      const i = Math.min(pts.length - 2, Math.floor(el / hop)), q = clamp(el / hop - i), e = q * q * (3 - 2 * q), p = clamp((el - walk) / tail);
      const A = lerp(pts[i][0], pts[i + 1][0], e), B = lerp(pts[i][1], pts[i + 1][1], e), z = Math.sin(q * Math.PI) * 55, k = Y.size(B);
      if (!(goal && p > 0)) { shadow(g, A + 4 + z * .3, B + 14, 32 * k, 20 * k, .42 - z / 400); disc(g, A, B - z, k * (1 + z / 400), x.colorOf(x.spec.pl[who]), n); }
      if (hit && p > 0) { puff(g, A, B, p * 1.4, 70, '#fff3d6'); foes.forEach((m, s) => { if (m) fly(g, A, B, s, p, m); }); shout(g, '잡았다!', 378, 560, 120, clamp(p * 2.5), '#ffd23f'); } // 잡힌 말은 주인 액자로 돌아간다
      if (goal && p > 0) { fly(g, A, B, who, p, n); shout(g, '났다!', 378, 620, 130, clamp(p * 2.5), '#ffd23f'); }
    });
    return T;
  }

  // ---------- 만칼라: 구슬을 집어 하나씩 떨어뜨리기 ----------
  function mancala(x) {
    const L = x.after.last, n = L.path.length, side = x.before.turn, step = ms(n > 8 ? 190 : 240), lift = ms(260), took = L.took, tail = took ? ms(620) : ms(160), T = lift + n * step + tail;
    sfx('beadScoop');
    L.path.forEach((k, i) => at(lift + (i + 1) * step, () => { sfx('bead', k === 6 || k === 13, i); x.redraw(); }));
    if (took) at(lift + n * step + ms(120), () => sfx('beadPour', took));
    if (L.again) at(lift + n * step, () => sfx('beadAgain'));
    at(ms(60), () => x.redraw());
    const spot = (k, r) => { const e = document.querySelector(`.mcb [data-at="${k}"]`); if (!e) return [r.width / 2, r.height / 2]; const b = e.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height * .45]; };
    run(T, '.mcb', (g, el, r) => {
      const keys = [L.from, ...L.path], rad = 8.5, q0 = clamp(el / lift), i = Math.min(n - 1, Math.floor(Math.max(0, el - lift) / step)), q = clamp((el - lift) / step - i), e = q * q * (3 - 2 * q);
      const A = spot(keys[i], r), B = spot(keys[i + 1], r), H = 34 * out(q0), X = lerp(A[0], B[0], Math.min(1, e * 1.35)), Y = lerp(A[1], B[1], Math.min(1, e * 1.35)) - H, left = n - i;
      if (el < lift + n * step) {
        shadow(g, X + 6, Y + H + 10, 16, 8, .35);
        for (let k = left - 1; k >= 0; k--) { // 맨 아래 구슬이 이번에 떨어진다
          const a = k * 2.4, d = k ? Math.sqrt(k) * 6.5 : 0, fall = k === 0 && q > .74 ? ((q - .74) / .26) ** 2 * H : 0;
          bead(g, X + Math.cos(a) * d, Y + Math.sin(a) * d * .8 + fall, rad, i + k);
        }
      } else if (took) { // 내 구슬과 맞은편 구슬이 창고로
        const p = clamp((el - lift - n * step - ms(100)) / (tail - ms(140))), last = L.path[n - 1], Z = spot(side ? 13 : 6, r);
        for (let k = 0; k < took; k++) { const O = spot(k ? 12 - last : last, r), u = out(clamp(p * 1.5 - k * .5 / took)); bead(g, lerp(O[0], Z[0], u) + Math.cos(k * 2.4) * Math.sqrt(k) * 5 * (1 - u * .5), lerp(O[1], Z[1], u) + Math.sin(k * 2.4) * Math.sqrt(k) * 5 - Math.sin(u * Math.PI) * 50, rad, k); }
      }
    });
    return T;
  }
  // 연출 중간의 구멍별 개수 (다시 그릴 때마다 화면이 부른다)
  function mancalaAt(b, last, el) {
    const c = b.slice(), n = last.path.length, step = ms(n > 8 ? 190 : 240), k = Math.min(n, Math.floor((el - ms(260) + 12) / step));
    c[last.from] = 0;
    for (let i = 0; i < k; i++) c[last.path[i]]++;
    if (k === n && last.took) { c[last.path[n - 1]] = 0; c[12 - last.path[n - 1]] = 0; }
    return { b: c, hit: k > 0 ? last.path[k - 1] : -1 };
  }

  // ---------- 돌담길 ----------
  function figure(g, x, y, s, col, ch, squash = 0) {
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, s * .36, s * .15, 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    const im = face(ch); if (ready(im)) g.drawImage(im, x - s * .5 * (1 + squash), y - s * (1 - squash) + s * .05, s * (1 + squash), s * (1 - squash));
  }
  function wallMove(x) {
    const flip = x.mySide === 1, who = x.before.turn, view = k => flip ? 48 - k : k;
    if (x.mv < 49) {
      const T = ms(420), A = view(x.before.at[who]), B = view(x.mv);
      at(T * .1, () => sfx('hop')); at(T * .86, () => sfx('grass'));
      run(T, '.wb', (g, el, r) => {
        const u = r.width / 7, p = clamp(el / T / .86), e = p * p * (3 - 2 * p), X = (lerp(A % 7, B % 7, e) + .5) * u, Y = (lerp(Math.floor(A / 7), Math.floor(B / 7), e) + .86) * u, z = Math.sin(p * Math.PI) * u * .45;
        shadow(g, X, Y, u * .32, u * .12, .4); figure(g, X, Y - z, u * .98, x.colorOf(x.spec.pl[who]), x.charOf(who), p >= 1 ? .1 * Math.sin((el / T - .86) / .14 * Math.PI) : 0);
      });
      return T;
    }
    const T = ms(950), i = x.mv % 100, vert = x.mv >= 200, j = flip ? 35 - i : i, n = 6, tex = pic(vert ? 'img/bg/stone-v.webp' : 'img/bg/stone.webp');
    const when = k => .05 + k * .125;
    for (let k = 0; k < n; k++) at(T * (when(k) + .2), () => sfx('stone', k));
    run(T, '.wb', (g, el, r) => {
      const u = r.width / 7, p = el / T, c = j % 6, w = Math.floor(j / 6), len = u * 2 - 6, th = u * .34, x0 = (vert ? c + 1 : c) * u + (vert ? -th / 2 : 3), y0 = (vert ? w : w + 1) * u + (vert ? 3 : -th / 2);
      for (let k = 0; k < n; k++) {
        const q = clamp((p - when(k)) / .2); if (q <= 0) continue;
        const h = (1 - q * q) * u * 1.5, a = len / n, X = vert ? x0 : x0 + k * a, Y = vert ? y0 + k * a : y0, ww = vert ? th : a, hh = vert ? a : th;
        shadow(g, X + ww / 2, Y + hh / 2 + 3, ww * .6, hh * .5, .15 + q * .3);
        g.save(); g.translate(X + ww / 2, Y + hh / 2 - h); g.rotate((1 - q) * (k % 2 ? .7 : -.7)); rrect(g, -ww / 2, -hh / 2, ww, hh, 4); g.clip();
        if (ready(tex)) { const tw = tex.naturalWidth, t2 = tex.naturalHeight; vert ? g.drawImage(tex, 0, t2 / n * k, tw, t2 / n, -ww / 2, -hh / 2, ww, hh) : g.drawImage(tex, tw / n * k, 0, tw / n, t2, -ww / 2, -hh / 2, ww, hh); } else { g.fillStyle = '#777'; g.fillRect(-ww, -hh, ww * 2, hh * 2); }
        g.restore();
        puff(g, X + ww / 2, Y + hh / 2, (p - when(k) - .2) / .25, u * .3, '#d8cdb0');
      }
    });
    return T;
  }

  const PLAY = { yut: x => x.mv === 50 ? yutThrow(x) : yutMove(x), mancala, wall: wallMove };
  window.BFX = {
    stop, mancalaAt, yutStill, pic, face,
    has: kind => !!PLAY[kind],
    // 수 하나를 연출하고 걸리는 시간(ms)을 돌려준다. 기권이나 움직임 줄이기 설정이면 바로 끝낸다
    play(kind, x) {
      stop();
      const name = x.colorOf, css = getComputedStyle(document.documentElement); // 그림판은 var(--p0)를 모르므로 실제 색으로 바꾼다
      x.colorOf = s => { const c = name(s), m = /^var\((--[\w-]+)\)$/.exec(c); return m ? css.getPropertyValue(m[1]).trim() || '#2f6fed' : c; };
      if (!PLAY[kind] || x.mv >= 900) return 0; if (calm()) { sfx('clack'); return 150; } return PLAY[kind](x); }
  };
  ['stone', 'stone-v'].forEach(n => pic(`img/bg/${n}.webp`));
  pic('img/yut/disc.webp');
  [0, 1, 2, 3].forEach(face);
}
