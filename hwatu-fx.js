/* 고스톱 화면 효과 — 타격(번쩍·파편·흔들림), 큰 글씨 외침(3고!·쪽!·고도리!), 금화 소나기.
 * 모두 화면 위에 잠깐 떴다 사라지는 장식이라 누르기를 막지 않고, 게임 판(gtable)이 다시 그려져도 이어진다.
 * 시간은 연출 속도 설정(MG.fx)을 따른다. "동작 줄이기" 설정이면 흔들림·파편·금화는 생략한다.
 */
(function () {
  'use strict';
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ms = t => (window.MG && MG.fx ? MG.fx.ms(t) : t);
  const css = document.createElement('style');
  css.textContent = `
.hfx{position:fixed;left:0;top:0;pointer-events:none;z-index:95}
.hfx svg{position:absolute;overflow:visible}
.hcall{position:fixed;z-index:97;pointer-events:none;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);white-space:nowrap}
.hcall .ry{position:absolute;left:50%;top:50%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(rgba(255,236,150,.3) 0 5deg,transparent 5deg 15deg);-webkit-mask:radial-gradient(#000 0,transparent 24%);mask:radial-gradient(#000 0,transparent 24%)}
.hcall b{position:relative;text-align:center;font:clamp(60px,21vw,112px)/1 "Jua";font-weight:400;letter-spacing:-2px;color:#fff;-webkit-text-stroke:10px #3a1408;paint-order:stroke fill;filter:drop-shadow(0 6px 0 #3a1408) drop-shadow(0 12px 10px rgba(0,0,0,.45))}
.hcall b i{font-style:normal;color:#ffd02e}
.hcall.gold b{color:#ffd02e}.hcall.red b{color:#ff6b5e}.hcall.long b{font-size:clamp(46px,15vw,84px)}
.hcall small{position:relative;margin-top:10px;font:20px "Jua";color:#fff;background:#3a1408;border-radius:99px;padding:2px 16px}
.hcoins{position:fixed;inset:0;width:100%;height:100%;z-index:12;pointer-events:none}
.hcall .shown{display:flex;gap:8px;justify-content:center;margin-bottom:12px;letter-spacing:0;-webkit-text-stroke:0}
.hcall .shown .hc{--w:min(84px,22vw);box-shadow:0 0 0 3px #ffd02e,0 6px 12px rgba(0,0,0,.5)}
.hcall .shown .hc:nth-child(1){transform:rotate(-7deg) translateY(5px)}.hcall .shown .hc:nth-child(3){transform:rotate(7deg) translateY(5px)}
`;
  document.head.appendChild(css);

  const add = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html || ''; document.body.appendChild(d); return d; };
  const kill = (el, t) => setTimeout(() => el.remove(), t);

  // 뾰족한 별 모양 파편
  function star(r, n, inner) {
    let p = '';
    for (let i = 0; i < n * 2; i++) {
      const a = Math.PI * i / n + Math.random() * .2, q = i % 2 ? r * inner : r * (.7 + Math.random() * .3);
      p += `${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)} `;
    }
    return `<svg><polygon points="${p}" fill="#fff"/></svg>`;
  }

  // 패가 바닥을 치는 순간. big = 짝을 맞춰 칠 때(더 세게)
  function hit(x, y, w, big) {
    if (reduce()) return;
    const host = add('hfx'), D = ms(big ? 420 : 300);
    host.style.transform = `translate(${x}px,${y}px)`;
    const h = w * 1.76;
    // 사방으로 뻗는 빛줄기
    let rays = '';
    for (let i = 0; i < (big ? 18 : 9); i++) {
      const a = Math.random() * Math.PI * 2, r0 = w * (.9 + Math.random() * .5), r1 = r0 + w * (big ? 1.5 + Math.random() * 2.4 : .6 + Math.random());
      rays += `<line x1="${Math.cos(a) * r0}" y1="${Math.sin(a) * r0}" x2="${Math.cos(a) * r1}" y2="${Math.sin(a) * r1}" stroke="#fff" stroke-width="${1 + Math.random() * 2}" stroke-linecap="round"/>`;
    }
    const r = add('', `<svg>${rays}</svg>`); host.appendChild(r);
    r.animate([{ transform: 'scale(.6)', opacity: .95 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: D, easing: 'ease-out', fill: 'both' });
    // 모서리에서 튀는 파편
    if (big) [[1, -1, .62], [-1, 1, .42], [1, 1, .26], [-1, -1, .3]].forEach(([sx, sy, k]) => {
      const s = add('', star(w * k, 8, .38)); host.appendChild(s);
      const px = sx * w * .52, py = sy * h * .48;
      s.style.position = 'absolute';
      s.animate([{ transform: `translate(${px}px,${py}px) scale(.3)`, opacity: 1 }, { transform: `translate(${px * 1.25}px,${py * 1.2}px) scale(1.15)`, opacity: 1, offset: .45 }, { transform: `translate(${px * 1.6}px,${py * 1.5}px) scale(.7)`, opacity: 0 }], { duration: D, easing: 'ease-out', fill: 'both' });
    });
    kill(host, D + 60);
    shake(big ? 5 : 2, big ? 240 : 140);
  }
  function shake(px, t) {
    const el = document.querySelector('.gfloor');
    if (!el || reduce()) return;
    el.animate([0, 1, -.8, .6, -.35, 0].map((k, i) => ({ transform: `translate(${(i % 2 ? k : -k) * px}px,${k * px}px)` })), { duration: ms(t), easing: 'linear' });
  }

  // 큰 글씨 외침. html 안의 <i>는 금색
  function call(html, o) {
    o = o || {};
    const fl = document.querySelector('.gfloor');
    if (!fl) return;
    document.querySelectorAll('.hcall').forEach(e => e.remove());
    const r = fl.getBoundingClientRect(), D = ms(o.ms || (o.big ? 1500 : 1050));
    const el = add('hcall ' + (o.cls || ''), `${o.big && !reduce() ? '<div class="ry"></div>' : ''}<b>${html}</b>${o.sub ? `<small>${o.sub}</small>` : ''}`);
    el.style.left = r.left + r.width / 2 + 'px'; el.style.top = r.top + r.height / 2 + 'px';
    const c = 'translate(-50%,-50%) ';
    if (reduce()) el.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: D, fill: 'both' });
    else {
      el.animate([
        { transform: c + 'scale(3)', opacity: 0, easing: 'cubic-bezier(.5,0,.9,.5)' },
        { transform: c + 'scale(.9)', opacity: 1, offset: .16 },
        { transform: c + 'scale(1.08)', opacity: 1, offset: .24 },
        { transform: c + 'scale(1)', opacity: 1, offset: .32 },
        { transform: c + 'scale(1.03)', opacity: 1, offset: .82 },
        { transform: c + 'scale(1.35)', opacity: 0 }], { duration: D, fill: 'both' });
      const ry = el.querySelector('.ry');
      if (ry) ry.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(40deg)' }], { duration: D });
      setTimeout(() => shake(o.big ? 8 : 4, 300), D * .16);
    }
    kill(el, D);
  }

  // 사건 → 외침
  const CALLS = {
    go: n => [`<i>${n}</i>고!`, { big: n >= 2, sub: n === 1 ? '+1점' : n === 2 ? '+2점' : `×${2 ** (n - 2)}배` }],
    stop: () => ['스톱!', { cls: 'red', big: true }],
    jjok: () => ['쪽!', { cls: 'gold' }],
    ttadak: () => ['따닥!', { cls: 'gold' }],
    sseul: () => ['쓸!', { cls: 'gold' }],
    ppeok: () => ['뻑!', { cls: 'red' }],
    steal4: () => ['네 장 먹기!', { cls: 'gold long' }],
    joker: () => ['보너스!', { cls: 'gold long' }],
    // 흔든 패 3장을 모두에게 보여 준다
    shake: cards => [`<span class="shown">${(cards || []).map(c => MG.games.gostop.art(c)).join('')}</span>흔들기!`, { cls: 'gold long', sub: '×2배', ms: 2400 }],
    bomb: () => ['폭탄!', { cls: 'red', big: true, sub: '×2배' }],
    chongtong: () => ['총통!', { cls: 'gold', big: true }],
    combo: name => [`<i>${name}</i>!`, { cls: 'long', big: true }]
  };
  const event = (kind, extra) => { const f = CALLS[kind]; if (f) call(...f(extra)); };

  // ---------- 금화 ----------
  function drawCoin(g, r, k) { // k: 회전에 따른 가로 폭 비율(0~1)
    const w = Math.max(.12, k);
    g.save(); g.scale(w, 1);
    g.fillStyle = '#b56a00'; g.beginPath(); g.arc(r * .1 / w, r * .06, r, 0, 7); g.fill();
    const gr = g.createLinearGradient(-r, -r, r, r);
    gr.addColorStop(0, '#fff0a0'); gr.addColorStop(.45, '#ffc929'); gr.addColorStop(1, '#ef9a00');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = '#d98900'; g.lineWidth = r * .1; g.beginPath(); g.arc(0, 0, r * .7, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = r * .09; g.beginPath(); g.arc(0, 0, r * .84, 3.5, 4.6); g.stroke();
    g.restore();
  }
  const rained = new Set();
  function coins(key) { // 한 판에 한 번만
    if (rained.has(key) || reduce()) return;
    rained.add(key);
    const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.className = 'hcoins'; cv.width = W * dpr; cv.height = H * dpr;
    document.body.appendChild(cv);
    const g = cv.getContext('2d');
    const list = Array.from({ length: 64 }, () => ({ x: Math.random() * W, t0: Math.random() * 2.1, r: 11 + Math.random() * 13, v: 90 + Math.random() * 160, vx: (Math.random() - .5) * 50, sp: 4 + Math.random() * 7, a: Math.random() * 6, tilt: (Math.random() - .5) * .9 }));
    const start = performance.now();
    (function frame(now) {
      const t = (now - start) / 1000;
      if (t > 4 || !document.querySelector('.gwin')) { cv.remove(); return; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.globalAlpha = Math.min(1, (4 - t) * 2);
      for (const c of list) {
        const q = t - c.t0; if (q < 0) continue;
        const y = -30 + c.v * q + 330 * q * q; if (y > H + 40) continue;
        g.save(); g.translate(c.x + c.vx * q, y); g.rotate(c.tilt); drawCoin(g, c.r, Math.abs(Math.cos(c.a + c.sp * q))); g.restore();
      }
      requestAnimationFrame(frame);
    })(start);
  }
  // 화면 아래에 쌓인 금화 더미(그림)
  function stacks() {
    const hs = [5, 3, 6, 4, 7, 3, 5, 4, 6], front = [2, 4, 1, 3, 2, 3, 1, 4, 2, 3];
    const pile = (x, n, y0) => {
      let s = '';
      for (let i = 0; i < n; i++) {
        const y = y0 - i * 9, dx = ((i * 7) % 3 - 1) * 1.5;
        s += `<g transform="translate(${x + dx} ${y})"><path d="M-25 0v9a25 10 0 0 0 50 0v-9z" fill="url(#hcE)" stroke="#a86200" stroke-width="1"/><ellipse rx="25" ry="10" fill="url(#hcT)" stroke="#c77f00" stroke-width="1"/><ellipse rx="17" ry="6.4" fill="none" stroke="#dd9200" stroke-width="1.6"/></g>`;
      }
      return s;
    };
    return `<svg class="hstack" viewBox="0 0 420 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
      <linearGradient id="hcE"><stop offset="0" stop-color="#ffd84d"/><stop offset=".4" stop-color="#f5ab12"/><stop offset="1" stop-color="#b86e00"/></linearGradient>
      <linearGradient id="hcT" x2="1" y2="1"><stop offset="0" stop-color="#fff3ad"/><stop offset=".6" stop-color="#ffcd35"/><stop offset="1" stop-color="#f3a000"/></linearGradient></defs>
      ${hs.map((n, i) => pile(18 + i * 48, n, 92)).join('')}${front.map((n, i) => pile(-4 + i * 48, n, 110)).join('')}</svg>`;
  }
  // 금액이 0에서부터 올라가는 숫자. 다시 그려져도 이어서 센다
  const counts = new Map();
  function count(key) {
    const el = () => document.querySelector('.gwin [data-count]');
    if (reduce() || !el()) return;
    const first = !counts.has(key);
    if (first) counts.set(key, performance.now());
    const t0 = counts.get(key), D = 1300;
    if (performance.now() - t0 >= D) return;
    const put = () => {
      const e = el(); if (!e) return false;
      const k = Math.min(1, Math.max(0, (performance.now() - t0) / D)), v = Math.round(+e.dataset.count * (1 - (1 - k) ** 3));
      e.textContent = '+' + v.toLocaleString('ko-KR') + '원';
      return k < 1;
    };
    put();
    if (first) (function f() { if (put()) requestAnimationFrame(f); })();
  }

  window.HwFX = { hit, call, event, coins, stacks, count, ms, reduce };
})();
