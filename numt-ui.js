// 숫자 타일 마스터 화면: 타일 옮기기(누르기와 끌기), 자동 정렬, 한 번에 털기. 규칙은 numt-core.js, 차례는 club-table.js
(function () {
  const N = window.NUMT, { JK, num, col, check } = N, CN = ['빨강', '파랑', '주황', '검정'], SH = ['●', '■', '▲', '★']; let T, A, M, E = null, drag = null, sizes = ''; // E: 내 차례에 손보고 있는 판
  const face = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.500 6 3l4 3.500L12 2l2 4.500L18 3l3 6.500Z" fill="#845ef7"/><circle cx="6" cy="3" r="1.500" fill="#ffd43b"/><circle cx="12" cy="2" r="1.500" fill="#ff6b6b"/><circle cx="18" cy="3" r="1.500" fill="#51cf66"/><circle cx="12" cy="14.500" r="7.500" fill="#ffe066" stroke="#f08c00"/><circle cx="9.300" cy="13" r="1.200" fill="#18203f"/><circle cx="14.700" cy="13" r="1.200" fill="#18203f"/><path d="M8.300 16.200q3.700 3.800 7.400 0" fill="none" stroke="#c2255c" stroke-width="1.700" stroke-linecap="round"/></svg>';
  const tile = (t, cls = '') => `<i class="nt c${col(t)} ${cls}" data-t="${t}" role="button" aria-label="${t >= JK ? '조커' : `${CN[col(t)]} ${num(t)}`}">${t >= JK ? face : `<b>${num(t)}</b><u>${SH[col(t)]}</u>`}</i>`, back = '<i class="nt bk"></i>';
  const Q = () => T.Q, puz = () => !!Q().D.solo, st = () => Q().st, max = () => puz() ? 13 : Q().cfg.r.max, canEdit = () => puz() ? !Q().over && !Q().done && !Q().fail && !Q().busy && Q().seat >= 0 && Date.now() >= Q().t0 : T.myTurn();

  // ---------- 손보고 있는 판 ----------
  function baseTable() { return puz() ? Q().pz[Math.min(Q().pi, Q().pz.length - 1)].table : st().table; } function baseHand() { return puz() ? Q().pz[Math.min(Q().pi, Q().pz.length - 1)].rack : T.seat() >= 0 ? st().hands[T.seat()] : []; }
  const key = () => puz() ? `z${Q().pi}` : `${st().round}:${st().seq}`;
  function edit() { if (!E || E.key !== key() || E.gid !== Q().gid) E = { key: key(), gid: Q().gid, table: baseTable().map(s => s.slice()), sel: [], moved: false }; return E; }
  const opened = () => puz() || T.seat() < 0 || st().opened[T.seat()], placed = () => { const old = new Set(baseTable().flat()); return edit().table.flat().filter(t => !old.has(t)); }, rack = () => { const on = new Set(edit().table.flat()); return baseHand().filter(t => !on.has(t)); };
  const movable = t => rack().includes(t) || opened() || placed().includes(t);
  function pull(ids) { // 묶음에서 빼낸다. 이어지는 줄의 가운데를 빼면 둘로 나눈다
    const out = []; E.table.forEach(s => { if (!s.some(t => ids.includes(t))) { out.push(s); return; } const c = check(s, max()), run = c && c.t === 'r'; if (!run) { const r = s.filter(t => !ids.includes(t)); if (r.length) out.push(r); return; } let cur = []; s.forEach(t => { if (ids.includes(t)) { if (cur.length) out.push(cur); cur = []; } else cur.push(t); }); if (cur.length) out.push(cur); }); E.table = out;
  }
  function join(s, ids) { // 묶음 s 에 넣는다. 같은 숫자가 이미 있으면 그 자리에서 둘로 나눠 본다
    const all = s.concat(ids), c = check(all, max()); if (c) return [c.ids]; if (ids.length === 1 && ids[0] < JK) { const t = ids[0], k = s.findIndex(x => x < JK && num(x) === num(t) && col(x) === col(t)); if (k >= 0) for (const [a, b] of [[s.slice(0, k).concat(t), s.slice(k)], [s.slice(0, k + 1), [t].concat(s.slice(k + 1))]]) { const x = check(a, max()), y = check(b, max()); if (x && y) return [x.ids, y.ids]; } } return [N.tidy(all)];
  }
  function move(ids, to) { // to: 묶음(배열), 'new' 새 묶음, 'rack' 손으로
    ids = ids.filter(movable); if (!ids.length || !canEdit()) return; edit(); if (to === 'rack') { const mine = placed(); ids = ids.filter(t => mine.includes(t)); if (!ids.length) { if (E.sel.length) A.toast('판에 있던 타일은 손으로 가져올 수 없어요', 'warn'); E.sel = []; T.draw(); return; } pull(ids); T.sfx()?.unplace(); }
    else { if (to !== 'new' && !opened()) { const mine = placed(); if (to.some(t => !mine.includes(t))) { A.toast(`첫 등록은 내 타일로만 ${Q().cfg.r.open}점을 채워야 해요`, 'warn'); return; } } const keep = to === 'new' ? null : to.filter(t => !ids.includes(t)); if (keep && keep.length === to.length - ids.filter(t => to.includes(t)).length && ids.every(t => to.includes(t))) { E.sel = []; T.draw(); return; } if (keep) { E.table = E.table.filter(s => s !== to); } pull(ids); if (keep && keep.length) E.table.push(...join(keep, ids)); else E.table.push(...(check(ids, max()) ? [check(ids, max()).ids] : [N.tidy(ids)])); T.sfx()?.clack(); A.buzz(12); }
    E.sel = []; E.moved = true; if (puz()) puzCheck(); T.draw();
  }
  const info = () => { edit(); const p = placed(), bad = E.table.filter(s => !check(s, max())).length; let v = 0; if (!opened()) { const old = new Set(baseTable().flat()); E.table.forEach(s => { if (!old.has(s[0])) { const c = check(s, max()); if (c) v += c.v; } }); } return { p, bad, v }; };

  // ---------- 화면 ----------
  function order(h) { // 색 순서, 숫자 순서, 묶음 찾기
    const s = M.d.ntsort || 0, byRun = (a, b) => col(a) - col(b) || num(a) - num(b), byNum = (a, b) => (a >= JK) - (b >= JK) || num(a) - num(b) || col(a) - col(b); if (s === 0) return [h.slice().sort(byRun)]; if (s === 1) return [h.slice().sort(byNum)];
    const z = N.solve([], h, { max: max(), jk: 1 }), sets = z ? z.sets : [], used = new Set(sets.flat()); return sets.concat([h.filter(t => !used.has(t)).sort(byRun)]).filter(x => x.length);
  }
  // 타일 폭이 w 일 때 판과 손이 차지하는 높이. 긴 묶음은 묶음 안에서 줄을 바꾼다 (table.css 의 .nt-set, .nt-rk 간격과 맞춘 값)
  const TH = 1.26, bdH = (sets, w, W) => { let y = 0, x = 0, h = 0; const per = Math.max(1, Math.floor((W - 7) / (w + 1))); sets.forEach(n => { const l = Math.ceil(n / per), q = l > 1 ? W : n * (w + 1) + 5, H = l * (w * TH + 4) + 6; if (x && x + q > W) { y += h + 3; x = 0; h = 0; } x += q + 3; h = Math.max(h, H); }); return y + h + 6; };
  const rkH = (groups, w, W) => { let r = 1, x = 0; groups.forEach((n, g) => { for (let i = 0; i < n; i++) { const q = w + (g && !i ? 5 : 0); if (x && x + q > W) { r++; x = 0; } x += q + 3; } }); return r * (w * TH + 5) + 10; };
  function mount(el) {
    el.innerHTML = '<div class="nt-op"></div><div class="nt-bd" data-z="new"></div><div class="nt-rk" data-z="rack"></div>'; sizes = '';
    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || !Q() || Q().over) return; const t = e.target.closest('[data-t]'); e.preventDefault(); if (!canEdit()) return; edit(); const id = t ? +t.dataset.t : -1; drag = { x: e.clientX, y: e.clientY, id, el: t, on: false, ghost: null, pid: e.pointerId }; if (id >= 0 && !movable(id) && !E.sel.length) { drag = null; A.toast(`첫 등록(${Q().cfg.r.open}점)을 한 다음부터 판의 타일을 옮길 수 있어요`, 'warn'); return; } try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener('pointermove', e => {
      if (!drag || drag.id < 0) return; if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9 || !movable(drag.id)) return; drag.on = true; drag.ids = E.sel.includes(drag.id) ? E.sel.slice() : [drag.id]; const g = drag.ghost = document.createElement('div'); g.className = 'nt-gh ' + el.className; g.style.setProperty('--bw', drag.el.offsetWidth * 1.08 + 'px'); g.innerHTML = drag.ids.map(t => tile(t)).join(''); document.body.appendChild(g); drag.ids.forEach(t => el.querySelector(`[data-t="${t}"]`)?.classList.add('lift')); T.sfx()?.lift(); }
      drag.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-88%)`; const z = zone(e, el); if (z !== drag.z) { el.querySelectorAll('.over').forEach(x => x.classList.remove('over')); z?.classList.add('over'); drag.z = z; }
    });
    const up = e => {
      const d = drag; drag = null; if (!d) return; if (d.ghost) d.ghost.remove(); if (e.type === 'pointercancel' || !Q() || !canEdit()) { T.draw(); return; } edit();
      if (d.on) { const z = zone(e, el); if (!z) { T.draw(); return; } go(z, d.ids); return; }
      const z = d.el ? d.el.closest('[data-z]') : zone(e, el), inSet = z && z.dataset.z !== 'rack' && z.dataset.z !== 'new' ? E.table[+z.dataset.z] : null;
      if (d.id >= 0 && !(inSet && E.sel.length && !inSet.some(t => E.sel.includes(t)))) { if (!movable(d.id)) return; const k = E.sel.indexOf(d.id); if (k >= 0) E.sel.splice(k, 1); else E.sel.push(d.id); T.sfx()?.tick(); T.draw(); return; } if (E.sel.length && z) go(z, E.sel.slice());
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  const zone = (e, el) => { const l = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest('[data-z]')).filter(x => x && el.contains(x)); return l[0] || null; }, go = (z, ids) => move(ids, z.dataset.z === 'rack' || z.dataset.z === 'new' ? z.dataset.z : E.table[+z.dataset.z]);
  function sync(el, stage) {
    if (drag && drag.on) return; const q = Q(); edit(); const ed = canEdit(), I = info(), old = new Set(baseTable().flat()), was = new Map([...el.querySelectorAll('.nt-bd [data-t],.nt-rk [data-t]')].map(x => [x.dataset.t, x.getBoundingClientRect()]));
    const W = Math.min(stage.clientWidth, 760) - 12, H = stage.clientHeight - 8, show = !puz() && (q.cfg.r.show || q.over || st().over || st().wait), hands = show ? T.range(q.pl.length).filter(i => i !== T.seat() && st().hands[i].length) : [], hr = order(rack()), opH = hands.length ? Math.min(H * .3, hands.length * 25) : 0;
    // 판과 손의 타일은 늘 같은 크기로, 함께 들어가는 가장 큰 크기를 고른다
    const sets = E.table.map(s => s.length).concat(ed || !E.table.length ? 1 : []), gs = hr.map(g => g.length), room = H - opH - (opH ? 8 : 4); let w = Math.min(76, (W - 8) / 6.2); while (w > 17 && bdH(sets, w, W - 10) + (T.seat() < 0 ? 0 : rkH(gs, w, W - 10)) > room) w -= .5; const rackH = T.seat() < 0 ? 0 : rkH(gs, w, W - 10);
    el.style.setProperty('--bw', w + 'px'); el.style.setProperty('--rh', rackH + 'px'); el.style.setProperty('--oh', opH + 'px');
    const set = (s, h) => { const x = el.querySelector(s); if (x._h !== h) { x._h = h; x.innerHTML = h; } return x; }, sel = new Set(E.sel), tip = new Set(E.tip || []);
    set('.nt-op', hands.map(i => `<p><b>${T.esc(T.nameOf(T.slot(i)))}</b>${st().hands[i].slice().sort((a, b) => col(a) - col(b) || num(a) - num(b)).map(t => tile(t)).join('')}</p>`).join(''));
    const bd = set('.nt-bd', E.table.map((s, k) => { const ok = check(s, max()); return `<span class="nt-set${ok ? '' : ' bad'}${s.some(t => !old.has(t)) ? ' mine' : ''}" data-z="${k}">${s.map(t => tile(t, (sel.has(t) ? 'sel' : '') + (old.has(t) ? '' : ' new'))).join('')}</span>`; }).join('') + (ed ? `<span class="nt-set nt-new${E.sel.length ? ' go' : ''}" data-z="new">＋</span>` : E.table.length ? '' : '<p class="nt-empty">아직 아무도 타일을 내지 않았어요</p>')); bd.classList.toggle('nt-lock', ed && !opened());
    set('.nt-rk', T.seat() < 0 ? '' : hr.map(g => `<span class="nt-g">${g.map(t => tile(t, (sel.has(t) ? 'sel' : '') + (tip.has(t) ? ' tip' : ''))).join('')}</span>`).join('') || (puz() ? '' : '<p class="nt-empty">손이 비었어요</p>')); el.classList.toggle('go', ed);
    if (was.size && sizes) el.querySelectorAll('.nt-bd [data-t],.nt-rk [data-t]').forEach(x => { const a = was.get(x.dataset.t), b = x.getBoundingClientRect(); if (!a) { x.animate([{ transform: 'translateY(-60px) scale(1.35)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 330, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); return; } const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 2) x.animate([{ transform: `translate(${dx}px,${dy}px) scale(${(a.width / b.width).toFixed(2)})` }, { transform: 'none' }], { duration: 230, easing: 'ease-out' }); }); sizes = '1';
  }
  // 아래 한 줄: 작은 설명, 넓은 가운데(차례와 지금 누를 단추), 작은 기권
  const bar = (mid, end = `<button class="nt-s" data-b="sheet:quit" aria-label="기권"><i>🏳️</i>기권</button>`) => `<div class="nt-bar"><button class="nt-s" data-b="sheet:how" aria-label="설명서 열기"><i>📖</i>설명</button><div class="nt-mid">${mid}</div>${end}</div>`;
  const SORT = ['색 순서', '숫자 순서', '묶음 찾기'], undo = '<button class="cb-go sub2" data-b="ntreset" aria-label="처음으로">↩️</button>', big = (k, t, sub, off) => `<button class="cb-go" data-b="${k}" ${off ? 'disabled' : ''}>${sub ? `<small>${sub}</small>` : ''}${t}</button>`;
  // 놀이 이름 옆: 남은 타일, 힌트, 손 정렬
  const head = () => `<em class="nt-hd">${puz() ? '' : `<u>🎒 ${N.left(st())}</u>${T.helpBtn() ? `<button data-b="tbhint" aria-label="힌트" ${T.myTurn() ? '' : 'disabled'}>💡</button>` : ''}`}<button data-b="ntsort" aria-label="손 정렬 바꾸기">${SORT[M.d.ntsort || 0]} ⇄</button></em>`;
  function foot() {
    if (st().wait) { const w = st().gain.indexOf(Math.max(...st().gain)); return bar(big('tbnext', '다음 판', `${T.esc(T.nameOf(T.slot(w)))} 승리! +${st().gain[w]}점`)); }
    const ed = canEdit(), I = info(), open = Q().cfg.r.open, ok = I.p.length && !I.bad && (opened() || I.v >= open); if (!ed) return bar(big('ntdraw', `${T.esc(T.nameOf(T.slot(st().turn)))} 차례예요`, '', true));
    if (E.moved) return bar(undo + big('ntput', ok ? `${I.p.length}장 내려놓기` : I.bad ? '빨간 묶음을 맞춰요' : !I.p.length ? '손에서 내 주세요' : `${open - I.v}점 모자라요`, '', !ok));
    return bar(big('ntdraw', N.left(st()) > 0 ? '한 장 가져오기' : '넘기기', opened() ? '내 차례예요' : `내 차례 · 첫 등록 ${open}점`));
  }
  function act(k) {
    if (k === 'ntsort') { M.d.ntsort = ((M.d.ntsort || 0) + 1) % 3; M.save(); T.sfx()?.tick(); return true; } if (!canEdit()) return k.startsWith('nt'); if (k === 'ntreset') { E = null; T.sfx()?.unplace(); return true; }
    if (k === 'ntdraw') { if (T.post({ k: 'd' })) T.sfx()?.cardDeal(); return true; } if (k === 'ntput') { const e = edit(), tb = e.table.map(s => s.slice()), mv = tb.filter(s => { const o = baseTable(); return s.some(t => baseTable().flat().includes(t)) && !o.some(x => x.every(t => s.includes(t))); }).length, n = placed().length, why = N.legal(Q().cfg, st(), T.seat(), tb); if (why) { A.toast(why, 'warn'); T.sfx()?.wrong(); return true; } if (T.post({ k: 'p', table: tb })) { M.count('tiles', n); M.count('bigmax', n, true); if (n >= 5) M.count('bigt'); if (mv) M.count('remix'); } return true; } return false;
  }
  const best = () => N.best(Q().cfg, st(), T.seat());
  // 지금 할 일 한 줄
  function tip() {
    const ed = canEdit(), I = info(); if (puz()) return Q().busy ? '잘했어요! 다음 문제로 가요' : E.sel.length ? '옮길 묶음이나 ＋ 칸을 누르세요' : I.bad ? '<b>빨간 묶음</b>은 아직 안 맞아요. 세 장 이상으로 맞춰 주세요' : '손의 타일을 모두 내세요. 판의 묶음을 쪼개도 돼요';
    const s = st(); if (s.wait) return '[다음 판]을 누르면 이어서 해요'; if (!ed) return '지금은 남의 차례예요. 내 타일로 <b>만들 묶음</b>을 찾아 두세요'; if (E.sel.length) return '옮길 묶음이나 <b>＋ 칸</b>을 누르세요'; if (I.bad) return '<b>빨간 묶음</b>은 아직 안 맞아요. 세 장 이상으로 맞춰 주세요';
    if (I.p.length) return !opened() && I.v < Q().cfg.r.open ? `첫 등록까지 <b>${Q().cfg.r.open - I.v}점</b>이 더 필요해요` : `좋아요! <b>[${I.p.length}장 내려놓기]</b>를 누르세요`;
    return !opened() ? `내 타일로 합이 <b>${Q().cfg.r.open}점 이상</b>인 묶음을 만드세요. 없으면 한 장 가져와요` : '이어지는 숫자나 같은 숫자를 <b>세 장</b> 모아 내세요. 판의 묶음에 붙여도 돼요';
  }
  T = null; window.TABLE_VIEW.numt = {
    pic: tile, tip, head, bar: true,
    init(x) { T = x; A = x.A; M = x.M; }, begin() { E = null; drag = null; }, drop() { E = null; if (drag && drag.ghost) drag.ghost.remove(); drag = null; }, mount, sync, foot, act, txt: (s, i) => Q().cfg.r.rounds ? `${s.total[i]}점·${s.hands[i].length}장` : `${s.hands[i].length}장${s.opened[i] || Q().cfg.sd && !Q().cfg.r.co ? '' : ' 🔒'}`,
    status(s) { return s.wait ? '점수를 더하는 중' : Q().cfg.r.rounds ? `${s.round + 1}/3판` : ' '; },
    changed(was, s) { if (drag && drag.ghost) drag.ghost.remove(); drag = null; const l = s.last; if (!l) { if (s.round !== was.round) T.sfx()?.dealBurst(6); return; } if (l[1] === 'p') { T.sfx()?.clack(); setTimeout(() => T.sfx()?.clack(), 120); if (l[2] >= 4) T.pop(`${T.nameOf(T.slot(l[0]))} ${l[2]}장!`); if (!was.opened[l[0]] && s.opened[l[0]]) T.pop('첫 등록!'); if (s.hands[l[0]].length === 1) A.toast(`${T.nameOf(T.slot(l[0]))} 한 장 남았어요!`, 'warn'); } else if (l[1] === 'd') T.sfx()?.cardDeal(); if (s.over || s.wait) T.sfx()?.bingoPop(); },
    canHint() { if (best()) return true; A.toast('지금은 낼 수 있는 타일이 없어요. 한 장 가져오세요'); return false; }, hint() { const b = best(); E = null; edit(); E.table = b.map(s => s.slice()); E.moved = true; T.pop('이렇게 낼 수 있어요!'); },
    nice: (s, i) => N.handSum(s.hands[i]) === 0 && T.range(s.hands.length).filter(k => k !== i).every(k => s.hands[k].length > 3), hold: 1300, headline: s => Q().cfg.r.co ? s.win.length ? '모두 비웠어요!' : `${s.hands.flat().length}장 남았어요` : Q().cfg.r.rounds ? `${s.total[Math.max(0, T.seat())]}점` : s.win.length ? `${T.nameOf(T.slot(s.win[0]))} 털기 성공` : '',
    // ---------- 한 번에 털기 ----------
    solo: {
      tip,
      begin(q) { E = null; const n = q.o.daily || q.o.stage >= 0 ? 3 : 5; q.pz = Array.from({ length: n }, (_, i) => N.puzzle(q.seed + i * 101, Math.min(10, q.lv + (i > n / 2 ? 1 : 0)))); q.pi = 0; q.score = 0; q.miss = 0; }, mount, sync,
      tick() { if (Q().waitGo === undefined && Date.now() >= Q().t0) { Q().waitGo = 1; T.draw(); } }, status: () => `${Math.min(Q().pi + 1, Q().pz.length)} / ${Q().pz.length}`, txt: v => `${v} / ${Q().pz.length}`, headline: () => Q().good ? `${Q().pn}문제를 풀었어요!` : '아쉬워요', stars: () => Q().help ? Q().help > 2 ? 1 : 2 : 3,
      foot: () => bar(E && E.moved ? big('ntreset', '↩️ 처음부터') : big('ntreset', '타일을 모두 내세요', '', true), `<button class="nt-s" data-b="ntshow" aria-label="답 보기" ${canEdit() ? '' : 'disabled'}><i>👀</i>답 보기</button>`),
      act(k) { if (k !== 'ntshow') return act(k); if (!canEdit()) return true; const a = N.answer(Q().pz[Q().pi]); Q().help++; Q().gave = true; edit(); E.table = a; E.moved = true; E.sel = []; puzCheck(); return true; }
    }
  };
  function puzCheck() {
    const q = Q(); if (rack().length || E.table.some(s => !check(s, max())) || q.busy) return; q.busy = true; q.score++; T.sfx()?.correct(); T.pop('다 털었어요!'); A.buzz(40); if (!q.gave) M.count('puz'); q.gave = false; A.pushPresence();
    setTimeout(() => { if (Q() !== q || q.over) return; q.busy = false; if (q.pi + 1 >= q.pz.length) { T.soloEnd(true); return; } q.pi++; E = null; T.sfx()?.dealBurst(5); T.draw(); }, 1200);
  }
})();
