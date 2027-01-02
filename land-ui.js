// 세계 땅부자: 진행, 온라인 맞추기, 화면. 규칙은 land.js, 그림은 land-art.js, 기록과 모으기는 land-meta.js
// 둔 수를 한 글자씩 이은 글(L)을 접속 정보(presence)의 lq.l 로 주고받고, 모두가 같은 씨앗으로 판을 다시 만든다.
// 방장의 L 이 기준이다. 손님은 자기 수를 이어 붙여 보내고, 방장이 받아들인 뒤 모두에게 퍼진다. 컴퓨터와 나간 사람의 수는 방장이 둔다.
(function () {
  const W = window.LAND, M = window.LandMeta, ART = window.LandArt, SC = window.LandScene, { TILES, N, PASS } = W, LIMIT = 30000;
  let A, Q = null, esc, root;
  const MODES = {
    classic: { n: '정통 땅부자', i: '🎲', d: '땅을 사고 건물을 지어 부자 되기', goal: '상대를 모두 파산시키거나 <b>독점</b>하면 바로 승리! 20턴이 끝나면 재산이 가장 많은 사람이 이겨요.', how: [] },
    quick: { n: '번개 땅부자', i: '⚡', d: '땅 두 곳을 갖고 시작, 통행료 1.5배', goal: '10턴 안에 가장 큰 부자가 되세요. 독점하면 바로 승리!', how: ['처음부터 땅을 두 곳씩 갖고 시작해요.', '통행료가 1.5배라 금방 승부가 나요.'] },
    deal: { n: '집 나눠 갖기', i: '🎁', d: '별장이 있는 땅 다섯 곳씩 갖고 시작', goal: '15턴 뒤 재산이 가장 많은 사람이 이겨요. 독점하면 바로 승리!', how: ['별장이 지어진 땅을 똑같이 나눠 갖고 시작해요.', '땅 바꾸기와 사 오기로 같은 색을 모아 보세요.'] },
    team: { n: '편먹기 2 대 2', i: '🤝', d: '짝꿍과 땅을 합쳐 독점해요', goal: '짝꿍과 땅을 합쳐 독점하거나 상대편을 파산시키면 승리! 20턴이 끝나면 재산을 합쳐 견줘요.', how: ['짝꿍 땅에서는 통행료를 안 내요.', '짝꿍 땅과 합쳐서 독점하면 함께 승리해요.', '빈자리는 컴퓨터가 채워요.'] },
    cards: { n: '카드 소동', i: '🃏', d: '차례마다 행운 카드 한 장!', goal: '15턴 뒤 재산이 가장 많은 사람이 이겨요. 독점하면 바로 승리!', how: ['움직일 때마다 행운 카드를 한 장씩 뽑아요.', '지진, 땅 바꾸기, 깜짝 축제… 무슨 일이 생길지 몰라요!'] },
    boss: { n: '욕심쟁이 대왕', i: '😈', co: 1, d: '모두 힘을 합쳐 대왕을 이겨요', goal: '대왕을 파산시키면 승리! 20턴 뒤에는 우리 재산을 합쳐 대왕보다 많으면 이겨요.', how: ['대왕은 돈과 땅을 더 많이 갖고 시작해요.', '우리 편끼리는 통행료를 안 내요.', '이 놀이에는 독점 승리가 없어요.'] },
    gold: { n: '보물 사냥', i: '💎', d: '돈 대신 보물 상자! 12턴 승부', goal: '12턴 뒤 보물이 가장 많은 사람이 이겨요.', how: ['주사위를 굴려 지나가는 길의 <b>보물 상자</b>를 모두 가져가요. 상자의 숫자가 보물 개수예요.', '상대가 있는 칸에 딱 서면 보물 3개를 빼앗아요.', '출발 칸을 지나면 보물 2개를 받아요.'] },
    paint: { n: '색칠하기', i: '🎨', d: '지나간 땅이 내 색! 많이 칠하면 승리', goal: '10턴 뒤 내 색이 가장 많은 사람이 이겨요.', how: ['주사위를 굴려 <b>지나가는 땅</b>이 모두 내 색이 돼요.', '<b>딱 멈춘 땅</b>은 자물쇠가 걸려 다시는 안 바뀌고 2점이에요.', '축제 광장에 서면 한 줄을 모두 칠해요.'] }
  };
  const COL = { classic: 205, quick: 45, deal: 330, team: 225, cards: 275, boss: 350, gold: 165, paint: 300 };

  const O = () => A.O(), S = () => A.S(), sfx = () => A.sfx(), now = () => Date.now(), int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const opt = () => { const o = A.store.get('landOpt', {}) || {}; return { m: MODES[o.m] ? o.m : 'classic', lv: int(o.lv || 2, 1, 4), cpu: int(o.cpu == null ? 2 : o.cpu, 0, 3), map: W.MAPS[o.map] ? o.map : 'world', pair: o.pair === 0 ? 0 : 1 }; };
  const setOpt = o => { A.store.set('landOpt', Object.assign(opt(), o)); if (O() && O().host) A.pushPresence(); };
  const humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4), multi = () => humans().length > 1, isCpu = s => s >= 90, mySlot = () => O().slot;
  const ms = b => (window.MG && MG.fx ? MG.fx.ms(b) : b) * [.82, .55, .32][M.d.fast] * (Q && Q.q.length > 24 ? .3 : 1), wait = b => new Promise(ok => setTimeout(ok, document.hidden ? 0 : ms(b)));
  const fm = n => n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + '억' : n.toLocaleString() + '만', city = i => TILES[i].k in TITLE ? TITLE[TILES[i].k] : W.MAPS[Q.o.map].names[Q.st.src[i]], pic = i => TILES[i].k in TITLE ? ART.pic('world', 0, TILES[i].k) : ART.pic(Q.o.map, Q.st.src[i]);
  const TITLE = { start: '출발', isle: '무인도', fest: '축제 광장', port: '공항', card: '행운 카드', bonus: '보너스 놀이' };
  const tag = i => ({ fest: '축제', card: '카드', bonus: '보너스' })[TILES[i].k] || city(i); // 칸 위에 적는 짧은 이름
  const unit = () => Q.st.R.money ? '' : Q.m === 'gold' ? '💎' : '🎨', short = i => Q.o.seats[i].boss ? '대왕' : who(i).n, name = i => Q.o.seats[i].boss ? '욕심쟁이 대왕' : who(i).n, col = i => Q.o.seats[i].boss ? '#c2255c' : A.colorOf(Q.pl[i]), me = () => Q.pl.indexOf(mySlot());
  // 나간 사람도 이름과 얼굴이 그대로 남게 마지막 모습을 적어 둔다
  const who = i => { const s = Q.pl[i], k = Q.keep[i]; return k && !isCpu(s) && !A.players().some(p => p.presence.s === s) ? k : Q.keep[i] = { n: A.nameOf(s), av: A.avOf(s) }; };
  const face = (i, ex) => window.AV.svg(who(i).av, ex == null ? { view: 'face' } : { view: 'face', ex }) + (Q.o.seats[i].boss ? '<u>👑</u>' : '');
  const daily = () => { const d = M.today(); return { m: ['classic', 'gold', 'quick', 'paint', 'deal', 'cards', 'boss'][d % 7], map: Object.keys(W.MAPS)[d % 3], lv: 2, cpu: 2, seed: d * 7331 + 5 }; };

  // ---------- 판 시작 ----------
  function hostStart(special) {
    const o = O(); if (!o || !o.host || o.slot < 0) return; let s = special;
    if (!s && Q && Q.over && o.kind === 'land') s = Q.o.stage >= 0 ? { stage: M.d.stars[Q.o.stage] ? Q.o.stage + 1 : Q.o.stage } : Q.o.daily ? { daily: 1 } : null;
    launch(s || {});
  }
  function launch(s) {
    const q = opt(), co = s.stage >= 0 || s.daily, d = s.stage >= 0 ? W.stage(s.stage) : s.daily ? daily() : { m: q.m, lv: q.lv, map: q.map, cpu: q.cpu, seed: Math.floor(Math.random() * 1e9) };
    const st = !co && !MODES[d.m].co, hs = POT.seats(st); if (!hs) return;
    const info = s => { const p = A.players().find(x => x.presence.s === s), k = s === mySlot() ? M.d.skill : p && p.presence.lm && p.presence.lm.k; return W.SKILLS[k] ? k : 'pay'; }, sk = Object.keys(W.SKILLS);
    let c = 0; const cpu = (team, boss) => ({ s: 90 + c++, team, boss: boss ? 1 : 0, skill: sk[Math.floor(Math.random() * sk.length)] }), hum = (s, team) => ({ s, team, boss: 0, skill: info(s) }); let l;
    if (d.m === 'boss') { l = hs.map(s => hum(s, 0)); if (!co) for (let i = 0; i < d.cpu && l.length < 4; i++) l.push(cpu(0)); l.push(cpu(1, 1)); }
    else if (d.m === 'team') { const t = [[], []]; hs.forEach((s, i) => { const k = q.pair ? i >> 1 : i & 1; t[k].push(hum(s, k)); }); t.forEach((x, k) => { while (x.length < 2) x.push(cpu(k)); }); l = [t[0][0], t[1][0], t[0][1], t[1][1]]; }
    else if (co && hs.length > 1) { l = hs.map(s => hum(s, 0)); const r = Math.max(1, 4 - l.length); for (let i = 0; i < r; i++) l.splice(i * 2 + 1, 0, cpu(1)); }
    else { l = hs.map((s, i) => hum(s, i)); const n = Math.min(4 - l.length, Math.max(d.cpu, l.length < 2 ? 1 : 0)); for (let i = 0; i < n; i++) l.push(cpu(l.length)); }
    const r = d.m === 'boss' ? 0 : Math.floor(Math.random() * l.length); l = l.slice(r).concat(l.slice(0, r)); // 먼저 하는 사람은 그때그때 다르다
    const gid = Math.random().toString(36).slice(2, 10), pl = l.map(x => x.s), lv = s.stage >= 0 || !pl.some(isCpu) ? d.lv : CPU.best(gid, pl, CPU.four); // 단계 지도만 단계에 적힌 실력
    start({ gid, kind: 'land', pl, seed: d.seed, opt: { m: d.m, lv, map: d.map, seats: l.map(x => [x.team, x.skill, x.boss]), avg: co && hs.length > 1 && d.m !== 'boss' ? 1 : 0, stage: s.stage >= 0 ? s.stage : -1, daily: s.daily ? 1 : 0, stake: A.stakeOf('land'), pot: POT.spec(st, pl), ver: W.VER } });
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !MODES[o.m] || !Array.isArray(raw.pl) || !Array.isArray(o.seats) || raw.pl.length < 2 || raw.pl.length > 5 || raw.pl.length !== o.seats.length) return null;
    const pl = raw.pl.map(x => int(x, 0, 99)); if (new Set(pl).size !== pl.length) return null;
    const seats = o.seats.map((x, i) => { x = Array.isArray(x) ? x : []; return { team: int(x[0], 0, 4), skill: W.SKILLS[x[1]] ? x[1] : '', boss: x[2] && isCpu(pl[i]) ? 1 : 0, cpu: isCpu(pl[i]) ? 1 : 0 }; }); if (new Set(seats.map(s => s.team)).size < 2) return null;
    return { gid: String(raw.gid).slice(0, 16), kind: 'land', pl, seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, 4), map: W.MAPS[o.map] ? o.map : 'world', seats: seats.map(s => [s.team, s.skill, s.boss]), avg: o.avg ? 1 : 0, stage: Number.isInteger(o.stage) && o.stage >= 0 ? Math.min(o.stage, 9999) : -1, daily: o.daily ? 1 : 0, stake: int(o.stake, 0, 10000), pot: POT.clean(o.pot, pl), ver: int(o.ver) }, seats };
  }
  function follow(raw) { // 방장이 시작한 판을 따라 연다. 자리가 없으면 구경한다
    const s = clean(raw); if (!s || Q && Q.gid === s.gid) return false; if (s.opt.ver !== W.VER) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn'); start(s); return true;
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return; drop(); A.clearGames(); const o = Object.assign({}, spec.opt, { seats: spec.seats, seed: spec.seed }), wire = { gid: spec.gid, kind: 'land', pl: spec.pl, seed: spec.seed, opt: spec.opt };
    Q = O().land = { spec: wire, gid: spec.gid, m: o.m, o, pl: spec.pl, L: '', q: [], v: null, run: 0, idle: now(), t0: now(), over: false, shown: false, sel: null, mask: null, par: 0, log: [], keep: [], n: {}, came: now() };
    Q.st = W.create(o); Q.v = W.snap(Q.st); Q.v.turn = -1; Q.q = Q.st.ev.slice();
    S().screen = 'land'; S().lsheet = ''; if (!M.d.seen['v3' + o.m]) { M.d.seen['v3' + o.m] = 1; M.save(); if (!multi()) S().lsheet = 'how'; }
    clearInterval(Q.iv); Q.iv = setInterval(tick, 200); M.bgm(true); merge(); A.pushPresence(); A.render(); run(); if (o.stage < 0 && Q) CPU.tell(A.toast, Q.gid, Q.pl, A.nameOf);
  }
  function drop() { if (Q) { clearInterval(Q.iv); clearTimeout(Q.t); M.bgm(false); } Q = null; if (O()) O().land = null; }

  // ---------- 온라인으로 보내고 합치기 ----------
  const presence = () => ({ l: Q.L }), okLog = l => typeof l === 'string' && l.length < 2000 && /^[\w-]*$/.test(l);
  function merge() {
    if (!Q || !O()) return; const ps = O().peers.filter(p => !p.sameTab && p.presence.gid === Q.gid && p.presence.lq && okLog(p.presence.lq.l)), was = Q.L;
    if (O().host) ps.forEach(p => { const l = p.presence.lq.l; if (l.length > Q.L.length && l.startsWith(Q.L)) add(l.slice(Q.L.length)); });
    else { const h = ps.find(p => p.presence.h); if (h) { const l = h.presence.lq.l; if (l.startsWith(Q.L)) add(l.slice(Q.L.length)); else if (!Q.L.startsWith(l)) rebuild(l); } }
    if (Q.L !== was) { A.pushPresence(); run(); }
  }
  function add(more) { // 새로 온 수를 차례로 둔다. 한꺼번에 많이 오면(늦게 들어옴) 움직임 없이 건너뛴다
    const jump = more.length > 10; for (const c of more) { const ev = W.apply(Q.st, W.dec(c)); if (!ev) return; Q.L += c; if (jump) Q.v = W.snap(Q.st); else ev.forEach(e => { tally(e); Q.q.push(e); }); }
    if (jump) { Q.q = []; if (Q.st.over) Q.jumped = 1; paint(); place(); askShow(); }
  }
  function rebuild(l) { Q.st = W.create(Q.o); Q.L = ''; Q.q = []; Q.n = {}; for (const c of l) { const ev = W.apply(Q.st, W.dec(c)); if (!ev) break; ev.forEach(tally); Q.L += c; } Q.v = W.snap(Q.st); Q.fix = 1; paint(); place(); askShow(); }
  function move(m) { if (!Q || !W.legal(Q.st, m)) return; const c = W.enc(m); add(c); Q.sel = null; Q.mask = null; Q.par = 0; Q.idle = now(); A.pushPresence(); run(); }
  const myAsk = () => Q && !Q.over && Q.st.ask && !Q.run && !Q.q.length && Q.st.ask.p === me() && me() >= 0 ? Q.st.ask : null;
  const here = s => s === mySlot() || O().peers.some(p => p.presence.s === s && p.presence.gid === Q.gid);
  function tick() {
    if (!Q || !O() || O().land !== Q) return; const a = Q.st.ask, idle = now() - Q.idle;
    if (S().screen === 'land') clock(); if (Q.over || !a || Q.run || Q.q.length) return;
    if (!multi() && (S().lsheet || S().exitModal)) { Q.idle = now(); return; } // 혼자일 때 창을 보는 동안에는 기다린다
    if (!O().host) return; const s = Q.pl[a.p], think = isCpu(s) ? ms(a.k === 'roll' ? 500 : 850) : !here(s) ? (now() - Q.came < 8000 ? 9000 : 2500) : multi() ? LIMIT + 1500 : Infinity;
    if (idle < think) return; if (!isCpu(s) && here(s)) A.toast(`⏰ ${name(a.p)}님 차례를 대신 했어요`, 'info'); move(W.cpu(Q.st, isCpu(s) && Q.o.stage < 0 ? CPU.four(Q.gid, s) : Q.o.lv));
  }
  function tally(e) { // 내 기록에 남길 것
    const i = me(), n = Q.n, up = (k, v = 1) => { n[k] = (n[k] || 0) + v; }; if (i < 0) return;
    if (e.t === 'over') { n.asset = W.assets(Q.st, i); return; }
    if (e.t === 'pay' && e.to === i && e.x === '통행료') { up('toll', e.n); n.big = Math.max(n.big || 0, e.n); } if (e.p !== i) return;
    if (e.t === 'buy') up('buy'); else if (e.t === 'lm') { up('lm'); n.new = (n.new || []).concat(e.i); } else if (e.t === 'take') up('take'); else if (e.t === 'fest') up('fest'); else if (e.t === 'card') up('card'); else if (e.t === 'dice' && e.a === e.b) up('double'); else if (e.t === 'move' && e.path.includes(0) && !e.back) up('lap');
  }

  // ---------- 판 그리기 ----------
  // 정사각형 판. 칸 자리는 land-scene.js 가 셈하고, 여기서는 화면 크기에 맞춰 늘린다. U 는 칸 하나의 크기, A 와 B 는 그 반
  const wide = () => { const b = root.querySelector('.ld-w2'); return b.clientWidth > b.clientHeight * 1.1; }, CORNER = { start: 1, isle: 1, fest: 1, port: 1 };
  const RIM = { sea: ['#6f9bea', '#2c4fa6', '#3b64c4', '#a9c8ff'], korea: ['#c08a5a', '#7a4a2c', '#955f39', '#ecc79a'], space: ['#8b7cf0', '#3a2d8c', '#4f40ae', '#c9beff'] }, rimOf = T => { const k = !M.d.board || M.d.board === 'tour' ? { world: 'sea' }[Q.o.map] || Q.o.map : M.d.board; return RIM[k] || [`color-mix(in srgb,${T[5]} 62%,#fff)`, `color-mix(in srgb,${T[5]} 86%,#000)`, T[5], `color-mix(in srgb,${T[5]} 30%,#fff)`]; };
  function board() {
    const b = root.querySelector('.ld-b'), T = ART.boardOf(M.d.board, Q.o.map); ['--b1', '--b2', '--bt', '--be'].forEach((k, i) => root.style.setProperty(k, T[2 + i])); Q.rim = rimOf(T);
    b.innerHTML = `<div class="ld-ground"></div><div class="ld-c"><div class="ld-rd"></div><div class="ld-logo"><b>세계 땅부자</b><small>${W.MAPS[Q.o.map].i} ${W.MAPS[Q.o.map].n}</small></div><div class="ld-mid"><div class="ld-dice">${ART.die(M.d.die, 'a')}${ART.die(M.d.die, 'b')}</div><div class="ld-ball"></div><div class="ld-now"></div><p class="ld-msg" aria-live="polite"></p></div></div>${TILES.map(t => `<div role="button" tabindex="-1" class="ld-t k-${t.k}" data-t="${t.i}" aria-label="${city(t.i)}" style="--g:${ART.GC[t.g] || (t.k === 'tour' ? '#12b5a5' : '#8a90ad')}"><i class="sh"></i><span class="pc">${t.g ? '' : pic(t.i)}</span><span class="hs"></span><span class="ad"></span></div>`).join('')}${TILES.map(t => `<div class="ld-n" aria-hidden="true"><span class="nm">${tag(t.i)}</span><span class="pr"></span></div>`).join('')}${Q.pl.map((s, i) => `<div class="ld-k${i === me() ? ' me' : ''}" data-k="${i}" style="--pc:${col(i)}"><i></i><span>${window.AV.svg(who(i).av, { view: 'stand', one: 1 })}</span>${Q.o.seats[i].boss ? '<u>👑</u>' : ''}${i === me() ? '<em>나</em>' : ''}</div>`).join('')}<div class="ld-fx"></div>`;
    Q.tl = [...b.querySelectorAll('.ld-t')]; Q.tk = [...b.querySelectorAll('.ld-k')]; Q.nm = [...b.querySelectorAll('.ld-n')]; // 이름표는 건물에 가리지 않게 따로 얹는다
    Q.b = b; Q.sz = ''; size(); paint(); askShow();
  }
  function size() {
    const h = root.querySelector('.ld-bd'), all = root.querySelector('.ld-w2'), w0 = h.clientWidth, h0 = h.clientHeight; if (!w0 || !h0) return; Q.sz = w0 + 'x' + h0; Q.wide = wide(); root.classList.toggle('wide', Q.wide);
    // 정사각형 판을 화면이 허락하는 만큼 크게. 가로 화면에서는 양옆에 사람 카드 자리를 남긴다
    const n = SC.L + SC.RIM * 2, U = Q.wide ? Math.min((h0 - 6) / (n + .32), (w0 - 2 * 140) / n) : Math.min((w0 - 4) / n, (h0 - 6) / (n + .32)), px = v => v.toFixed(1) + 'px', cx = w0 / 2, cy = Math.max(n * U / 2 + 2, h0 / 2 - U * .12), off = h.getBoundingClientRect(), of2 = all.getBoundingClientRect(); Q.U = U; Q.A = Q.B = U / 2; Q.cy = cy;
    Q.b.style.cssText = `left:${px(cx)};top:${px(cy)};--A:${px(U / 2)};--B:${px(U / 2)};--iw:${px(U * 6.8)};--ih:${px(U * 6.8)}`; [['--cy', cy + off.top - of2.top], ['--cx', cx + off.left - of2.left], ['--hw', U * 3.4], ['--pw', Math.max(136, Math.min(260, (w0 - n * U) / 2 - 4))]].forEach(([k, v]) => root.style.setProperty(k, px(v)));
    // 큰 화면에서는 단추, 창, 사람 카드도 판에 맞춰 키운다 (채팅 단추는 게임 밖에 있어 문서에 적어 둔다)
    const k = Math.max(1, Math.min(1.6, U / 56)); root.style.setProperty('--k', k.toFixed(3)); document.documentElement.style.setProperty('--ldk', Q.wide ? k.toFixed(3) : '1');
    root.querySelector('.ld-view').innerHTML = SC.view(Q.o.map, of2.width, of2.height, cx + off.left - of2.left, cy + off.top - of2.top, U); Q.b.querySelector('.ld-ground').innerHTML = SC.base(Q.o.map, U, Q.rim);
    const cap = Math.min(26, U * .36), move = (e, q) => { e.style.left = px(q[0] * U); e.style.top = px(q[1] * U); };
    Q.tl.forEach((e, i) => {
      const [x, y] = SC.mid(i, U), P = SC.spots(i), lb = Q.nm[i], nm = lb.children[0], pr = lb.children[1], w = tag(i), two = w.includes(' ') ? w.split(' ') : P.w < 1 && w.length > 3 ? [w.slice(0, Math.ceil(w.length / 2)), w.slice(Math.ceil(w.length / 2))] : [w]; [e, lb].forEach(q => { q.style.left = px(x); q.style.top = px(y); }); e.style.zIndex = 500 + Math.round(y); html(e.children[0], SC.tile(i, U));
      html(nm, two.join('<br>')); { const c = !(i % 8), v = !c && (i >> 3) % 2, up = c || two.length < 2 ? 0 : v ? .07 : .13; move(nm, [P.nm[0], P.nm[1] - up]); nm.style.setProperty('--dy', px(U * (up + (v ? .15 : 0)))); e.style.setProperty('--nx', px(v ? U * ((i >> 3) === 1 ? .66 : -.66) : 0)); e.style.setProperty('--ny', px(v ? 0 : U * -.6)); } nm.style.fontSize = px(Math.min(cap * (two.length > 1 ? .8 : 1), P.w * U / Math.max(...two.map(t => t.length)))); [e.children[1], e.children[2], e.children[3]].forEach(q => move(q, P.bd)); move(pr, P.pr); pr.style.fontSize = px(Math.min(20, U * .3));
    }); place();
  }
  const spot = (i, k = 0, n = 1) => { const [x, y] = SC.mid(i, Q.U), d = n > 1 ? (k - (n - 1) / 2) * Math.min(.5, 1.1 / n) : 0; return [x + d * Q.U, y + Q.U * (.22 + (k % 2) * .12)]; };
  function place() { if (!Q || !Q.tk || !Q.b) return; const v = Q.v; Q.tk.forEach((e, i) => { const p = v.P[i], mates = v.P.map((x, j) => j).filter(j => v.P[j].pos === p.pos && !v.P[j].out), [x, y] = spot(p.pos, mates.indexOf(i), mates.length); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.zIndex = 1400 + Math.round(y * .8); e.hidden = !!p.out; e.classList.toggle('jail', p.isl > 0); e.classList.toggle('fly', !!p.fly); }); }
  const html = (e, h) => { if (e && e._h !== h) { e._h = h; e.innerHTML = h; return true; } }, text = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  // 지금 보이는 판(Q.v)으로 통행료를 셈한다
  const seen = () => Object.assign({}, Q.st, { T: Q.v.T, infl: Q.v.infl });
  function paint() {
    if (!Q || !Q.tl || !root || !root.isConnected) return; const v = Q.v, st = seen(), rm = Q.st.R;
    TILES.forEach((D, i) => {
      const e = Q.tl[i], t = v.T[i], own = t.own >= 0, land = D.g || D.k === 'tour', mono = own && D.g && W.mono(st, i); if (own) e.style.setProperty('--o', col(t.own)); e.className = `ld-t k-${D.k}${D.k in CORNER ? ' big' : ''}${own ? ' own' : ''}${t.lm ? ' lm' : ''}${mono ? ' mono' : ''}${t.off ? ' off' : ''}${t.lock ? ' shut' : ''}${e.classList.contains('hot') ? ' hot' : ''}${e.classList.contains('sel') ? ' sel' : ''}${e.classList.contains('dim') ? ' dim' : ''}`;
      Q.nm[i].className = 'ld-n' + e.className.slice(4); if (D.g) html(e.children[1], t.lm ? pic(i) : ''); html(e.children[2], rm.money && own && !t.lm ? [1, 2, 4].filter(b => t.b & b).map(b => ART.iso(b, col(t.own))).join('') : ''); text(Q.nm[i].children[1], !rm.money || !land || !own ? '' : t.off ? '정전' : fm(W.toll(st, i)));
      html(e.children[3], `${t.fest > 1 ? `<b class="fs">🎆${t.fest}배</b>` : ''}${t.off ? '<b class="dk">🔌</b>' : ''}${t.lock ? '<b class="ky">🔒</b>' : ''}${v.chest[i] ? `<b class="ch">${ART.chest(v.chest[i])}<small>${v.chest[i]}</small></b>` : ''}`);
    });
    html(root.querySelector('.ld-rd'), `<b><small>턴</small>${v.round}<small>/${Q.st.rounds}</small></b><em>${v.infl > 1 ? `통행료 ${v.infl}배` : MODES[Q.m].i + ' ' + MODES[Q.m].n.split(' ')[0]}</em>`); cards(); place();
  }
  const val = (v, i) => Q.st.R.money ? v.P[i].m : Q.st.R.gold ? v.P[i].tre : v.T.reduce((n, t) => n + (t.own === i ? (t.lock ? 2 : 1) : 0), 0);
  function cards() {
    const v = Q.v, box = root.querySelector('.ld-ps'), teams = new Set(Q.o.seats.map(s => s.team)).size < Q.pl.length, tot = i => Q.st.R.money ? v.P[i].m + v.T.reduce((n, t) => n + (t.own === i ? t.inv : 0), 0) : val(v, i), all = Q.pl.map((_, i) => v.P[i].out ? -1 : tot(i)), same = Math.min(...all) === Math.max(...all);
    // 나는 오른쪽 아래, 다음 사람부터 시계 방향으로 왼쪽 아래, 왼쪽 위, 오른쪽 위. 둘이면 마주 보게 왼쪽 위
    const n = Q.pl.length, base = Math.max(0, me()), at = i => ({ 2: ['br', 'tl'], 3: ['br', 'tl', 'tr'], 4: ['br', 'bl', 'tl', 'tr'], 5: ['br', 'bl', 'tl', 'tr', 'mid'] })[n][(i - base + n) % n];
    html(box, Q.pl.map((s, i) => `<button class="ld-p at-${at(i)}${i === me() ? ' me' : ''}" data-ld="who:${i}" style="--pc:${col(i)}"><i class="pn"></i><span class="lf">${face(i)}</span><span class="nn">${teams ? `<i class="tm t${Q.o.seats[i].team}"></i>` : ''}${esc(short(i))}</span><b></b><small></small><s></s><em></em><span class="it"></span></button>`).join(''));
    Q.pl.forEach((s, i) => { const e = box.children[i], p = v.P[i], x = val(v, i), rank = 1 + all.filter(a => a > all[i]).length; e.classList.toggle('turn', v.turn === i && !Q.over); e.classList.toggle('out', !!p.out); text(e.children[3], p.out ? '파산' : Q.st.R.money ? fm(x) : unit() + ' ' + x); html(e.children[4], Q.st.R.money && !p.out ? `총자산 ${fm(tot(i))}` : ''); text(e.children[6], p.out ? '' : String(rank)); e.classList.toggle('lead', rank === 1 && !same); html(e.children[7], Q.st.R.money ? Object.keys(W.HELD).map(k => p.h[k] ? `<i>${W.HELD[k][1]}</i>`.repeat(p.h[k]) : '').join('') : ''); });
  }
  function clock() { // 남은 시간 막대 (여럿이 할 때만)
    const box = root && root.isConnected && root.querySelector('.ld-ps'); if (!box || !box.children.length) return; const a = Q.st.ask, on = multi() && a && !Q.over && !Q.run && !isCpu(Q.pl[a.p]); [...box.children].forEach((e, i) => { e.querySelector('s').style.width = on && a.p === i ? Math.max(0, 100 - (now() - Q.idle) / LIMIT * 100) + '%' : '0'; });
    if (on && a.p === me()) { const l = Math.ceil((LIMIT - now() + Q.idle) / 1000); if (l <= 5 && l > 0 && Q.beep !== l) { Q.beep = l; sfx()?.tick(); } }
  }
  // 가운데 큰 그림: 누구 차례인지, 지금 어느 칸에 섰는지
  const at = h => { const e = root && root.querySelector('.ld-now'); if (e) html(e, h || ''); };
  const atTile = i => { const t = Q.v.T[i], D = TILES[i], land = !(D.k in TITLE), rm = Q.st.R.money; at(`${pic(i)}<b>${city(i)}</b><span>${!land ? SHORT[D.k] : !rm ? (t.own >= 0 ? esc(short(t.own)) + ' 색' : '아직 빈 땅') : t.own < 0 ? `주인 없음 · ${fm(D.p)}` : `<i style="--pc:${col(t.own)}">${esc(short(t.own))} 땅</i> 통행료 ${fm(W.toll(seen(), i))}`}</span>`); };
  const SHORT = { start: '지나가면 월급을 받아요', isle: '더블이 나와야 나가요', fest: '통행료를 올리는 곳', port: '다음 차례에 어디든!', card: '카드를 한 장 뽑아요', bonus: '동전 앞뒤를 맞혀요' };
  // 판 아래 한 줄: 지금 할 일이나 방금 일어난 일을 풀어서 알려 준다
  const strip = () => { const e = root && root.querySelector('.ld-tip'); if (e) html(e, window.Manual.strip(`<i class="ld-gd">${ART.GUIDE}</i><span>${Q.tip || ''}</span>`, 'data-ld="sheet:how"', M.d.tip === 0)); }, tip = t => { Q.tip = t; strip(); };
  const say = t => { const e = root && root.querySelector('.ld-msg'); if (e) text(e, t);  }, speak = (t, i) => { if (M.d.voice && !document.hidden) A.voice()?.speak(t, A.charOfSlot(Q.pl[i])); };

  // ---------- 효과 ----------
  const fxBox = () => root.querySelector('.ld-fx');
  function float(i, t, cls = '') { const e = document.createElement('span'), [x, y] = spot(i); e.className = 'ld-fl ' + cls; e.textContent = t; fxBox().appendChild(e); const h = e.offsetWidth / 2 + 4 - root.clientWidth / 2; e.style.left = Math.max(h, Math.min(-h, x)) + 'px'; e.style.top = Math.max(20 - Q.cy, y - Q.B * 3) + 'px'; setTimeout(() => e.remove(), 1300); }
  function bump(i, n) { const e = root.querySelector('.ld-ps').children[i]; if (!e || !n) return; const f = document.createElement('i'); f.className = 'ld-dt ' + (n > 0 ? 'plus' : 'minus'); f.textContent = (n > 0 ? '+' : '-') + (Q.st.R.money ? fm(Math.abs(n)) : unit() + Math.abs(n)); e.appendChild(f); setTimeout(() => f.remove(), 1300); e.animate([{ transform: 'scale(1)' }, { transform: `scale(${n > 0 ? 1.1 : .93})` }, { transform: 'scale(1)' }], 260); }
  function coins(from, to, n) { // 동전이 한 사람에게서 다른 사람에게로 날아간다
    const r = root.getBoundingClientRect(), at = i => { const e = i >= 0 ? root.querySelector('.ld-ps').children[i] : Q.b.querySelector('.ld-c'), b = e.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; }, [x, y] = at(from), [u, w] = at(to), k = Math.max(5, Math.min(18, Math.round(n / 14)));
    for (let i = 0; i < k; i++) { const e = document.createElement('i'); e.className = 'ld-coin'; e.style.cssText = `left:${x}px;top:${y}px`; root.appendChild(e); const mx = (u - x) / 2 + (Math.random() - .5) * 90, my = (w - y) / 2 + 60 + Math.random() * 70; e.animate([{ transform: 'translate(0,0) scale(.6)' }, { transform: `translate(${mx}px,${my}px) scale(1.25)`, offset: .5 }, { transform: `translate(${u - x}px,${w - y}px) scale(.7)` }], { duration: ms(700), delay: i * ms(35), easing: 'ease-in-out', fill: 'both' }); setTimeout(() => e.remove(), ms(720 + i * 35) + 30); }
  }
  async function cut(icon, title, sub, cls = '', t = 1300) { // 판 가운데 크게 뜨는 장면
    const e = document.createElement('div'); e.className = 'ld-cut ' + cls; e.innerHTML = `<i class="ray"></i><span class="ic">${icon}</span><b>${title}</b>${sub ? `<p>${sub}</p>` : ''}${/lm|win|fest/.test(cls) ? Array.from({ length: 16 }, (_, i) => `<u style="--a:${i * 22.5}deg;--c:${['#ffd43b', '#ff6b6b', '#4dabf7', '#69db7c'][i % 4]};--d:${i % 3 * .08}s"></u>`).join('') : ''}`;
    root.querySelector('.ld-w2').appendChild(e); await wait(t); e.classList.add('bye'); setTimeout(() => e.remove(), 220); await wait(120);
  }
  const quake = k => { if (Q.b) Q.b.animate([{ translate: '0 0' }, { translate: `${-k}px ${k / 2}px` }, { translate: `${k}px ${-k / 2}px` }, { translate: `${-k / 2}px 0` }, { translate: '0 0' }], 380); }, glow = i => Q.tl[i].animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 420, iterations: 2 });
  const ROT = [0, [0, 0], [-90, 0], [0, -90], [0, 90], [90, 0], [0, 180]];
  // 나온 눈이 위를 보게 눕히고, 비스듬히 내려다본다
  const ball = (n, x = '') => { const e = Q.b.querySelector('.ld-ball'); html(e, n ? `<b>${n}</b>${x}` : ''); };
  async function throwDice(a, b) {
    const box = Q.b.querySelector('.ld-dice'); ball(0); box.classList.add('on'); M.S.dice(); A.buzz(20);
    [['a', a], ['b', b]].forEach(([k, n], j) => { const e = box.querySelector(`.${k} i`), [x, y] = ROT[n], see = `rotateX(-52deg) rotateY(${j ? 24 : -32}deg) rotateX(90deg)`, to = `${see} rotateX(${x}deg) rotateY(${y}deg)`; e.style.transform = to; if (!document.hidden) { e.animate([{ transform: `rotateX(${500 + j * 180}deg) rotateY(-640deg) rotateX(90deg) rotateX(${x}deg) rotateY(${y}deg)` }, { transform: to }], { duration: ms(820), easing: 'cubic-bezier(.2,.7,.3,1)' }); e.parentNode.animate([{ transform: `translate(${j ? 90 : 60}px,-130px) scale(.7)` }, { transform: 'translate(0,0) scale(1.08)', offset: .5 }, { transform: 'translate(-4px,-20px)', offset: .72 }, { transform: 'none' }], { duration: ms(820) }); } });
    await wait(880); if (Q && Q.b) ball(a + b, a === b ? '<i>더블!</i>' : '');
  }
  async function walk(e) {
    const el = Q.tk[e.p], v = Q.v, body = el.children[1]; let left = e.path.length; el.style.zIndex = 1900; el.classList.remove('jail', 'fly');
    const hop = (i, t, h) => { const [x, y] = spot(i); el.style.transition = `left ${t}ms linear,top ${t}ms linear`; el.style.left = x + 'px'; el.style.top = y + 'px'; body.animate([{ transform: 'none' }, { transform: `translateY(-${h}px) scale(1.05,.97)`, offset: .45 }, { transform: 'none' }], { duration: t, easing: 'ease-out' }); };
    if (e.fly) { M.S.fly(); body.animate([{ transform: 'none' }, { transform: `translateY(-${Q.B * 5}px) scale(1.5)`, offset: .5 }, { transform: 'none' }], { duration: ms(1000), easing: 'ease-in-out' }); const [x, y] = spot(e.to); el.style.transition = `left ${ms(1000)}ms ease-in-out,top ${ms(1000)}ms ease-in-out`; el.style.left = x + 'px'; el.style.top = y + 'px'; await wait(1020); }
    else for (let k = 0; k < e.path.length; k++) { const i = e.path[k], t = Math.max(60, ms(e.path.length > 12 ? 110 : 205)); if (document.hidden) break; hop(i, t, Q.B * 1.5); M.S.hop(k); if (Q.b.querySelector('.ld-ball').firstChild && --left >= 0) text(Q.b.querySelector('.ld-ball b'), String(left || e.path.length)); await new Promise(ok => setTimeout(ok, t)); if (!Q || Q.b !== el.parentNode) return; const g = e.got.find(x => x[0] === i); if (g) { M.S.coin(g[1] + 2); float(i, `💎 +${g[1]}`, 'big'); Q.tl[i].children[3].innerHTML = ''; Q.tl[i].children[3]._h = ''; } if (e.paint.includes(i)) { Q.tl[i].style.setProperty('--o', col(e.p)); Q.tl[i].classList.add('own'); } }
    el.style.transition = ''; M.S.land(); Q.tl[e.to].animate([{ translate: '0 0' }, { translate: `0 ${Q.B * .3}px` }, { translate: '0 0' }], 220); v.P[e.p].pos = e.to; place(); Q.b.querySelector('.ld-dice').classList.remove('on'); ball(0); atTile(e.to); await wait(420);
  }

  // ---------- 일어난 일을 차례로 보여 주기 ----------
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); }; // 받침에 맞는 조사
  async function show(e) {
    const p = e.p, nm = p >= 0 ? esc(name(p)) : '', mine = p === me(), c = e.i >= 0 ? city(e.i) : '', art = i => pic(i); if (document.hidden && e.t !== 'over') return; const nw = NEWS[e.t] && NEWS[e.t](e); if (nw) tip(nw);
    switch (e.t) {
      case 'turn': Q.v = e.s; paint(); Q.b.querySelector('.ld-dice').classList.remove('on'); ball(0); say(''); at(`<span class="ld-big">${face(p)}</span><b>${mine ? '내 차례!' : esc(name(p)) + ' 차례'}</b>`); tip(mine ? '' : `${esc(josa(name(p), '이', '가'))} 할 차례예요. 잠깐 지켜봐요`); if (mine) { M.S.turn(); A.buzz(30); } Q.tk[p].children[1].animate([{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }], 300); await wait(mine ? 250 : 380); break;
      case 'dice': say(''); at(''); await throwDice(e.a, e.b); if (e.a === e.b) { sfx()?.bingoPop(); speak('더블!', p); } await wait(420); break;
      case 'again': say('더블! 주사위를 한 번 더 던져요'); await wait(450); break;
      case 'move': await walk(e); break;
      case 'say': say(`${e.i} ${e.x}`); await wait(1000); break;
      case 'gain': M.S.coin(4); bump(p, e.n); say(`${e.x} ${Q.st.R.money ? '+' + fm(e.n) + '원' : '+' + unit() + e.n}`); await wait(650); break;
      case 'buy': Q.v = e.s; paint(); M.S.build(); bump(p, -e.n); glow(e.i); float(e.i, '내 땅!'.replace('내', mine ? '내' : short(p)), 'big'); say(`${name(p)}, ${c} 샀어요!`); speak(`${c}!`, p); await wait(850); break;
      case 'build': Q.v = e.s; paint(); M.S.build(); glow(e.i); say(`${c}에 ${W.BLD.filter(b => e.b & b[0]).map(b => b[1]).join('·')}!`); await wait(850); break;
      case 'lm': Q.v = e.s; paint(); M.S.lm(); A.buzz([30, 40, 60]); speak(`${c} 명소 완성!`, p); await cut(art(e.i), `${c} 명소 완성!`, `이제 아무도 ${josa(c, '을', '를')} 빼앗을 수 없어요`, 'lm', 1900); glow(e.i); break;
      case 'pay': { const big = e.n >= 100; say(`${e.x} ${fm(e.n)}원${e.to >= 0 ? ` → ${name(e.to)}` : ''}`); if (e.x === '통행료') { if (big) { M.S.bad(); quake(Math.min(14, 4 + e.n / 50)); A.buzz(mine ? 120 : 40); } if (big || mine || e.to === me()) speak(`통행료 ${e.n}만원!`, e.to); if (big) await cut('💸', `통행료 ${fm(e.n)}원!`, `${nm} → ${esc(name(e.to))}`, 'bad', 1000); } M.S.pay(); coins(p, e.to, e.n); bump(p, -e.n); await wait(420); if (e.to >= 0) bump(e.to, e.n); M.S.coin(3); await wait(520); break; }
      case 'take': Q.v = e.s; paint(); M.S.take(); speak(`${josa(c, '은', '는')} 이제 내 땅!`, p); await cut(art(e.i), `${josa(c, '을', '를')} 사 왔어요!`, `${esc(name(e.from))} → ${nm} · ${fm(e.n)}원`, 'take', 1250); bump(e.from, e.n); bump(p, -e.n); glow(e.i); break;
      case 'card': { const C = W.CARDS[e.id] || W.FUN[e.id]; M.S.card(); await cut(`<span class="ld-card"><i>${C[1]}</i></span>`, C[0], C[2], 'cd', 1650); break; }
      case 'coin': say(e.x ? '숫자가 나왔어요' : '별이 나왔어요'); M.S.coin(3); await cut(`<span class="ld-flip">${coin(e.x)}</span>`, e.ok ? '맞혔어요!' : '아쉬워요!', e.ok ? `상금 ${fm(e.n)}원` : '상금은 다음 기회에', e.ok ? 'win' : '', 1500); break;
      case 'keep': say(`${W.HELD[e.id][1]} ${W.HELD[e.id][0]} 카드를 챙겼어요`); await wait(500); break;
      case 'use': say(`${W.HELD[e.id][1]} ${W.HELD[e.id][0]} 카드를 썼어요!`); M.S.lm(); await wait(900); break;
      case 'block': M.S.build(); await cut('🛡️', '방패로 막았어요!', `${nm}의 방패가 막아 냈어요`, '', 1200); break;
      case 'quake': M.S.bad(); quake(12); Q.v = e.s; paint(); float(e.i, '우르르!', 'bad'); say(`${c} 건물이 무너졌어요`); await wait(1000); break;
      case 'dark': M.S.bad(); Q.v = e.s; paint(); float(e.i, '정전!', 'bad'); say(`${c}, 세 턴 동안 정전`); await wait(1000); break;
      case 'evict': M.S.bad(); Q.v = e.s; paint(); float(e.i, '비었어요', 'bad'); say(`${c}의 주인이 없어졌어요`); await wait(1000); break;
      case 'swap': M.S.take(); Q.v = e.s; paint(); glow(e.i); glow(e.g); await cut('🔄', '땅을 바꿨어요!', `${city(e.g)} ↔ ${c}`, 'take', 1300); break;
      case 'fest': Q.v = e.s; paint(); M.S.fest(); speak(`${c}에서 축제!`, p); await cut('🎆', `${c}에서 축제!`, `통행료가 ${e.x}배가 됐어요`, 'fest', 1500); glow(e.i); break;
      case 'isle': Q.v = e.s; paint(); await cut(ART.pic('world', 0, 'isle'), e.free ? '무인도 구경!' : '무인도에 갇혔어요', e.free ? '탈출왕이라 바로 나갈 수 있어요' : '더블이 나오면 바로 나와요', '', 1150); break;
      case 'free': say(e.x); sfx()?.correct(); if (e.n) bump(p, -e.n); await wait(750); break;
      case 'sell': Q.v = e.s; paint(); sfx()?.unplace(); bump(p, e.n); say(`${josa(c, '을', '를')} ${fm(e.n)}원에 팔았어요`); await wait(650); break;
      case 'bust': M.S.bad(); quake(12); Q.v = e.s; paint(); await cut(`<span class="ld-big">${face(p, 2)}</span>`, `${nm} 파산!`, '남은 땅은 모두 주인 없는 땅이 돼요', 'bad', 1700); break;
      case 'warn': M.S.warn(); e.l.forEach(i => Q.tl[i].classList.add('hot')); speak('독점 조심!', p); await cut('🚨', '독점까지 한 칸!', `${nm} · ${e.l.map(city).join(', ')}`, 'warn', 1500); Q.tl.forEach(x => x.classList.remove('hot')); break;
      case 'infl': M.S.warn(); await cut('📈', `통행료가 ${e.x}배로!`, '5턴마다 통행료가 올라요', 'warn', 1300); break;
      case 'steal': if (e.n) { M.S.take(); coins(e.from, p, 60); bump(e.from, -e.n); bump(p, e.n); say(`${name(e.from)}에게서 보물 ${e.n}개!`); await wait(900); } break;
      case 'pull': M.S.coin(6); bump(p, e.n); float(e.i, `🧲 ${e.n}`, 'big'); await wait(700); break;
      case 'paint': M.S.build(); Q.v = e.s; paint(); e.l.forEach(glow); if (e.x) say(e.x); await wait(750); break;
      case 'wash': M.S.pay(); Q.v = e.s; paint(); e.l.forEach(glow); await wait(750); break;
      case 'lock': M.S.land(); Q.v = e.s; paint(); float(e.i, '🔒 찜!', 'big'); await wait(550); break;
      case 'over': Q.v = e.s; paint(); if (e.l.length) { M.S.lm(); e.l.forEach(i => { Q.tl[i].classList.add('hot'); glow(i); }); await cut('👑', { color: '색깔 독점!', tour: '관광지 독점!', line: '한 줄 독점!' }[e.how], Q.st.win.map(i => esc(name(i))).join(', ') + ' 승리', 'win', 2300); } else await wait(700); break;
    }
  }
  const coin = x => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="28" fill="#c97f0a"/><circle cx="32" cy="31" r="28" fill="#ffd43b"/><circle cx="32" cy="31" r="22" fill="#ffe98a" stroke="#f0a818" stroke-width="2"/>${x ? '<text x="32" y="42" font-size="30" text-anchor="middle" fill="#c97f0a" font-family="Jua,sans-serif">100</text>'.replace('30', '21').replace('42', '39') : '<path d="M32 14l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#f0a818"/>'}</svg>`;
  // 판을 열 때 누가 함께 하는지 크게 보여 준다
  async function intro() {
    const e = document.createElement('div'), teams = new Set(Q.o.seats.map(s => s.team)), side = k => Q.pl.map((_, i) => i).filter(i => Q.o.seats[i].team === k), one = i => `<div class="ld-vc${i === me() ? ' mine' : ''}" style="--pc:${col(i)}">${i === me() ? '<em>나</em>' : ''}<span>${window.AV.svg(who(i).av, { view: 'stand', one: 1 })}</span><b>${esc(short(i))}</b></div>`;
    tip('함께 할 사람들이에요. 곧 시작해요!');     e.className = `ld-vs c${Q.pl.length}`; e.innerHTML = `<h2>${MODES[Q.m].i} ${title()}</h2><div>${teams.size === 2 ? [...teams].map((k, x) => (x ? '<strong>VS</strong>' : '') + `<div>${side(k).map(one).join('')}</div>`).join('') : `<div>${Q.pl.map((_, i) => one(i)).join('')}</div>`}</div>`; root.querySelector('.ld-w2').appendChild(e); M.S.fest(); await wait(2100); e.classList.add('bye'); setTimeout(() => e.remove(), 260); await wait(160);
  }
  async function run() {
    if (!Q || Q.run || !Q.tl) return; const q = Q; q.run = 1; if (!q.intro) { q.intro = 1; if (!q.L && !S().lsheet && !document.hidden) { await intro(); if (Q !== q) return; } } if (q.q.length) askShow();
    while (Q === q && q.q.length) { const e = q.q.shift(); askShow(); if (!q.b || !q.b.isConnected) { q.v = e.s; continue; } try { await show(e); } catch (x) { console.error(x); } if (Q !== q) return; if (q.fix) { q.fix = 0; break; } q.v = e.s; paint(); }
    if (Q !== q) return; q.run = 0; if (q.q.length) { run(); return; } q.idle = now(); q.beep = 0; place(); askShow(); if (q.st.over && !q.over) finish();
  }

  // ---------- 고르기 ----------
  const btn = (m, t, cls = '', dis) => `<button class="btn ${cls}" data-ld="mv:${m}" ${dis ? 'disabled' : ''}>${t}</button>`;
  const WHY = { start: ['🏗️ 어디에 지을까요?', '출발에 딱 섰어요! 내 땅 하나에 바로 지어요', '여기에 짓기'], fest: ['🎆 어디서 축제를 열까요?', '축제가 열린 땅은 통행료가 배로 올라요', '축제 열기'], give: ['🔄 내줄 땅을 고르세요', '먼저 내 땅 하나를 골라요', '이 땅 주기'], swap: ['🔄 받을 땅을 고르세요', '이제 상대 땅 하나를 골라요', '이 땅 받기'], quake: ['🌋 어디를 흔들까요?', '건물 하나가 무너져요', '지진!'], dark: ['🔌 어디를 정전시킬까요?', '세 턴 동안 통행료가 없어요', '정전!'], evict: ['📢 어느 땅을 비울까요?', '주인 없는 땅이 돼요', '비우기'], build: ['🏗️ 어디에 지을까요?', '공짜로 한 채 지어요', '여기에 짓기'] };
  // 내 차례에 뜨는 한 줄 설명
  const TIP = {
    roll: () => Q.st.R.gold ? '<b>굴리기</b>를 누르세요. 지나가는 길의 보물을 모두 가져와요' : Q.st.R.paint ? '<b>굴리기</b>를 누르세요. 지나가는 땅이 모두 내 색이 돼요' : '<b>굴리기</b>를 누르세요. 빛나는 숫자 가까이가 더 잘 나와요',
    isle: () => '더블(같은 눈 두 개)이 나오면 공짜로 나가고, 돈을 내면 바로 나가요', fly: () => '가고 싶은 칸을 판에서 누른 다음 <b>출발</b>을 누르세요',
    buy: a => TILES[a.i].k === 'tour' ? (Q.st.R.boss ? '관광지는 여러 곳을 모을수록 통행료가 올라요' : '관광지 네 곳을 모두 모으면 바로 승리해요') : '땅을 사면 여기 온 상대에게 통행료를 받아요. 건물을 지을수록 비싸져요', add: () => '건물을 더 지으면 통행료가 올라요. 셋을 다 지으면 다음에 명소!',
    lm: () => '명소를 세우면 통행료가 크게 오르고 아무도 못 빼앗아요', take: () => '산 값의 두 배를 주면 이 땅을 내 것으로 만들 수 있어요', toll: () => '갖고 있는 카드를 쓰면 통행료를 줄일 수 있어요', sell: () => '돈이 모자라요. 팔 땅을 고르거나 <b>알아서 팔기</b>를 누르세요', pick: () => '밝게 보이는 칸 가운데 하나를 누르세요', bonus: () => '동전의 앞뒤를 맞히면 상금을 받아요. 맞힐 때마다 두 배!'
  };
  // 방금 일어난 일을 풀어 주는 한 줄
  const NEWS = {
    pay: e => e.x === '통행료' ? '남의 땅에 서면 통행료를 내요. 건물이 많을수록 비싸요' : '', gain: e => e.x === '월급' ? '출발 칸을 지나면 월급을 받아요' : '', lm: () => '명소가 선 땅은 아무도 빼앗을 수 없어요', take: () => '통행료를 낸 뒤 두 배 값을 주면 땅을 사 올 수 있어요', again: () => '같은 눈 두 개가 나오면 한 번 더 굴려요',
    isle: () => '무인도에서는 더블이 나오거나 세 번 기다려야 나가요', fest: () => '축제가 열린 땅은 통행료가 배로 올라요', sell: () => '통행료가 모자라면 땅을 팔아서 내요', bust: () => '낼 돈도 팔 땅도 없으면 파산이에요', warn: () => '한 곳만 더 모으면 독점 승리예요. 그 땅을 먼저 사거나 막으세요!', infl: () => '뒤로 갈수록 통행료가 올라서 승부가 빨라져요', card: () => '카드에 적힌 대로 바로 일어나요', keep: () => '챙긴 카드는 필요할 때 쓸 수 있어요', lock: () => '딱 멈춘 땅은 자물쇠가 걸려 다시는 안 바뀌어요', steal: () => '상대가 있는 칸에 서면 보물을 빼앗아요'
  };
  function askShow() {
    if (!Q || !Q.b || !root || !root.isConnected) return; const box = root.querySelector('.ld-ask'), a = myAsk(), list = a && (a.list || null); let h = '';
    Q.tl.forEach((e, i) => { e.classList.toggle('dim', !!list && !list.includes(i)); Q.nm[i].classList.toggle('dim', !!list && !list.includes(i)); e.classList.toggle('hot', !!list && list.includes(i)); e.classList.toggle('sel', !!list && Q.sel === i); e.removeAttribute('data-n'); });
    if (!a) { const w = Q.st.ask; h = Q.over || Q.run || Q.q.length || !w ? '' : `<p class="ld-w">${isCpu(Q.pl[w.p]) ? esc(josa(name(w.p), '이', '가')) : esc(name(w.p)) + '님이'} 고르는 중…</p>`; }
    else if (a.k === 'roll') { const p = Q.st.P[a.p]; for (let k = 2; k <= 12; k++) Q.tl[(p.pos + k) % N].dataset.n = k; Q.b.querySelector('.ld-dice').classList.remove('on'); ball(0); at('');
      h = `<div class="ld-roll">${GAUGE}<div class="ld-go"><button class="pa${Q.par === 1 ? ' on' : ''}" data-ld="par:1" ${p.par ? '' : 'disabled'}>홀</button><button class="ld-rb" data-ld="roll" aria-label="굴리기"><b>ROLL</b><small>굴리기</small></button><button class="pa${Q.par === 2 ? ' on' : ''}" data-ld="par:2" ${p.par ? '' : 'disabled'}>짝</button></div></div>`; }
    else if (a.k === 'isle') { const p = Q.st.P[a.p]; h = win1('무인도 탈출', `<div class="ld-pic">${ART.pic('world', 0, 'isle')}<p>더블이 나오면 공짜로 나가요<br><b>${p.isl}번</b> 남았어요</p></div>`, `${btn(0, '🎲 더블에 도전')}${btn(1, `🚢 배 부르기 ${fm(a.fee)}`, 'ghost', p.m < a.fee)}${p.h.boat ? btn(2, '🚤 구명보트', 'ghost') : ''}`); }
    else if (a.k === 'bonus') h = win1('보너스 놀이', `<div class="ld-pic">${coin(0)}<p>${a.pot ? `지금 상금 <b>${fm(a.pot)}</b><br>맞히면 <b>${fm(a.pot * 2)}</b>, 틀리면 0` : '동전을 던져요. 어느 쪽이 나올까요?<br>맞히면 <b>20만</b>'}</p></div>`, `<div class="ld-two">${btn(0, '⭐ 별')}${btn(1, '💯 숫자')}</div>${btn(PASS, a.pot ? `${fm(a.pot)} 받고 끝내기` : '안 하기', 'ghost')}`);
    else if (a.k === 'fly') h = band('✈️ 어디로 갈까요?', Q.sel == null ? '가고 싶은 칸을 누르세요' : `<b>${city(Q.sel)}</b>${info1(Q.sel)}`, `${btn(Q.sel == null ? -1 : Q.sel, '출발!', '', Q.sel == null)}${btn(PASS, '취소', 'ghost')}`);
    else if (a.k === 'buy' || a.k === 'add') h = deed(a);
    else if (a.k === 'lm') h = win1(`${city(a.i)} 명소`, `${stand(a.i, 7, 1)}${rows([['지금 통행료', fm(W.toll(Q.st, a.i))], ['명소 통행료', fm(Math.round(W.toll(Q.st, a.i) * W.baseToll(a.i, 7, 1) / W.baseToll(a.i, 7, 0))), 1], ['짓고 난 잔액', fm(Q.st.P[a.p].m - a.n)]])}`, `${btn(1, `명소 세우기 💵 ${fm(a.n)}`)}`, 1);
    else if (a.k === 'take') { const t = Q.st.T[a.i]; h = win1(`${city(a.i)} 사 오기`, `${stand(a.i, t.b, 0)}${rows([['지금 통행료', fm(W.toll(Q.st, a.i)), 1], ['사 오는 값', fm(a.n)], ['사고 난 잔액', fm(Q.st.P[a.p].m - a.n)]])}`, btn(1, `사 오기 💵 ${fm(a.n)}`), 1); }
    else if (a.k === 'toll') { const p = Q.st.P[a.p]; h = win1(`통행료 ${fm(a.n)}`, `<div class="ld-pic">${pic(a.i)}<p>${city(a.i)}에 도착했어요<br>카드를 쓸까요?</p></div>`, `${p.h.angel ? btn(1, '😇 안 내기') : ''}${p.h.half ? btn(2, `✂️ 반만 내기 ${fm(Math.ceil(a.n / 2))}`) : ''}${btn(0, '다 내기', 'ghost')}`); }
    else if (a.k === 'sell') h = band(`💸 ${fm(a.need)}원 모자라요`, Q.sel == null ? '팔 땅을 누르세요' : `<b>${city(Q.sel)}</b> · ${fm(W.sellVal(Q.st, Q.sel))}원을 받아요`, `${btn(Q.sel == null ? -1 : Q.sel, '팔기', '', Q.sel == null)}<button class="btn ghost" data-ld="auto">알아서 팔기</button>`);
    else if (a.k === 'pick') { const w = WHY[a.why]; h = band(w[0], Q.sel == null ? w[1] : `<b>${city(Q.sel)}</b>${info1(Q.sel)}`, `${btn(Q.sel == null ? -1 : Q.sel, w[2], '', Q.sel == null)}${a.no ? btn(PASS, '취소', 'ghost') : ''}`); }
    if (a) tip(TIP[a.k](a)); const ch = html(box, h); const kind = !a ? '' : a.k === 'roll' ? 'roll' : list ? 'band' : 'win'; box.className = 'ld-ask' + (a ? ' on ' + kind : ''); root.classList.toggle('asking', !!a); root.classList.toggle('picking', kind === 'band'); if (a) say('');
    if (ch && a && a.k === 'roll') { Q.gz = box.querySelector('.ld-nd').animate([{ transform: 'rotate(-50deg)' }, { transform: 'rotate(50deg)' }], { duration: 1050, direction: 'alternate', iterations: Infinity, easing: 'linear' }); glowNum(); }
  }
  // 아치 눈금판: 반지름 100, 가운데 (120,132), 왼쪽 -50도부터 오른쪽 50도까지
  const ARC = (r, d) => { const t = (d - 90) * Math.PI / 180; return [(120 + r * Math.cos(t)).toFixed(1), (132 + r * Math.sin(t)).toFixed(1)]; }, GAUGE = `<svg class="ld-arc" viewBox="0 0 240 92" aria-hidden="true">${[0, 1, 2, 3].map(k => { const a = -50 + k * 25 + 1, b = a + 23; return `<path class="z${k}" d="M${ARC(96, a)}A96 96 0 0 1 ${ARC(96, b)}L${ARC(74, b)}A74 74 0 0 0 ${ARC(74, a)}Z"/>`; }).join('')}<g class="ld-nd"><path d="M120 30L127 43V60H113V43Z"/></g>${Array.from({ length: 11 }, (_, i) => { const [x, y] = ARC(113, -50 + i * 10); return `<text x="${x}" y="${y}" dy="6">${i + 2}</text>`; }).join('')}</svg>`;
  const power = () => { const t = (Q.gz && Q.gz.currentTime || 0) / 1050 % 2; return t > 1 ? 2 - t : t; };
  function glowNum() { const q = Q, box = root.querySelector('.ld-arc'); if (!box) return; const T = [...box.querySelectorAll('text')], Z = [...box.querySelectorAll('path[class]')]; let was = -1; const f = () => { if (Q !== q || !box.isConnected) return; const x = power(), k = Math.round(x * 10); if (k !== was) { was = k; T.forEach((e, i) => e.classList.toggle('on', i === k)); } const z = Math.min(3, Math.floor(x * 4)); Z.forEach((e, i) => e.classList.toggle('on', i === z)); requestAnimationFrame(f); }; f(); }
  // 창과 띠. 칸을 고르는 띠는 판 한가운데에 둔다
  const win1 = (t, body, foot, x) => `<h3>${t}${x ? `<button data-ld="mv:${PASS}" aria-label="넘기기">✕</button>` : ''}</h3><div class="ld-in">${body}<div class="btns3">${foot}</div></div>`, band = (t, d, foot) => `<h3>${t}</h3><p>${d}</p><div class="btns3">${foot}</div>`, rows = l => `<div class="ld-rows">${l.map(([a, b, on]) => `<div class="${on ? 'on' : ''}"><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
  const stand = (i, b, lm) => `<div class="ld-pic wd"><span class="ld-st" style="--c:${col(Math.max(0, me()))}">${lm || TILES[i].k === 'tour' ? pic(i) : `<i>${[1, 2, 4].filter(x => b & x).map(x => ART.iso(x, col(Math.max(0, me())))).join('') || pic(i)}</i>`}</span></div>`;
  const info1 = i => { const t = Q.st.T[i], D = TILES[i]; return !Q.st.R.money ? (Q.st.chest[i] ? ` · 💎 ${Q.st.chest[i]}개` : '') : t.own >= 0 ? ` · ${esc(short(t.own))} · 통행료 ${fm(W.toll(Q.st, i))}` : D.p ? ` · 주인 없음 · ${fm(D.p)}` : ''; };
  function deed(a) { // 땅 사기·건물 짓기
    const st = Q.st, p = st.P[a.p], i = a.i, D = TILES[i], base = a.k === 'buy' ? D.p : 0, t = st.T[i], open = D.k === 'city' ? W.openBits(st, a.p, i) : [], tour = D.k === 'tour';
    if (Q.mask == null) { Q.mask = 0; for (const b of open) if (p.m - base - W.cost(st, a.p, i, Q.mask | b) >= (a.k === 'buy' ? 60 : 30)) Q.mask |= b; if (a.k === 'add' && !Q.mask) Q.mask = open.find(b => W.cost(st, a.p, i, b) <= p.m) || 0; }
    const c = base + W.cost(st, a.p, i, Q.mask), after = b => W.toll(Object.assign({}, st, { T: st.T.map((x, j) => j === i ? Object.assign({}, x, { own: a.p, b }) : x) }), i), n = tour ? W.TOURS.filter(j => st.T[j].own >= 0 && Q.o.seats[st.T[j].own].team === Q.o.seats[a.p].team).length + 1 : 0;
    const table = tour ? W.SIGHTS.slice(1).map((v, k) => [`${k + 1}곳 보유`, Math.round(v * st.infl * (st.R.x || 1)), k + 1 === n]) : [['지금 고른 대로', after(t.b | Q.mask), 1], ['다 지으면', after(7)], ['명소 세우면', Math.round(after(7) * W.baseToll(i, 7, 1) / W.baseToll(i, 7, 0))]];
    return win1(`<i class="gc" style="background:${ART.GC[D.g] || '#12b5a5'}"></i>${city(i)}`, `<div class="ld-top">${stand(i, t.b | Q.mask, 0)}<div class="ld-toll"><em>통행료</em>${table.map(([k, v, on]) => `<div class="${on ? 'on' : ''}"><span>${k}</span><b>${fm(v)}</b></div>`).join('')}</div></div>${tour ? '' : `<div class="ld-bl">${W.BLD.map(([b, n]) => { const has = t.b & b, ok = open.includes(b), on = Q.mask & b, v = W.cost(st, a.p, i, b); return `<button class="${has ? 'has' : on ? 'on' : ''}" data-ld="bit:${b}" ${!ok || !on && c + v > p.m ? 'disabled' : ''}>${ART.iso(b, col(a.p))}<span>${n}<small>${has ? '지었어요' : !ok ? '한 바퀴 뒤' : fm(v)}</small></span></button>`; }).join('')}</div>`}${rows([[a.k === 'buy' ? '사는 값' : '짓는 값', fm(c), 1], [a.k === 'buy' ? '구매 후 잔액' : '짓고 난 잔액', fm(p.m - c)]])}`, btn(Q.mask, `${a.k === 'buy' ? '구매' : '짓기'} 💵 ${fm(c)}`, '', c > p.m || a.k === 'add' && !Q.mask), 1);
  }

  // ---------- 끝내기 ----------
  function finish() {
    const st = Q.st, i = me(), o = Q.o, n = Q.n; Q.over = true; Q.v = W.snap(st); Q.delta = 0; Q.bonus = []; Q.stars = null; const won = i >= 0 && st.win.includes(i), hum = Q.pl.map((s, k) => k).filter(k => !isCpu(Q.pl[k])), hw = hum.filter(k => st.win.includes(k)), co = o.stage >= 0 || o.daily, vs = !co && new Set(hum.map(k => o.seats[k].team)).size > 1;
    if (i >= 0 && !Q.jumped) {
      const sc = W.score(st, i);
      if (vs) { if (hw.length) Q.delta = won ? Math.round(o.stake * (hum.length - hw.length) / hw.length / 100) * 100 : -o.stake; } else Q.delta = (won ? (Q.m === 'boss' ? 20000 : 10000) * o.lv : 0) + 3000;
      if (o.pot) Q.delta = POT.gain(o.pot, Q.pl, st.win.map(k => Q.pl[k]), o.stake, mySlot());
      if (co) {
        Q.stars = won ? W.stars(st, st.P[i].team) : 0;
        if (won && o.stage >= 0) { const old = M.d.stars[o.stage] || 0; if (!old) M.count('stage'); if (Q.stars > old) { M.d.stars[o.stage] = Q.stars; Q.delta += (Q.stars - old) * 10000; Q.bonus.push(`새 별 ${Q.stars - old}개 +${M.won((Q.stars - old) * 10000)}`); } }
        if (won && o.daily) { const f = M.d.att.last !== M.today(), r = M.attend(); if (f) { Q.delta += r; Q.bonus.push(`🏆 ${M.d.att.run}일째 트로피 +${M.won(r)}`); M.count('daily'); } }
      }
      ['buy', 'lm', 'take', 'toll', 'fest', 'card', 'double', 'lap'].forEach(k => M.count(k, n[k] || 0)); M.count('big', n.big || 0, true); M.count('games'); if (won) { M.count('wins'); if (['color', 'tour', 'line'].includes(st.how)) M.count('w' + st.how); if (Q.m === 'boss') M.count('boss'); }
      if (st.R.gold) M.count('gold', sc); if (st.R.paint) M.count('paint', sc); if (M.best(st.R.money ? 'asset' : Q.m, st.R.money ? n.asset || 0 : sc)) Q.bonus.push('🎉 내 최고 기록!');
      const fresh = (n.new || []).filter(x => M.collect(o.map, st.src[x])); if (fresh.length) Q.bonus.push(`📖 새 명소: ${fresh.map(city).join(', ')}`);
      M.score((won ? 1000 : 300) + (st.R.money ? Math.round((n.asset || 0) / 5) : sc * 10)); if (o.pot) POT.pay(o.pot, Q.delta, Q.bonus); else if (Q.delta) M.pay(Q.delta); M.save();
    }
    M.bgm(false); A.pushPresence(); A.render(); const q = Q; Q.t = setTimeout(() => { if (Q === q) { q.shown = true; A.render(); } }, 500);
  }

  // ---------- 화면 ----------
  const title = () => Q.o.stage >= 0 ? `${Q.o.stage + 1}단계 ${M.stageName(Q.o.stage).name}` : Q.o.daily ? '오늘의 도전' : MODES[Q.m].n;
  function render() {
    const app = A.app; root = app.querySelector('.ld');
    if (!root || root.dataset.gid !== Q.gid) {
      app.innerHTML = `<div class="qz ld ldm-${Q.m} n${Q.pl.length}" data-gid="${esc(Q.gid)}" style="--hue:${COL[Q.m]}"><div class="top slim"><button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><span class="ld-tt">${MODES[Q.m].i} ${title()}</span><i class="tg-gap"></i><button class="sndbtn" data-ld="sheet:set" aria-label="설정">⚙️</button>${A.sndBtn()}<button class="sndbtn ld-turn" data-ld="turn" aria-label="가로 화면">🔄</button></div><div class="ld-w2"><div class="ld-view"></div><div class="ld-bd"><div class="ld-b"></div></div><div class="ld-ps"></div><div class="ld-ask"></div></div><div class="ld-tip"></div></div>`;
      root = app.firstElementChild; strip(); board(); if (window.ResizeObserver) { const el = root; new ResizeObserver(() => { if (Q && root === el && el.isConnected) { const b = el.querySelector('.ld-bd'); if (Q.sz !== b.clientWidth + 'x' + b.clientHeight) { size(); askShow(); } } }).observe(el.querySelector('.ld-bd')); } run();
    }
    const snd = root.querySelector('#sndToggle'); if (snd) text(snd, sfx() && sfx().isMuted() ? '🔇' : '🔊');
    const res = Q.shown && !S().lsheet && !Q.peek; for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(res && e === Q.resEl)) e.remove(); }
    const bd = root.querySelector('.ld-bd'); if (Q.sz !== bd.clientWidth + 'x' + bd.clientHeight) size(); if (!Q.run) { paint(); askShow(); }
    if (Q.shown && Q.peek) app.insertAdjacentHTML('beforeend', '<button class="btn ld-back" data-ld="peek:0">결과 보기</button>'); if (res) result(); sheets();
  }
  function result() {
    const st = Q.st, i = me(), won = st.win.includes(i), kind = i < 0 ? null : st.winTeam === -1 ? 'draw' : won ? 'win' : 'lose'; if (kind && !Q.sfx) { Q.sfx = true; A.playResultFX(kind, A.myChar()); }
    const order = Q.pl.map((_, k) => k).sort((a, b) => (st.win.includes(b) - st.win.includes(a)) || (st.P[b].out || 999) - (st.P[a].out || 999) || W.score(st, b) - W.score(st, a)), co = Q.stars != null;
    const why = { color: '색깔 독점에 성공했어요!', tour: '관광지 네 곳을 모두 차지했어요!', line: '한 줄을 모두 차지했어요!', bust: '다른 편이 모두 파산했어요!', limit: `${st.rounds}턴이 끝났어요` }[st.how];
    const list = order.map((k, x) => { const s = W.score(st, k), lms = st.T.filter(t => t.own === k && t.lm).length; return `<div class="rank" style="--pc:${col(k)}"><b>${st.win.includes(k) ? '👑' : x + 1}</b><span class="qz-face">${face(k)}</span><span>${esc(name(k))}${k === i ? ' (나)' : ''}</span><small>${st.P[k].out ? `${st.P[k].out}턴에 파산` : st.R.money ? `재산 ${fm(s)}원${lms ? ` · 명소 ${lms}` : ''}` : Q.m === 'gold' ? `보물 ${s}개` : `${s}점`}</small></div>`; }).join('');
    const head = co ? `<div class="qz-win"><span class="qz-face">${A.faceOf(null, won ? 5 : 2)}</span><h2>${won ? (Q.o.stage >= 0 ? `${Q.o.stage + 1}단계 성공!` : '도전 성공!') : '아쉬워요!'}</h2><p class="qz-stars">${[1, 2, 3].map(k => `<i class="${k <= Q.stars ? 'on' : ''}" style="--i:${k}">★</i>`).join('')}</p></div>` : A.banner(kind || 'watch');
    const h = `<div class="modal qz-modal qz-res ld-res"><div class="res">${head}${Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : ''}<p class="sub">${why}</p>${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}<div class="qz-ranks">${list}</div><div class="qz-act"><button class="hint" data-ld="peek:1">판 보기</button><button class="hint" data-ld="sheet:rec">내 기록</button></div>${O().host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${O().host ? `<button class="btn" id="hostGo">${Q.o.stage >= 0 && won ? '다음 단계' : co && !won ? '다시 도전' : '한 판 더'}</button>` : ''}</div></div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === h) return; if (Q.resEl) Q.resEl.remove(); A.app.insertAdjacentHTML('beforeend', h); Q.resEl = A.app.lastElementChild; Q.resHtml = h;
  }

  // ---------- 창 ----------
  const sample = (i, own, b, lm) => `<span class="ld-smp${own ? ' own' : ''}" style="--o:${own || '#fff'};--g:${ART.GC[TILES[i].g] || '#12b5a5'}"><em>${lm ? '★' : ''}${W.MAPS.world.names[SRC[i]]}</em>${b && !lm ? `<i>${[1, 2, 4].filter(x => b & x).map(x => ART.house(x, own)).join('')}</i>` : ART.pic('world', SRC[i])}<small>${fm(!own ? TILES[i].p : TILES[i].g ? W.baseToll(i, b, lm) : W.SIGHTS[4])}</small></span>`;
  const SRC = W.SRC, ME = '#2f6fed', FOE = '#e8590c', sp = (k, t) => `<span class="ld-smp">${ART.pic('world', 0, k)}<em>${t}</em></span>`;
  function manual() {
    const X = window.Manual, k = Q ? Q.m : opt().m, m = MODES[k], R = W.RULES[k], die = `<span class="ld-gzs">${GAUGE}</span>`;
    const roll = [die, 'ROLL 버튼을 누르면 말이 가요', '원하는 숫자가 빛날 때 누르면 그 가까이가 더 잘 나와요. 같은 눈 두 개(더블)면 한 번 더 해요.'], tabs = [];
    if (R.money) {
      const own = m.how.length ? `<div class="ld-mode">${m.i} <b>${m.n}</b>${X.list(m.how)}</div>` : '';
      tabs.push({ t: '하는 법', h: own + X.steps([roll, [sample(26) + '<em>→</em>' + sample(26, ME, 1), '빈 땅에 서면 살 수 있어요', '땅을 사면 내 색으로 바뀌어요. 별장·빌딩·호텔을 함께 지으면 통행료가 올라요.'], [sample(26, FOE, 3), '남의 땅에 서면 통행료를 내요', '땅 아래에 적힌 숫자가 통행료예요. 돈이 넉넉하면 그 땅을 사 올 수도 있어요.'], [sample(26, ME, 7) + '<em>→</em>' + sample(26, ME, 7, 1), '다 지은 내 땅에 또 오면 명소!', '명소는 통행료가 아주 비싸고 아무도 빼앗지 못해요.']]) });
      tabs.push({ t: '이기는 법', h: R.boss ? X.list(['대왕의 돈이 다 떨어지면 바로 이겨요.', '20턴이 끝나면 우리 재산을 모두 합쳐 대왕과 견줘요.', '재산 = 가진 돈 + 땅과 건물에 쓴 돈']) : X.steps([[['#f06595', '#f06595', '#4059d6', '#4059d6', '#a47148', '#a47148'].map(c => `<u class="ld-sw" style="background:${c}"></u>`).join(''), '색깔 독점', `같은 색 땅은 두세 곳씩이에요. ${R.team ? '짝꿍과 합쳐 ' : ''}세 가지 색을 모두 모으면 바로 승리!`], ['<span style="font-size:32px">📏</span>', '한 줄 독점', '판의 한쪽 변에 있는 땅을 모두 가지면 바로 승리!'], [W.TOURS.map(i => sample(i, ME)).join(''), '관광지 독점', '🏖️ 관광지 네 곳을 모두 가지면 바로 승리!'], ['<span style="font-size:32px">💸</span>', '모두 파산', '통행료를 못 내면 파산이에요. 혼자 남으면 승리!'], ['<span style="font-size:32px">💰</span>', '턴이 끝나면 재산 1등', '재산은 가진 돈에 땅과 건물에 쓴 돈을 더한 거예요.']].filter(Boolean)) });
    } else tabs.push({ t: '하는 법', h: X.steps([roll].concat(m.how.map((x, i) => [i || k !== 'gold' ? '' : `<span class="ld-smp">${ART.chest(3)}</span>`, x, '']))) });
    tabs.push({ t: '특별한 칸', h: X.table([[sp('start', '출발'), '출발', R.money ? '지나가면 월급 30만원. 딱 서면 내 땅 하나에 건물을 지어요' : R.gold ? '지나가면 보물 2개' : '한 바퀴의 시작이에요'], [sp('isle', '무인도'), '무인도', R.money ? '더블이 나오거나 세 번 기다리면 나가요' : '한 번 쉬어 가요'], [sp('fest', '축제'), '축제 광장', R.money ? '내 땅 하나를 골라 통행료를 2배로 올려요' : R.gold ? '보물 2개를 받아요' : '한 줄을 모두 내 색으로 칠해요'], [sp('port', '공항'), '공항', '다음 차례에 가고 싶은 칸으로 바로 가요'], [sp('card', '카드'), '행운 카드', '카드를 한 장 뽑아요'], [sp('bonus', '보너스'), '보너스 놀이', R.money ? '동전 앞뒤를 맞히면 상금! 맞힐 때마다 두 배' : '깜짝 카드를 뽑아요']]) });
    const C = R.money ? Object.keys(W.CARDS).map(c => W.CARDS[c]) : (R.gold ? ['again', 'port', 'magnet', 'pick'] : ['again', 'port', 'bomb', 'wash']).map(c => W.FUN[c]); tabs.push({ t: '카드', h: X.table(C.map(c => [`<span style="font-size:26px">${c[1]}</span>`, c[0], c[2]])) });
    return X.html({ goal: m.goal, tabs });
  }
  const SHEETS = {
    mode: () => M.sheet('무엇을 할까요?', `<div class="qz-modes ld-modes">${Object.keys(MODES).map(k => `<button class="${opt().m === k ? 'on' : ''}" data-ld="mode:${k}"><b>${MODES[k].i}</b><span>${MODES[k].n}</span><small>${MODES[k].d}</small></button>`).join('')}</div>`),
    how: () => M.sheet('📖 설명서', `${manual()}<button class="btn" data-ld="sheet:">${Q ? '이어서 하기' : '알겠어요'}</button>`),
    info: () => { // 땅 정보
      const i = Q && Q.info; if (!Q || i == null) return ''; const D = TILES[i], t = Q.v.T[i], land = D.g || D.k === 'tour', st = seen(), DESC = { start: '지나갈 때마다 월급을 받아요. 딱 멈추면 내 땅에 건물을 지을 수 있어요.', isle: '더블이 나오거나 세 번 기다려야 나가요.', fest: '내 땅 하나에서 축제를 열어 통행료를 올려요. 같은 땅에서 또 열면 더 올라요.', port: '다음 차례에 원하는 칸으로 바로 가요.', card: '행운 카드를 한 장 뽑아요.', bonus: '동전의 앞뒤를 맞히면 상금을 받아요. 맞힐 때마다 두 배가 돼요.' };
      const line = (n, v, on) => `<div class="${on ? 'on' : ''}"><span>${n}</span><b>${fm(v)}원</b></div>`, k = Q.st.infl * (Q.st.R.x || 1); if (!land || !Q.st.R.money) return M.sheet(city(i), `<div class="ld-info">${pic(i)}<p>${land ? (t.own >= 0 ? `${esc(name(t.own))}${t.lock ? ' · 자물쇠로 잠겼어요' : ''}` : '아직 비어 있어요') : Q.st.R.money ? DESC[D.k] : { start: '지나가면 한 바퀴!', isle: '한 번 쉬어 가요.', fest: '좋은 일이 생겨요.', port: DESC.port }[D.k] || '깜짝 카드를 뽑아요.'}</p></div>`);
      return M.sheet(city(i), `<div class="ld-info">${pic(i)}<p style="--g:${ART.GC[D.g] || '#12b5a5'}"><i></i>${t.own >= 0 ? `주인 <b style="color:${col(t.own)}">${esc(name(t.own))}</b><br>지금 통행료 <b>${fm(W.toll(st, i))}원</b>` : `땅값 <b>${fm(D.p)}원</b>`}${D.g ? `<br><small>같은 색: ${W.GROUPS[D.g].map(city).join(', ')}</small>` : `<br><small>모을수록 통행료가 올라요.${Q.st.R.boss ? '' : ' 네 곳이면 승리!'}</small>`}</p></div>${D.g ? `<div class="ld-tb">${line('땅만', W.baseToll(i, 0) * k, t.own >= 0 && !t.b)}${line('+ 별장', W.baseToll(i, 1) * k)}${line('+ 빌딩', W.baseToll(i, 3) * k)}${line('+ 호텔', W.baseToll(i, 7) * k, t.b === 7 && !t.lm)}${line('명소', W.baseToll(i, 7, 1) * k, t.lm)}</div><p class="sub">같은 색을 다 모으면 통행료가 두 배예요.</p>` : `<div class="ld-tb">${W.SIGHTS.slice(1).map((v, n) => line(`${n + 1}곳`, v * k)).join('')}</div>`}`);
    },
    who: () => { // 사람 정보: 특기, 땅, 독점까지 남은 칸
      const i = Q && Q.who; if (!Q || i == null) return ''; const s = W.SKILLS[Q.o.seats[i].skill], own = Q.v.T.map((t, j) => j).filter(j => Q.v.T[j].own === i), g = W.progress(seen(), Q.o.seats[i].team), rm = Q.st.R;
      return M.sheet(esc(name(i)), `<div class="ld-info"><span class="ld-big">${face(i)}</span><p>${rm.money ? `가진 돈 <b>${fm(Q.v.P[i].m)}원</b><br>${s ? `${s[1]} <b>${s[0]}</b><br><small>${s[2]}</small>` : ''}` : `<b>${unit()} ${val(Q.v, i)}</b>`}</p></div>${rm.money && !rm.boss ? `<div class="ld-tb"><div class="${g.full.length >= 2 ? 'on' : ''}"><span>모은 색깔</span><b>${g.full.length} / 3</b></div><div class="${g.tour.length < 2 ? 'on' : ''}"><span>관광지</span><b>${4 - g.tour.length} / 4</b></div>${(x => x ? `<div class="on"><span>한 줄 독점까지</span><b>${x}칸</b></div>` : '')(Math.min(...g.lines.map(x => x.length)) < 3 ? Math.min(...g.lines.map(x => x.length)) : 0)}</div>` : ''}<div class="ld-own">${own.map(j => `<span style="--g:${ART.GC[TILES[j].g] || '#12b5a5'}">${pic(j)}${city(j)}${Q.v.T[j].lm ? ' ⭐' : ''}</span>`).join('') || '<p class="sub">아직 땅이 없어요</p>'}</div>`);
    }
  };
  let shut = '';
  function sheets() {
    const k = S().lsheet; if (!k) { shut = ''; return; } const h = SHEETS[k] ? SHEETS[k]() : M.sheets[k] ? M.sheets[k](O() && O().host && O().slot >= 0 && S().screen === 'lobby') : ''; if (!h) { S().lsheet = ''; return; }
    A.app.insertAdjacentHTML('beforeend', h); if (shut === k) A.app.lastElementChild.classList.add('still'); shut = k;
  }

  // ---------- 대기실 ----------
  const minis = {}, mini = k => minis[k] || (minis[k] = `<i>${SC.view(k, 116, 62, 58, 27, 4.9).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}<svg class="mb" viewBox="-58 -27 116 62" preserveAspectRatio="xMidYMid slice">${SC.base(k, 4.9, RIM[k === 'world' ? 'sea' : k]).replace(/id="ldp(\w*)"/g, 'id="ldq' + k + '$1"').replace(/url\(#ldp/g, 'url(#ldq' + k)}${TILES.map(t => { const c = ART.GC[t.g] || (t.k === 'tour' ? '#2cc9b8' : '#fff'), [u0, u1, v0, v1] = SC.rect(t.i), p = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(q => SC.at(q[0], q[1], 4.9).map(x => x.toFixed(1)).join(' ')); return `<path d="M${p.join('L')}Z" fill="${c}" stroke="#ffffffb0" stroke-width=".4"/>`; }).join('')}</svg></i>`);
  function optionCard(host) {
    const q = opt(), m = MODES[q.m], dot = M.dots(), h = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = h && h.presence.c && h.presence.c.q, gm = c && MODES[c.m], n = humans().length, sk = W.SKILLS[M.d.skill], min = n < 2 && q.m !== 'boss' ? 1 : 0, max = Math.max(min, 4 - n);
    const menu = [['map', '🗺️', '여행 지도'], ['daily', '📅', '오늘 도전'], ['skill', sk[1], '내 특기'], ['rec', '🏅', '내 기록'], ['deco', '🎲', '꾸미기'], ['set', '⚙️', '설정']], cpu = Math.max(min, Math.min(max, q.cpu));
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-ld="sheet:mode"><b>${m.i}</b><span><strong>${m.n}</strong><small>${m.d}</small></span><em>바꾸기</em></button><div class="qz-seg">${Object.keys(W.MAPS).map(k => `<button class="ld-mc m-${k}${k === q.map ? ' on' : ''}" data-ld="mapsel:${k}">${mini(k)}<span>${W.MAPS[k].n}</span></button>`).join('')}</div>${q.m === 'boss' ? '' : `<div class="qz-seg ld-tabs">${[2, 3, 4].map(v => `<button class="${q.m !== 'team' && v === n + cpu ? 'on' : ''}" data-ld="solo:${v}" ${v < Math.max(2, n) ? 'disabled' : ''}>개인전<small>${v}인</small></button>`).join('')}<button class="${q.m === 'team' ? 'on' : ''}" data-ld="mode:team">팀전<small>2:2</small></button></div>`}${q.m === 'team' ? n < 4 : q.m === 'boss' || cpu ? `<p class="cpu-note">🎲 ${CPU.NOTE}</p>` : ''}${q.m === 'team' ? (n > 1 ? `<div class="wk-cpu"><span>친구끼리</span><div class="qz-seg">${[[1, '한편'], [0, '나눠서']].map(([v, t]) => `<button class="${v === q.pair ? 'on' : ''}" data-ld="pair:${v}">${t}</button>`).join('')}</div></div>` : '') : q.m === 'boss' && max ? `<div class="wk-cpu"><span>컴퓨터 짝꿍</span><div class="qz-seg">${[0, 1, 2, 3].filter(v => v <= max).map(v => `<button class="${v === cpu ? 'on' : ''}" data-ld="cpu:${v}" ${v < min ? 'disabled' : ''}>${v ? v + '명' : '없음'}</button>`).join('')}</div></div>` : ''}` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n} · ${(W.MAPS[c.map] || W.MAPS.world).n}${gm.co || !(h.presence.c.stake > 0) ? '' : ' · 판돈 ' + M.won(int(h.presence.c.stake, 1000, 10000))}` : '방장이 시작하면 바로 열려요.'}<br>내 특기는 ${sk[1]} ${sk[0]}</p>`}
      <div class="qz-menu">${menu.map(([k, i, t]) => `<button data-ld="sheet:${k}"><b>${i}</b>${t}${dot[k] ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  function act(k, a, b) {
    const s = S(), ak = myAsk();
    if (k === 'mv') { if (ak && W.legal(Q.st, +a)) { sfx()?.btn(); A.buzz(12); move(+a); } return; }
    if (k === 'roll') { if (!ak || ak.k !== 'roll') return; const x = power(); move(Math.min(3, Math.floor(x * 4)) + (Q.par || 0) * 4); return; }
    if (k === 'par') { if (!ak) return; Q.par = Q.par === +a ? 0 : +a; sfx()?.tick(); root.querySelectorAll('.ld-roll .pa').forEach((e, i) => e.classList.toggle('on', Q.par === i + 1)); return; }
    if (k === 'bit') { if (!ak || Q.mask == null) return; Q.mask ^= +a; sfx()?.tick(); askShow(); return; } if (k === 'auto') { if (ak && ak.k === 'sell') move(W.cpu(Q.st)); return; } if (k === 'peek') { if (Q) Q.peek = +a; A.render(); return; }
    if (k === 'turn') { turn(); return; }
    if (k === 'who') { if (!Q) return; Q.who = +a; s.lsheet = 'who'; sfx()?.btn(); }
    else if (k === 'sheet') { s.lsheet = a || ''; if (a) M.open(a); sfx()?.btn(); } else if (k === 'mode') { if (!MODES[a]) return; setOpt({ m: a }); s.lsheet = ''; sfx()?.btn(); } else if (k === 'lv') { setOpt({ lv: +a }); sfx()?.btn(); } else if (k === 'solo') { setOpt({ m: opt().m === 'team' ? 'classic' : opt().m, cpu: Math.max(0, +a - humans().length) }); sfx()?.btn(); } else if (k === 'cpu') { setOpt({ cpu: +a }); sfx()?.btn(); } else if (k === 'pair') { setOpt({ pair: +a }); sfx()?.btn(); } else if (k === 'mapsel') { setOpt({ map: a }); sfx()?.btn(); }
    else if (k === 'stage') { if (+a > M.nextStage()) return; s.lsheet = ''; sfx()?.btn(); hostStart({ stage: +a }); return; } else if (k === 'daily') { s.lsheet = ''; hostStart({ daily: 1 }); return; }
    else if (M.act(k, a, b)) sfx()?.tick(); else return;
    A.render();
  }
  // 가로 화면으로. 휴대폰이 허락하면 바로 돌리고, 아니면 방법을 알려 준다
  async function turn() {
    sfx()?.btn(); const el = document.documentElement, o = screen.orientation;
    if (Q && Q.wide) { try { o.unlock(); if (document.fullscreenElement) await document.exitFullscreen(); } catch { } return; }
    try { if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen(); await o.lock('landscape'); } catch { A.toast('🔄 휴대폰을 옆으로 돌리면 넓은 화면으로 바뀌어요', 'info'); }
  }
  function tapTile(i) { const a = myAsk(); if (a && a.list && a.list.includes(i)) { Q.sel = Q.sel === i ? null : i; sfx()?.tick(); askShow(); return; } if (a && a.list) return; Q.info = i; S().lsheet = 'info'; sfx()?.btn(); A.render(); }
  window.LandUI = {
    init(api) { A = api; esc = A.esc; M.init(api); A.app.addEventListener('click', e => { const t = e.target.closest('[data-ld],[data-t]'); if (!t || t.disabled) return; if (t.dataset.t != null) { if (Q && t.classList.contains('ld-t')) tapTile(+t.dataset.t); return; } const [k, a, b] = t.dataset.ld.split(':'); act(k, a, b); }); },
    MODES, daily, hostStart, follow, drop, merge, render, optionCard, sheets, presence, clean, staked: (m = opt().m) => !MODES[m].co,
    learn: () => { if (O() && O().kind === 'land') M.learn(O().peers); }, meta: M.presence, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv, map: q.map }; },
    closeSheet() { if (!S().lsheet) return false; S().lsheet = ''; return true; }, _q: () => Q
  };
  window.MG.games = Object.assign({ land: { name: '세계 땅부자', max: 4, min: 1, icon: ART.ICON, desc: '주사위로 세계를 돌며 땅을 사고 명소를 세워요' } }, window.MG.games);
})();
