// 집 고치기: 별로 집을 한 곳씩 고치고, 다 고친 집은 내 집 모음에 남는다.
// 화면은 #app 위에 덮는 별도의 층이라 방과 게임에는 영향을 주지 않는다. 집 내용은 house-list.js 에 있다.
{
  const E = window.ECON;
  const SHOP = [[1, 200000], [3, 550000], [10, 1700000]]; // [별, 게임 머니]
  const GIFT = 3;       // 집을 다 고치면 받는 선물 별
  const N = 1024;       // 그림 좌표 크기
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const man = n => E.shortWon(n).replace(/(만|억)(?=\d)/, '$1 ') + (/[만억천]$/.test(E.shortWon(n)) ? ' 원' : '원');
  const eul = w => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? '을' : '를');
  const sfx = () => window.SFX;
  const A = window.HOUSE_ART, SZ = 768;
  const LIST = (window.HOUSE_LIST || []).filter((h, i, all) => {
    const ok = h && h.id && h.name && h.pic && all.findIndex(q => q.id === h.id) === i;
    if (!ok) console.warn('집 목록 항목을 확인해 주세요 (id, name, pic 필요, id 는 겹치지 않게):', h);
    return ok;
  }).map(h => ({ ...h, spots: A.houseItems(h) }));
  // ---------- 저장 (economy.js 의 내 프로필에 함께 들어간다) ----------
  const me = () => { const p = E.me(); if (!(p.stars >= 0)) p.stars = 0; if (!p.homes || typeof p.homes !== 'object') p.homes = {}; return p; };
  const fixed = h => { const d = me().homes[h.id]; return h.spots.filter(s => d && d.includes(s.key)).map(s => s.key); };
  const full = h => fixed(h).length === h.spots.length;
  const current = () => LIST.findIndex(h => !full(h));       // 지금 고치는 집 (-1 이면 모두 완성)
  function earn(n = 1) { me().stars += n; E.save(); return n; }

  // ---------- 그림 ----------
  const pics = {};
  const load = h => pics[h.id] || (pics[h.id] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete pics[h.id]; no(); }; i.src = 'img/house/' + h.pic; }));
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = SZ; return c; };
  const state = (h, img, done) => { const c = canvas(); A.drawHouse(c, img, h, done); return c; };
  function rng(seed) { let s = 7; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const star4 = (c, x, y, r, a) => { c.save(); c.globalAlpha = Math.max(0, a); c.translate(x, y); c.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .28 : r, t = i * Math.PI / 4; c.lineTo(Math.cos(t) * q, Math.sin(t) * q); } c.closePath(); c.fillStyle = '#fffbe0'; c.strokeStyle = '#e0a12c'; c.lineWidth = 2; c.fill(); c.stroke(); c.restore(); };

  // ---------- 화면 ----------
  let el = null, V = null, raf = 0, leaveCb = null;
  const STAR = '<svg class="hs" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z" fill="#ffcf3a" stroke="#6b4210" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const COIN = '<svg class="hs" viewBox="0 0 24 24"><ellipse cx="12" cy="14" rx="10.5" ry="8" fill="#7a4f16" stroke="#3a2410" stroke-width="1.4"/><ellipse cx="12" cy="11" rx="10.5" ry="8" fill="#dcae45" stroke="#3a2410" stroke-width="1.4"/><path d="M9.3 8.6h5.4v4.8H9.3z" fill="#5a3a1e"/></svg>';
  const HOME = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff6df" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg>';

  function open(onLeave, shop) {
    if (el || !LIST.length) return;
    leaveCb = onLeave || leaveCb;
    const i = current();
    V = { view: i < 0 ? 'album' : 'room', i: Math.max(0, i), shop: !!shop, busy: false };
    el = document.createElement('div'); el.className = 'myhouse'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '우리 집');
    el.addEventListener('click', click);
    document.body.appendChild(el); addEventListener('resize', fit); draw();
  }
  function close() { if (!el) return; cancelAnimationFrame(raf); removeEventListener('resize', fit); el.remove(); el = null; V = null; leaveCb && leaveCb(); }
  function back() { if (!el) return false; if (V.shop) { V.shop = false; draw(); } else if (V.view === 'room' && V.visit) { V.view = 'album'; V.visit = false; draw(); } else close(); return true; }

  function draw() {
    if (!el) return;
    const p = me(), top = `<div class="htop"><button data-h="close" aria-label="나가기">${HOME}</button><h1>${V.view === 'album' ? '내 집 모음' : V.visit ? esc(LIST[V.i].name) : '우리 집'}</h1>${V.view === 'room' ? '<button data-h="album" class="tx">내 집 모음</button>' : current() >= 0 ? '<button data-h="fix" class="tx">집 고치기</button>' : ''}</div>
      <div class="hbar"><div class="hp">${STAR}<b>별 ${p.stars}개</b><button data-h="shop" aria-label="별 사기">+</button></div><div class="hp">${COIN}<b>${man(p.money)}</b></div></div>`;
    el.innerHTML = top + (V.view === 'album' ? albumHTML() : roomHTML()) + (V.shop ? shopHTML() : '') + (V.toast ? `<div class="htoast" role="status">${esc(V.toast)}</div>` : '');
    if (V.view === 'room') { fit(); paint(); }
  }
  function say(t) { V.toast = t; draw(); const v = V; clearTimeout(say.t); say.t = setTimeout(() => { if (V === v) { V.toast = ''; el?.querySelector('.htoast')?.remove(); } }, 2200); }

  function roomHTML() {
    const h = LIST[V.i], d = fixed(h), n = h.spots.length, done = d.length === n && !V.busy;
    const pins = h.spots.map((s, i) => d.includes(s.key) ? '' : `<button class="pin" data-fix="${i}" style="left:${s.bubble[0] / N * 100}%;top:${s.bubble[1] / N * 100}%" aria-label="${esc(s.name)} 고치기, 별 ${s.stars}개"><span>${s.icon || '🔧'}</span></button>`).join('');
    const next = LIST[current()];
    let low;
    if (V.visit && done) low = '<div class="hend"><button class="hb wood" data-h="album">내 집 모음으로</button></div>';
    else if (done) low = `<div class="hnext">${next ? `<img class="old" src="img/house/${next.pic}" alt="">` : ''}<div><b>${esc(eul(h.name))} 다 고쳤어요!</b>${next ? `<p>다음 집: ${esc(next.name)}</p>` : '<p>모든 집을 다 모았어요!</p>'}${V.gift ? `<p>선물: 별 ${GIFT}개를 받았어요</p>` : ''}</div></div>
      <div class="hend"><button class="hb wood" data-h="album">내 집 모음</button>${next ? '<button class="hb green" data-h="fix">다음 집으로</button>' : ''}</div>`;
    else low = `<div class="hgrid">${h.spots.map((s, i) => { const ok = d.includes(s.key); return `<div class="hcd"><span class="${s.name.length > 4 ? 'long' : ''}"><i>${s.icon || '🔧'}</i>${esc(s.name)}</span>${ok ? '<em>다 고쳤어요</em>' : `<button data-fix="${i}" class="${me().stars < s.stars ? 'few' : ''}" aria-label="${esc(s.name)} 고치기, 별 ${s.stars}개">${STAR}${s.stars}</button>`}</div>`; }).join('')}</div>`;
    return `<div class="hpic"><div class="hsq"><canvas width="${SZ}" height="${SZ}"></canvas>${V.busy ? '' : pins}</div></div>
      <div class="hlow"><div class="hprog"><b>${esc(h.name)} 고치기 ${d.length}/${n}</b><span><i style="width:${d.length / n * 100}%"></i></span></div>${low}</div>
      <p class="hfoot">${done ? '다 고친 집은 내 집 모음에 들어가요' : '게임을 이기거나 깨면 별을 받아요'}</p>`;
  }
  function albumHTML() {
    const cur = current(), got = LIST.filter(full).length;
    return `<div class="halb"><p><b>모은 집 ${got}채</b><span>전부 모으면 ${LIST.length}채</span></p><div>${LIST.map((h, i) => {
      const f = full(h), c = i === cur;
      return `<button class="ha${f ? ' got' : ''}" data-visit="${i}"${f || c ? '' : ' disabled'}><span class="im"><img loading="lazy" class="${f ? '' : c ? 'old' : 'lock'}" src="img/house/${h.pic}" alt="">${f ? '<i class="ok">✓</i>' : c ? '' : '<i class="lk">🔒</i>'}</span><span class="nm"><b>${esc(h.name)}</b><small>${f ? '구경하기 ›' : c ? `고치는 중 ${fixed(h).length}/${h.spots.length}` : '아직 잠김'}</small></span></button>`; }).join('')}</div></div>
      <p class="hfoot">다 고친 집을 누르면 다시 구경할 수 있어요</p>`;
  }
  function shopHTML() {
    const m = me().money, one = SHOP[0][1];
    return `<div class="hshade" data-h="shopx"><div class="hshop" role="dialog" aria-label="별 가게"><h2>별 가게<button data-h="shopx" aria-label="닫기">✕</button></h2><div class="in"><p>${COIN}내 게임 머니 ${man(m)}</p>
      ${SHOP.map(([n, c], i) => `<div class="hs1"><span class="st">${STAR.repeat(Math.min(3, n))}</span><span class="t"><b>별 ${n}개</b>${one * n > c ? `<small>${man(one * n - c)} 싸요</small>` : ''}</span><button data-buy="${i}" ${m < c ? 'disabled' : ''}>${man(c)}</button></div>`).join('')}
      <div class="free">${STAR}<span>게임을 이기거나 깨면<br><b>별 1개를 공짜로 받아요</b></span><button data-h="close">게임하기</button></div></div></div></div>`;
  }
  // 그림은 정사각형. 아래 칸이 다 보이도록 남는 높이에 맞춘다
  function fit() {
    const box = el && el.querySelector('.hpic'); if (!box) return;
    const sq = box.firstElementChild; sq.style.width = sq.style.height = '0px';
    const s = Math.floor(Math.min(box.clientWidth, box.clientHeight)); sq.style.width = sq.style.height = s + 'px';
  }

  // 낡은 그림 위에 고친 조각을 얹는다
  async function paint(anim) {
    const h = LIST[V.i], v = V;
    let img; try { img = await load(h); } catch { if (V === v) { V.busy = false; say('그림을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'); } return; }
    if (V !== v || !el || LIST[V.i] !== h) return;
    const d = fixed(h), g = el.querySelector('canvas')?.getContext('2d'); if (!g) return;
    cancelAnimationFrame(raf);
    const after = state(h, img, d);
    if (!anim) { g.drawImage(after, 0, 0); return; }
    // 고치는 움직임: 뚝딱뚝딱 먼지가 일고, 새 모습이 빛나며 나타난다
    const s = anim.spot, before = state(h, img, d.filter(k => k !== s.key)), R = rng(s.key + h.id), pts = [], t0 = performance.now();
    const xs = s.shape ? s.shape.flat() : [[60, 60], [964, 964]], X = xs.map(p => p[0]), Y = xs.map(p => p[1]);
    const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    for (let i = 0; i < 26; i++) pts.push([x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 10 + R() * 22, R()]);
    sfx()?.repair?.();
    const step = now => {
      if (V !== v || !el) return;
      const t = (now - t0) / 1900, k = Math.min(1, Math.max(0, (t - .38) / .3));
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(before, 0, 0);
      g.save(); g.scale(SZ / N, SZ / N);
      if (t < .5) for (const [x, y, r, q] of pts) { const a = Math.sin(Math.min(1, Math.max(0, t / .5 * 1.3 - q * .3)) * Math.PI); g.globalAlpha = a * .5; g.fillStyle = '#e9dcc0'; g.beginPath(); g.arc(x, y - t * 60, r * (1 + t * 3), 0, 7); g.fill(); }
      g.restore();
      if (k > 0) {
        g.globalAlpha = k; g.drawImage(after, 0, 0); g.scale(SZ / N, SZ / N);
        const glow = Math.sin(Math.min(1, (t - .38) / .62) * Math.PI);
        if (s.shape) { g.save(); g.globalAlpha = Math.max(0, glow); A.trace(g, s.shape); g.strokeStyle = '#ffd75e'; g.lineWidth = 9; g.shadowColor = '#ffe9a0'; g.shadowBlur = 24; g.lineJoin = 'round'; g.stroke(); g.restore(); }
        for (const [x, y, r, q] of pts) star4(g, x, y, r * 1.3, Math.sin(Math.min(1, Math.max(0, (t - .4 - q * .25) / .35)) * Math.PI));
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      if (t < 1) raf = requestAnimationFrame(step); else anim.end();
    };
    raf = requestAnimationFrame(step);
  }

  function fix(i) {
    const h = LIST[V.i], s = h.spots[i], p = me();
    if (V.busy || !s || fixed(h).includes(s.key) || V.i !== current()) return;
    if (p.stars < s.stars) { sfx()?.tick?.(); V.shop = true; say(`별이 ${s.stars - p.stars}개 더 필요해요`); return; }
    p.stars -= s.stars;
    (p.homes[h.id] = p.homes[h.id] || []).push(s.key);
    const fin = full(h); if (fin) p.stars += GIFT; // 화면을 닫아도 선물이 사라지지 않게 바로 저장한다
    E.save();
    V.busy = true; V.gift = fin; draw();
    paint({ spot: s, end() { V.busy = false; if (fin) sfx()?.houseDone?.(); draw(); } }).catch(e => { console.error(e); if (V) { V.busy = false; draw(); } });
  }
  function buy(i) {
    const [n, c] = SHOP[i], p = me();
    if (p.money < c) return;
    E.applyDelta(p, -c); earn(n); sfx()?.star?.(); window.HOUSE.onMoney?.(); say(`별 ${n}개를 샀어요`);
  }
  function click(e) {
    const t = e.target.closest('button'), shade = e.target.classList.contains('hshade');
    if (!t && !shade) return;
    if (shade) { V.shop = false; draw(); return; }
    if (t.disabled) return;
    if (t.dataset.fix != null) return fix(+t.dataset.fix);
    if (t.dataset.buy != null) return buy(+t.dataset.buy);
    if (V.busy && t.dataset.h !== 'close') return;
    sfx()?.btn?.();
    const k = t.dataset.h;
    if (k === 'close') return close();
    if (t.dataset.visit != null) { V.i = +t.dataset.visit; V.view = 'room'; V.visit = full(LIST[V.i]); V.gift = false; }
    else if (k === 'shop') V.shop = true;
    else if (k === 'shopx') V.shop = false;
    else if (k === 'album') { V.view = 'album'; V.visit = false; }
    else if (k === 'fix') { V.view = 'room'; V.i = Math.max(0, current()); V.visit = false; V.gift = false; }
    draw();
  }
  // 첫 화면과 대기실에 놓는 단추
  function badge() {
    if (!LIST.length) return '';
    const c = current(), h = LIST[c];
    return `<button class="hbadge" id="openHouse" type="button"><i>🏠</i><span>${h ? `${esc(h.name)} 고치기 ${fixed(h).length}/${h.spots.length}` : `내 집 모음 ${LIST.length}채 완성`}</span><b>${STAR}${me().stars}</b></button>`;
  }
  // 게임 결과 창에 붙이는 줄
  const won = n => n ? `<div class="hwon">${STAR}<span>별 ${n}개를 받았어요 <small>(모은 별 ${me().stars}개)</small></span><button id="openHouse" type="button">집 고치기</button></div>` : '';

  window.HOUSE = { LIST, open, close, back, isOpen: () => !!el, earn, badge, won, current, fixed, onMoney: null };
}
