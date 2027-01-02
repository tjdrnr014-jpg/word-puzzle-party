// 사진 고치는 화면 (캐릭터 디자인 앱). PhotoEdit.open(그림, { shape, done(data URL), say }) 으로 연다.
// 자르기·지우개·펜은 원본 크기의 그림(src)에 하고, 보이는 네모(512)에는 옮긴 만큼 비춰 준다. 마지막에 작게 줄여 내보낸다.
(function () {
  'use strict';
  const S = 512, MAX = 1000;
  const TOOLS = [['move', '옮기기'], ['wand', '배경 지우기'], ['era', '지우개'], ['back', '되살리기'], ['pen', '펜']];
  const HINT = { move: '끌어서 옮기고 휠로 키워요.', wand: '지우고 싶은 배경을 누르면 비슷한 색이 이어진 곳까지 지워져요.', era: '문질러서 지워요.', back: '문지른 곳을 원래 사진으로 되살려요.', pen: '사진 위에 그려요.' };
  const SHAPES = [['box', '네모'], ['round', '둥근 네모'], ['circle', '동그라미'], ['face', '얼굴형']];
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function open(img, opt) {
    const iw = img.naturalWidth || img.width || S, ih = img.naturalHeight || img.height || S, k = Math.min(1, MAX / Math.max(iw, ih)), W = Math.max(1, Math.round(iw * k)), H = Math.max(1, Math.round(ih * k));
    const orig = canvas(W, H), src = canvas(W, H), og = orig.getContext('2d'), sg = src.getContext('2d', { willReadFrequently: true });
    og.imageSmoothingQuality = 'high'; og.drawImage(img, 0, 0, W, H); sg.drawImage(orig, 0, 0);
    const fit = S / Math.max(W, H), E = { tool: 'move', shape: opt.shape || 'box', size: 40, tol: 32, col: '#e5484d', z: opt.shape === 'face' || opt.shape === 'circle' ? S / Math.min(W, H) : fit, x: 0, y: 0, rot: 0, flip: 1, light: 0, con: 0, sat: 0 }, first = Object.assign({}, E);
    const undo = [], snap = () => { undo.push({ p: sg.getImageData(0, 0, W, H), e: Object.assign({}, E) }); if (undo.length > 12) undo.shift(); };
    const d = document.createElement('div'); d.className = 'photo-ed';
    const range = (id, l, a, b, v) => `<label><b>${l}</b><input type="range" id="pe-${id}" data-r="${id}" min="${a}" max="${b}" value="${v}"></label>`;
    d.innerHTML = `<div role="dialog" aria-label="사진 고치기"><h2>사진 고치기</h2><div class="pe-main"><canvas width="${S}" height="${S}" aria-label="고치는 사진"></canvas><div class="pe-side">
      <div class="tools">${TOOLS.map(t => `<button data-p="tool:${t[0]}">${t[1]}</button>`).join('')}</div><p class="pe-hint"></p>
      <div class="pe-more"><div class="w-wand">${range('tol', '지우는 범위', 4, 110, E.tol)}<button data-p="auto">배경 한꺼번에 지우기</button></div><div class="w-brush">${range('size', '붓 크기', 6, 140, E.size)}</div><div class="w-pen"><label><b>펜 색</b><input type="color" id="pe-col" value="${E.col}"></label></div></div>
      <div class="seg">${SHAPES.map(s => `<button data-p="shape:${s[0]}">${s[1]}</button>`).join('')}</div>
      ${range('zoom', '크기', 0, 100, 0)}${range('light', '밝기', -60, 60, 0)}${range('con', '또렷하게', -60, 60, 0)}${range('sat', '색 진하게', -100, 100, 0)}
      <div class="pe-row"><button data-p="flip">좌우 뒤집기</button><button data-p="turn">옆으로 돌리기</button><button data-p="undo">되돌리기</button><button data-p="reset">처음대로</button></div></div></div>
      <footer><button data-p="close">취소</button><button class="go" data-p="ok">캐릭터에 넣기</button></footer></div>`;
    document.body.appendChild(d);
    const cv = d.querySelector('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const zmin = fit * .3, zmax = fit * 8, toR = z => Math.log(z / zmin) / Math.log(zmax / zmin) * 100, fromR = r => zmin * (zmax / zmin) ** (r / 100);

    function path(c, s, n) {
      c.beginPath();
      if (s === 'circle') c.arc(n / 2, n / 2, n / 2, 0, 7);
      else if (s === 'face') c.ellipse(n / 2, n / 2, n * .4, n / 2, 0, 0, 7);
      else if (s === 'round') c.roundRect(0, 0, n, n, n * .16);
      else c.rect(0, 0, n, n);
    }
    // 고친 그림을 n 크기 네모에 그린다
    function out(n) {
      const c = canvas(n, n), q = c.getContext('2d', { willReadFrequently: true }), r = n / S;
      q.imageSmoothingQuality = 'high'; q.save(); path(q, E.shape, n); q.clip();
      q.translate((S / 2 + E.x) * r, (S / 2 + E.y) * r); q.rotate(E.rot * Math.PI / 2); q.scale(E.z * r * E.flip, E.z * r); q.drawImage(src, -W / 2, -H / 2); q.restore();
      if (E.light || E.con || E.sat) {
        const im = q.getImageData(0, 0, n, n), p = im.data, k = 1 + E.con / 70, b = E.light * 1.6, s = 1 + E.sat / 100;
        for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const m = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; for (let j = 0; j < 3; j++) p[i + j] = (m + (p[i + j] - m) * s - 128) * k + 128 + b; }
        q.putImageData(im, 0, 0);
      }
      return c;
    }
    let due = false; const paint = () => { if (due) return; due = true; requestAnimationFrame(() => { due = false; g.clearRect(0, 0, S, S); g.drawImage(out(S), 0, 0); g.save(); g.strokeStyle = '#2f6fed'; g.lineWidth = 3; g.setLineDash([9, 7]); path(g, E.shape, S); g.stroke(); if (E.shape === 'face') { g.lineWidth = 2; g.globalAlpha = .7; g.beginPath(); for (const x of [.34, .66]) { g.moveTo(S * x + 34, S * .47); g.ellipse(S * x, S * .47, 34, 17, 0, 0, 7); } g.moveTo(S * .6, S * .77); g.arc(S / 2, S * .74, S * .1, .3, Math.PI - .3); g.stroke(); } g.restore(); }); };
    function ui() {
      d.querySelectorAll('[data-p]').forEach(b => { const [w, v] = b.dataset.p.split(':'); if (v) b.classList.toggle('on', E[w] === v); });
      d.querySelector('.pe-hint').textContent = E.tool === 'move' && E.shape === 'face' ? '끌어서 옮기고 휠로 키워서, 눈과 입을 점선에 맞춰 주세요.' : HINT[E.tool]; d.querySelector('.w-wand').hidden = E.tool !== 'wand'; d.querySelector('.w-brush').hidden = !['era', 'back', 'pen'].includes(E.tool); d.querySelector('.w-pen').hidden = E.tool !== 'pen';
      d.querySelector('[data-p=undo]').disabled = !undo.length; cv.style.cursor = E.tool === 'move' ? 'grab' : 'crosshair';
      for (const k of ['light', 'con', 'sat', 'size', 'tol']) d.querySelector('#pe-' + k).value = E[k]; d.querySelector('#pe-zoom').value = toR(E.z);
      paint();
    }
    // 화면의 점 → 원본의 점
    const at = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * S - S / 2 - E.x, y = (e.clientY - r.top) / r.height * S - S / 2 - E.y, a = -E.rot * Math.PI / 2; return [(x * Math.cos(a) - y * Math.sin(a)) / E.z / E.flip + W / 2, (x * Math.sin(a) + y * Math.cos(a)) / E.z + H / 2]; };
    // 이어진 비슷한 색을 지운다. 처음 누른 색과 견준다
    function wipe(seeds) {
      const im = sg.getImageData(0, 0, W, H), p = im.data, seen = new Uint8Array(W * H), t = E.tol * E.tol * 3; let n = 0;
      for (const s of seeds) {
        if (seen[s] || !p[s * 4 + 3]) continue;
        const R = p[s * 4], G = p[s * 4 + 1], B = p[s * 4 + 2], q = [s]; seen[s] = 1;
        while (q.length) {
          const i = q.pop(), x = i % W; n++; p[i * 4 + 3] = 0;
          for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) { if (j < 0 || j >= W * H || seen[j] || !p[j * 4 + 3]) continue; const a = p[j * 4] - R, b = p[j * 4 + 1] - G, c = p[j * 4 + 2] - B; if (a * a + b * b + c * c <= t) { seen[j] = 1; q.push(j); } }
        }
      }
      sg.putImageData(im, 0, 0); return n;
    }
    function rub(a, b) { // 원본 위에 a 에서 b 까지 문지른다
      const w = E.size / E.z; sg.save(); sg.lineCap = sg.lineJoin = 'round'; sg.lineWidth = w;
      sg.globalCompositeOperation = E.tool === 'era' ? 'destination-out' : 'source-over';
      if (E.tool === 'back') { const pt = sg.createPattern(orig, 'no-repeat'); sg.strokeStyle = pt; } else sg.strokeStyle = E.tool === 'pen' ? E.col : '#000';
      sg.beginPath(); sg.moveTo(a[0], a[1]); sg.lineTo(b[0] + .01, b[1]); sg.stroke(); sg.restore(); paint();
    }
    let drag = null;
    cv.addEventListener('pointerdown', e => {
      if (e.button) return; e.preventDefault(); const q = at(e);
      if (E.tool === 'wand') { const x = Math.floor(q[0]), y = Math.floor(q[1]); if (x < 0 || y < 0 || x >= W || y >= H) return; snap(); wipe([y * W + x]); ui(); return; }
      snap(); drag = { q, x: e.clientX - E.x * cv.clientWidth / S, y: e.clientY - E.y * cv.clientWidth / S }; try { cv.setPointerCapture(e.pointerId); } catch {} if (E.tool !== 'move') rub(q, q);
    });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      if (E.tool === 'move') { const r = S / cv.clientWidth; E.x = Math.max(-S * 2, Math.min(S * 2, (e.clientX - drag.x) * r)); E.y = Math.max(-S * 2, Math.min(S * 2, (e.clientY - drag.y) * r)); paint(); }
      else { const q = at(e); rub(drag.q, q); drag.q = q; }
    });
    const up = () => { if (drag) { drag = null; ui(); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); E.z = Math.max(zmin, Math.min(zmax, E.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); ui(); }, { passive: false });
    d.addEventListener('input', e => { const r = e.target.dataset.r; if (r) { if (r === 'zoom') E.z = fromR(+e.target.value); else E[r] = +e.target.value; paint(); } else if (e.target.id === 'pe-col') E.col = e.target.value; });

    // 서버에 나눠 담을 수 있는 크기까지 줄인다. 테두리는 안쪽으로 조금 남긴다
    function shrink() {
      const big = out(S), p = big.getContext('2d').getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
      for (let y = 0, i = 3; y < S; y++) for (let x = 0; x < S; x++, i += 4) if (p[i] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } // 빈 둘레는 잘라서 캐릭터에 꼭 맞게 놓인다
      if (x1 < 0) return ''; const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      for (const n of [256, 224, 192, 160, 128, 96, 64]) { const r = n / Math.max(bw, bh), c = canvas(Math.max(1, Math.round(bw * r)), Math.max(1, Math.round(bh * r))), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(big, x0, y0, bw, bh, 0, 0, c.width, c.height); for (const k of [.9, .78, .62]) { const u = c.toDataURL('image/webp', k); if (window.LookPics.good(u)) return u; if (!u.startsWith('data:image/webp')) break; } }
      return '';
    }
    const close = () => { removeEventListener('keydown', key, true); d.remove(); };
    const back = () => { const u = undo.pop(); if (u) { const tool = E.tool; sg.putImageData(u.p, 0, 0); Object.assign(E, u.e, { tool }); ui(); } };
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-p]'); if (!b || b.disabled) return; const [w, v] = b.dataset.p.split(':');
      if (w === 'tool') E.tool = v; else if (w === 'shape') { snap(); E.shape = v; }
      else if (w === 'flip') { snap(); E.flip = -E.flip; } else if (w === 'turn') { snap(); E.rot = (E.rot + 1) % 4; }
      else if (w === 'auto') { snap(); const l = []; for (let x = 0; x < W; x += 4) l.push(x, (H - 1) * W + x); for (let y = 0; y < H; y += 4) l.push(y * W, y * W + W - 1); wipe(l); }
      else if (w === 'undo') { back(); return; } else if (w === 'reset') { snap(); sg.clearRect(0, 0, W, H); sg.drawImage(orig, 0, 0); Object.assign(E, first, { tool: E.tool }); }
      else if (w === 'close') { close(); return; }
      else if (w === 'ok') { const u = shrink(); if (!u) { opt.say('남은 그림이 없어요. 되돌리기를 눌러 주세요.'); return; } close(); opt.done(u, E.shape); return; }
      ui();
    });
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); back(); } };
    addEventListener('keydown', key, true); ui();
  }
  window.PhotoEdit = { open, busy: () => !!document.querySelector('.photo-ed') };
})();
