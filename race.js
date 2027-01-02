// 겨루기 퍼즐의 공통 틀. 모두 같은 문제를 각자 풀고, 먼저 끝낸 사람이 이긴다(혼자면 끝까지 풀면 된다).
// 문제는 spec.seed와 단계만으로 만들어서 누구에게나 똑같다. 서로에게는 푼 정도(%)와 걸린 시간만 보낸다.
// 퍼즐 하나는 RACE.games[이름] = { make(rng, 단계) → P, start(P) → s, pct(P, s) → 0~100, mount(무대, R) → { draw(), close() } }
{
  const RACE = window.RACE = { games: {} };
  RACE.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  RACE.shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  RACE.LEVELS = ['쉬움', '보통', '어려움'];
  const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const KEY = 'nmpz:race';
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  // hooks.change(%)는 푼 정도가 바뀔 때, hooks.done(걸린 ms)은 다 풀었을 때 한 번 부른다
  RACE.open = (spec, hooks) => {
    const D = RACE.games[spec.kind], lv = Math.max(1, Math.min(3, (spec.opt && +spec.opt.lv) || 2)), P = D.make(RACE.rng(spec.seed | 0), lv);
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
    if (!saved || saved.gid !== spec.gid) saved = null; // 새로고침해도 풀던 데까지 이어진다
    const el = document.createElement('div');
    el.className = 'race rc-' + spec.kind;
    el.innerHTML = `<div class="rc-bar"></div><div class="rc-stage"></div><div class="rc-tools">${D.noUndo ? '' : '<button class="rc-btn" data-rc="undo"><svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/></svg>되돌리기</button>'}${D.noReset ? '' : '<button class="rc-btn" data-rc="reset"><svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.5-5.4M7 2v5h5"/></svg>처음부터</button>'}${hooks.canGive ? '<button class="rc-btn give" id="resignBtn">포기</button>' : ''}</div>`;
    const R = {
      P, lv, el, s: saved ? saved.s : D.start(P), hist: [], t0: saved ? saved.t0 : Date.now(), over: false, done: 0, p: 0, watch: !hooks.canGive,
      get idle() { return this.over || !!this.done || this.watch; }, // 더 움직일 수 없는 때
      ms: b => window.MG && MG.fx ? MG.fx.ms(b) : b,
      sfx: (n, ...a) => { const S = window.SFX; if (S && S[n]) S[n](...a); },
      mark() { this.hist.push(JSON.stringify(this.s)); if (this.hist.length > 300) this.hist.shift(); },
      change() {
        const p = Math.round(D.pct(P, this.s));
        try { sessionStorage.setItem(KEY, JSON.stringify({ gid: spec.gid, t0: this.t0, s: this.s })); } catch {}
        if (p !== this.p) { this.p = p; if (p < 100) hooks.change(p); }
        if (p >= 100 && !this.done) { this.done = Math.max(1, Date.now() - this.t0); el.classList.add('cleared'); hooks.done(this.done); }
        tools();
      }
    };
    const view = D.mount(el.querySelector('.rc-stage'), R);
    const bar = el.querySelector('.rc-bar'), undo = el.querySelector('[data-rc=undo]');
    const tools = () => { if (undo) undo.disabled = R.idle || !R.hist.length; const r = el.querySelector('[data-rc=reset]'); if (r) r.disabled = R.idle; const g = el.querySelector('.give'); if (g) g.hidden = R.idle; };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-rc]'); if (!b || R.idle) return;
      if (b.dataset.rc === 'undo' && R.hist.length) { R.sfx('unplace'); R.s = JSON.parse(R.hist.pop()); view.draw('undo'); R.change(); }
      if (b.dataset.rc === 'reset') { R.sfx('unplace'); R.mark(); R.s = D.restart ? D.restart(P, R.s) : D.start(P); view.draw('reset'); R.change(); }
    });
    el.addEventListener('contextmenu', e => e.preventDefault());
    const clock = () => { const t = el.querySelector('.rc-time'); if (t && !R.over) t.textContent = fmt(R.done || Date.now() - R.t0); };
    const ro = window.ResizeObserver ? new ResizeObserver(() => view.size && view.size()) : null;
    if (ro) ro.observe(el.querySelector('.rc-stage'));
    const iv = setInterval(clock, 250);
    R.p = Math.round(D.pct(P, R.s));
    let html = '';
    return {
      el, R, view,
      close() { clearInterval(iv); if (ro) ro.disconnect(); if (view.close) view.close(); },
      // list: [{ name, color, face, me, p, d }] (d: 걸린 ms, -1은 포기)
      update(list, over) {
        R.over = over; tools(); el.classList.toggle('over', over);
        const h = list.map(x => `<div class="rc-pl${x.me ? ' me' : ''}${x.win ? ' win' : ''}" style="--pc:${x.color}"><span class="rc-f">${x.face}</span><span><b>${esc(x.name)}</b><i><u style="width:${x.d > 0 ? 100 : x.p}%"></u></i></span><em>${x.d < 0 ? '포기' : x.d ? fmt(x.d) : x.p + '%'}</em></div>`).join('') + `<div class="rc-clock"><small>${RACE.LEVELS[lv - 1]}</small><b class="rc-time">${fmt(R.done || Date.now() - R.t0)}</b></div>`;
        if (h !== html) { const t = el.querySelector('.rc-time'); html = h; bar.innerHTML = h; if (t && over) el.querySelector('.rc-time').textContent = t.textContent; else clock(); }
      }
    };
  };

  // ---------- 숫자 밀기 ----------
  // 빈칸과 같은 줄의 조각을 누르면 사이에 있는 조각까지 한꺼번에 밀린다
  RACE.games.slide = {
    make(r, lv) { // 다 맞춘 판에서 빈칸을 마구 움직여 섞는다 (거꾸로 하면 반드시 풀린다)
      const n = lv + 2, a = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n));
      let b = n * n - 1, last = -1;
      for (let k = 0; k < n * n * 40 || b !== n * n - 1 && k < 5000; k++) {
        const x = b % n, y = (b - x) / n, c = [];
        if (x) c.push(b - 1); if (x < n - 1) c.push(b + 1); if (y) c.push(b - n); if (y < n - 1) c.push(b + n);
        const t = c.filter(i => i !== last), q = t[Math.floor(r() * t.length)];
        a[b] = a[q]; a[q] = 0; last = b; b = q;
      }
      return { n, a };
    },
    start: P => P.a.slice(),
    pct: (P, s) => s.reduce((c, v, i) => c + (v && v === i + 1 ? 1 : 0), 0) / (s.length - 1) * 100,
    slide(n, s, i) { // i를 눌렀을 때 움직이는 조각 수 (0이면 못 민다)
      const b = s.indexOf(0), bx = b % n, by = Math.floor(b / n), x = i % n, y = Math.floor(i / n);
      if (i === b || (x !== bx && y !== by)) return 0;
      const d = x === bx ? (y > by ? n : -n) : (x > bx ? 1 : -1); let k = 0;
      for (let q = b; q !== i; q += d) { s[q] = s[q + d]; s[q + d] = 0; k++; }
      return k;
    },
    mount(box, R) {
      const n = R.P.n, D = RACE.games.slide;
      box.innerHTML = `<div class="sl-frame"><i class="br a"></i><i class="br b"></i><i class="br c"></i><i class="br d"></i><div class="sl-in" style="--n:${n}">${Array.from({ length: n * n - 1 }, (_, i) => `<button class="sl-t" data-n="${i + 1}" style="--g:${(i * 37) % 260}px ${(i * 71) % 260}px"><b>${i + 1}</b></button>`).join('')}</div></div>`;
      const inn = box.querySelector('.sl-in'), T = [...inn.children];
      const draw = () => { R.s.forEach((v, i) => { if (!v) return; const t = T[v - 1]; t.style.transform = `translate(${i % n * 100}%,${Math.floor(i / n) * 100}%)`; t.classList.toggle('ok', v === i + 1); }); inn.style.setProperty('--dt', R.ms(130) + 'ms'); };
      inn.addEventListener('pointerdown', e => {
        const t = e.target.closest('.sl-t'); if (!t || R.idle) return; e.preventDefault();
        const before = JSON.stringify(R.s), k = D.slide(n, R.s, R.s.indexOf(+t.dataset.n));
        if (!k) { R.sfx('slideNo'); t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); return; }
        R.hist.push(before); R.sfx('slide', k, R.ms(130) / 1000); draw();
        const good = T[+t.dataset.n - 1].classList.contains('ok'); if (good) setTimeout(() => R.sfx('slideOk'), R.ms(130));
        R.change();
      });
      const size = () => { const w = Math.floor(Math.min(box.clientWidth - 28, box.clientHeight - 28, 560)); box.style.setProperty('--w', Math.max(160, w) + 'px'); };
      draw(); size();
      return { draw, size };
    }
  };

  const G = (name, icon, desc, rule) => ({ name, icon, desc, rule, race: true, max: 4, min: 1, side: () => '', resultSub: () => '', replay: () => ({ race: true, turn: -1, over: false, winners: [], resigned: -1, n: 0, prog: {} }), legal: () => false });
  RACE.add = (kind, ...a) => { MG.games[kind] = G(...a); };
  RACE.add('slide', '숫자 밀기', '🔢', '숫자 조각을 밀어 차례대로 놓기', '빈칸 옆의 숫자를 눌러 밀어서 1부터 차례대로 놓으면 끝나요. 빈칸과 같은 줄에 있는 조각을 누르면 여러 개가 한꺼번에 밀려요. 여럿이 하면 모두 같은 판으로 겨루고, 먼저 끝낸 사람이 이겨요.');
}
