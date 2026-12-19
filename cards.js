// 세븐 포커 · 고스톱. minigames.js와 같은 방식(수 목록을 다시 두어 판을 만든다)으로 MG.games에 더한다.
// 카드는 spec.seed로 섞으므로 모두가 같은 패를 계산한다. spec.opt.bank = { 자리: 칩/돈 } 은 지난 판에서 이어진다.
{
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const won = n => (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('ko-KR');

  // =============== 포커 (세븐 포커 · 텍사스 홀덤) ===============
  // 카드 번호 0~51: 숫자 = id>>2 (0=2 … 12=A), 무늬 = id&3
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUITS = ['♠', '♦', '♥', '♣'];
  const HAND_NAMES = ['하이카드', '원페어', '투페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시'];
  const START = 10000, HIDDEN7 = [0, 1, 6];
  function eval5(cs) {
    const r = cs.map(c => c >> 2).sort((a, b) => b - a), flush = cs.every(c => (c & 3) === (cs[0] & 3));
    const cnt = {}; r.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
    const groups = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a);
    const uniq = [...new Set(r)];
    let straight = -1;
    if (uniq.length === 5) { if (uniq[0] - uniq[4] === 4) straight = uniq[0]; else if (uniq.join() === '12,3,2,1,0') straight = 3; }
    const c0 = cnt[groups[0]], c1 = cnt[groups[1]];
    if (straight >= 0 && flush) return [8, straight];
    if (c0 === 4) return [7, ...groups];
    if (c0 === 3 && c1 === 2) return [6, ...groups];
    if (flush) return [5, ...r];
    if (straight >= 0) return [4, straight];
    if (c0 === 3) return [3, ...groups];
    if (c0 === 2 && c1 === 2) return [2, ...groups];
    if (c0 === 2) return [1, ...groups];
    return [0, ...r];
  }
  const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  function partial(cards) { // 5장 미만: 같은 숫자만 본다
    const r = cards.map(c => c >> 2).sort((a, b) => b - a), cnt = {};
    r.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
    const g = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a);
    const c0 = cnt[g[0]], c1 = cnt[g[1]] || 0;
    if (c0 === 4) return [7, ...g]; if (c0 === 3 && c1 >= 2) return [6, ...g]; if (c0 === 3) return [3, ...g];
    if (c0 === 2 && c1 === 2) return [2, ...g]; if (c0 === 2) return [1, ...g]; return [0, ...r];
  }
  function best(cards) { // 5장 미만은 같은 숫자만, 6~7장은 가장 좋은 5장
    const n = cards.length;
    if (n < 5) return partial(cards);
    if (n === 5) return eval5(cards);
    let b = null;
    const pick = five => { const v = eval5(five); if (!b || cmp(v, b) > 0) b = v; };
    if (n === 6) for (let a = 0; a < 6; a++) pick(cards.filter((_, i) => i !== a));
    else for (let a = 0; a < n; a++) for (let c = a + 1; c < n; c++) pick(cards.filter((_, i) => i !== a && i !== c));
    return b;
  }
  const handName = v => v[0] === 8 && v[1] === 12 ? '로열 스트레이트 플러시' : HAND_NAMES[v[0]];
  const pcard = (c, cls = '') => c < 0 ? `<span class="pc back ${cls}"></span>` : `<span class="pc s${c & 3} ${cls}"><b>${RANKS[c >> 2]}</b><i>${SUITS[c & 3]}</i></span>`;
  const short = n => n >= 10000 ? (Math.floor(n / 10000) + '만' + (n % 10000 ? ' ' + (n % 10000).toLocaleString('ko-KR') : '')) : n.toLocaleString('ko-KR');

  // 세븐 포커와 홀덤이 같이 쓰는 베팅 규칙 (체크/콜 · 하프 · 다이). 베팅은 가장 적은 칩을 가진 사람 한도까지만.
  function makePoker(cfg) {
    const capOf = st => Math.min(...st.chips0.filter((_, i) => !st.folded[i]));
    const alive = st => st.folded.map((f, i) => f ? -1 : i).filter(i => i >= 0);
    const nextAlive = (st, from) => { for (let k = 0; k < st.n; k++) { const j = (from + k) % st.n; if (!st.folded[j]) return j; } return -1; };
    function startRound(st) {
      st.maxPut = Math.max(...st.put); st.raises = 0; st.acted = new Set();
      st.acts = st.acts.map(a => a === '다이' ? a : '');
      st.turn = nextAlive(st, cfg.first(st));
      if (st.maxPut >= capOf(st)) nextRound(st); // 더 걸 수 없으면 바로 다음으로
    }
    function nextRound(st) { st.round++; if (st.round >= cfg.rounds) showdown(st); else startRound(st); }
    function endFold(st, w) { st.over = true; st.turn = -1; st.win = [w]; st.delta = st.put.map((p, i) => (i === w ? st.pot : 0) - p); }
    function showdown(st) {
      st.over = true; st.turn = -1; st.showdown = true; st.round = cfg.rounds - 1;
      const a = alive(st), vals = a.map(i => cfg.final(st, i));
      let top = vals[0]; vals.forEach(v => { if (cmp(v, top) > 0) top = v; });
      const w = a.filter((_, k) => cmp(vals[k], top) === 0);
      st.win = w;
      const share = Math.floor(st.pot / w.length), rest = st.pot - share * w.length;
      st.delta = st.put.map((p, i) => (w.includes(i) ? share + (i === w[0] ? rest : 0) : 0) - p);
    }
    function move(st, m) {
      const i = st.turn, call = st.maxPut - st.put[i];
      if (m === 2) {
        st.folded[i] = true; st.acts[i] = '다이';
        const a = alive(st);
        if (a.length === 1) { endFold(st, a[0]); return; }
      } else if (m === 0) { st.put[i] += call; st.acted.add(i); st.acts[i] = call ? '콜' : '체크'; }
      else { const to = Math.min(capOf(st), st.maxPut + Math.floor((st.pot + call) / 2)); st.put[i] = to; st.maxPut = to; st.raises++; st.acted = new Set([i]); st.acts[i] = '하프'; }
      st.pot = st.put.reduce((a, b) => a + b, 0);
      const a = alive(st), cap = capOf(st);
      if (st.maxPut > cap) st.maxPut = cap;
      if (a.every(j => st.acted.has(j) && st.put[j] >= st.maxPut) || a.every(j => st.put[j] >= cap)) { nextRound(st); return; }
      st.turn = nextAlive(st, i + 1);
    }
    const G = {
      name: cfg.name, max: 4, min: 2, icon: cfg.icon, desc: cfg.desc, bank: START, minBank: cfg.minBank, table: true,
      replay(spec, moves) {
        const pl = spec.pl, n = pl.length, bank = (spec.opt && spec.opt.bank) || {};
        const chips0 = pl.map(s => Math.max(0, Math.round(bank[s] !== undefined && isFinite(+bank[s]) ? +bank[s] : START)));
        const deck = shuffle(Array.from({ length: 52 }, (_, i) => i), rng((spec.seed | 0) + cfg.salt));
        const st = { n, chips0, put: pl.map(() => 0), folded: pl.map(() => false), acts: pl.map(() => ''), round: 0, turn: 0, maxPut: 0, raises: 0, acted: new Set(),
          over: false, win: [], winners: [], delta: pl.map(() => 0), showdown: false, steps: 0 };
        cfg.deal(st, deck);
        st.pot = st.put.reduce((a, b) => a + b, 0);
        startRound(st);
        for (const m of moves) { if (st.over || !G.legal(st, m)) break; move(st, m); st.steps++; }
        st.winners = st.win.map(i => pl[i]);
        return st;
      },
      legal(st, m) {
        if (st.over) return false;
        if (m === 0 || m === 2) return true;
        return m === 1 && st.raises < 2 && st.maxPut < capOf(st);
      },
      cpu(st) {
        const i = st.turn, v = cfg.strength(st, i), call = st.maxPut - st.put[i];
        if (v >= 2 && G.legal(st, 1) && Math.random() < 0.7) return 1;
        if (v >= 1) return 0;
        if (call === 0) return 0;
        if (call <= st.pot / 3 || Math.random() < 0.25) return 0;
        return 2;
      },
      rowVal: (st, i) => short(st.chips0[i] - st.put[i] + (st.over ? st.delta[i] + st.put[i] : 0)) + '칩',
      halfAmt: st => Math.min(capOf(st), st.maxPut + Math.floor((st.pot + st.maxPut - st.put[st.turn]) / 2)) - st.put[st.turn],
      // 파란 타원 테이블
      table(st, spec, me, ctx) {
        const pl = spec.pl, n = pl.length, bottom = me >= 0 ? me : 0;
        const others = []; for (let k = 1; k < n; k++) others.push((bottom + k) % n);
        const pos = others.length === 1 ? ['top'] : others.length === 2 ? ['left', 'right'] : ['left', 'top', 'right'];
        const chips = i => st.chips0[i] - st.put[i] + (st.over ? st.delta[i] + st.put[i] : 0);
        const seat = (i, p) => {
          const show = st.over && st.showdown && !st.folded[i];
          const cards = cfg.seatCards(st, i, show).map(c => pcard(c, 'sm')).join('');
          const won = st.over && st.win.includes(i);
          return `<div class="seat ${p}${st.turn === i ? ' turn' : ''}${st.folded[i] ? ' fold' : ''}${won ? ' won' : ''}" style="--pc:${ctx.colorOf(pl[i])}">
            ${st.acts[i] ? `<span class="bub${st.acts[i] === '다이' ? ' no' : ''}">${st.acts[i]}</span>` : ''}
            <div class="avrow"><div class="av">${ctx.nameOf(pl[i]).slice(0, 1)}</div>${i === 0 ? '<i class="dl">D</i>' : ''}</div>
            <div class="sc">${cards}</div>
            <b class="nm">${ctx.nameOf(pl[i])}</b><span class="chp">${short(chips(i))}</span>
            ${show ? `<em class="hnm">${handName(cfg.final(st, i))}</em>` : ''}
          </div>`;
        };
        const meCards = cfg.myCards(st, bottom, me >= 0 || (st.over && st.showdown && !st.folded[bottom]));
        const meName = me >= 0 ? handName(cfg.final(st, bottom, true)) : '';
        let acts = '';
        if (me >= 0 && !st.over && st.turn === me) {
          const call = st.maxPut - st.put[me];
          acts = `<div class="acts pacts"><button class="act" data-mv="0">${call ? '콜 ' + short(call) : '체크'}</button><button class="act hi" data-mv="1" ${G.legal(st, 1) ? '' : 'disabled'}>하프 ${short(G.halfAmt(st))}</button><button class="act no" data-mv="2">다이</button></div>`;
        } else acts = `<div class="acts pacts wait"><span>${esc(ctx.msg || '')}</span></div>`;
        return `<div class="ptable"><div class="oval"></div>
          ${others.map((i, k) => seat(i, pos[k])).join('')}
          <div class="pcenter"><span class="potl">POT</span><b class="potv">${short(st.pot)}</b>
            <div class="board">${cfg.board(st)}</div><small>${cfg.info(st)}</small></div>
          <div class="mezone${st.turn === bottom ? ' turn' : ''}${st.folded[bottom] ? ' fold' : ''}" style="--pc:${ctx.colorOf(pl[bottom])}">
            <div class="meinfo">${st.acts[bottom] ? `<span class="bub${st.acts[bottom] === '다이' ? ' no' : ''}">${st.acts[bottom]}</span>` : ''}<div class="av big">${ctx.nameOf(pl[bottom]).slice(0, 1)}</div>${bottom === 0 ? '<i class="dl">D</i>' : ''}<b class="nm">${ctx.nameOf(pl[bottom])}</b><span class="chp">${short(chips(bottom))}</span></div>
            <div class="mec"><div class="mecards">${meCards.map(([c, hid]) => `<span class="slotc${hid ? ' hid' : ''}">${pcard(c, 'big')}</span>`).join('')}</div><p class="hn">${meName}</p></div>
          </div>
          ${acts}
        </div>`;
      },
      msg(st, spec, me, nameOf) {
        if (st.over) return null;
        if (st.turn === me) { const call = st.maxPut - st.put[me]; return call ? `내 차례예요. ${short(call)}칩을 받을까요?` : '내 차례예요!'; }
        return `${nameOf(spec.pl[st.turn])} 차례예요…`;
      },
      resultSub(st, spec, nameOf) {
        const rows = spec.pl.map((s, i) => `<div class="rrow"><span>${nameOf(s)}</span><small>${st.folded[i] ? '다이' : st.showdown ? handName(cfg.final(st, i)) : ''}</small><b class="${st.delta[i] >= 0 ? 'up' : 'down'}">${st.delta[i] >= 0 ? '+' : ''}${short(Math.abs(st.delta[i])).replace(/^/, st.delta[i] < 0 ? '-' : '')}</b></div>`).join('');
        return `<p class="sub">판돈 ${short(st.pot)}칩</p><div class="rlist2">${rows}</div>`;
      },
      side: () => ''
    };
    return G;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 세븐 포커: 앤티 100, 3장(2장 숨김) 받고 4·5·6구는 펼쳐서, 7구는 숨겨서. 카드를 받을 때마다 베팅
  const poker = makePoker({
    name: '세븐 포커', icon: '♠', desc: '7장 중 좋은 5장으로 겨뤄요', salt: 101, rounds: 5, minBank: 100,
    deal(st, deck) { st.hands = st.chips0.map((_, i) => deck.slice(i * 7, i * 7 + 7)); st.put = st.chips0.map(c => Math.min(100, c)); },
    first: st => 0,
    vis: st => Math.min(7, 3 + st.round),
    final(st, i, partialOk) { return best(st.hands[i].slice(0, st.over ? 7 : Math.min(7, 3 + st.round))); },
    strength(st, i) { return best(st.hands[i].slice(0, Math.min(7, 3 + st.round)))[0]; },
    seatCards(st, i, show) { const v = Math.min(7, 3 + st.round); return st.hands[i].slice(0, v).map((c, k) => show || !HIDDEN7.includes(k) ? c : -1); },
    myCards(st, i, see) { const v = Math.min(7, 3 + st.round); return st.hands[i].slice(0, v).map((c, k) => [see ? c : (HIDDEN7.includes(k) ? -1 : c), HIDDEN7.includes(k)]); },
    board: st => '',
    info: st => `${Math.min(7, 3 + st.round)}구 · 앤티 100`
  });
  // 텍사스 홀덤: 블라인드 100/200, 개인 카드 2장 + 공용 카드 5장 (플랍 3 · 턴 1 · 리버 1)
  const BOARD_SHOWN = [0, 3, 4, 5];
  const holdem = makePoker({
    name: '텍사스 홀덤', icon: '♦', desc: '내 2장 + 공용 5장으로 겨뤄요', salt: 303, rounds: 4, minBank: 200,
    deal(st, deck) {
      const n = st.n;
      st.hands = st.chips0.map((_, i) => deck.slice(i * 2, i * 2 + 2));
      st.boardCards = deck.slice(n * 2, n * 2 + 5);
      st.sb = n === 2 ? 0 : 1; st.bb = n === 2 ? 1 : 2;
      st.put[st.sb] = Math.min(100, st.chips0[st.sb]); st.put[st.bb] = Math.min(200, st.chips0[st.bb]);
      st.acts[st.sb] = 'SB'; st.acts[st.bb] = 'BB';
    },
    first: st => st.round === 0 ? (st.n === 2 ? 0 : 3 % st.n) : (st.n === 2 ? 1 : 1),
    final(st, i) { const shown = st.over && st.showdown ? 5 : BOARD_SHOWN[Math.min(3, st.round)]; return best(st.hands[i].concat(st.boardCards.slice(0, shown))); },
    strength(st, i) {
      const h = st.hands[i];
      if (st.round === 0) { const a = h[0] >> 2, b = h[1] >> 2; return a === b ? 2 : (Math.max(a, b) >= 11 ? 1 : 0); }
      return best(h.concat(st.boardCards.slice(0, BOARD_SHOWN[st.round])))[0];
    },
    seatCards: (st, i, show) => st.hands[i].map(c => show ? c : -1),
    myCards: (st, i, see) => st.hands[i].map(c => [see ? c : -1, false]),
    board(st) { const k = st.over && st.showdown ? 5 : BOARD_SHOWN[Math.min(3, st.round)]; return st.boardCards.map((c, j) => j < k ? pcard(c, 'md') : '<span class="pc slot md"></span>').join(''); },
    info: st => '블라인드 100 / 200'
  });

  // =============== 고스톱 ===============
  // 화투 0~47: 월 = (id>>2)+1, 48·49 = 조커(쌍피)
  const T = [ // 각 월의 네 장: G 광, Y 열끗, Dh 홍단, Db 청단, Dc 초단, D 띠, P 피, PP 쌍피
    ['G', 'Dh', 'P', 'P'], ['Y', 'Dh', 'P', 'P'], ['G', 'Dh', 'P', 'P'], ['Y', 'Dc', 'P', 'P'], ['Y', 'Dc', 'P', 'P'], ['Y', 'Db', 'P', 'P'],
    ['Y', 'Dc', 'P', 'P'], ['G', 'Y', 'P', 'P'], ['Y', 'Db', 'P', 'P'], ['Y', 'Db', 'P', 'P'], ['G', 'PP', 'P', 'P'], ['G', 'Y', 'D', 'PP']];
  const GODORI = [4, 12, 29], RAIN = 44;
  const isJ = c => c >= 48;
  const month = c => isJ(c) ? 0 : (c >> 2) + 1;
  const typ = c => isJ(c) ? 'PP' : T[c >> 2][c & 3];
  const piVal = c => typ(c) === 'PP' ? 2 : typ(c) === 'P' ? 1 : 0;
  const cval = c => { const t = typ(c); return t === 'G' ? 5 : GODORI.includes(c) ? 4.5 : t === 'Y' ? 4 : t[0] === 'D' ? 3 : t === 'PP' ? 2.5 : 1; };
  function gsScore(cap) {
    const g = cap.filter(c => typ(c) === 'G'), y = cap.filter(c => typ(c) === 'Y'), d = cap.filter(c => typ(c)[0] === 'D');
    const piN = cap.reduce((a, c) => a + piVal(c), 0);
    let gw = 0;
    if (g.length === 3) gw = g.includes(RAIN) ? 2 : 3; else if (g.length === 4) gw = 4; else if (g.length >= 5) gw = 15;
    let ye = y.length >= 5 ? y.length - 4 : 0;
    if (GODORI.every(c => cap.includes(c))) ye += 5;
    let tt = d.length >= 5 ? d.length - 4 : 0;
    for (const k of ['Dh', 'Db', 'Dc']) if (d.filter(c => typ(c) === k).length === 3) tt += 3;
    const pi = piN >= 10 ? piN - 9 : 0;
    return { total: gw + ye + tt + pi, gw, ye, tt, pi, piN, gN: g.length, yN: y.length, dN: d.length };
  }
  const bestOf = cs => cs.slice().sort((a, b) => cval(b) - cval(a))[0];

  const gostop = {
    name: '고스톱', max: 4, min: 2, icon: '🎴', desc: '2명은 맞고, 4명이면 한 명은 광팔이', bank: 0,
    replay(spec, moves) {
      const pl = spec.pl, n = pl.length, gw = n === 4 ? 3 : -1, act = pl.map((_, i) => i).filter(i => i !== gw);
      const point = 100, goal = act.length === 2 ? 7 : 3;
      const deck = shuffle(Array.from({ length: 50 }, (_, i) => i), rng((spec.seed | 0) + 202));
      const per = act.length === 2 ? 10 : 7, fl = act.length === 2 ? 8 : 6;
      const hands = pl.map(() => []);
      let pos = 0;
      for (const i of act) { hands[i] = deck.slice(pos, pos + per).sort((a, b) => a - b); pos += per; }
      const floor = deck.slice(pos, pos + fl); pos += fl;
      const gwHand = gw >= 0 ? deck.slice(pos, pos + 7).sort((a, b) => a - b) : []; pos += gwHand.length;
      const st = { pl, gw, act, hands, floor, pile: deck.slice(pos), pi: 0, cap: pl.map(() => []), turn: act[0], wait: false, go: pl.map(() => 0), goScore: pl.map(() => 0),
        over: false, winners: [], delta: pl.map(() => 0), log: '', point, goal, gwHand, gwPay: 0, n: 0, res: null,
        bank0: pl.map(s => { const b = spec.opt && spec.opt.bank; return b && isFinite(+b[s]) ? Math.round(+b[s]) : 0; }) };
      // 바닥에 깔린 조커는 선이 가져가고 한 장 더 깐다
      for (let k = 0; k < st.floor.length; k++) while (isJ(st.floor[k]) && st.pi < st.pile.length) { st.cap[act[0]].push(st.floor[k]); st.floor[k] = st.pile[st.pi++]; }
      // 광팔이: 손에 든 광 · 쌍피 · 조커 한 장마다 5점씩 (점 100원이면 500원) 세 명이 모두 준다
      if (gw >= 0) {
        const cnt = gwHand.filter(c => typ(c) === 'G' || typ(c) === 'PP').length;
        st.gwPay = cnt * 5 * point;
        act.forEach(i => { st.delta[i] -= st.gwPay; }); st.delta[gw] += st.gwPay * act.length;
      }
      for (const m of moves) { if (st.over || !gostop.legal(st, m)) break; gsMove(st, m); st.n++; }
      st.winners = st.winIdx ? st.winIdx.map(i => pl[i]) : [];
      return st;
    },
    legal(st, m) {
      if (st.over) return false;
      if (st.wait) return m === 100 || m === 101;
      return st.hands[st.turn].includes(m);
    },
    cpu(st) {
      const p = st.turn;
      if (st.wait) return st.hands[p].length >= 3 && gsScore(st.cap[p]).total < st.goal + 3 && Math.random() < 0.6 ? 100 : 101;
      let bm = st.hands[p][0], bs = -1e9;
      for (const c of st.hands[p]) {
        let s;
        if (isJ(c)) s = 3;
        else { const mt = st.floor.filter(f => month(f) === month(c)); s = mt.length === 3 ? 20 : mt.length ? cval(c) + cval(bestOf(mt)) : -cval(c); }
        s += Math.random() * 0.3;
        if (s > bs) { bs = s; bm = c; }
      }
      return bm;
    },
    view(st, spec, me, nameOf, colorOf) {
      const floor = st.floor.slice().sort((a, b) => month(a) - month(b));
      const mine = me >= 0 && me !== st.gw;
      const hand = mine ? st.hands[me] : [];
      const fm = new Set(st.floor.map(month));
      const capRow = i => { const c = st.cap[i]; const s = gsScore(c); const grp = k => c.filter(x => k === 'D' ? typ(x)[0] === 'D' : k === 'P' ? piVal(x) > 0 : typ(x) === k); return `<div class="caps">${['G', 'Y', 'D', 'P'].map(k => { const g = grp(k); return g.length ? `<span class="cg">${g.map(x => hw(x, 's')).join('')}<em>${k === 'P' ? s.piN : g.length}</em></span>` : ''; }).join('')}<b>${s.total}점</b></div>`; };
      let top = '';
      if (st.gw >= 0) top = `<p class="gwline">광팔이 <b>${nameOf(spec.pl[st.gw])}</b>: ${st.gwHand.filter(c => typ(c) === 'G' || typ(c) === 'PP').length}장 → ${won(st.gwPay)}원씩 받았어요</p>`;
      const opps = st.act.filter(i => i !== me).map(i => `<div class="gopp" style="--pc:${colorOf(spec.pl[i])}"><span class="on">${nameOf(spec.pl[i])}${st.go[i] ? ` <em>${st.go[i]}고</em>` : ''}</span><span class="hc">손 ${st.hands[i].length}</span>${capRow(i)}</div>`).join('');
      let goUI = '';
      if (mine && st.wait && st.turn === me && !st.over) goUI = `<div class="acts"><button class="act hi" data-mv="100">고!</button><button class="act" data-mv="101">스톱</button></div>`;
      return `<div class="gs">${top}<div class="gopps">${opps}</div>
        <div class="floor">${floor.map(c => hw(c)).join('')}<span class="pile">더미<br>${st.pile.length - st.pi}</span></div>
        ${mine ? `<div class="mycap">${capRow(me)}</div>${goUI || `<div class="ghand">${hand.map(c => `<button class="hwb${fm.has(month(c)) || isJ(c) ? ' match' : ''}" data-mv="${c}">${hw(c)}</button>`).join('')}</div>`}` : ''}</div>`;
    },
    rowVal: (st, i) => (i === st.gw ? '광팔이' : `${gsScore(st.cap[i]).total}점${st.go[i] ? ' · ' + st.go[i] + '고' : ''}`) + ` · ${won(st.bank0[i] + st.delta[i])}원`,
    msg(st, spec, me, nameOf) {
      if (st.over) return null;
      if (st.wait) return st.turn === me ? `${gsScore(st.cap[me]).total}점이에요. 고? 스톱?` : `${nameOf(spec.pl[st.turn])} 고/스톱 고르는 중…`;
      const lg = st.log ? st.log + ' · ' : '';
      return lg + (st.turn === me ? '내 차례예요. 낼 패를 누르세요!' : `${nameOf(spec.pl[st.turn])} 차례`);
    },
    resultSub(st, spec, nameOf) {
      const rows = spec.pl.map((s, i) => `<div class="rrow"><span>${nameOf(s)}${i === st.gw ? ' (광팔이)' : ''}</span><small>${st.res && st.res.notes[i] ? st.res.notes[i] : ''}</small><b class="${st.delta[i] >= 0 ? 'up' : 'down'}">${st.delta[i] >= 0 ? '+' : ''}${won(st.delta[i])}원</b></div>`).join('');
      return `<p class="sub">${st.res ? `${st.res.score}점${st.res.go ? ' · ' + st.res.go + '고' : ''} · 점 100원` : '나가리 (아무도 못 났어요)'}</p><div class="rlist2">${rows}</div>`;
    },
    side: () => ''
  };
  function hw(c, size) {
    const t = typ(c), m = month(c);
    const lab = isJ(c) ? '조커' : t === 'G' ? (c === RAIN ? '비광' : '光') : t === 'Y' ? (GODORI.includes(c) ? '새' : '열') : t === 'Dh' ? '홍단' : t === 'Db' ? '청단' : t === 'Dc' ? '초단' : t === 'D' ? '띠' : t === 'PP' ? '쌍피' : '피';
    return `<span class="hw t${t}${size ? ' ' + size : ''}${isJ(c) ? ' jk' : ''}"><b>${isJ(c) ? '★' : m}</b><i>${lab}</i></span>`;
  }
  const take = (st, c) => { const k = st.floor.indexOf(c); if (k >= 0) st.floor.splice(k, 1); };
  function gsMove(st, m) {
    const p = st.turn;
    if (st.wait) {
      st.wait = false;
      if (m === 101) { finish(st, p); return; }
      st.go[p]++; st.goScore[p] = gsScore(st.cap[p]).total; st.log = `${st.go[p]}고!`;
      advance(st, p); return;
    }
    st.hands[p].splice(st.hands[p].indexOf(m), 1);
    const got = [], ev = [];
    let steal = 0, pm = -1, ps = -1, pend = null, mt = [];
    if (isJ(m)) { st.cap[p].push(m); ev.push('조커'); }
    else {
      pm = month(m); mt = st.floor.filter(c => month(c) === pm);
      if (mt.length === 0) { st.floor.push(m); ps = 0; }
      else if (mt.length === 1) { ps = 1; pend = [m, mt[0]]; }
      else if (mt.length === 2) { ps = 2; pend = [m, bestOf(mt)]; }
      else { mt.forEach(c => take(st, c)); got.push(m, ...mt); steal++; ev.push('네 장 먹기'); ps = 3; }
    }
    // 더미에서 한 장 뒤집기 (조커는 가져가고 한 장 더)
    let f = null;
    while (st.pi < st.pile.length) { const x = st.pile[st.pi++]; if (isJ(x)) { st.cap[p].push(x); ev.push('조커'); continue; } f = x; break; }
    if (f !== null) {
      const fm = month(f);
      if (fm === pm && ps >= 0 && ps <= 2) {
        if (ps === 0) { take(st, m); got.push(m, f); steal++; ev.push('쪽'); }
        else if (ps === 1) { st.floor.push(m, f); pend = null; ev.push('뻑'); }
        else { mt.forEach(c => take(st, c)); got.push(m, ...mt, f); pend = null; steal++; ev.push('따닥'); }
      } else {
        const fmt = st.floor.filter(c => month(c) === fm && !(pend && c === pend[1]));
        if (fmt.length === 0) st.floor.push(f);
        else if (fmt.length === 3) { fmt.forEach(c => take(st, c)); got.push(f, ...fmt); steal++; ev.push('네 장 먹기'); }
        else { const b = bestOf(fmt); take(st, b); got.push(f, b); }
      }
    }
    if (pend) { take(st, pend[1]); got.push(...pend); }
    st.cap[p].push(...got);
    if (!st.floor.length && st.pi < st.pile.length) { steal++; ev.push('쓸'); }
    if (steal) {
      for (const q of st.act) {
        if (q === p) continue;
        for (let k = 0; k < steal; k++) {
          const c = st.cap[q].find(x => typ(x) === 'P') ?? st.cap[q].find(x => piVal(x) > 0);
          if (c === undefined) break;
          st.cap[q].splice(st.cap[q].indexOf(c), 1); st.cap[p].push(c);
        }
      }
      ev.push(`피 ${steal}장씩 가져옴`);
    }
    st.log = ev.join(' · ');
    const s = gsScore(st.cap[p]).total;
    if (s >= st.goal && s > st.goScore[p]) {
      if (!st.hands[p].length) { finish(st, p); return; }
      st.wait = true; return;
    }
    advance(st, p);
  }
  function advance(st, p) {
    const k = st.act.indexOf(p);
    for (let j = 1; j <= st.act.length; j++) {
      const q = st.act[(k + j) % st.act.length];
      if (st.hands[q].length) { st.turn = q; return; }
    }
    st.over = true; st.turn = -1; st.winIdx = []; st.log = '나가리';
  }
  function finish(st, w) {
    st.over = true; st.turn = -1; st.winIdx = [w];
    const s = gsScore(st.cap[w]), g = st.go[w];
    let base = s.total;
    if (g === 1) base += 1; else if (g === 2) base += 2; else if (g >= 3) base = (base + 2) * 2 ** (g - 2);
    const notes = st.pl.map(() => '');
    const pay = {};
    for (const l of st.act) {
      if (l === w) continue;
      const ls = gsScore(st.cap[l]);
      let mult = 1; const tag = [];
      if (s.pi > 0 && ls.piN <= 5) { mult *= 2; tag.push('피박'); }
      if (s.gw > 0 && ls.gN === 0) { mult *= 2; tag.push('광박'); }
      pay[l] = base * mult * st.point; notes[l] = tag.join(' ');
    }
    // 고박: 고를 했던 사람이 지면 진 사람 몫을 혼자 다 낸다
    const goer = st.act.find(l => l !== w && st.go[l] > 0);
    const total = Object.values(pay).reduce((a, b) => a + b, 0);
    if (goer !== undefined) { for (const l in pay) pay[l] = 0; pay[goer] = total; notes[goer] = (notes[goer] + ' 고박').trim(); }
    for (const l in pay) { st.delta[l] -= pay[l]; st.delta[w] += pay[l]; }
    notes[w] = '승리';
    st.res = { score: base, go: g, notes };
    st.log = '스톱!';
  }

  // 화투 그림 (직접 그린 간단한 그림: 월마다 식물, 광·열끗·띠·쌍피 표시)
  const PLANT = ['🌲', '🌺', '🌸', '🌿', '🌷', '🌹', '🍂', '🌾', '🌼', '🍁', '🍃', '☔'];
  const GWANG = { 0: '🦢', 8: '🎏', 28: '🌕', 40: '🦚', 44: '☂️' };
  const ANIMAL = { 4: '🐦', 12: '🐦', 16: '🌉', 20: '🦋', 24: '🐗', 29: '🕊️', 32: '🍶', 36: '🦌', 45: '🐦' };
  function hwArt(c, cls = '') {
    if (isJ(c)) return `<span class="hc jk ${cls}"><b class="mo">★</b><i class="pp">2</i><small>조커</small></span>`;
    const t = typ(c), m = month(c), pl = PLANT[m - 1];
    let body;
    if (t === 'G') body = `<b class="mo">${GWANG[c]}</b><i class="gw">光</i><span class="pl">${pl}</span>`;
    else if (t === 'Y') body = `<b class="mo">${ANIMAL[c]}</b><span class="pl">${pl}</span>`;
    else if (t[0] === 'D') body = `<span class="rib ${t}">${t === 'Dh' ? '홍단' : t === 'Db' ? '청단' : ''}</span><span class="pl r">${pl}</span>`;
    else body = `<b class="mo p">${pl}</b>${t === 'PP' ? '<i class="pp">2</i>' : ''}`;
    return `<span class="hc t${t} ${cls}"><em class="mn">${m}</em>${body}</span>`;
  }
  // 먹은 패: 광 · 열끗 · 띠 · 피 묶음
  function capHTML(cap, size) {
    const grp = [cap.filter(c => typ(c) === 'G'), cap.filter(c => typ(c) === 'Y'), cap.filter(c => typ(c)[0] === 'D'), cap.filter(c => piVal(c) > 0)];
    const s = gsScore(cap);
    const cnt = [s.gN, s.yN, s.dN, s.piN];
    return grp.map((g, k) => g.length ? `<span class="cgrp">${g.map(c => hwArt(c, size)).join('')}<em>${cnt[k]}</em></span>` : '').join('');
  }
  function gsTable(st, spec, me, ctx) {
    const pl = spec.pl, mine = me >= 0 && me !== st.gw;
    const opps = st.act.filter(i => i !== me);
    const panel = (i, isMe) => {
      const s = gsScore(st.cap[i]);
      return `<div class="gpanel${st.turn === i ? ' turn' : ''}${isMe ? ' me' : ''}" style="--pc:${ctx.colorOf(pl[i])}">
        <div class="gph">${i === st.act[0] ? '<em class="sun">선</em>' : ''}<b class="nm">${ctx.nameOf(pl[i])}${isMe ? '(나)' : ''}</b><b class="pt">${s.total}점</b>${st.go[i] ? `<em class="go">${st.go[i]}고</em>` : ''}${isMe ? '' : `<span class="backs">${'<i></i>'.repeat(Math.min(st.hands[i].length, 10))}</span>`}</div>
        <div class="gcap">${capHTML(st.cap[i], 'xs')}</div>
      </div>`;
    };
    // 바닥: 같은 월끼리 겹쳐 놓고 더미를 가운데에
    const byM = {};
    st.floor.forEach(c => { (byM[month(c)] = byM[month(c)] || []).push(c); });
    const groups = Object.keys(byM).sort((a, b) => a - b).map(m => `<span class="fgrp">${byM[m].map(c => hwArt(c, 'md')).join('')}</span>`);
    const half = Math.ceil(groups.length / 2);
    const hand = mine ? st.hands[me] : [];
    const fm = new Set(st.floor.map(month));
    const goUI = mine && st.wait && st.turn === me && !st.over ? `<div class="gogo"><p>${gsScore(st.cap[me]).total}점! 어떻게 할까요?</p><div class="acts"><button class="act hi" data-mv="100">고!</button><button class="act" data-mv="101">스톱</button></div></div>` : '';
    const gwText = st.gw >= 0 ? ` · 광팔이 ${ctx.nameOf(pl[st.gw])} +${won(st.gwPay * st.act.length)}` : '';
    const money = i => won(st.bank0[i] + st.delta[i]);
    return `<div class="gtable">
      <div class="gbar">더미 ${st.pile.length - st.pi} · ${st.goal}점 · 선 ${ctx.nameOf(pl[st.act[0]])}${gwText}</div>
      <div class="gopps c${opps.length}">${opps.map(i => panel(i, false)).join('')}</div>
      <div class="gfloor"><div class="fside">${groups.slice(0, half).join('')}</div><div class="deck"><span>${st.pile.length - st.pi}</span></div><div class="fside">${groups.slice(half).join('')}</div>
        <p class="glog">${esc(ctx.msg || '')}</p>${goUI}</div>
      ${mine ? `<div class="gbottom">${panel(me, true)}<div class="ghand2 n${hand.length > 8 ? 5 : 4}">${hand.map(c => `<button class="hcb${fm.has(month(c)) || isJ(c) ? ' match' : ''}" data-mv="${c}">${hwArt(c)}</button>`).join('')}</div></div>` : ''}
      <div class="gmoney">${st.act.map(i => `<span style="--pc:${ctx.colorOf(pl[i])}">${ctx.nameOf(pl[i])} ${money(i)}원</span>`).join('')}${st.gw >= 0 ? `<span style="--pc:${ctx.colorOf(pl[st.gw])}">${ctx.nameOf(pl[st.gw])}(광팔이) ${money(st.gw)}원</span>` : ''}</div>
    </div>`;
  }
  gostop.table = gsTable;
  Object.assign(window.MG.games, { poker, holdem, gostop });
}
