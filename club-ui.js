// 오셀로 마스터 · 오목 마스터 · 빙고 파티 · 세븐 포커 마스터 · 홀덤 마스터: 판 시작과 끝, 온라인 맞추기, 화면.
// 오셀로와 오목의 진행은 이 파일의 Duel, 빙고는 club-bingo.js, 포커와 홀덤은 club-poker.js 가 맡는다. 규칙은 duel.js 와 bingo-core.js, 기록은 club-meta.js
// 온라인: 모두가 지금까지의 수 목록 전체를 접속 정보(presence)의 cq 에 싣는다. 누가 나가도 판이 남고, 빈자리는 방장의 컴퓨터가 이어서 둔다.
(function () {
  const R = window.DUEL, M = window.ClubMeta, PZ = window.DUEL_PUZZLES, { UNDO, OUT } = R;
  let A, Q = null, esc, root;
  // pl: 2 둘이서, 4 여럿, team 편먹기, co 힘 합치기, one 혼자, all 모두 각자
  const MODES = {
    oth2: {
      std: { n: '기본 대국', i: '⚫', d: '상대 돌을 끼워 뒤집어요', pl: 2, bo: 1, how: ['내 돌과 내 돌 사이에 상대 돌이 끼이면 모두 내 색으로 뒤집혀요.', '뒤집을 돌이 있는 자리에만 둘 수 있어요. 둘 곳이 없으면 상대가 한 번 더 둬요.', '판이 다 차면 돌이 많은 쪽이 이겨요. 귀퉁이는 절대 안 뒤집히니 꼭 노려 보세요!'] },
      mini: { n: '작은 판', i: '🤏', d: '6×6 판에서 빠르게 한 판', pl: 2, bo: 1, v: 1, how: ['규칙은 기본 대국과 같고 판만 6×6으로 작아요.', '한 판이 금방 끝나서 한 수 한 수가 중요해요.'] },
      wide: { n: '넓은 판', i: '🏟️', d: '10×10 판에서 크게 한 판', pl: 2, bo: 1, v: 1, how: ['규칙은 기본 대국과 같고 판이 10×10으로 넓어요.'] },
      fast: { n: '번개 대국', i: '⚡', d: '한 사람에 2분! 시간도 실력', pl: 2, bo: 1, rule: 'std', time: 120, how: ['한 사람이 쓸 수 있는 시간이 모두 2분이에요.', '내 차례에만 내 시간이 줄어요. 시간을 다 쓰면 져요.'] },
      star: { n: '별 따기', i: '⭐', d: '별 칸은 돌 하나가 3점', pl: 2, bo: 1, v: 1, how: ['별이 그려진 칸은 돌 하나가 3점이에요.', '판이 끝났을 때 돌 수가 아니라 점수가 많은 쪽이 이겨요.'] },
      hole: { n: '구멍 난 판', i: '🕳️', d: '판마다 구멍 자리가 달라요', pl: 2, bo: 1, v: 1, how: ['검은 구멍에는 돌을 둘 수 없고, 구멍 너머로는 뒤집을 수 없어요.', '구멍 자리는 판마다 바뀌어요.'] },
      anti: { n: '거꾸로 오셀로', i: '🙃', d: '돌이 적은 쪽이 이겨요', pl: 2, bo: 1, v: 1, how: ['뒤집는 규칙은 같지만, 끝났을 때 돌이 적은 쪽이 이겨요.', '귀퉁이를 차지하면 오히려 손해예요!'] },
      four: { n: '넷이서 오셀로', i: '🎨', d: '네 가지 색이 한 판에서', pl: 4, fill: 4, v: 1, how: ['네 사람이 자기 색 돌로 겨뤄요. 빈자리는 컴퓨터가 채워요.', '내 돌 사이에 끼인 돌은 누구 색이든 모두 내 색이 돼요.', '돌을 모두 잃으면 다른 돌 옆 빈칸에 놓고 다시 살아나요.', '끝났을 때 돌이 가장 많은 사람이 이겨요.'] },
      team: { n: '편먹기 2:2', i: '🤝', d: '둘씩 편먹고 번갈아 두기', pl: 'team', v: 1, how: ['둘씩 한편이 되어 같은 색 돌을 번갈아 둬요.', '말없이 서로의 생각을 맞혀 보세요. 빈자리는 컴퓨터가 채워요.'] },
      co: { n: '힘 합치기', i: '💪', d: '친구들과 한편이 되어 컴퓨터와', pl: 'co', v: 1, how: ['방에 있는 사람이 모두 한편이 되어 컴퓨터와 둬요.', '한 수씩 돌아가며 둬요.'] },
      surv: { n: '연승 도전', i: '🔥', d: '이길수록 센 상대가 나와요', pl: 'one', how: ['이길 때마다 한 단계 센 상대가 나와요.', '질 때까지 이어서 두고, 연승한 만큼 상금을 받아요.'] },
      puz: { n: '묘수풀이', i: '🧩', d: '이기는 단 한 수를 찾아요', pl: 'puz', how: ['거의 끝나 가는 판이에요. 이기는 첫 수는 딱 하나!', '끝까지 이기는 길로 두면 풀려요.', '친구가 있으면 같은 문제 다섯 개를 누가 먼저 푸는지 겨뤄요.'] }
    },
    omok2: {
      std: { n: '기본 대국', i: '⚫', d: '다섯 알을 먼저 이으면 승리', pl: 2, bo: 1, how: ['가로, 세로, 대각선 어디로든 다섯 알을 먼저 이으면 이겨요.', '판을 누르면 돌이 미리 보여요. 손가락을 움직여 자리를 고치고 [여기에 두기]를 누르세요.'] },
      renju: { n: '렌주 규칙', i: '📜', d: '흑은 삼삼, 사사, 육목 금지', pl: 2, bo: 1, v: 1, how: ['먼저 두는 흑이 유리해서, 흑은 삼삼과 사사, 육목 자리에 둘 수 없어요.', '둘 수 없는 자리는 ✕로 알려 드려요. 백은 마음대로 둬요.'] },
      fast: { n: '번개 대국', i: '⚡', d: '한 사람에 2분! 시간도 실력', pl: 2, bo: 1, rule: 'std', time: 120, how: ['한 사람이 쓸 수 있는 시간이 모두 2분이에요.', '내 차례에만 내 시간이 줄어요. 시간을 다 쓰면 져요.'] },
      small: { n: '작은 판', i: '🤏', d: '9×9 판에서 빠르게 한 판', pl: 2, bo: 1, v: 1, how: ['규칙은 기본 대국과 같고 판만 9×9로 작아요. 누르면 바로 놓여요.'] },
      hole: { n: '바위 오목', i: '🪨', d: '바위가 길을 막아요', pl: 2, bo: 1, v: 1, how: ['바위가 있는 자리에는 둘 수 없고, 바위를 건너 이을 수도 없어요.', '바위 자리는 판마다 바뀌어요.'] },
      pente: { n: '따내기 오목', i: '🧲', d: '두 알을 끼우면 따내요', pl: 2, bo: 1, v: 1, how: ['상대 돌 두 알을 내 돌로 양쪽에서 끼우면 따낼 수 있어요.', '다섯 알을 잇거나, 다섯 번(열 알) 따내면 이겨요.', '내가 스스로 두 돌 사이에 들어가는 것은 괜찮아요.'] },
      six: { n: '육목', i: '6️⃣', d: '두 알씩 두고 여섯 알 잇기', pl: 2, bo: 1, v: 1, how: ['여섯 알을 먼저 이으면 이겨요.', '첫 수만 한 알, 그다음부터는 한 번에 두 알씩 둬요.'] },
      drop: { n: '떨어뜨리기 사목', i: '🪂', d: '위에서 떨어뜨려 넷 잇기', pl: 2, bo: 1, v: 1, how: ['줄을 누르면 돌이 맨 아래까지 떨어져요.', '네 알을 먼저 이으면 이겨요.'] },
      many: { n: '여럿이 오목', i: '🎨', d: '셋이나 넷이서 점수 내기', pl: 4, fill: 3, v: 1, how: ['셋이나 넷이서 자기 색 돌을 둬요.', '셋을 이으면 1점, 넷은 3점, 다섯은 6점, 여섯부터는 10점이에요.', '판이 다 차면 점수가 가장 높은 사람이 이겨요.'] },
      team: { n: '편먹기 2:2', i: '🤝', d: '둘씩 편먹고 번갈아 두기', pl: 'team', v: 1, how: ['둘씩 한편이 되어 같은 색 돌을 번갈아 둬요.', '말없이 서로의 생각을 맞혀 보세요. 빈자리는 컴퓨터가 채워요.'] },
      co: { n: '힘 합치기', i: '💪', d: '친구들과 한편이 되어 컴퓨터와', pl: 'co', v: 1, how: ['방에 있는 사람이 모두 한편이 되어 컴퓨터와 둬요.', '한 수씩 돌아가며 둬요.'] },
      surv: { n: '연승 도전', i: '🔥', d: '이길수록 센 상대가 나와요', pl: 'one', how: ['이길 때마다 한 단계 센 상대가 나와요.', '질 때까지 이어서 두고, 연승한 만큼 상금을 받아요.'] },
      puz: { n: '묘수풀이', i: '🧩', d: '넷을 이어 만들며 이겨요', pl: 'puz', how: ['둘 때마다 넷을 만들어서 상대가 막을 수밖에 없게 하세요.', '막을 곳이 두 군데가 되거나 다섯을 이으면 성공이에요.', '친구가 있으면 같은 문제 다섯 개를 누가 먼저 푸는지 겨뤄요.'] }
    },
    get bingo2() { return window.ClubBingo.MODES; }, get poker2() { return window.ClubPoker.MODES.poker2; }, get holdem2() { return window.ClubPoker.MODES.holdem2; }
  };
  const TB = window.ClubTable, isTb = k => TB.has(k); Object.assign(MODES, TB.MODES); // 숫자 타일, 주사위, 원카드, 과일 종, 비밀 숫자는 club-table.js
  const O = () => A.O(), S = () => A.S(), sfx = () => A.sfx(), now = () => Date.now(), int = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const isPk = k => k === 'poker2' || k === 'holdem2', isDuel = k => k === 'oth2' || k === 'omok2', own = k => isPk(k) || isTb(k), isClub = k => isDuel(k) || k === 'bingo2' || own(k), verOf = k => isTb(k) ? TB.VER(k) : isPk(k) ? window.POKER.VER : k === 'bingo2' ? window.BINGO.VER : R.VER, kind = () => O().kind, modes = () => MODES[kind()], isCpu = s => s >= 90, mySlot = () => O().slot;
  const lvMax = k => k === 'bingo2' ? 4 : 10, defMode = k => k === 'bingo2' ? 'live' : 'std';
  function opt() { const k = kind(), o = (A.store.get('clubOpt', {}) || {})[k] || {}; return { m: MODES[k][o.m] ? o.m : defMode(k), lv: int(o.lv || (k === 'bingo2' ? 2 : 3), 1, lvMax(k)), bo: o.bo ? 1 : 0, ln: o.ln === 5 || o.ln === 1 ? o.ln : 3, cards: o.cards === 2 || o.cards === 4 ? o.cards : 1, n: isTb(k) ? int(o.n || 3, 2, 4) : int(o.n || 5, 2, 6), hd: o.hd === 5 || o.hd === 20 ? o.hd : 10 }; }
  function setOpt(x) { const all = A.store.get('clubOpt', {}) || {}; all[kind()] = Object.assign(opt(), x); A.store.set('clubOpt', all); if (O().host) A.pushPresence(); }
  const humans = () => A.players().map(p => p.presence.s).filter(s => s >= 0 && s < 4), multi = () => humans().length > 1;
  // 컴퓨터 상대의 실력. 단계 지도와 연승 도전이 아니면 자리마다 고수와 달인 가운데 하나 (cpu-skill.js)
  const fixedLv = (m, stage) => stage >= 0 || m === 'surv', lvOf = s => Q.rnd ? CPU.ten(Q.gid, s) : Q.lv, skOf = s => Q.rnd ? CPU.four(Q.gid, s) : Q.lv, topLv = (gid, pl, m, stage, lv) => fixedLv(m, stage) || !pl.some(isCpu) ? lv : CPU.best(gid, pl, CPU.ten);
  const RND = [[7, 6, 4, 5, 2], [9, 8, 3, 1, 0]]; // 고수와 달인으로 나오는 동물들 (자리마다 하나)
  const foe = s => M.FOES[Q.rnd ? RND[CPU.top(Q.gid, s)][(s - 90) % 5] : Q.g === 'bingo2' ? [1, 4, 5, 7][(s - 90 + Q.lv) % 4] : s === 90 ? Q.lv - 1 : (Q.lv + (s - 90) * 3) % 10], nameOf = s => isCpu(s) && !own(Q.g) ? foe(s)[1] : A.nameOf(s), faceIcon = s => foe(s)[0];
  const face = s => isCpu(s) && !own(Q.g) ? `<span class="qz-face cb-em">${faceIcon(s)}</span>` : `<span class="qz-face">${A.faceOf(s)}</span>`;
  const draw = () => { if (Q && S().screen === 'club') A.render(); };
  const versus = () => Q.pl.length > 1 && !Q.co && !Q.pl.some(isCpu); // 사람끼리만 겨루는 판

  // ---------- 판 시작 ----------
  function hostStart(sp) {
    const o = O(), q = opt(); if (!o || !o.host || o.slot < 0) return; let s = sp;
    if (!s && Q && Q.over && Q.g === o.kind) s = Q.o.stage >= 0 ? { stage: Q.good ? Q.o.stage + 1 : Q.o.stage } : Q.m === 'surv' && Q.good ? { m: 'surv', sv: Q.o.sv + 1 } : Q.o.daily ? null : Q.party ? { m: 'party' } : { m: Q.m, lv: Q.lv };
    launch(Object.assign({ m: q.m, lv: q.lv, bo: q.bo, ln: q.ln, cards: q.cards, n: q.n, hd: q.hd, stage: -1, daily: 0, sv: 0 }, s));
  }
  const newId = () => Math.random().toString(36).slice(2, 10);
  function launch(o) {
    const g = kind(), bingo = g === 'bingo2'; let { m, lv } = o, pl, sd = null, seed = Math.floor(Math.random() * 1e9); const st = !(o.stage >= 0) && !o.daily && staked(m); let hs = POT.seats(st, o.ser || o.party); if (!hs) return;
    if (o.stage >= 0) { const s = M.stage(o.stage); m = s.m; lv = s.lv; seed = s.seed; o.boss = s.boss; }
    if (o.daily) { const d = M.today(); seed = d * 7331; m = bingo ? ['word', 'live', 'calc', 'pat', 'live', 'mem', 'word'][d % 7] : 'puz'; lv = bingo ? 2 : 3 + d % 6; }
    if (bingo) { launchBingo(o, m, lv, hs, seed, st); return; }
    if (isPk(g)) {
      if (o.daily) { m = g === 'poker2' ? 'grid' : 'race'; lv = 3; } if (m === 'surv') { lv = Math.min(10, 1 + o.sv); hs = [mySlot()]; } const x = window.ClubPoker.launch(g, o, m, lv, hs, seed);
      const gid = newId(); if (MODES[g][m].t !== 'solo') lv = topLv(gid, x.pl, m, o.stage, lv);
      start({ gid, kind: g, pl: x.pl, seed, opt: Object.assign({ m, lv, sd: x.pl.map(() => 0), stage: o.stage, daily: o.daily ? 1 : 0, sv: o.sv || 0, pot: POT.spec(st, x.pl), stake: A.stakeOf(g), ver: verOf(g) }, x.opt) }); return;
    }
    if (isTb(g)) {
      if (o.daily) { m = TB.META[g].dm; lv = 4; } if (m === 'surv') { lv = Math.min(10, 1 + o.sv); hs = [mySlot()]; } const x = TB.launch(g, o, m, lv, hs);
      const gid = newId(); if (!MODES[g][m].solo) lv = topLv(gid, x.pl, m, o.stage, lv);
      start({ gid, kind: g, pl: x.pl, seed, opt: Object.assign({ m, lv, sd: x.sd, stage: o.stage, daily: o.daily ? 1 : 0, sv: o.sv || 0, pot: POT.spec(st, x.pl), stake: A.stakeOf(g), ver: verOf(g) }, x.opt) }); return;
    }
    const D = MODES[g][m], how = o.stage >= 0 && D.pl === 2 ? 'co' : D.pl;
    if (m === 'surv') lv = Math.min(10, 1 + o.sv);
    if (how === 2) {
      if (hs.length > 2) { // 셋 이상이면 이긴 사람이 남고, 오래 기다린 사람이 들어온다
        const w = O().cbWait = O().cbWait || {}, stay = o.ser ? Q.pl.slice() : Q && Q.over && Q.g === g && Q.winner >= 0 && hs.includes(Q.winner) ? [Q.winner] : []; hs.filter(s => !stay.includes(s)).sort((a, b) => (w[a] || 0) - (w[b] || 0) || a - b).forEach(s => { if (stay.length < 2) stay.push(s); }); hs = stay; hs.forEach(s => { w[s] = now(); });
      }
      pl = hs.length < 2 ? [hs[0], 90] : hs.slice(0, 2); const turn = O().cbTurn = (O().cbTurn || 0) + 1, f = M.d.first;
      if (pl[1] === 90 ? f === 2 || !f && turn % 2 === 0 : turn % 2 === 0) pl.reverse(); if (o.ser) pl = Q.pl.slice().reverse(); sd = [0, 1];
    } else if (how === 4) { pl = hs.slice(); for (let i = 0; pl.length < D.fill; i++) pl.push(90 + i); R.shuffle(pl, Math.random); sd = pl.map((_, i) => i); }
    else if (how === 'team') { pl = hs.slice(); for (let i = 0; pl.length < 4; i++) pl.push(90 + i); sd = [0, 1, 0, 1]; }
    else if (how === 'puz') { pl = hs; sd = pl.map(() => 0); }
    else { pl = how === 'one' ? [mySlot()] : hs; const turn = O().cbTurn = (O().cbTurn || 0) + 1, me = M.d.first === 2 || !M.d.first && turn % 2 === 0 ? 1 : 0; sd = pl.map(() => me).concat(1 - me); pl = pl.concat(90); }
    const ser = !o.stage || o.stage < 0 ? D.bo && o.bo && !hs.some(isCpu) && pl.length === 2 && how === 2 ? o.ser || { r: 0, w: [0, 0] } : null : null;
    if (ser && o.ser && Q) ser.w = pl.map(s => Q.serW[s] || 0);
    const gid = newId(); lv = topLv(gid, pl, m, o.stage, lv);
    start({ gid, kind: g, pl, seed, opt: { m, lv, sd, stage: o.stage, daily: o.daily ? 1 : 0, sv: o.sv || 0, ser, pot: POT.spec(st, pl), stake: A.stakeOf(g), ver: R.VER } });
  }
  function launchBingo(o, m, lv, hs, seed, st) {
    let party = o.party || null; const B = window.ClubBingo; if (m === 'party') { if (!party) party = { r: 0, tot: {} }; m = B.ROUNDS[party.r]; }
    const D = MODES.bingo2[m], pl = hs.slice(), coop = D.co || o.stage >= 0 || o.daily; if (!coop || m === 'land' || m === 'call') for (let i = 0; pl.length < (hs.length > 1 ? 2 : 3) && i < 2; i++) pl.push(90 + i);
    start({ gid: Math.random().toString(36).slice(2, 10), kind: 'bingo2', pl, seed, opt: { m, lv, sd: pl.map((_, i) => i), stage: o.stage, daily: o.daily ? 1 : 0, ln: o.ln, cards: D.cards && !coop ? o.cards : 1, calm: M.d.calm && coop ? 1 : 0, party, pot: POT.spec(st, pl), stake: A.stakeOf('bingo2'), ver: window.BINGO.VER } });
  }
  function clean(raw) { // 받은 판 정보를 믿지 않고 하나씩 확인한다
    const o = raw && raw.opt; if (!o || !isClub(raw.kind) || !Object.hasOwn(MODES[raw.kind], o.m) || o.m === 'party' || !Array.isArray(raw.pl) || !Array.isArray(o.sd)) return null;
    const pl = raw.pl.slice(0, 6).map(x => int(x, 0, 94)), s = { gid: String(raw.gid).slice(0, 16), kind: raw.kind, pl, seed: +raw.seed | 0, opt: { m: o.m, lv: int(o.lv, 1, lvMax(raw.kind)), sd: pl.map((_, i) => int(o.sd[i], 0, 3)), stage: Number.isInteger(o.stage) && o.stage >= 0 ? Math.min(o.stage, 9999) : -1, daily: o.daily ? 1 : 0, sv: int(o.sv, 0, 999), ser: null, ln: [1, 3, 5].includes(o.ln) ? o.ln : 3, cards: [1, 2, 4].includes(o.cards) ? o.cards : 1, calm: o.calm ? 1 : 0, party: null, pot: POT.clean(o.pot, pl), stake: int(o.stake, 0, 100000), ver: int(o.ver) } };
    if (new Set(pl).size !== pl.length || !pl.length) return null;
    if (isPk(raw.kind)) { Object.assign(s.opt, window.ClubPoker.clean(o, pl)); if (MODES[raw.kind][o.m].t !== 'solo' && (pl.length < 2 || s.opt.kc.length !== pl.length || s.opt.kc.some(x => x < 1))) return null; }
    if (isTb(raw.kind) && !MODES[raw.kind][o.m].solo && MODES[raw.kind][o.m].pl !== 'co' && pl.length < 2) return null;
    if (o.ser && typeof o.ser === 'object') s.opt.ser = { r: int(o.ser.r, 0, 9), w: [0, 1].map(i => int(o.ser.w && o.ser.w[i], 0, 2)) };
    if (o.party && typeof o.party === 'object') { const tot = {}; pl.forEach(x => { tot[x] = int(o.party.tot && o.party.tot[x]); }); s.opt.party = { r: int(o.party.r, 0, 4), tot }; }
    return s;
  }
  function follow(raw) {
    const s = clean(raw); if (!s || Q && Q.gid === s.gid) return false; const v = verOf(s.kind);
    if (s.kind === 'bingo2' && !s.pl.includes(mySlot()) && !s.pl.length) return false; if (s.opt.ver !== v) A.toast('방장과 앱 버전이 달라요. 새로고침해 주세요', 'warn'); start(s); return true;
  }
  function start(raw) {
    const spec = clean(raw); if (!spec) return; drop(); A.clearGames(); const o = spec.opt, m = o.m, D = MODES[spec.kind][m];
    Q = O().club = { spec, gid: spec.gid, g: spec.kind, m, o, D, lv: o.lv, pl: spec.pl, sd: o.sd, seed: spec.seed, party: !!o.party, t0: now(), over: false, shown: false, winner: -1, dead: {}, bonus: [], help: 0, tk: 0 };
    Q.rnd = !fixedLv(m, o.stage) && Q.pl.some(isCpu);
    Q.co = o.stage >= 0 || !!o.daily || D.pl === 'co' || D.pl === 'one' || !!D.co; Q.seat = Q.pl.indexOf(mySlot()); Q.run = isTb(spec.kind) ? TB : isPk(spec.kind) ? window.ClubPoker : spec.kind === 'bingo2' ? window.ClubBingo : Duel;
    O().kind = spec.kind; S().screen = 'club'; S().csheet = ''; window.Manual.reset(); Q.run.begin(Q); const sk = 'm-' + m; if (!M.g.seen[sk]) { M.g.seen[sk] = 1; M.save(); if (!multi() && Q.seat >= 0) S().csheet = 'how'; }
    if (Q.seat >= 0) { M.count('games'); if (D.v) M.count('var'); } clearInterval(Q.iv); Q.iv = setInterval(tick, 120); merge(); A.pushPresence(); A.render(); if (Q && Q.rnd) CPU.tell(A.toast, Q.gid, Q.pl, nameOf);
  }
  function drop() { if (Q) { clearInterval(Q.iv); if (Q.run.drop) Q.run.drop(); } Q = null; if (O()) O().club = null; }
  function tick() { if (!Q || !O() || O().club !== Q) return; const t = now(); if (Q.over) { if (Q.nextAt && O().host && t > Q.nextAt) { Q.nextAt = 0; Q.next(); return; } if (Q.mid && Q.alone && t > Q.nextAt + 1500) { Q.mid = false; Q.nextAt = 0; A.toast('방장이 나가서 여기서 끝낼게요'); draw(); } live(); return; } if (!multi() && Q.run.pause && (S().csheet || S().exitModal)) { Q.run.pause(t - (Q.tk || t)); Q.tk = t; return; } Q.tk = t; Q.run.tick(t); live(); }
  function live() { if (!root || !root.isConnected || !Q) return; const e = document.getElementById('cbSec'); if (e && Q.nextAt) e.textContent = Math.max(0, Math.ceil((Q.nextAt - now()) / 1000)); if (!Q.over) Q.run.live(root); }
  const mates = () => O().peers.filter(p => !p.sameTab && p.presence.gid === Q.gid && p.presence.cq && typeof p.presence.cq === 'object');
  function merge() { if (!Q || Q.over) return; Q.run.merge(mates()); }
  const pop = (text, bad) => { const e = root && root.querySelector('.qz-pop'); if (!e) return; e.textContent = text; e.className = 'qz-pop' + (bad ? ' bad' : ''); e.animate([{ opacity: 0, transform: 'translate(-50%,12px) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.08)', offset: .18 }, { opacity: 1, transform: 'translate(-50%,-4px) scale(1)', offset: .72 }, { opacity: 0, transform: 'translate(-50%,-22px) scale(1)' }], { duration: 1150, easing: 'ease-out' }); };

  // ---------- 끝내기: 상금, 급수, 별, 기록 ----------
  // good: 우리(나)가 이겼는가, wins: 이긴 자리번호들(비기면 빈 목록)
  function finish({ wins, stars = 0, pts = 0, delay = 900 }) {
    if (!Q || Q.over) return; const me = mySlot(), meIn = Q.seat >= 0, o = Q.o, q = Q, draw0 = !wins.length;
    Q.alone = !O().host && !O().peers.some(p => p.presence.h && p.presence.gid === Q.gid); // 방장이 먼저 떠난 판은 결과를 다 볼 때까지 대기실로 따라가지 않는다
    Q.over = true; Q.overAt = now(); Q.ms = now() - Q.t0; Q.wins = wins; Q.winner = wins.length === 1 ? wins[0] : -1; Q.good = meIn && wins.includes(me); Q.stars = Q.good ? stars : 0; Q.delta = 0; Q.pts = pts; let mid = false;
    if (o.ser) { Q.serW = {}; Q.pl.forEach((s, i) => { Q.serW[s] = o.ser.w[i] + (wins.includes(s) ? 1 : 0); }); mid = Math.max(...Object.values(Q.serW)) < 2 && o.ser.r < 6; if (!mid) { const [a, b] = Q.pl; Q.winner = Q.serW[a] === Q.serW[b] ? -1 : Q.serW[a] > Q.serW[b] ? a : b; Q.wins = Q.winner < 0 ? [] : [Q.winner]; Q.good = Q.winner === me; } }
    if (Q.party) { const p = o.party, rs = Q.run.rows(); Q.tot = {}; rs.forEach(r => { r.pt = r.v > 0 ? [5, 3, 2, 1][rs.findIndex(x => x.v === r.v)] || 1 : 0; Q.tot[r.slot] = int(p.tot[r.slot]) + r.pt; }); mid = p.r < 4; if (!mid) { const top = Math.max(...Object.values(Q.tot)), w = Q.pl.filter(s => Q.tot[s] === top); Q.wins = w; Q.winner = w.length === 1 ? w[0] : -1; Q.good = w.includes(me); } }
    Q.mid = mid; Q.rows = Q.run.rows();
    if (meIn && !mid) {
      const cpu = Q.pl.some(isCpu), n = Q.pl.length, unit = Q.g === 'bingo2' ? 10000 : 5000, puz = Q.m === 'puz', pm = Q.run.money ? Q.run.money() : null; let paid = 0; // paid: 판마다 이미 주고받은 돈
      M.count(draw0 && !Q.co ? 'draws' : Q.good ? 'wins' : 'loses');
      if (pm) { Q.delta = pm.show; paid = pm.show - pm.pay; if (Q.good && Q.pl.filter(s => !isCpu(s)).length > 1) M.count('human'); }
      else if (o.pot) { Q.delta = POT.gain(o.pot, Q.pl, Q.wins, o.stake, me); if (Q.good) M.count('human'); }
      else if (versus()) { const w = Q.wins.length; if (w && w < n) Q.delta = Q.good ? Math.round(o.stake * (n - w) / w) : -o.stake; if (Q.good) M.count('human'); }
      else if (Q.good) Q.delta = puz ? Q.pn * 2000 * Math.ceil(Q.lv / 2) : unit * Q.lv; if (!puz && Q.good) M.count(Q.m + 'win');
      if (o.stage >= 0 && Q.good) {
        const s = M.g.stars, old = s[o.stage] || 0; Q.fresh = !old; M.count('stage'); M.g.streak++;
        if (Q.stars > old) { s[o.stage] = Q.stars; const b = (Q.stars - old) * 10000; Q.delta += b; Q.bonus.push(`새 별 ${Q.stars - old}개 +${M.won(b)}`); }
        if (M.g.streak % 3 === 0) { const k = Math.random() < .5 ? 'hint' : 'undo'; M.d.tk[k]++; Q.bonus.push(`🎁 세 단계 연속 성공! ${M.HELP[k][0]}표 1장`); }
      } else if (o.stage >= 0) M.g.streak = 0;
      if (o.daily && Q.good) { M.count('daily'); const v = M.attend(); if (v) { Q.delta += v; Q.bonus.push(`🏆 오늘의 트로피! ${M.g.att.run}일째 +${M.won(v)}`); } }
      if (Q.m === 'surv') { const k = o.sv + (Q.good ? 1 : 0); if (Q.good) Q.bonus.push(`🔥 ${k}연승! ${own(Q.g) ? `다음은 ${Math.min(10, k + 1)}단계 실력이에요` : `다음 상대는 ${M.FOES[Math.min(9, k)].join(' ')}`}`); if (M.best('surv', k) && k > 1) Q.bonus.push('새 최고 연승 기록이에요!'); }
      Q.run.record(Q); M.score((Q.good ? 100 : 20) * Math.ceil(Q.lv / 2) + pts); if (o.pot) POT.pay(o.pot, Q.delta - paid, Q.bonus); else if (Q.delta - paid) M.pay(Q.delta - paid); M.save();
    }
    if (mid) { Q.nextAt = now() + 7000; Q.next = () => o.ser ? launch({ m: Q.m, lv: Q.lv, bo: 1, stage: -1, ser: { r: o.ser.r + 1, w: [0, 0] } }) : launch({ m: 'party', lv: Q.lv, stage: -1, ln: 3, cards: 1, party: { r: o.party.r + 1, tot: Q.tot } }); }
    A.pushPresence(); draw(); setTimeout(() => { if (Q === q) { Q.shown = true; draw(); } }, delay);
  }

  // ==================== 오셀로 · 오목 ====================
  const Duel = {
    begin() { Q.log = []; Q.pend = -1; Q.ask = 0; Q.no = 0; Q.turnAt = now(); Q.fours = 0; if (Q.m === 'puz') { puzStart(); return; } Q.cfg = R.config(Q.g === 'oth2' ? 'oth' : 'omok', Q.D.rule || Q.m, Q.seed, Q.D.pl === 4 ? Q.pl.length : 2); if (Q.m === 'team' || Q.m === 'co' || Q.m === 'surv') Q.cfg = R.config(Q.cfg.g, 'std', Q.seed, 2); Q.st = R.replay(Q.cfg, []); },
    drop() {},
    presence() { if (Q.m === 'puz') return { c: Q.pi, d: Q.done || 0, w: Q.miss }; const p = { l: R.pack(Q.log) }; if (Q.ask) p.a = Q.ask; if (Q.no) p.n = Q.no; if (Q.rs) p.r = 1; return p; },
    pause(d) { Q.turnAt += d; Q.t0 += d; },
    merge(ps) {
      if (Q.m === 'puz') { Q.peers = {}; ps.forEach(p => { Q.peers[p.presence.s] = { c: int(p.presence.cq.c, 0, 5), d: int(p.presence.cq.d) }; }); puzCheck(); draw(); return; }
      ps.forEach(p => {
        const z = p.presence.cq, l = R.unpack(z.l), me = Q.log, same = (a, b, n) => { for (let i = 0; i < n; i++) if (a[i][0] !== b[i][0]) return false; return true; }; if (!Q.pl.includes(p.presence.s) && !p.presence.h) return;
        const fits = same(l, me, Math.min(l.length, me.length)); if (l.length > me.length && fits || !fits && p.presence.h && !O().host) setLog(l);
      });
      if (Q.over) return; ps.forEach(p => { const z = p.presence.cq, i = Q.pl.indexOf(p.presence.s); if (i < 0) return; if (z.r && !Q.dead[p.presence.s]) quit(p.presence.s); if (z.n && z.n === Q.ask) { Q.ask = 0; A.toast('상대가 이번에는 안 된대요', 'warn'); A.pushPresence(); } Q.askBy = z.a && z.a === Q.log.length && myTurn() && Q.no !== z.a ? p.presence.s : Q.askBy === p.presence.s ? -1 : Q.askBy == null ? -1 : Q.askBy; });
      draw();
    },
    tick(t) {
      if (Q.m === 'puz') return; const st = Q.st, s = turnSlot(); if (st.over) return;
      if (Q.D.time && clock(st.turn) <= 0 && (s === mySlot() || lead() && (isCpu(s) || gone(s)))) { post(OUT); return; }
      if (lead() && (isCpu(s) || gone(s)) && Q.thinkAt !== Q.log.length && !Q.replaying) {
        const q = Q, at = Q.thinkAt = Q.log.length, t1 = now(), wait = Q.D.time ? 350 : Math.min(900, 480 + st.n * 12);
        R.think({ cfg: Q.cfg, log: Q.log, lv: isCpu(s) ? lvOf(s) : 5, ms: Q.D.time ? 350 : 650, what: 'move' }).then(r => setTimeout(() => { if (Q !== q || Q.over || Q.log.length !== at || turnSlot() !== s) return; post(r.m >= 0 ? r.m : OUT); }, Math.max(0, wait - (now() - t1))));
      }
    },
    live($) { if (Q.D.time && Q.run !== TB) Q.st.b && $.querySelectorAll('[data-clk]').forEach(e => { const c = clock(+e.dataset.clk), x = A.fmt(Math.max(0, c)); if (e.textContent !== x) e.textContent = x; e.classList.toggle('hot', c < 15000); }); const e = $.querySelector('#cbTime'), x = A.fmt(Math.max(0, now() - Q.t0)); if (e && e.textContent !== x) e.textContent = x; },
    rows() {
      if (Q.m === 'puz') return Q.pl.map(s => { const me = s === mySlot(), z = me ? { c: Q.pi, d: Q.done || 0 } : (Q.peers || {})[s] || { c: 0, d: 0 }; return { slot: s, me, v: z.d ? 1e9 - z.d : z.c, txt: z.d ? A.fmt(z.d) : `${z.c} / ${Q.pz.length}` }; }).sort((a, b) => b.v - a.v);
      const st = Q.st, c = Q.cfg, won = st.over || Q.over; return Q.pl.map((s, i) => { const d = Q.sd[i], n = st.count ? st.count[d] : 0; return { slot: s, side: d, me: s === mySlot(), v: won ? (Q.wins || st.win.map(x => Q.pl[Q.sd.indexOf(x)])).includes(s) ? 1e6 + n : c.rule === 'anti' ? -n : n : n, txt: c.g === 'oth' ? n + (c.stars.length ? '점' : '개') : c.rule === 'many' ? n + '점' : c.rule === 'pente' ? `따냄 ${st.caps[d]}/5` : `${st.made[d]}수` }; });
    },
    record() {
      if (Q.m === 'puz') return; const st = Q.st, oth = Q.g === 'oth2', two = Q.pl.length === 2, my = Q.sd[Q.seat], other = Q.pl.find(s => s !== mySlot());
      if (Q.good && isCpu(other)) M.count('foe' + Q.lv); if (Q.good && !Q.help) M.count('clean'); if (Q.good && Q.m === 'pente') M.count('pentewin');
      if (oth) { const n = Q.cfg.w, c = [0, n - 1, n * n - n, n * n - 1].filter(i => st.b[i] === my).length; if (c) M.count('corner', c); if (Q.good && Q.cfg.sides === 2) M.best('diff', Math.abs(st.count[0] - st.count[1])); }
      else if (Q.good && st.why !== 'time' && Q.cfg.goal === 5 && !Q.dead[other]) { M.best('short', st.n, true); if (st.n <= 30) M.count('short'); if (st.n <= 20) M.count('blitz'); }
      if (two && Q.cfg.sides === 2) { const p = A.players().find(x => x.presence.s === other), r = isCpu(other) ? M.foeRate(Q.lv) : int(p && p.presence.cm && p.presence.cm.r, 600, 2600) || 600, z = M.rated(r, Q.good ? 1 : Q.wins.length ? 0 : .5); if (z.up) Q.bonus.push(`🎓 ${z.up}으로 올랐어요!`); Q.rd = z.d; }
    },
    status() {
      const st = Q.st, s = turnSlot(); if (Q.m === 'puz') return Q.over ? '' : Q.done ? '다 풀었어요!' : Q.seat < 0 ? '구경하는 중' : `${Q.pi + 1} / ${Q.pz.length} · ${Q.cfg.start.turn ? '백' : '흑'}으로 ${Q.g === 'oth2' ? '이기는 자리를 찾으세요' : `${Q.pz[Q.pi].k}수 만에 이기세요`}`;
      if (Q.rev) return `복기 ${Q.rev.k} / ${st.log.length}수`; if (Q.over) return ''; const pass = st.passed >= 0 ? `${sideName(st.passed)} 쉬어 감 · ` : '';
      return pass + (s === mySlot() ? `내 차례예요${st.left === 2 && Q.cfg.rule === 'six' ? ' (두 알)' : ''}` : `${nameOf(s)} 생각 중…`);
    },
    board: stage => { const v = Q.view && Q.view.stage === stage ? Q.view : Q.view = View(stage); v.sync(); },
    foot, act, tapCell, share, tip, headline() {
      if (Q.m === 'puz') return Q.pl.length > 1 && !Q.co ? '' : Q.good ? `${Q.pn}문제를 풀었어요!` : '아쉬워요'; const st = Q.st; if (Q.dead[Q.pl.find(s => s !== mySlot())]) return '상대가 기권했어요'; return st.why === 'time' ? '시간이 다 됐어요' : st.why === 'cap' ? '다섯 번 따냈어요' : Q.cfg.g === 'oth' ? st.count.join(' : ') : Q.cfg.rule === 'many' ? st.count.join(' : ') + '점' : `${st.n}수`;
    },
    canReview: () => Q.m !== 'puz' && Q.st.log.length > 1
  };
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); }; // 받침에 맞춰 은/는, 이/가를 붙인다
  const sideName = d => Q.cfg.sides > 2 ? nameOf(Q.pl[Q.sd.indexOf(d)]) : d ? '백' : '흑';
  // 같은 편이 여럿이면 한 수씩 돌아가며 둔다
  function turnSlot(st = Q.st) { if (st.turn < 0) return -1; const l = Q.pl.filter((_, i) => Q.sd[i] === st.turn); return l[st.made[st.turn] % l.length]; }
  const myTurn = () => !Q.over && !Q.st.over && Q.m !== 'puz' && turnSlot() === mySlot(), hasCpu = () => Q.pl.some(isCpu);
  const clock = d => Q.D.time * 1000 - Q.st.used[d] - (Q.st.turn === d && !Q.over ? now() - Q.turnAt : 0);
  function lead() { // 컴퓨터 자리를 맡아 두는 폰은 하나. 방장이 판을 떠났으면 남은 사람 가운데 가장 앞자리
    const here = O().peers.filter(p => p.presence.gid === Q.gid && p.presence.s >= 0 && p.presence.s !== mySlot()); if (O().host) return true;
    return mySlot() >= 0 && !here.some(p => p.presence.h || p.presence.s < mySlot());
  }
  function gone(s) { // 나간 사람의 자리는 15초 뒤부터 컴퓨터가 대신 둔다
    if (Q.dead[s]) return true; if (isCpu(s) || s === mySlot()) return false; const here = O().peers.some(p => p.presence.s === s && p.presence.gid === Q.gid); Q.miss0 = Q.miss0 || {}; if (here) { delete Q.miss0[s]; return false; }
    if (!Q.miss0[s]) Q.miss0[s] = now(); if (now() - Q.miss0[s] < 15000) return false; if (!Q.told) { Q.told = 1; A.toast(`${A.nameOf(s)} 자리는 컴퓨터가 이어서 둘게요`); } return true;
  }
  function post(m) { if (Q.over || Q.st.over) return; setLog(Q.log.concat([[m, Math.min(1295, Math.round((now() - Q.turnAt) / 200))]])); A.pushPresence(); draw(); }
  function setLog(l) {
    const was = Q.st, had = was.log ? was.log.length : 0; Q.log = l; Q.st = R.replay(Q.cfg, l); Q.turnAt = now(); Q.pend = -1; Q.ask = 0; Q.askBy = -1; Q.tip = -1; const st = Q.st;
    if (st.log.length > had) {
      const who = was.turn, slot = turnSlot(was), mine = slot === mySlot(); sfx()?.clack(); A.buzz(mine ? 18 : 10);
      if (Q.cfg.g === 'oth') { const n = st.fresh.length; if (n) setTimeout(() => sfx()?.flip(), 110); if (n > 5) pop(`${n}개 뒤집기!`); if (mine) { M.count('flip', n); M.count('bigmax', n, true); if (n > 10) M.count('big'); } if (st.passed >= 0 && !st.over) A.toast(`${josa(sideName(st.passed), '은', '는')} 둘 곳이 없어서 쉬어요`); }
      else { if (mine) M.count('stone'); if (st.fresh.length && Q.cfg.rule === 'pente') { pop(`${st.fresh.length}알 따냄!`); sfx()?.chip(); } if (Q.cfg.rule === 'many' && st.got) { pop(`+${st.got}점!`); sfx()?.bingoPop(); } if (!st.over && Q.cfg.rule !== 'many' && st.last >= 0) { const e = R.Board(Q.cfg, st).endsAt(st.last, who); if (e.length) { pop(e.length > 1 ? `막을 수 없는 ${Q.cfg.goal === 4 ? '셋' : Q.cfg.goal === 6 ? '다섯' : '넷'}!` : `${Q.cfg.goal === 4 ? '셋' : Q.cfg.goal === 6 ? '다섯' : '넷'}!`); if (mine) M.count('four'); } } }
    }
    if (st.over) ended();
  }
  function ended() {
    const st = Q.st, wins = Q.pl.filter((_, i) => st.win.includes(Q.sd[i])), my = Q.sd[Q.seat], ok = wins.includes(mySlot()); if (st.line.length && Q.cfg.goal === 5) A.voice()?.say('omok', A.charOfSlot(wins[0] >= 90 ? 0 : wins[0])); if (st.line.length) sfx()?.bingoPop();
    const nice = Q.g === 'oth2' ? Q.cfg.sides === 2 && Math.abs(st.count[0] - st.count[1]) >= 10 : st.made[my] <= 25; finish({ wins, stars: ok ? 1 + (Q.help ? 0 : 1) + (nice ? 1 : 0) : 0, pts: Q.cfg.g === 'oth' ? (st.count[my] || 0) : 30, delay: 1700 });
  }
  function quit(s) { // 기권. 셋 이상이면 그 자리를 컴퓨터가 이어받는다
    Q.dead[s] = true; if (Q.pl.length > 2 && Q.cfg.sides > 2) { A.toast(`${nameOf(s)}님이 기권해서 컴퓨터가 이어서 둬요`); return; }
    const d = Q.sd[Q.pl.indexOf(s)]; finish({ wins: Q.pl.filter((_, i) => Q.sd[i] !== d), stars: 1, delay: 500 });
  }
  function commit(i) {
    if (Q.m === 'puz') { puzMove(i); return; } if (!myTurn()) return; if (Q.cfg.rule === 'drop') i = R.landing(Q.cfg, Q.st.b, i % Q.cfg.w);
    const why = R.illegal(Q.cfg, Q.st, i); if (why) { if (why !== '여기') A.toast(`흑은 ${why} 자리에 둘 수 없어요`, 'warn'); sfx()?.unplace(); Q.view.shake(i); return; } post(i);
  }
  const needOk = () => Q.cfg.g === 'omok' && Q.cfg.w >= 15 && !M.d.quick;
  function tapCell(i) { if (Q.rev || Q.over || Q.busy || Q.m !== 'puz' && !myTurn()) return; if (needOk() && Q.pend !== i) { if (Q.st.b[i] !== -1) return; Q.pend = i; sfx()?.lift(); draw(); return; } commit(i); }

  // ---------- 무르기와 힌트 ----------
  const costOf = k => M.d.tk[k] > 0 ? 0 : M.HELP[k][1];
  function payHelp(k) { const c = costOf(k); if (c && M.money() < c) { A.toast('돈이 모자라요. 오늘의 판이나 미션으로 모아 보세요', 'warn'); return false; } if (c) { M.pay(-c); A.toast(`${M.HELP[k][0]} -${M.won(c)}`, 'minus'); } else { M.d.tk[k]--; M.save(); A.toast(`🎫 ${M.HELP[k][0]}표를 썼어요`); } Q.help++; return true; }
  function undo() {
    if (Q.over) return; const human = Q.pl.filter(s => !isCpu(s)).length > 1;
    if (human) { if (myTurn() || !Q.log.length || Q.log[Q.log.length - 1][0] === UNDO) { A.toast('내가 둔 바로 다음에만 부탁할 수 있어요'); return; } Q.ask = Q.log.length; A.toast('무르기를 부탁했어요'); A.pushPresence(); draw(); return; }
    const ms = Q.st.log, by = []; { const z = R.init(Q.cfg); ms.forEach(e => { by.push(z.turn); R.play(Q.cfg, z, e[0]); }); } let n = ms.length, k = 0; while (n > 0) { n--; k++; if (by[n] === Q.sd[Q.seat]) break; } if (!k || by[n] !== Q.sd[Q.seat]) { A.toast('무를 수가 없어요'); return; }
    if ((Q.undos || 0) >= 5) { A.toast('한 판에 다섯 번까지 무를 수 있어요'); return; } if (!payHelp('undo')) return; Q.undos = (Q.undos || 0) + 1; Q.thinkAt = -1; const l = Q.log.slice(); for (let i = 0; i < k; i++) l.push([UNDO, 0]); setLog(l); sfx()?.unplace(); A.pushPresence(); draw();
  }
  function hint() { if (!myTurn() || Q.busy || Q.tip >= 0) return; if (!payHelp('hint')) return; const q = Q, at = Q.log.length; Q.busy = true; draw(); R.think({ cfg: Q.cfg, log: Q.log, lv: 9, ms: 900, what: 'move' }).then(r => { if (Q !== q) return; Q.busy = false; if (Q.log.length === at) { Q.tip = r.m; if (needOk()) Q.pend = r.m; A.voice()?.say('hint', A.myChar()); } draw(); }); }

  // ---------- 묘수풀이 ----------
  function puzStart() {
    const g = Q.g === 'oth2' ? 'oth' : 'omok', bank = PZ[g], r = R.rng(Q.seed + 3), n = Q.o.daily || Q.o.stage >= 0 ? 3 : 5, top = bank.length - 1, tier = Math.min(top, Math.floor((Q.lv - 1) * bank.length / 10)), used = new Set(); Q.pz = []; Q.pi = 0; Q.miss = 0;
    for (let i = 0; i < n; i++) { const t = Math.max(0, Math.min(top, tier + (i < n / 3 ? 0 : i === n - 1 ? 1 : 0))); let j; do { j = Math.floor(r() * bank[t].length); } while (used.has(t + ':' + j)); used.add(t + ':' + j); Q.pz.push({ t, j, k: t + 1 }); } puzOpen();
  }
  function puzOpen() {
    const p = Q.pz[Q.pi], oth = Q.g === 'oth2', c = Q.cfg = R.config(oth ? 'oth' : 'omok', 'std', 1, 2), raw = PZ[oth ? 'oth' : 'omok'][p.t][p.j];
    if (oth) c.start = { b: raw.slice(0, 64), turn: +raw[64] }; else { const b = Array(225).fill('.'); raw.slice(1).split('/').forEach((s, v) => { for (let i = 0; i < s.length; i += 2) b[parseInt(s.slice(i, i + 2), 36)] = v; }); c.start = { b: b.join(''), turn: +raw[0] }; }
    Q.log = []; Q.st = R.replay(c, []); Q.pend = -1; Q.tip = -1; Q.busy = false; Q.bad = false;
  }
  function puzMove(i) {
    if (Q.busy || Q.over || Q.done) return; if (R.illegal(Q.cfg, Q.st, i)) { sfx()?.unplace(); Q.view.shake(i); return; } const q = Q, log = Q.log, n = Q.pi; Q.busy = true; const next = log.concat([[i, 0]]); const put = l => { Q.log = l; Q.st = R.replay(Q.cfg, l); Q.pend = -1; Q.tip = -1; sfx()?.clack(); draw(); }; put(next);
    R.think({ cfg: Q.cfg, log, m: i, what: 'judge' }).then(r => setTimeout(() => {
      if (Q !== q || Q.over || Q.pi !== n) return;
      if (!r.ok) { Q.miss++; sfx()?.wrong(); A.buzz(60); pop(r.why || '그 수로는 못 이겨요', true); setTimeout(() => { if (Q === q && Q.pi === n && !Q.over) { put(log); Q.busy = false; draw(); } }, 750); return; }
      const all = next.concat((r.reply || []).map(m => [m, 0])); if (r.reply && r.reply.length) setTimeout(() => { if (Q === q && Q.pi === n) put(all); }, 260);
      if (r.done) { sfx()?.correct(); pop('풀었어요!'); if (!Q.gave) M.count('puz'); Q.gave = false; setTimeout(() => { if (Q === q && Q.pi === n) puzNext(); }, 1100); } else setTimeout(() => { if (Q === q) { Q.busy = false; draw(); } }, 420);
    }, 280));
  }
  function puzNext() { Q.pi++; if (Q.pi < Q.pz.length) puzOpen(); else Q.done = Math.max(1, now() - Q.t0); A.pushPresence(); puzCheck(); draw(); }
  function puzCheck() { if (Q.over || Q.seat < 0 && !Object.values(Q.peers || {}).some(p => p.d) || Q.seat >= 0 && !Q.done && !Object.values(Q.peers || {}).some(p => p.d)) return; if (Q.endT) return; const q = Q; Q.endT = setTimeout(() => { if (Q !== q || Q.over) return; Q.pn = Q.pi; const rs = Duel.rows(); finish({ wins: Q.co || rs.length < 2 ? Q.pl : [rs[0].slot], stars: Q.miss === 0 && !Q.help ? 3 : Q.miss < 3 ? 2 : 1, pts: Q.pi * 20, delay: 500 }); }, rsWait()); }
  const rsWait = () => Q.pl.length > 1 ? 900 : 200;
  function puzAnswer() { if (Q.busy || Q.tip >= 0) return; const q = Q; Q.busy = true; Q.miss += 1; Q.help++; Q.gave = true; draw(); R.think({ cfg: Q.cfg, log: Q.log, what: 'answer' }).then(r => { if (Q !== q) return; Q.busy = false; Q.tip = r.m; if (needOk()) Q.pend = r.m; draw(); }); }

  // ---------- 복기 ----------
  function review(on) {
    if (!on) { Q.rev = null; Q.view = null; draw(); return; } Q.rev = { k: Q.st.log.length, best: -1, at: 0, list: [], busy: false }; draw(); const q = Q, rv = Q.rev, log = Q.st.log, my = Q.sd[Q.seat]; if (Q.cfg.sides > 2 || Q.seat < 0) return;
    const z = R.init(Q.cfg), mine = []; log.forEach((e, i) => { if (z.turn === my && !z.over && e[0] !== OUT) mine.push(i); R.play(Q.cfg, z, e[0]); }); rv.busy = true; rv.all = mine.length;
    (async () => { for (const i of mine) { const r = await R.think({ cfg: q.cfg, log: log.slice(0, i), m: log[i][0], what: 'rate' }); if (Q !== q || Q.rev !== rv) return; rv.at++; if (r.loss > (q.g === 'oth2' ? 25 : 120)) { rv.list.push({ i, best: r.best, loss: r.loss }); rv.list.sort((a, b) => b.loss - a.loss); rv.list.length = Math.min(3, rv.list.length); } draw(); } rv.busy = false; draw(); })();
  }
  function step(k) { const v = Q.rev; v.k = Math.max(0, Math.min(Q.st.log.length, k)); v.best = -1; const x = v.list.find(e => e.i === v.k); if (x) v.best = x.best; sfx()?.tick(); draw(); }

  // ---------- 판 그리기 ----------
  function View(stage) {
    const c = Q.cfg, W = c.w, H = c.h, oth = c.g === 'oth', q = Q; let shown = [], keys = [], still = true, size = '';
    stage.innerHTML = `<div class="cb-vp"><div class="cb-bd ${oth ? 'oth' : 'omok'} r-${c.rule} cb-sk-${M.d.use.board} ${Q.g}" style="--w:${W};--h:${H};${M.stoneCss(M.d.use.stone)}">${!oth && c.rule !== 'drop' ? `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${Array.from({ length: H }, (_, y) => `M.5 ${y + .5}H${W - .5}`).join('')}${Array.from({ length: W }, (_, x) => `M${x + .5} .5V${H - .5}`).join('')}"/>${W === 15 ? [3, 7, 11].flatMap(y => [3, 7, 11].map(x => `<circle cx="${x + .5}" cy="${y + .5}" r=".11"/>`)).join('') : ''}</svg>` : ''}<i class="cb-x" hidden></i><i class="cb-y" hidden></i>${Array.from({ length: W * H }, (_, i) => `<button class="cb-c" data-c="${i}" aria-label="${Math.floor(i / W) + 1}행 ${i % W + 1}열"></button>`).join('')}</div></div>`;
    const vp = stage.firstElementChild, bd = vp.firstElementChild, el = [...bd.querySelectorAll('.cb-c')], cx = bd.querySelector('.cb-x'), cy = bd.querySelector('.cb-y'), many = c.sides > 2;
    const cellAt = e => { const r = bd.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
    let press = null;
    vp.addEventListener('pointerdown', e => { if (e.button > 0) return; const i = cellAt(e); if (i < 0) return; e.preventDefault(); press = null; if (needOk() && !Q.rev && !Q.over) { press = { i, again: Q.pend === i }; try { vp.setPointerCapture(e.pointerId); } catch {} if (!press.again) tapCell(i); } else tapCell(i); });
    vp.addEventListener('pointermove', e => { if (!press) return; const i = cellAt(e); if (i < 0 || i === Q.pend || Q.st.b[i] !== -1) return; press.again = false; if (Q.pend >= 0) { Q.pend = i; draw(); } });
    vp.addEventListener('pointerup', () => { if (press && press.again && Q.pend === press.i) commit(press.i); press = null; });
    function zoom(b) { // 돌이 놓인 데만 크게 보여 준다. 판 위의 돌로만 정해지므로 따로 저장하지 않는다
      if (oth || W !== 15 || !M.d.zoom || Q.over || Q.m === 'puz' && 0) return [0, 0, 15]; let a = 3, z = 11, f = 3, g = 11; b.forEach((v, i) => { if (v < 0) return; const y = Math.floor(i / 15), x = i % 15; a = Math.min(a, y - 2); z = Math.max(z, y + 2); f = Math.min(f, x - 2); g = Math.max(g, x + 2); });
      const n = Math.min(15, Math.max(z - a, g - f) + 1), fit = (lo, hi) => Math.max(0, Math.min(15 - n, Math.round((lo + hi + 1 - n) / 2))); return [fit(a, z), fit(f, g), n];
    }
    function sync() {
      const rv = Q.rev, st = rv ? R.replay(c, Q.st.log.slice(0, rv.k)) : Q.st, s = [stage.clientWidth, stage.clientHeight].join(); if (s !== size) { size = s; const u = Math.floor(Math.min((stage.clientWidth - 26) / W, (stage.clientHeight - 26) / H, 84)); vp.style.width = u * W + 'px'; vp.style.height = u * H + 'px'; }
      const [r0, c0, n] = zoom(st.b), k = 15 / n; bd.style.transform = n === 15 || W !== 15 ? '' : `scale(${k.toFixed(4)}) translate(${(-c0 * 100 / 15).toFixed(3)}%,${(-r0 * 100 / 15).toFixed(3)}%)`; bd.style.setProperty('--z', W === 15 ? k : 1);
      const mine = !rv && !Q.over && (Q.m === 'puz' ? !Q.busy : myTurn()), can = new Set(oth && mine && M.d.dots ? st.can : []), win = new Set(st.line.length ? st.line : c.rule === 'many' ? st.fresh : []), warn = new Set(mine && M.d.warn && hasCpu() && Q.pl.filter(x => !isCpu(x)).length < 2 && Q.m !== 'puz' ? R.danger(c, st) : []), tip = rv ? rv.best : Q.tip;
      el.forEach((e, i) => {
        const v = st.b[i], ghost = v === -1 && i === Q.pend && mine, ban = mine && c.rule === 'renju' && st.turn === 0 && v === -1 && R.illegal(c, st, i);
        const cls = 'cb-c' + (v === -2 ? ' hole' : '') + (c.stars.includes(i) ? ' star' : '') + (can.has(i) ? ' can' : '') + (i === st.last && v >= 0 ? ' last' : '') + (win.has(i) ? ' win' : '') + (warn.has(i) ? ' warn' : '') + (i === tip && v === -1 ? ' tip' : '') + (ban ? ' ban' : ''), key = cls + v + ghost + st.turn * ghost;
        if (keys[i] === key) return; keys[i] = key; e.className = cls; const was = shown[i]; shown[i] = v;
        const stone = d => `<i class="cb-s ${many ? 'mc' : 's' + d}"${many ? ` style="--pc:${A.colorOf(Q.pl[Q.sd.indexOf(d)])}"` : ''}><u>${many ? '' : M.stoneFace(d)}</u></i>`;
        if (v >= 0 && was >= 0 && was !== v && !still) { // 뒤집기: 가운데 돌에서 가까운 것부터 차례로
          const wait = 60 * Math.max(Math.abs(Math.floor(i / W) - Math.floor(st.last / W)), Math.abs(i % W - st.last % W)); e.firstElementChild?.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(.04)' }], { duration: 130, delay: wait, fill: 'forwards' });
          setTimeout(() => { if (shown[i] < 0) return; e.innerHTML = stone(shown[i]); e.firstElementChild.animate([{ transform: 'scaleX(.04)' }, { transform: 'scaleX(1.08)' }, { transform: 'none' }], { duration: 180 }); }, wait + 130);
        } else if (v !== was || ghost || e.querySelector('.ghost')) {
          e.innerHTML = v >= 0 ? stone(v) : ghost ? stone(st.turn).replace('cb-s', 'cb-s ghost') : '';
          if (v >= 0 && !still && was === -1) e.firstElementChild.animate(c.rule === 'drop' ? [{ transform: `translateY(${-(Math.floor(i / W) + 1) * 112}%)` }, { transform: 'none', offset: .7 }, { transform: 'translateY(-9%)', offset: .84 }, { transform: 'none' }] : [{ transform: 'scale(1.7)', opacity: .3 }, { transform: 'scale(.93)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: c.rule === 'drop' ? 240 + Math.floor(i / W) * 50 : 190, easing: 'ease-in' });
        }
      });
      const p = mine && needOk() ? Q.pend : -1; cx.hidden = cy.hidden = p < 0; if (p >= 0) { cx.style.top = (Math.floor(p / W) + .5) / H * 100 + '%'; cy.style.left = (p % W + .5) / W * 100 + '%'; } still = false; bd.classList.toggle('done', Q.over && !!st.line.length);
    }
    return { stage, cfg: c, q, sync, shake(i) { el[i]?.animate([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 120, iterations: 2 }); } };
  }

  // ---------- 지금 할 일 한 줄 ----------
  function tip() {
    if (Q.over || Q.rev) return ''; if (Q.seat < 0) return '구경하는 중이에요'; const oth = Q.cfg.g === 'oth', r = Q.cfg.rule, pick = needOk() && Q.pend >= 0;
    if (Q.m === 'puz') return Q.done ? '다 풀었어요! 다른 사람을 기다려요' : Q.tip >= 0 ? '반짝이는 자리가 <b>답</b>이에요. 눌러서 둬 보세요' : pick ? '[여기에 두기]를 누르면 놓여요' : oth ? '끝까지 이기는 <b>단 한 자리</b>를 찾으세요' : '둘 때마다 <b>네 알</b>을 만들어 계속 공격하세요';
    if (Q.st.over) return ''; if (!myTurn()) return Q.pl.length > 2 ? '지금은 남의 차례예요. 다음에 둘 곳을 찾아 두세요' : '상대가 두는 중이에요. 다음에 둘 곳을 찾아 두세요'; if (pick) return '자리를 고쳐도 돼요. 좋으면 <b>[여기에 두기]</b>'; if (Q.tip >= 0) return '반짝이는 자리가 좋아요';
    if (oth) return r === 'anti' ? '점이 있는 칸에 두세요. 돌이 <b>적은 쪽</b>이 이겨요' : Q.cfg.stars.length ? '점이 있는 칸에 두세요. <b>별 칸</b>은 3점이에요' : M.d.dots ? '<b>점이 있는 칸</b>에 두면 사이에 낀 돌이 내 색으로 바뀌어요' : '상대 돌을 <b>내 돌 사이에 끼우는</b> 칸에 두세요';
    return r === 'drop' ? '줄을 누르면 돌이 떨어져요. <b>네 알</b>을 먼저 이으세요' : r === 'six' ? `${Q.st.left === 2 ? '이번에 <b>두 알</b>을 둬요. ' : ''}여섯 알을 먼저 이으면 이겨요` : r === 'many' ? '<b>세 알</b>부터 점수예요. 길게 이을수록 커요' : r === 'pente' ? '다섯 알을 잇거나 상대 <b>두 알을 끼워</b> 따내세요' : r === 'renju' && Q.cfg && !turnSide() ? '다섯 알을 이으세요. 흑은 <b>✕ 자리</b>에 못 둬요' : '<b>다섯 알</b>을 먼저 이으세요. 상대가 세 알을 이으면 막으세요';
  }
  const turnSide = () => Q.st.turn;

  // ---------- 아래 단추 ----------
  function foot() {
    const rv = Q.rev, b = (a, t, s = '', off, cls = '') => `<button data-b="${a}" class="${cls}" ${off ? 'disabled' : ''}><b>${t}</b>${s ? `<small>${s}</small>` : ''}</button>`;
    if (rv) { const x = rv.list.find(e => e.i === rv.k); return `<div class="cb-say">${x ? '<b>여기가 아쉬운 수!</b> 초록 자리가 더 좋았어요.' : rv.busy ? `한 수씩 살펴보는 중… ${rv.at} / ${rv.all}` : rv.all ? rv.list.length ? '아쉬운 수를 눌러 보세요.' : '크게 아쉬운 수가 없어요. 잘 뒀어요!' : '한 수씩 넘겨 보세요.'}</div>${rv.list.length ? `<div class="cb-bad">${rv.list.slice().sort((a, c) => a.i - c.i).map(e => `<button data-b="step:${e.i}" class="${e.i === rv.k ? 'on' : ''}">${e.i + 1}번째 수</button>`).join('')}</div>` : ''}<div class="qz-helps">${b('step:0', '⏮')}${b(`step:${rv.k - 1}`, '◀')}${b(`step:${rv.k + 1}`, '▶')}${b(`step:${Q.st.log.length}`, '⏭')}${b('rev:0', '닫기')}</div>`; }
    if (Q.over) return Q.shown && Q.hide ? `<div class="qz-helps">${b('back', '결과 보기')}</div>` : ''; if (Q.seat < 0) return '<p class="sub light">구경하는 중이에요.</p>';
    const ok = needOk() ? `<button class="cb-go" data-b="put" ${Q.pend >= 0 && (Q.m === 'puz' ? !Q.busy : myTurn()) ? '' : 'disabled'}>${Q.pend >= 0 ? '여기에 두기' : Q.m === 'puz' || myTurn() ? '판을 눌러 자리를 고르세요' : '상대 차례예요'}</button>` : '';
    if (Q.m === 'puz') return ok + `<div class="qz-helps">${b('answer', '👀 답 보기', '별이 줄어요', Q.busy || Q.tip >= 0)}${b('reset', '↩️ 처음부터', '', Q.busy || !Q.log.length)}</div>`;
    const human = Q.pl.filter(s => !isCpu(s)).length > 1, cost = k => costOf(k) ? costOf(k).toLocaleString() + '원' : `표 ${M.d.tk[k]}장`;
    if (Q.askBy >= 0 && myTurn()) return `<div class="cb-say"><b>${esc(nameOf(Q.askBy))}</b>님이 방금 둔 수를 무르고 싶대요.</div><div class="qz-helps">${b('undook', '👌 좋아요')}${b('undono', '🙅 안 돼요')}</div>`;
    return ok + `<div class="qz-helps">${human ? b('undo', '🙏 무르기 부탁', Q.ask ? '기다리는 중' : '', !!Q.ask || myTurn() || Q.pl.length > 2 || !Q.log.length) : b('undo', '↩️ 무르기', cost('undo'), !Q.st.log.length)}${human && !Q.co ? '' : b('hint', Q.busy ? '생각 중…' : '💡 힌트', cost('hint'), !myTurn() || Q.busy)}${b('sheet:quit', '🏳️ 기권')}</div>`;
  }
  function act(k, a) {
    if (k === 'put') { if (Q.pend >= 0) commit(Q.pend); } else if (k === 'undo') undo(); else if (k === 'hint') hint(); else if (k === 'answer') puzAnswer(); else if (k === 'reset') { if (!Q.busy) { puzOpen(); sfx()?.unplace(); } }
    else if (k === 'undook') { if (myTurn() && Q.askBy >= 0) setLog(Q.log.concat([[UNDO, 0]])); sfx()?.unplace(); A.pushPresence(); } else if (k === 'undono') { Q.no = Q.log.length; Q.askBy = -1; A.pushPresence(); }
    else if (k === 'quit') { S().csheet = ''; if (Q.over || Q.seat < 0) return true; Q.rs = 1; A.pushPresence(); quit(mySlot()); } else if (k === 'step') step(+a); else if (k === 'rev') { Q.hide = a !== '1'; Q.shown = true; review(a === '1'); if (a !== '1') Q.hide = false; } else return false; return true;
  }
  async function share() {
    const c = Q.cfg, st = Q.st, W = 900, u = Math.floor(800 / Math.max(c.w, c.h)), x0 = (W - u * c.w) / 2, y0 = 250; shareCanvas(g => {
      g.fillStyle = c.g === 'oth' ? '#1f7a4d' : c.rule === 'drop' ? '#2b5fd0' : '#e2b46c'; g.beginPath(); g.roundRect(x0 - 14, y0 - 14, u * c.w + 28, u * c.h + 28, 22); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
      if (c.rule !== 'drop') { g.beginPath(); const z = c.g === 'oth' ? 0 : u / 2; for (let i = 0; i <= c.w - (z ? 1 : 0); i++) { g.moveTo(x0 + z + i * u, y0 + z); g.lineTo(x0 + z + i * u, y0 + u * c.h - z); } for (let i = 0; i <= c.h - (z ? 1 : 0); i++) { g.moveTo(x0 + z, y0 + z + i * u); g.lineTo(x0 + u * c.w - z, y0 + z + i * u); } g.stroke(); }
      st.b.forEach((v, i) => { const x = x0 + (i % c.w + .5) * u, y = y0 + (Math.floor(i / c.w) + .5) * u; if (v === -1 && c.rule !== 'drop') return; g.beginPath(); g.arc(x, y, u * .42, 0, 7); g.fillStyle = v === -1 ? 'rgba(0,0,30,.35)' : v === -2 ? 'rgba(0,0,0,.5)' : c.sides > 2 ? A.colorOf(Q.pl[Q.sd.indexOf(v)]) : v ? '#fff' : '#15171f'; g.fill(); if (st.line.includes(i)) { g.lineWidth = 6; g.strokeStyle = '#ff7a1a'; g.stroke(); g.lineWidth = 2; } });
    }, y0 + u * c.h + 90);
  }
  async function shareCanvas(paint, y) { // 결과 그림
    const c = document.createElement('canvas'), W = c.width = 900, H = c.height = 1230, g = c.getContext('2d'), q = Q; try { await document.fonts.load('60px Jua', '가'); } catch {} if (Q !== q) return;
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `hsl(${hue()} 60% 48%)`); gr.addColorStop(1, `hsl(${hue()} 65% 24%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); const text = (s, at, size, col = '#fff') => { g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(s, W / 2, at, W - 80); };
    text(title(), 110, 62); text(`${S().nick || '나'}${M.g.title ? ' · ' + M.g.title : ''}`, 180, 40, 'rgba(255,255,255,.85)'); paint(g); text(`${Q.good ? '🏆 이겼어요!' : Q.wins.length ? '다음엔 이길 거예요' : '비겼어요'} ${Q.run.headline() || ''}`, y, 52); text('어서와 우리의 게임 이야', y + 70, 32, 'rgba(255,255,255,.75)');
    c.toBlob(async b => { const f = new File([b], 'game.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); A.toast('결과 그림을 저장했어요'); });
  }

  // ==================== 화면 ====================
  const html = (sel, h) => { const e = root.querySelector(sel); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } return e; };
  const hue = () => Q.o.stage >= 0 ? M.stage(Q.o.stage).hue : { oth2: 158, omok2: 28, bingo2: 265, poker2: 245, holdem2: 205 }[Q.g] || TB.META[Q.g].hue;
  const title = () => Q.party ? `🎉 파티 ${Q.o.party.r + 1}/5 · ${Q.D.n}` : Q.o.stage >= 0 ? `${Q.D.i} ${Q.o.stage + 1}단계 ${M.stage(Q.o.stage).land[0]}` : Q.o.daily ? `📅 ${M.DAILY[Q.g]}` : Q.m === 'surv' && isPk(Q.g) ? `🔥 도장 깨기${Q.o.sv ? ` · ${Q.o.sv}연승 중` : ''}` : Q.m === 'surv' ? `🔥 ${Q.o.sv ? Q.o.sv + '연승 중' : '연승 도전'}` : `${Q.D.i} ${Q.D.n}`;
  function chips() {
    if (window.ClubPoker.table() && isPk(Q.g)) return ''; const rs = Q.run.rows(), by = Q.pl.map(s => rs.find(r => r.slot === s)).filter(Boolean), t = isDuel(Q.g) && Q.m !== 'puz' ? turnSlot() : Q.run.turn ? Q.run.turn() : -1, duel = isDuel(Q.g) && Q.m !== 'puz'; if (by.length < 2) return '';
    return `<div class="qz-chips">${by.map(r => `<div class="qz-chip${r.me ? ' me' : ''}${r.slot === t && !Q.over ? ' turn' : ''}" style="--pc:${isCpu(r.slot) && duel && Q.cfg.sides === 2 ? '#495057' : A.colorOf(r.slot)}">${face(r.slot)}<span>${esc(nameOf(r.slot))}</span><b>${duel && Q.cfg.sides === 2 ? `<i class="cb-mini s${r.side}"></i>` : ''}${r.txt}${Q.D.time && Q.run !== TB ? ` <em data-clk="${r.side}">${A.fmt(Math.max(0, clock(r.side)))}</em>` : ''}${Q.o.ser ? ` · ${(Q.serW || {})[r.slot] ?? Q.o.ser.w[Q.pl.indexOf(r.slot)]}승` : ''}</b></div>`).join('')}</div>${duel && Q.cfg.g === 'oth' && Q.cfg.sides === 2 ? `<i class="cb-bar"><u style="width:${Q.st.count[0] / Math.max(1, Q.st.count[0] + Q.st.count[1]) * 100}%"></u></i>` : ''}`;
  }
  function render() {
    const app = A.app; root = app.querySelector('.cb');
    if (!root || root.dataset.gid !== Q.gid) { app.innerHTML = `<div class="qz cb" data-gid="${esc(Q.gid)}"><div class="top slim"></div><div class="qz-p"></div><div class="cb-call"></div><div class="cb-stage"></div><div class="cb-guide"></div><div class="cb-foot"></div><div class="qz-pop" aria-live="polite"></div><div class="qz-ink" hidden></div><div class="qz-ice" hidden></div><div class="qz-count" hidden></div></div>`; root = app.firstElementChild; Q.view = null; }
    if (Q.view && Q.view.cfg && Q.view.cfg !== Q.cfg) Q.view = null; const showRes = Q.shown && !Q.hide && !Q.rev && !S().csheet; for (let e = root.nextSibling, n; e; e = n) { n = e.nextSibling; if (!(showRes && e === Q.resEl)) e.remove(); }
    root.className = `qz cb ${Q.g} m-${Q.m}${M.d.night ? ' night' : ''}`; root.style.cssText = `--hue:${hue()};${M.stoneCss(M.d.use.stone)}`;
    html('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><span class="time" id="cbTime"></span><button class="sndbtn" data-b="sheet:how" aria-label="설명서">❔</button><button class="sndbtn" data-b="sheet:set" aria-label="설정">⚙️</button><i class="tg-gap"></i>${A.sndBtn()}`);
    html('.qz-p', `<div class="qz-name"><b>${title()}</b><span>${esc(Q.run.status())}</span>${Q.run.head ? Q.run.head() : ''}</div>${chips()}`); root.querySelector('.cb-foot')._k = 1;
    if (Q.run.call) html('.cb-call', Q.run.call()); html('.cb-guide', Q.run.tip && !Q.over && !Q.rev && !(Q.run.bar && Q.run.bar()) ? window.Manual.strip(Q.run.tip(), 'data-b="sheet:how"', !M.d.guide) : ''); html('.cb-foot', Q.run.foot()); Q.run.board(root.querySelector('.cb-stage')); live(); if (showRes) result(); sheets();
  }
  function result() {
    const rs = Q.rows, me = mySlot(), meIn = Q.seat >= 0, solo = rs.length < 2, coop = Q.co, k = !meIn ? null : coop ? (Q.good ? 'win' : Q.wins.length ? 'lose' : 'draw') : !Q.wins.length ? 'draw' : Q.good ? 'win' : 'lose', host = O().host;
    if (k && !Q.sfx) { Q.sfx = 1; if (Q.mid) sfx()?.bingoPop(); else A.playResultFX(k, A.myChar()); } const word = Q.run.headline();
    const order = Q.party ? rs.slice().sort((a, b) => Q.tot[b.slot] - Q.tot[a.slot]) : rs.slice().sort((a, b) => b.v - a.v), list = solo ? '' : `<div class="qz-ranks">${order.map(r => `<div class="rank" style="--pc:${A.colorOf(r.slot)}"><b>${Q.wins.includes(r.slot) && !Q.mid ? '👑' : ''}</b>${face(r.slot)}<span>${esc(nameOf(r.slot))}${r.me ? ' (나)' : ''}</span><small>${Q.party ? `${r.txt} · +${r.pt}<br><strong>합계 ${Q.tot[r.slot]}점</strong>` : r.txt + (Q.o.ser ? ` · ${Q.serW[r.slot]}승` : '')}</small></div>`).join('')}</div>`;
    const head = Q.mid ? `<h2>${Q.o.ser ? `${Q.o.ser.r + 1}번째 판 끝` : `${Q.D.i} ${Q.o.party.r + 1}라운드 끝`}</h2>` : coop || solo ? `<div class="qz-win"><span class="qz-face">${A.faceOf(null, k === 'win' ? 5 : 2)}</span><h2>${Q.o.stage >= 0 && Q.good ? `${Q.o.stage + 1}단계 성공!` : k === 'win' ? '이겼어요!' : k === 'draw' ? '비겼어요' : '아쉬워요!'}</h2>${Q.stars && Q.o.stage >= 0 ? `<p class="qz-stars">${[1, 2, 3].map(i => `<i class="${i <= Q.stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</p>` : ''}</div>` : A.banner(k || 'draw', k ? null : Q.winner >= 0 ? Q.winner : 0);
    const go = Q.o.stage >= 0 ? (Q.good ? '다음 단계' : '다시 도전') : Q.m === 'surv' ? (Q.good ? '다음 상대' : '처음부터') : '한 판 더', rank = Q.rd ? `${M.rankOf(M.g.rate)} ${Q.rd > 0 ? '▲' : '▼'}${Math.abs(Q.rd)}` : '';
    const h = `<div class="modal qz-modal qz-res"><div class="res">${head}${Q.delta ? `<p class="amt ${Q.delta > 0 ? 'plus' : 'minus'}">${A.wonStr(Q.delta)}</p>` : ''}<p class="sub">${[word, A.fmt(Q.ms), rank].filter(Boolean).join(' · ')}</p>${Q.bonus.map(b => `<p class="qz-bonus">${b}</p>`).join('')}${list}
      ${Q.mid ? `<p class="qz-next">${Q.o.ser ? '다음 판' : `다음은 ${MODES.bingo2[window.ClubBingo.ROUNDS[Q.o.party.r + 1]].i} <b>${MODES.bingo2[window.ClubBingo.ROUNDS[Q.o.party.r + 1]].n}</b>`}<br><span id="cbSec"></span>초 뒤에 시작해요</p>` : `<div class="qz-act">${Q.run.canReview && Q.run.canReview() ? '<button class="hint" data-b="rev:1">복기하기</button>' : ''}<button class="hint" data-b="share">결과 그림</button><button class="hint" data-b="sheet:rec">내 기록</button><button class="hint" data-b="look">판 보기</button></div>${host ? '' : '<p class="sub">방장이 다시 시작하면 바로 이어져요.</p>'}<div class="btns"><button class="btn ghost" id="home">대기실</button>${host ? `<button class="btn" id="hostGo">${go}</button>` : ''}</div>`}</div></div>`;
    if (Q.resEl && Q.resEl.isConnected && Q.resHtml === h) return; if (Q.resEl) Q.resEl.remove(); A.app.insertAdjacentHTML('beforeend', h); Q.resEl = A.app.lastElementChild; Q.resHtml = h;
  }

  // ---------- 대기실 ----------
  const CNT = p => p === 2 ? '2명' : p === 4 ? '최대 4명' : p === 'team' ? '2 대 2' : p === 'one' ? '혼자' : '1~4명', LVN = k => k === 'bingo2' ? window.BINGO.LEVELS.slice(1).map(x => x.name) : null;
  function optionCard(host) {
    const k = kind(), q = opt(), m = MODES[k][q.m], dot = M.dots(), h = !host && O().peers.find(p => p.presence.h && !p.sameTab), c = h && h.presence.c && h.presence.c.q, gm = c && Object.hasOwn(MODES[k], c.m) && MODES[k][c.m], bingo = k === 'bingo2', pk = isPk(k), tb = isTb(k), many = humans().length > 1;
    const menu = [['map', '🗺️', '단계 지도'], ['daily', '📅', pk || tb ? '오늘의 판' : M.DAILY[k]], ['rec', '🏅', '내 기록'], ['wheel', '🎡', '돌림판'], ['deco', '🎨', '꾸미기'], ['set', '⚙️', '설정']], f = M.FOES[q.lv - 1], foes = !bingo && q.m !== 'puz' && m.t !== 'solo' && !m.solo && (m.pl !== 'co' || m.foes || isDuel(k)); // foes: 난이도가 곧 컴퓨터 상대의 실력인 놀이
    const lv = bingo ? `<div class="qz-seg">${LVN(k).map((n, i) => `<button class="${q.lv === i + 1 ? 'on' : ''}" data-b="lv:${i + 1}">${n}</button>`).join('')}</div>` : q.m === 'surv' || many && m.pl === 2 ? '' : foes ? `<div class="cb-lv one"><span><b>🎲</b><strong>${CPU.NOTE}</strong><small>내 급수 ${M.rankOf(M.g.rate)}</small></span></div>` : `<div class="cb-lv"><button data-b="lv:${q.lv - 1}" ${q.lv > 1 ? '' : 'disabled'} aria-label="쉽게">◀</button><span><b>${q.m === 'puz' ? '🧩' : pk || tb ? '🎚️' : f[0]}</b><strong>${q.m === 'puz' || pk || tb ? `난이도 ${q.lv}` : `${q.lv}단계 ${f[1]}`}</strong><small>내 급수 ${M.rankOf(M.g.rate)}</small></span><button data-b="lv:${q.lv + 1}" ${q.lv < 10 ? '' : 'disabled'} aria-label="어렵게">▶</button></div>`;
    const seg = (key, l, on, u) => `<div class="qz-seg">${l.map(n => `<button class="${n === on ? 'on' : ''}" data-b="${key}:${n}">${n}${u}</button>`).join('')}</div>`, pkEx = pk && m.t !== 'solo' && m.pl !== 'one' ? `<div class="pk-lb">${m.seats ? '' : `<span>자리</span>${seg('n', P26.filter(n => n <= (m.max || 6)), Math.min(q.n, m.max || 6), '명')}`}${m.t === 'cash' ? `<span>몇 판</span>${seg('hd', [5, 10, 20], q.hd, '판')}` : `<span>참가비</span><b>${M.won(A.stakeOf(k) * window.ClubPoker.FEE)}</b>`}</div>` : '';
    const ex = pk ? pkEx : tb ? (m.pl === 4 ? `<div class="pk-lb"><span>자리</span>${seg('n', [2, 3, 4].filter(n => n >= (m.min || 2) && n <= (m.maxn || 4)), Math.max(m.min || 2, Math.min(q.n, m.maxn || 4)), '명')}</div>` : '') : bingo ? (m.cards ? `<div class="qz-seg">${[1, 2, 4].map(n => `<button class="${q.cards === n ? 'on' : ''}" data-b="cards:${n}">카드 ${n}장</button>`).join('')}</div>` : m.ln ? `<div class="qz-seg">${[1, 3, 5].map(n => `<button class="${q.ln === n ? 'on' : ''}" data-b="ln:${n}">${n}줄 먼저</button>`).join('')}</div>` : '') : m.bo && many ? `<div class="qz-seg">${['단판 승부', '3판 2승'].map((n, i) => `<button class="${q.bo === i ? 'on' : ''}" data-b="bo:${i}">${n}</button>`).join('')}</div>` : '';
    return `<section class="card qz-opt">${host ? `<button class="qz-mode" data-b="sheet:mode"><b>${m.i}</b><span><strong>${m.n}</strong><small>${m.d}</small></span><em>바꾸기</em></button>${lv}${ex}` : `<p class="qz-wait"><b>방장을 기다리는 중</b>${gm ? `${gm.i} ${gm.n}${staked(c.m) && h.presence.c.stake > 0 ? ' · 판돈 ' + M.won(int(h.presence.c.stake, 100, 100000)) : ''}` : '방장이 시작하면 바로 열려요.'}</p>`}
      <div class="qz-menu">${menu.map(([s, i, n]) => `<button data-b="sheet:${s}"><b>${i}</b>${n}${dot[s] ? '<i></i>' : ''}</button>`).join('')}</div></section>`;
  }
  const P26 = [2, 3, 4, 5, 6], staked = (m = opt().m) => { const D = MODES[kind()][m]; return !(D.co || D.pl === 'co' || D.pl === 'one'); }, stakeCard = n => staked() && (n > 1 || isPk(kind()) && MODES[kind()][opt().m].t !== 'solo'); // 포커 테이블은 혼자여도 판돈을 고른다
  const SHEETS = {
    mode: () => M.sheet('무엇을 할까요?', `<div class="qz-modes cb-modes">${Object.keys(modes()).map(k => `<button class="${opt().m === k ? 'on' : ''}" data-b="mode:${k}"><b>${modes()[k].i}</b><span>${modes()[k].n}</span><small>${modes()[k].d} <u>${CNT(modes()[k].pl)}</u></small></button>`).join('')}</div>`, 'modes'),
    how: () => { const m = Q ? Q.D : modes()[opt().m], g = Q ? Q.g : kind(); if (window.GUIDE.has(g)) return M.sheet(`📖 ${m.n} 설명서`, `${window.GUIDE.book(g, Q ? Q.m : opt().m, m)}<button class="btn" data-b="sheet:">${Q && !Q.over ? '게임으로 돌아가기' : '알겠어요'}</button>`, 'how'); return M.sheet(`${m.i} ${m.n}`, `<ol class="cb-how">${m.how.map(x => `<li>${x}</li>`).join('')}</ol>${Q && Q.run.tips ? Q.run.tips() : ''}<button class="btn" data-b="sheet:">알겠어요</button>`); },
    quit: () => M.sheet('기권할까요?', '<p class="sub">기권하면 이 판은 지게 돼요.</p><div class="btns"><button class="btn ghost" data-b="sheet:">계속 하기</button><button class="btn" data-b="quit">기권하기</button></div>')
  };
  Object.assign(SHEETS, window.ClubPoker.SHEETS);
  let shut = '';
  function sheets() { const k = S().csheet; if (!k) { shut = ''; return; } const h = SHEETS[k] ? SHEETS[k]() : M.sheets[k] ? M.sheets[k](O() && O().host && O().slot >= 0 && S().screen === 'lobby') : ''; if (!h) { S().csheet = ''; return; } A.app.insertAdjacentHTML('beforeend', h); if (shut === k) A.app.lastElementChild.classList.add('still'); shut = k; }
  function click(k, a, b) {
    const s = S(); if (k === 'sheet') { s.csheet = a || ''; if (a) M.open(a); sfx()?.btn(); } else if (k === 'mode') { setOpt({ m: a }); s.csheet = ''; sfx()?.btn(); } else if (['lv', 'bo', 'ln', 'cards', 'n', 'hd'].includes(k)) { setOpt({ [k]: +a }); sfx()?.tick(); }
    else if (k === 'stage') { if (+a > M.nextStage()) return; s.csheet = ''; sfx()?.btn(); hostStart({ stage: +a }); return; } else if (k === 'daily') { s.csheet = ''; hostStart({ daily: 1 }); return; }
    else if (M.act(k, a, b)) { if (k !== 'spin') sfx()?.tick(); if (Q && (k === 'set' || k === 'buy')) Q.view = null; } else if (!Q) return; else if (k === 'look') { Q.hide = true; } else if (k === 'back') { Q.hide = false; } else if (k === 'share') { sfx()?.btn(); Q.run.share(); return; } else if (!Q.run.act(k, a, b)) return;
    if (O()) A.render();
  }
  window.ClubUI = {
    init(api) {
      A = api; esc = A.esc; M.init(api); const x = { A, O, S, M, sfx, now, int, get Q() { return Q; }, get root() { return root; }, isCpu, mySlot, nameOf, draw, pop, finish, multi, shareCanvas, html, josa, lead, gone, costOf, payHelp, lvOf, skOf };
      window.ClubBingo.init(x); window.ClubPoker.init(x); TB.init(x);
      A.app.addEventListener('click', e => { const t = e.target.closest('[data-b],[data-c]'); if (!t || t.disabled) return; if (t.dataset.c != null) { if (e.detail === 0 && Q && S().screen === 'club') Q.run.tapCell(+t.dataset.c, +t.dataset.k || 0); return; } const [k, a, b] = t.dataset.b.split(':'); click(k, a, b); });
    },
    isClub, MODES, staked, hostStart, follow, drop, merge, render, optionCard, sheets, stakeCard, clean, presence: () => Q.run.presence(), meta: M.presence, hostOpt: () => { const q = opt(); return { m: q.m, lv: q.lv }; },
    learn: () => { if (O() && isClub(O().kind)) M.learn(O().peers); }, closeSheet() { if (!S().csheet) return false; S().csheet = ''; return true; }, _q: () => Q
  };
  const disc = (x, y, r, a, b) => `<circle cx="${x}" cy="${y + 1.5}" r="${r}" fill="${b}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/>`, svg = s => `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">${s}</svg>`;
  window.MG.games = Object.assign({
    oth2: { name: M.NAMES.oth2, max: 4, min: 1, icon: svg(`<rect x="1" y="1" width="28" height="28" rx="6" fill="#2b9a62"/><path d="M15 1v28M1 15h28" stroke="#1c6f45" stroke-width="1.5"/>${disc(8, 7.5, 5, '#fff', '#c9cedd')}${disc(22, 7.5, 5, '#23262f', '#000')}${disc(8, 21.5, 5, '#23262f', '#000')}${disc(22, 21.5, 5, '#fff', '#c9cedd')}`), desc: '묘수풀이, 넷이서 하기까지 12가지' },
    omok2: { name: M.NAMES.omok2, max: 4, min: 1, icon: svg(`<rect x="1" y="1" width="28" height="28" rx="6" fill="#e8b868"/><path d="M5 1v28M15 1v28M25 1v28M1 5h28M1 15h28M1 25h28" stroke="#a87432"/>${disc(5, 24, 4, '#23262f', '#000')}${disc(15, 14.5, 4, '#23262f', '#000')}${disc(25, 5, 4, '#23262f', '#000')}${disc(5, 5, 4, '#fff', '#c9cedd')}${disc(25, 24, 4, '#fff', '#c9cedd')}`), desc: '렌주, 육목, 묘수풀이까지 13가지' },
    bingo2: { name: M.NAMES.bingo2, max: 4, min: 1, icon: svg('<circle cx="15" cy="16" r="13" fill="#5f3dc4"/><circle cx="15" cy="15" r="13" fill="#845ef7"/><circle cx="15" cy="14" r="8" fill="#fff"/><text x="15" y="18.5" text-anchor="middle" font-family="Jua" font-size="12" fill="#5f3dc4">B7</text>'), desc: '라이브, 그림, 계산 빙고까지 10가지' },
    poker2: { name: M.NAMES.poker2, max: 4, min: 1, icon: svg(`<rect x="1" y="1" width="28" height="28" rx="6" fill="#18203f"/><g transform="rotate(-14 11 17)"><rect x="4" y="7" width="13" height="18" rx="2.5" fill="#fff"/><path d="M10.5 11 14 16l-3.500 5L7 16Z" fill="#e03131"/></g><g transform="rotate(12 19 16)"><rect x="13" y="6" width="13" height="18" rx="2.5" fill="#fff" stroke="#18203f"/><path d="M19.500 10c-4 3.500-5 5-5 6.700a2.300 2.300 0 0 0 4.200 1.300l-.7 2.500h3l-.7-2.500a2.300 2.300 0 0 0 4.200-1.300c0-1.700-1-3.200-5-6.700Z" fill="#18203f"/></g>`), desc: '하이로우, 바둑이, 괴물 잡기까지 14가지' },
    holdem2: { name: M.NAMES.holdem2, max: 4, min: 1, icon: svg(`<circle cx="15" cy="15" r="14" fill="#1d45b0"/><circle cx="15" cy="15" r="12" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="6.300 6.260"/><circle cx="15" cy="15" r="8.500" fill="#fff"/><text x="15" y="19.500" text-anchor="middle" font-family="Jua" font-size="12.500" fill="#1d45b0">A</text>`), desc: '오마하, 숏덱, 토너먼트까지 14가지' }
  }, Object.fromEntries(TB.KINDS.map(k => [k, { name: M.NAMES[k], s: TB.META[k].s, max: 4, min: 1, icon: svg(TB.META[k].icon), desc: TB.META[k].desc }])), window.MG.games);
})();
