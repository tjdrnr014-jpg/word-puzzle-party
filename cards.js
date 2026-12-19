// 세븐 포커 · 고스톱. minigames.js와 같은 방식(수 목록을 다시 두어 판을 만든다)으로 MG.games에 더한다.
// 카드는 spec.seed로 섞으므로 모두가 같은 패를 계산한다. spec.opt.bank = { 자리: 칩/돈 } 은 지난 판에서 이어진다.
{
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const won = n => (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('ko-KR');

  // =============== 세븐 포커 ===============
  // 카드 번호 0~51: 숫자 = id>>2 (0=2 … 12=A), 무늬 = id&3
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUITS = ['♠', '♦', '♥', '♣'];
  const HAND_NAMES = ['탑', '원페어', '투페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시'];
  const START = 10000, ANTE = 100, HIDDEN = [0, 1, 6];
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
  function partial(cards) { // 5장 미만: 같은 숫자만 본다
    const r = cards.map(c => c >> 2).sort((a, b) => b - a), cnt = {};
    r.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
    const g = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a);
    const c0 = cnt[g[0]], c1 = cnt[g[1]] || 0;
    if (c0 === 4) return [7, ...g]; if (c0 === 3 && c1 >= 2) return [6, ...g]; if (c0 === 3) return [3, ...g];
    if (c0 === 2 && c1 === 2) return [2, ...g]; if (c0 === 2) return [1, ...g]; return [0, ...r];
  }
  const handName = v => v[0] === 8 && v[1] === 12 ? '로열 스트레이트 플러시' : HAND_NAMES[v[0]];
  const pcard = (c, big) => c < 0 ? `<span class="pc back${big ? ' big' : ''}"></span>` : `<span class="pc s${c & 3}${big ? ' big' : ''}"><b>${RANKS[c >> 2]}</b><i>${SUITS[c & 3]}</i></span>`;

  const poker = {
    name: '세븐 포커', max: 4, min: 2, icon: '♠', desc: '7장 중 좋은 5장으로 겨뤄요', bank: START,
    replay(spec, moves) {
      const pl = spec.pl, n = pl.length, bank = (spec.opt && spec.opt.bank) || {};
      const chips0 = pl.map(s => Math.max(0, Math.floor(+bank[s] >= 0 && bank[s] !== undefined ? +bank[s] : START)));
      const deck = shuffle(Array.from({ length: 52 }, (_, i) => i), rng((spec.seed | 0) + 101));
      const st = {
        hands: pl.map((_, i) => deck.slice(i * 7, i * 7 + 7)), chips0, put: chips0.map(c => Math.min(ANTE, c)), folded: pl.map(() => false),
        round: 0, turn: 0, maxPut: 0, raises: 0, acted: new Set(), over: false, winners: [], delta: pl.map(() => 0), showdown: false, log: '', n: 0
      };
      st.pot = st.put.reduce((a, b) => a + b, 0);
      startRound(st);
      for (const m of moves) { if (st.over || !poker.legal(st, m)) break; pokerMove(st, m); st.n++; }
      st.visible = Math.min(7, 3 + st.round);
      return st;
    },
    legal(st, m) {
      if (st.over) return false;
      if (m === 0 || m === 2) return true;
      return m === 1 && st.raises < 2 && st.maxPut < capOf(st);
    },
    cpu(st) {
      const mine = st.hands[st.turn].slice(0, Math.min(7, 3 + st.round));
      const v = best(mine), call = st.maxPut - st.put[st.turn];
      if (v[0] >= 2 && poker.legal(st, 1) && Math.random() < 0.7) return 1;
      if (v[0] >= 1) return 0;
      if (call === 0) return 0;
      if (st.round < 2 || call <= st.pot / 4 || (v[1] >= 10 && Math.random() < 0.5)) return 0;
      return 2;
    },
    view(st, spec, me, nameOf, colorOf) {
      const vis = Math.min(7, 3 + st.round), pl = spec.pl;
      const others = pl.map((s, i) => i).filter(i => i !== me).map(i => {
        const show = st.over && st.showdown && !st.folded[i];
        const cards = st.hands[i].slice(0, vis).map((c, k) => show || !HIDDEN.includes(k) ? c : -1);
        return `<div class="opp${st.folded[i] ? ' fold' : ''}" style="--pc:${colorOf(pl[i])}"><span class="on">${nameOf(pl[i])}</span><span class="cards">${cards.map(c => pcard(c)).join('')}</span><em>${st.folded[i] ? '다이' : show ? handName(best(st.hands[i])) : ''}</em></div>`;
      }).join('');
      let mine = '';
      if (me >= 0) {
        const cs = st.hands[me].slice(0, vis);
        const v = best(cs);
        mine = `<div class="myhand">${cs.map((c, k) => `<span class="slotc${HIDDEN.includes(k) ? ' hid' : ''}">${pcard(c, true)}</span>`).join('')}</div>
          <p class="hn">내 패: <b>${handName(v)}</b>${st.folded[me] ? ' · 다이' : ''}</p>`;
      }
      let acts = '';
      if (me >= 0 && !st.over && st.turn === me) {
        const call = st.maxPut - st.put[me], half = Math.min(capOf(st), st.maxPut + Math.floor((st.pot + call) / 2)) - st.put[me];
        acts = `<div class="acts"><button class="act" data-mv="0">${call ? '콜 ' + won(call) : '체크'}</button><button class="act hi" data-mv="1" ${poker.legal(st, 1) ? '' : 'disabled'}>하프 ${won(half)}</button><button class="act no" data-mv="2">다이</button></div>`;
      }
      return `<div class="poker"><p class="pot">판돈 <b>${won(st.pot)}</b> · ${Math.min(7, 3 + st.round)}번째 카드</p><div class="opps">${others}</div>${mine}${acts}</div>`;
    },
    rowVal: (st, i) => `${won(st.chips0[i] - st.put[i] + (st.over ? st.delta[i] + st.put[i] : 0))}칩${st.folded[i] ? ' · 다이' : ''}`,
    msg(st, spec, me, nameOf) {
      if (st.over) return null;
      if (st.turn === me) { const call = st.maxPut - st.put[me]; return call ? `내 차례예요. ${won(call)}칩을 받을까요?` : '내 차례예요!'; }
      const la = st.lastAct ? `${nameOf(spec.pl[st.lastAct[0]])} ${st.lastAct[1]} · ` : '';
      return la + `${nameOf(spec.pl[st.turn])} 차례`;
    },
    resultSub(st, spec, nameOf) {
      const rows = spec.pl.map((s, i) => `<div class="rrow"><span>${nameOf(s)}</span><small>${st.folded[i] ? '다이' : st.showdown ? handName(best(st.hands[i])) : ''}</small><b class="${st.delta[i] >= 0 ? 'up' : 'down'}">${st.delta[i] >= 0 ? '+' : ''}${won(st.delta[i])}</b></div>`).join('');
      return `<p class="sub">판돈 ${won(st.pot)}칩</p><div class="rlist2">${rows}</div>`;
    },
    side: () => ''
  };
  function capOf(st) { return Math.min(...st.chips0.filter((_, i) => !st.folded[i])); }
  function alive(st) { return st.folded.map((f, i) => f ? -1 : i).filter(i => i >= 0); }
  function startRound(st) {
    st.maxPut = Math.max(...st.put); st.raises = 0; st.acted = new Set();
    st.turn = alive(st)[0];
    if (st.maxPut >= capOf(st)) nextRound(st); // 더 걸 수 없으면 바로 다음 카드
  }
  function nextRound(st) {
    st.round++;
    if (st.round > 4) { showdown(st); return; }
    startRound(st);
  }
  function pokerMove(st, m) {
    const i = st.turn, call = st.maxPut - st.put[i];
    if (m === 2) {
      st.folded[i] = true; st.lastAct = [i, '다이'];
      const a = alive(st);
      if (a.length === 1) { endFold(st, a[0]); return; }
    } else if (m === 0) { st.put[i] += call; st.acted.add(i); st.lastAct = [i, call ? '콜' : '체크']; }
    else { const to = Math.min(capOf(st), st.maxPut + Math.floor((st.pot + call) / 2)); st.put[i] = to; st.maxPut = to; st.raises++; st.acted = new Set([i]); st.lastAct = [i, '하프']; }
    st.pot = st.put.reduce((a, b) => a + b, 0);
    const a = alive(st);
    if (st.maxPut > capOf(st)) st.maxPut = capOf(st);
    if (a.every(j => st.acted.has(j) && st.put[j] >= st.maxPut) || a.every(j => st.put[j] >= capOf(st))) { nextRound(st); return; }
    const k = a.indexOf(i);
    st.turn = k >= 0 ? a[(k + 1) % a.length] : a.find(j => j > i) ?? a[0];
  }
  function endFold(st, w) {
    st.over = true; st.turn = -1; st.winners = [w];
    st.delta = st.put.map((p, i) => (i === w ? st.pot : 0) - p);
  }
  function showdown(st) {
    st.over = true; st.turn = -1; st.showdown = true; st.round = 4;
    const a = alive(st), vals = a.map(i => best(st.hands[i]));
    let top = vals[0]; vals.forEach(v => { if (cmp(v, top) > 0) top = v; });
    const w = a.filter((_, k) => cmp(vals[k], top) === 0);
    st.winners = w;
    const share = Math.floor(st.pot / w.length), rest = st.pot - share * w.length;
    st.delta = st.put.map((p, i) => (w.includes(i) ? share + (i === w[0] ? rest : 0) : 0) - p);
  }
  // 승자를 자리 번호로 바꿔 준다 (게임 화면이 자리 번호를 쓴다)
  const pokerReplay = poker.replay;
  poker.replay = (spec, moves) => {
    const st = pokerReplay(spec, moves);
    st.winIdx = st.winners; st.winners = st.winners.map(i => spec.pl[i]);
    return st;
  };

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

  Object.assign(window.MG.games, { poker, gostop });
}
