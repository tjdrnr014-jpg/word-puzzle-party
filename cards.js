// 고스톱. minigames.js와 같은 방식(수 목록을 다시 두어 판을 만든다)으로 MG.games에 더한다.
// 카드는 spec.seed로 섞으므로 모두가 같은 패를 계산한다. spec.opt.bank = { 자리: 칩/돈 } 은 지난 판에서 이어진다.
{
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const won = n => (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('ko-KR');
  // 턴 타이머 표시: 차례인 사람 프로필 아래 게이지 + (다른 사람이면) "고민 중..."
  const tgauge = (st, i, me) => st.turn === i && !st.over ? `<i class="tgauge"></i>${i !== me ? '<em class="think">고민 중...</em>' : ''}` : '';

  // ---- 공통 연출 속도 (MG.fx) ----
  // speed 가 클수록 빠르다. 모든 연출 시간은 MG.fx.ms(기본ms) 로 계산한다. (기본 1.5초 = ms(1500))
  // 설정 UI 는 MG.fx.set(값) 을 부르면 되고, 값은 localStorage 'nmpz:fxspeed' 에 저장된다.
  const FX_KEY = 'nmpz:fxspeed';
  const fx = window.MG.fx = window.MG.fx || (() => {
    let sp = 1;
    try { const v = parseFloat(localStorage.getItem(FX_KEY)); if (isFinite(v) && v >= 0.5 && v <= 3) sp = v; } catch {}
    return {
      speed: sp,
      steps: [[0.5, '아주 느리게'], [0.75, '느리게'], [1, '보통'], [1.5, '빠르게'], [2, '아주 빠르게']],
      set(v) { v = Math.max(0.5, Math.min(3, +v || 1)); this.speed = v; try { localStorage.setItem(FX_KEY, String(v)); } catch {} return v; },
      ms(base) { return Math.round(base / this.speed); },
      label() { const f = this.steps.find(x => x[0] === this.speed); return f ? f[1] : this.speed + '배'; }
    };
  })();

  const short = n => n >= 10000 ? (Math.floor(n / 10000) + '만' + (n % 10000 ? ' ' + (n % 10000).toLocaleString('ko-KR') : '')) : n.toLocaleString('ko-KR');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // =============== 고스톱 (2인 맞고 / 3인 고스톱 / 4인 광팔이 정식 룰) ===============
  // 화투 0~47: 월 = (id>>2)+1, 48·49 = 조커(쌍피)
  const START = 1000000; // 시작 돈
  const T = [
    ['G', 'Dh', 'P', 'P'], ['Y', 'Dh', 'P', 'P'], ['G', 'Dh', 'P', 'P'], ['Y', 'Dc', 'P', 'P'], ['Y', 'Dc', 'P', 'P'], ['Y', 'Db', 'P', 'P'],
    ['Y', 'Dc', 'P', 'P'], ['G', 'Y', 'P', 'P'], ['Y', 'Db', 'P', 'P'], ['Y', 'Db', 'P', 'P'], ['G', 'PP', 'P', 'P'], ['G', 'Y', 'D', 'PP']];
  const GODORI = [4, 12, 29], RAIN = 44;
  // 9월 열끗(국화 술잔)은 먹을 때 열끗으로 둘지 쌍피로 둘지 고른다. 쌍피로 고르면 먹은 패에서 번호가 KUKPI로 바뀐다
  const KUK = 32, KUKPI = 50;
  const isJ = c => c === 48 || c === 49;
  const month = c => isJ(c) ? 0 : c === KUKPI ? 9 : (c >> 2) + 1;
  const typ = c => isJ(c) || c === KUKPI ? 'PP' : T[c >> 2][c & 3];
  const typName = c => ({ G: '광', Y: '열끗', D: '띠', Dh: '홍단 띠', Dc: '초단 띠', Db: '청단 띠', PP: '쌍피', P: '피' })[typ(c)];
  // 고스톱 수 번호: 0~49 패 내기 · 100 고 · 101 스톱 · 200+패*50+바닥패 = 먹을 짝을 골라 패 내기
  //   3000+바닥패 = 뒤집은 패로 먹을 짝 고르기 · 4000 열끗 / 4001 쌍피 · 5000+월 흔들기
  //   6000+월 폭탄 (손의 3장을 한꺼번에) · 7000 폭탄패 (패를 내지 않고 뒤집기만)
  const MV_PICK = 200, MV_FLIP = 3000, MV_KUK = 4000, MV_SHAKE = 5000, MV_BOMB = 6000, MV_PASS = 7000;
  const unpick = m => m >= MV_PICK && m < MV_FLIP ? [Math.floor((m - MV_PICK) / 50), (m - MV_PICK) % 50] : null;
  // 바닥에 짝이 두 장이고 종류가 다르면 골라야 한다
  const needPick = opts => opts.length === 2 && typ(opts[0]) !== typ(opts[1]);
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
  // 완성한 족보 이름들 (화면 외침용)
  function combosOf(cap) {
    const out = [], g = cap.filter(c => typ(c) === 'G');
    if (GODORI.every(c => cap.includes(c))) out.push('고도리');
    for (const [k, nm] of [['Dh', '홍단'], ['Dc', '초단'], ['Db', '청단']]) if (cap.filter(c => typ(c) === k).length === 3) out.push(nm);
    if (g.length >= 3) out.push(g.length === 3 ? (g.includes(RAIN) ? '비삼광' : '삼광') : g.length === 4 ? '사광' : '오광');
    return out;
  }
  const bestOf = cs => cs.slice().sort((a, b) => cval(b) - cval(a))[0];
  // 흔들 수 있는 달들: 손에 같은 달 3장, 아직 흔들지 않은 달 (달마다 따로 흔들 수 있다)
  function shakeMonths(st, p) {
    const cnt = {};
    for (const c of st.hands[p]) if (!isJ(c)) { const m = month(c); cnt[m] = (cnt[m] || 0) + 1; }
    return Object.keys(cnt).map(Number).filter(m => cnt[m] >= 3 && !st.shaken[p].includes(m));
  }
  // 폭탄 칠 수 있는 달들: 손에 3장 + 바닥에 나머지 1장
  function bombMonths(st, p) {
    return st.floor.filter(c => !isJ(c)).map(month).filter(m => st.hands[p].filter(c => !isJ(c) && month(c) === m).length === 3);
  }
  // 남은 차례 수: 손패 + 폭탄패
  const left = (st, p) => st.hands[p].length + st.bombs[p];
  function hasChongtong(hand) {
    const cnt = {};
    for (const c of hand) if (!isJ(c)) { const m = month(c); cnt[m] = (cnt[m] || 0) + 1; if (cnt[m] === 4) return m; }
    return 0;
  }
  function goBonusScore(base, g) {
    if (g === 1) return base + 1;
    if (g === 2) return base + 2;
    if (g >= 3) return (base + 2) * (2 ** (g - 2));
    return base;
  }
  function goDesc(score, nextG) {
    if (nextG === 1) return `1고: +1점 (${score + 1}점)`;
    if (nextG === 2) return `2고: +2점 (${score + 2}점)`;
    return `${nextG}고: ×${2 ** (nextG - 2)}배 (${(score + 2) * (2 ** (nextG - 2))}점)`;
  }

  const shakeTag = (st, i) => [st.shaken[i].length ? st.shaken[i].join('·') + '월 흔듬' : '', st.bombed[i] ? '폭탄' : ''].filter(Boolean).join(' ');

  const gostop = {
    name: '고스톱', max: 4, min: 2, icon: '🎴', desc: '2인 맞고 · 3인 고스톱 · 4인 광팔이', bank: START,
    replay(spec, moves) {
      const pl = spec.pl, n = pl.length, gw = n === 4 ? 3 : -1, act = pl.map((_, i) => i).filter(i => i !== gw);
      const isMatgo = act.length === 2;
      const point = Math.max(100, Math.min(1000, Math.round((spec.opt && spec.opt.stake) || 100))), goal = isMatgo ? 7 : 3;
      const deck = shuffle(Array.from({ length: 50 }, (_, i) => i), rng((spec.seed | 0) + 202));
      const per = isMatgo ? 10 : 7, fl = isMatgo ? 8 : 6;
      const hands = pl.map(() => []);
      let pos = 0;
      for (const i of act) { hands[i] = deck.slice(pos, pos + per).sort((a, b) => a - b); pos += per; }
      const floor = deck.slice(pos, pos + fl); pos += fl;
      // 4인 광팔이: 7장 중 광/쌍피/조커는 판매하고 나머지 패는 더미로 돌려보내 3인 진행 중 패 부족 방지
      let gwHand = [], gwSold = [], gwKeep = [];
      if (gw >= 0) {
        gwHand = deck.slice(pos, pos + 7).sort((a, b) => a - b); pos += 7;
        gwSold = gwHand.filter(c => typ(c) === 'G' || typ(c) === 'PP');
        gwKeep = gwHand.filter(c => !(typ(c) === 'G' || typ(c) === 'PP'));
      }
      const pile = deck.slice(pos).concat(gwKeep);
      const st = {
        pl, gw, act, hands, floor, pile, pi: 0, cap: pl.map(() => []),
        turn: act[0], wait: false, go: pl.map(() => 0), goScore: pl.map(() => 0),
        shake: pl.map(() => 0), shaken: pl.map(() => []), bombed: pl.map(() => 0), bombs: pl.map(() => 0), ask: null,
        isMatgo, piBakMax: isMatgo ? 7 : 5,
        over: false, winners: [], delta: pl.map(() => 0), log: '', lastEv: null,
        point, goal, gwHand, gwSold, gwPay: 0, n: 0, res: null,
        bank0: pl.map(s => { const b = spec.opt && spec.opt.bank; return b && isFinite(+b[s]) ? Math.round(+b[s]) : START; })
      };
      // 바닥에 깔린 조커는 선이 가져가고 한 장 더 깐다
      for (let k = 0; k < st.floor.length; k++) while (isJ(st.floor[k]) && st.pi < st.pile.length) { st.cap[act[0]].push(st.floor[k]); st.floor[k] = st.pile[st.pi++]; }
      // 광팔이 정산: 광·쌍피·조커 1장당 5점(500원)씩 3명에게 받음
      if (gw >= 0) {
        st.gwPay = gwSold.length * 5 * point;
        act.forEach(i => { st.delta[i] -= st.gwPay; });
        st.delta[gw] += st.gwPay * act.length;
      }
      // 총통 확인 (첫 패 같은 월 4장 → 즉시 승리: 맞고 10점, 3~4인 3점)
      const ctPlayer = act.find(i => hasChongtong(hands[i]) > 0);
      if (ctPlayer !== undefined) {
        finishChongtong(st, ctPlayer, hasChongtong(hands[ctPlayer]));
        st.winners = [pl[ctPlayer]];
        return potCap(st, spec);
      }
      for (const m of moves) { if (st.over || !gostop.legal(st, m)) break; gsMove(st, m); st.n++; }
      st.winners = st.winIdx ? st.winIdx.map(i => pl[i]) : [];
      return potCap(st, spec);
    },
    legal(st, m) {
      if (st.over) return false;
      if (st.wait) return m === 100 || m === 101;
      if (st.ask) return st.ask.kind === 'kuk' ? m === MV_KUK || m === MV_KUK + 1 : st.ask.opts.includes(m - MV_FLIP);
      if (m === MV_PASS) return st.bombs[st.turn] > 0;
      if (m > MV_BOMB) return bombMonths(st, st.turn).includes(m - MV_BOMB);
      if (m > MV_SHAKE) return shakeMonths(st, st.turn).includes(m - MV_SHAKE);
      const pk = unpick(m);
      if (pk) return st.hands[st.turn].includes(pk[0]) && gostop.choices(st, pk[0]).includes(pk[1]);
      return st.hands[st.turn].includes(m);
    },
    isCard: m => m < 50 || !!unpick(m) || m > MV_BOMB,
    pickMove: (c, f) => MV_PICK + c * 50 + f,
    // 이 패를 내면 골라야 하는 바닥패 두 장 (고를 필요가 없으면 빈 목록)
    choices(st, c) { const o = isJ(c) ? [] : st.floor.filter(f => month(f) === month(c)); return needPick(o) ? o : []; },
    // 이 패의 달로 폭탄을 칠 수 있으면 폭탄 수, 아니면 0
    bombMove(st, c) { return !isJ(c) && bombMonths(st, st.turn).includes(month(c)) ? MV_BOMB + month(c) : 0; },
    // 이 패를 내기 전에 흔들 수 있으면 흔들기 수, 아니면 0
    shakeMove(st, c) { return !isJ(c) && shakeMonths(st, st.turn).includes(month(c)) ? MV_SHAKE + month(c) : 0; },
    // 컴퓨터: 고수(0)와 달인(1). 안 보이는 패를 여러 번 새로 섞어 끝까지 두어 보고, 돈을 가장 많이 버는 수를 고른다
    cpu(st, top = 0) {
      const l = cpuMoves(st), g = gostop.guess(st); if (l.length < 2) return l.length ? l[0] : g;
      const p = st.turn, end = Date.now() + 400, N = top ? gostop.deals[1] : gostop.deals[0], worth = v => Math.sign(v) * Math.sqrt(Math.abs(v) / st.point);
      let c = l.map(m => ({ m, v: m === g || unpick(m) && unpick(m)[0] === g ? N * .25 : 0 })); // 한눈에 좋아 보이는 수에 조금 더 준다
      for (let k = 0; k < N && (k < 8 || Date.now() < end); k++) {
        if (k === N >> 2 && c.length > 4) c = c.sort((x, y) => y.v - x.v).slice(0, 4); // 가망 없는 수는 일찍 버린다
        const deal = redeal(st, p);
        c.forEach(x => { const z = copy(deal); gsMove(z, x.m); for (let t = 0; !z.over && t < 200; t++) gsMove(z, gostop.guess(z)); x.v += worth(z.delta[p] - st.delta[p]); });
      }
      return c.sort((x, y) => y.v - x.v)[0].m;
    },
    deals: [40, 160], // 고수와 달인이 끝까지 두어 보는 횟수
    // 한눈에 보고 두는 수: 위에서 끝까지 두어 볼 때 쓴다
    guess(st) {
      const p = st.turn;
      if (st.wait) {
        const sc = gsScore(st.cap[p]).total;
        // 손패가 3장 이상이고 상대가 아직 점수 낮으면 일정 확률로 고!
        const oppMax = Math.max(0, ...st.act.filter(i => i !== p).map(i => gsScore(st.cap[i]).total));
        if (left(st, p) >= 3 && oppMax < st.goal - 1 && sc < st.goal + 4 && Math.random() < 0.55) return 100;
        return 101;
      }
      if (st.ask) return st.ask.kind === 'kuk' ? (gsScore(st.cap[p]).yN >= 5 ? MV_KUK : MV_KUK + 1) : MV_FLIP + bestOf(st.ask.opts);
      const bo = bombMonths(st, p);
      if (bo.length) return MV_BOMB + bo[0];
      if (st.bombs[p] && !st.hands[p].some(c => isJ(c) || st.floor.some(f => month(f) === month(c)))) return MV_PASS;
      const sm = shakeMonths(st, p);
      if (sm.length && Math.random() < 0.85) return MV_SHAKE + sm[0];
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
    rowVal: (st, i) => (i === st.gw ? '광팔이' : `${gsScore(st.cap[i]).total}점${st.go[i] ? ' · ' + st.go[i] + '고' : ''}${st.shake[i] ? ' · ' + shakeTag(st, i) : ''}`) + ` · ${won(st.bank0[i] + st.delta[i])}원`,
    msg(st, spec, me, nameOf) {
      if (st.over) return null;
      if (st.wait) return st.turn === me ? `${gsScore(st.cap[me]).total}점 달성! 고? 스톱?` : `${nameOf(spec.pl[st.turn])} 고/스톱 고르는 중…`;
      if (st.ask) return st.turn !== me ? `${nameOf(spec.pl[st.turn])} 패 고르는 중…` : st.ask.kind === 'kuk' ? '9월 열끗을 어디에 둘까요?' : '먹을 패를 고르세요!';
      const lg = st.log ? st.log + ' · ' : '';
      return lg + (st.turn === me ? '내 차례예요. 낼 패를 누르세요!' : `${nameOf(spec.pl[st.turn])} 차례`);
    },
    resultSub(st, spec, nameOf) {
      const rows = spec.pl.map((s, i) => `<div class="rrow"><span>${nameOf(s)}${i === st.gw ? ' (광팔이)' : ''}</span><small>${st.res && st.res.notes[i] ? st.res.notes[i] : ''}</small><b class="${st.delta[i] >= 0 ? 'up' : 'down'}">${st.delta[i] >= 0 ? '+' : ''}${won(st.delta[i])}원</b></div>`).join('');
      const head = st.res
        ? `${st.res.title || `${st.res.score}점${st.res.go ? ' · ' + st.res.go + '고' : ''}`} · 점 ${st.point}원`
        : '나가리 (아무도 못 났어요)';
      const ruleNote = `<p class="sub" style="margin-top:2px;font-size:12px">${st.isMatgo ? '2인 맞고(7점/피박7장↓)' : '3인 고스톱(3점/피박5장↓)'} · 고박·멍따·광박·흔들기·폭탄 적용</p>`;
      return `<p class="sub">${head}</p>${ruleNote}<div class="rlist2">${rows}</div>`;
    },
    side: () => ''
  };

  // 컴퓨터가 견주어 볼 수들
  function cpuMoves(st) {
    if (st.wait) return [101, 100];
    if (st.ask) return st.ask.kind === 'kuk' ? [MV_KUK, MV_KUK + 1] : st.ask.opts.map(f => MV_FLIP + f);
    const p = st.turn, l = [];
    st.hands[p].forEach(c => { const o = gostop.choices(st, c); if (o.length) o.forEach(f => l.push(gostop.pickMove(c, f))); else l.push(c); });
    bombMonths(st, p).forEach(m => l.push(MV_BOMB + m)); shakeMonths(st, p).forEach(m => l.push(MV_SHAKE + m)); if (st.bombs[p]) l.push(MV_PASS);
    return l;
  }
  // 방장이 정한 금액으로 하는 판: 진 사람은 가진 만큼만 낸다
  // 빚이 없으므로 진 사람은 가진 돈까지만 낸다
  const potCap = (st, spec) => { if (st.over) st.delta = window.POT.cap(st.delta, st.bank0); return st; };
  const copy = st => Object.assign({}, st, { hands: st.hands.map(h => h.slice()), floor: st.floor.slice(), cap: st.cap.map(c => c.slice()), go: st.go.slice(), goScore: st.goScore.slice(), shake: st.shake.slice(), shaken: st.shaken.map(s => s.slice()), bombed: st.bombed.slice(), bombs: st.bombs.slice(), delta: st.delta.slice(), ask: st.ask && Object.assign({}, st.ask, st.ask.t ? { t: Object.assign({}, st.ask.t, { got: st.ask.t.got.slice(), ev: st.ask.t.ev.slice() }) } : {}) });
  // p가 볼 수 없는 패(남의 손패와 더미)를 새로 섞는다. 남의 패를 훔쳐보지 않는다
  function redeal(st, p) {
    const z = copy(st), hid = shuffle(st.act.filter(i => i !== p).flatMap(i => st.hands[i]).concat(st.pile.slice(st.pi)), Math.random); let k = 0;
    st.act.forEach(i => { if (i !== p) { z.hands[i] = hid.slice(k, k + st.hands[i].length); k += st.hands[i].length; } });
    z.pile = st.pile.slice(0, st.pi).concat(hid.slice(k)); return z;
  }
  const take = (st, c) => { const k = st.floor.indexOf(c); if (k >= 0) st.floor.splice(k, 1); };
  function gsMove(st, m) {
    const p = st.turn;
    st.combo = [];
    if (st.wait) {
      st.wait = false;
      if (m === 101) { finish(st, p); return; }
      st.go[p]++; st.goScore[p] = gsScore(st.cap[p]).total;
      st.log = `${st.go[p]}고!`;
      st.lastEv = { who: p, kind: 'go', extra: st.go[p] };
      advance(st, p); return;
    }
    if (st.ask) {
      const a = st.ask; st.ask = null; st.lastEv = null; st.log = '';
      if (a.kind === 'kuk') {
        if (m === MV_KUK + 1) st.cap[p][st.cap[p].indexOf(KUK)] = KUKPI;
        st.log = m === MV_KUK ? '9월 열끗으로!' : '9월 쌍피로!';
        endTurn(st, p); return;
      }
      const b = m - MV_FLIP; // 뒤집은 패로 먹을 짝을 골랐다
      a.t.got.forEach(c => take(st, c)); take(st, a.card); take(st, b); a.t.got.push(a.card, b);
      if (a.t.pend) take(st, a.t.pend[0]);
      settle(st, p, a.t); return;
    }
    if (m > MV_SHAKE && m < MV_BOMB) {
      const sm = m - MV_SHAKE;
      st.shaken[p].push(sm);
      st.shake[p]++;
      st.log = `${sm}월 흔들기! (승리 시 ×2배)`;
      st.lastEv = { who: p, kind: 'shake', extra: st.hands[p].filter(c => !isJ(c) && month(c) === sm) }; // 흔든 패는 모두에게 보여 준다
      return;
    }
    const pk = unpick(m); if (pk) m = pk[0];
    const bomb = m > MV_BOMB && m < MV_PASS ? st.hands[p].filter(c => !isJ(c) && month(c) === m - MV_BOMB) : null, pass = m === MV_PASS;
    if (bomb) st.hands[p] = st.hands[p].filter(c => !bomb.includes(c));
    else if (pass) { st.bombs[p]--; m = null; }
    else st.hands[p].splice(st.hands[p].indexOf(m), 1);
    const got = [], ev = [];
    let evKind = null;
    let steal = 0, pm = -1, ps = -1, pend = null, mt = [];
    if (bomb) {
      // 폭탄: 4장을 모두 먹고 피를 뺏는다. ×2배(이미 흔든 달이면 한 번만), 줄어든 손패 대신 폭탄패 2장
      pm = month(bomb[0]); ps = 3; m = bomb[0];
      mt = st.floor.filter(c => month(c) === pm);
      mt.forEach(c => take(st, c)); got.push(...bomb, ...mt);
      steal++; ev.push(`${pm}월 폭탄`); evKind = 'bomb';
      if (!st.shaken[p].includes(pm)) st.shake[p]++;
      st.bombed[p]++; st.bombs[p] += 2;
    } else if (pass) ev.push('뒤집기만');
    else if (isJ(m)) {
      // 조커(보너스피): ① 내 피(쌍피)로 이동 ② 더미에서 1장 보충 ③ 턴은 그대로 (패를 자동으로 내지 않음)
      st.cap[p].push(m);
      if (st.pi < st.pile.length) {
        const drawn = st.pile[st.pi++];
        st.hands[p].push(drawn);
      }
      st.log = '보너스 획득! 이제 낼 패를 고르세요 🎯';
      st.lastEv = { who: p, kind: 'joker' };
      // 쌍피로 목표 점수에 닿으면 바로 고/스톱 (손패가 없으면 바로 끝)
      const js = gsScore(st.cap[p]).total;
      if (js >= st.goal && js > st.goScore[p]) {
        if (!left(st, p)) { finish(st, p); return; }
        st.wait = true; return;
      }
      // 마지막 패가 조커였고 더미도 비어 손패가 0장이면 멈추지 않도록 다음 사람에게 넘긴다
      if (!left(st, p)) advance(st, p);
      return;
    }
    else {
      pm = month(m); mt = st.floor.filter(c => month(c) === pm);
      if (mt.length === 0) { st.floor.push(m); ps = 0; }
      else if (mt.length === 1) { ps = 1; pend = [m, mt[0]]; }
      else if (mt.length === 2) { ps = 2; pend = [m, pk ? pk[1] : bestOf(mt)]; }
      else { mt.forEach(c => take(st, c)); got.push(m, ...mt); steal++; ev.push('네 장 먹기'); evKind = 'steal4'; ps = 3; }
    }
    // 더미에서 한 장 뒤집기 (조커는 가져가고 한 장 더)
    let f = null;
    while (st.pi < st.pile.length) { const x = st.pile[st.pi++]; if (isJ(x)) { st.cap[p].push(x); ev.push('조커'); evKind = evKind || 'joker'; continue; } f = x; break; }
    st.mvN = (st.mvN || 0) + 1;
    st.lastMv = { n: st.mvN, p, m, f, ms: bomb || (pass ? [] : [m]) };   // 화투 이동 연출용(누가 어떤 패를 내고 어떤 패를 뒤집었는지)
    if (f !== null) {
      const fm = month(f);
      if (fm === pm && ps >= 0 && ps <= 2) {
        if (ps === 0) { take(st, m); got.push(m, f); steal++; ev.push('쪽'); evKind = 'jjok'; }
        else if (ps === 1) { st.floor.push(m, f); pend = null; ev.push('뻑'); evKind = 'ppeok'; }
        else { mt.forEach(c => take(st, c)); got.push(m, ...mt, f); pend = null; steal++; ev.push('따닥'); evKind = 'ttadak'; }
      } else {
        const fmt = st.floor.filter(c => month(c) === fm && !(pend && c === pend[1]));
        if (fmt.length === 0) st.floor.push(f);
        else if (fmt.length === 3) { fmt.forEach(c => take(st, c)); got.push(f, ...fmt); steal++; ev.push('네 장 먹기'); evKind = evKind || 'steal4'; }
        else if (needPick(fmt)) { // 고를 때까지 낸 패와 뒤집은 패를 바닥에 보여 준다
          st.floor.push(f, ...got); if (pend) st.floor.push(m);
          st.ask = { kind: 'flip', card: f, opts: fmt, t: { got, ev, evKind, steal, pend } };
          st.log = ''; st.lastEv = null; return;
        }
        else { const b = bestOf(fmt); take(st, b); got.push(f, b); }
      }
    }
    settle(st, p, { got, ev, evKind, steal, pend });
  }
  // 먹은 패를 가져가고 쓸·피 뺏기를 정산한다
  function settle(st, p, { got, ev, evKind, steal, pend }) {
    if (pend) { take(st, pend[1]); got.push(...pend); }
    const had = combosOf(st.cap[p]);
    st.cap[p].push(...got);
    st.combo = combosOf(st.cap[p]).filter(x => !had.includes(x));
    if (!st.floor.length && st.pi < st.pile.length) { steal++; ev.push('쓸'); if (evKind !== 'bomb') evKind = 'sseul'; }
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
    st.lastEv = evKind ? { who: p, kind: evKind } : null;
    if (got.includes(KUK)) { st.ask = { kind: 'kuk' }; return; }
    endTurn(st, p);
  }
  // 점수를 보고 고/스톱을 묻거나 다음 사람에게 넘긴다
  function endTurn(st, p) {
    const s = gsScore(st.cap[p]).total;
    if (s >= st.goal && s > st.goScore[p]) {
      if (!left(st, p)) { finish(st, p); return; }
      st.wait = true; return;
    }
    advance(st, p);
  }
  function advance(st, p) {
    const k = st.act.indexOf(p);
    for (let j = 1; j <= st.act.length; j++) {
      const q = st.act[(k + j) % st.act.length];
      if (left(st, q)) { st.turn = q; return; }
    }
    st.over = true; st.turn = -1; st.winIdx = []; st.log = '나가리';
  }
  function finishChongtong(st, w, m) {
    st.over = true; st.turn = -1; st.winIdx = [w];
    const base = st.isMatgo ? 10 : 3;
    const notes = st.pl.map(() => '');
    for (const l of st.act) {
      if (l === w) continue;
      const amt = base * st.point;
      st.delta[l] -= amt; st.delta[w] += amt;
      notes[l] = `${m}월 총통 패`;
    }
    notes[w] = `${m}월 총통 승리 (${base}점)`;
    st.res = { score: base, go: 0, title: `${m}월 총통! ${base}점`, notes };
    st.log = '총통!';
    st.lastEv = { who: w, kind: 'chongtong' };
  }
  function finish(st, w) {
    st.over = true; st.turn = -1; st.winIdx = [w];
    const s = gsScore(st.cap[w]), g = st.go[w];
    let base = goBonusScore(s.total, g);
    const winTags = [];
    if (s.gw) winTags.push(`광${s.gw}`);
    if (s.ye) winTags.push(`열${s.ye}`);
    if (s.tt) winTags.push(`띠${s.tt}`);
    if (s.pi) winTags.push(`피${s.pi}`);
    if (g) winTags.push(`${g}고`);
    let winMult = 1;
    if (s.yN >= 7) { winMult *= 2; winTags.push('멍따×2'); }
    if (st.shake[w] > 0) { winMult *= 2 ** st.shake[w]; winTags.push(`${[st.shake[w] > st.bombed[w] || st.shaken[w].length ? '흔들기' : '', st.bombed[w] ? '폭탄' : ''].filter(Boolean).join('·')}×${2 ** st.shake[w]}`); }
    const notes = st.pl.map(() => '');
    const pay = {};
    for (const l of st.act) {
      if (l === w) continue;
      const ls = gsScore(st.cap[l]);
      let mult = winMult; const tag = [];
      if (s.pi > 0 && ls.piN <= st.piBakMax) { mult *= 2; tag.push('피박×2'); }
      if (s.gw > 0 && ls.gN === 0) { mult *= 2; tag.push('광박×2'); }
      pay[l] = base * mult * st.point;
      notes[l] = tag.join(' ');
    }
    // 고박 정식 룰:
    // - 2인(맞고): 고를 한 사람이 역전패하면 본인 지불 금액 ×2배
    // - 3~4인(고스톱): 고를 한 사람이 역전패하면 다른 패자 지불 금액까지 전액 독박 (여럿이 고 했으면 각자 독박)
    const goers = st.act.filter(l => l !== w && st.go[l] > 0);
    if (goers.length) {
      if (st.isMatgo) {
        const l = goers[0];
        pay[l] *= 2;
        notes[l] = (notes[l] + ' 고박×2').trim();
      } else {
        const total = Object.values(pay).reduce((a, b) => a + b, 0);
        for (const l in pay) pay[l] = 0;
        for (const goer of goers) {
          pay[goer] = total;
          notes[goer] = (notes[goer] + ' 고박(독박)').trim();
        }
      }
    }
    for (const l in pay) { st.delta[l] -= pay[l]; st.delta[w] += pay[l]; }
    notes[w] = '승리 · ' + winTags.join(' ');
    st.res = { score: base * winMult, go: g, notes };
    st.log = '스톱!';
    st.lastEv = { who: w, kind: 'stop' };
  }

  // 화투 이미지: img/hwatu.webp (8열×6행, 한 줄에 두 달)
  function hwArt(c, cls = '') {
    if (isJ(c)) return `<span class="hc jk ${cls}" data-hw="${c}" data-m="0"><b class="mo">★</b><i class="pp">2</i><small>조커</small></span>`;
    const kp = c === KUKPI, t = typ(c), m = month(c), col = ((m - 1) % 2) * 4 + (kp ? 0 : c & 3), row = (m - 1) >> 1;
    return `<span class="hc img t${t} ${cls}" data-hw="${kp ? KUK : c}" data-m="${m}" style="background-position:${col * 100 / 7}% ${row * 100 / 5}%" role="img" aria-label="${m}월 ${typName(c)}">${kp ? '<i class="pp">2</i>' : ''}</span>`;
  }
  // 움직임 연출이 따라가지 않는 그림(고르기 창, 흔든 패 보여주기)
  const plainArt = c => hwArt(c, 'pk').replace(/data-hw="\d+"/, '');
  function capHTML(cap, size) {
    const grp = [cap.filter(c => typ(c) === 'G'), cap.filter(c => typ(c) === 'Y'), cap.filter(c => typ(c)[0] === 'D'), cap.filter(c => piVal(c) > 0)];
    const s = gsScore(cap);
    const cnt = [s.gN, s.yN, s.dN, s.piN];
    // 겹쳐 쌓기: 한 줄에 최대 5장(피는 7장), 넘치면 아랫줄로
    return grp.map((g, k) => g.length ? `<span class="cgrp" style="--n:${Math.min(g.length, k === 3 ? 7 : 5)}">${g.map(c => hwArt(c, size)).join('')}<em>${cnt[k]}</em></span>` : '').join('');
  }
  // 바닥 자리: 더미 둘레에 흩어 놓는다. 한 번 깔린 달은 그 자리를 지켜서 다른 패가 빠져도 움직이지 않는다 (화면 전용)
  const SPOTS = [[29, 16], [71, 78], [89, 47], [11, 47], [71, 16], [29, 78], [50, 16], [50, 78], [10, 16], [90, 78], [90, 16], [10, 78], [30, 47], [70, 47]];
  let spotGid = '', spotOf = {};
  function floorSpots(gid, months) {
    if (spotGid !== gid) { spotGid = gid; spotOf = {}; }
    for (const m in spotOf) if (!months.includes(+m)) delete spotOf[m];
    const used = new Set(Object.values(spotOf));
    for (const m of months) if (spotOf[m] === undefined) { let k = 0; while (used.has(k)) k++; spotOf[m] = k; used.add(k); }
    return m => { const [x, y] = SPOTS[spotOf[m] % SPOTS.length]; return `left:${x + (m * 7 % 5 - 2) * .6}%;top:${y + (m * 5 % 5 - 2) * .6}%`; };
  }
  function gsTable(st, spec, me, ctx) {
    const pl = spec.pl, mine = me >= 0 && me !== st.gw;
    const opps = st.act.filter(i => i !== me);
    const money = i => won(st.bank0[i] + st.delta[i]);
    const debt = i => { const d = ctx.debtOf ? ctx.debtOf(pl[i]) : 0; return d > 0 ? `<small class="debt-mini">빚 ${short(d)}</small>` : ''; };
    const panel = (i, isMe) => {
      const s = gsScore(st.cap[i]);
      const mult = (st.go[i] >= 3 ? 2 ** (st.go[i] - 2) : 1) * 2 ** st.shake[i];
      const bar = `<div class="gph">${i === st.act[0] ? '<em class="sun">선</em>' : ''}<b class="nm">${isMe ? `<button class="namebtn" id="openProfile" type="button">${ctx.nameOf(pl[i])}(나)</button>` : ctx.nameOf(pl[i])}</b><b class="pt">${s.total}점${mult > 1 ? `<small>×${mult}배</small>` : ''}</b>${st.go[i] ? `<em class="go">${st.go[i]}고</em>` : ''}${st.shake[i] ? `<em class="go sh">${shakeTag(st, i)}</em>` : ''}${isMe ? '' : `<span class="backs" aria-label="남은 패 ${st.hands[i].length}장"><i></i>${st.hands[i].length}${st.bombs[i] ? ` 💣${st.bombs[i]}` : ''}</span>`}<span class="mny">${debt(i)}${money(i)}원</span>${st.wait ? '' : tgauge(st, i, isMe ? i : -1)}</div>`;
      const cap = `<div class="gcap">${capHTML(st.cap[i], 'xs')}</div>`;
      return `<div class="gpanel${st.turn === i ? ' turn' : ''}${isMe ? ' me' : ''}" data-seat="${i}" style="--pc:${ctx.colorOf(pl[i])}">${isMe ? bar + cap : cap + bar}</div>`;
    };
    const byM = {};
    st.floor.forEach(c => { (byM[month(c)] = byM[month(c)] || []).push(c); });
    const months = Object.keys(byM).map(Number).sort((a, b) => a - b), spot = floorSpots(spec.gid || '', months);
    const groups = months.map(m => `<span class="fgrp" style="${spot(m)}">${byM[m].map(c => hwArt(c, 'md')).join('')}</span>`);
    const hand = mine ? st.hands[me] : [];
    const fm = new Set(st.floor.map(month));
    const myTurnNow = mine && !st.over && !st.wait && !st.ask && st.turn === me; // 내 차례일 때만 바닥과 짝이 맞는 패(+조커)를 강조
    let goUI = '';
    if (mine && st.wait && st.turn === me && !st.over) {
      const curSc = gsScore(st.cap[me]).total;
      const nextG = st.go[me] + 1;
      const stopSc = goBonusScore(curSc, st.go[me]);
      goUI = `<div class="gogo">
        <p>${curSc}점 달성! (${st.go[me] ? `${st.go[me]}고 → ` : ''}스톱 시 ${stopSc}점)</p>
        <p class="gg2">${goDesc(curSc, nextG)} · 역전패 시 ${st.isMatgo ? '고박 ×2배' : '독박 주의!'}</p>
        <div class="acts"><button class="act go" data-mv="100">고!<small>${nextG}고</small></button><button class="act stop" data-mv="101">스톱!<small>${stopSc}점</small></button></div>
      </div>`;
    }
    // 흔들기: 흔들 수 있는 달이 있으면 늘 보여 주고, 누르기는 내 차례에만
    const sms = mine && !st.over && !st.wait && !st.ask ? shakeMonths(st, me) : [];
    const bms = mine && !st.over && !st.wait && !st.ask ? bombMonths(st, me) : [];
    const shakeBar = sms.length || bms.length ? `<div class="shakes">${bms.map(k => `<button class="act shake-btn bomb" data-mv="${MV_BOMB + k}" ${st.turn === me ? '' : 'disabled'}>💣 ${k}월 폭탄!</button>`).join('')}${sms.filter(k => !bms.includes(k)).map(k => `<button class="act shake-btn" data-mv="${MV_SHAKE + k}" ${st.turn === me ? '' : 'disabled'}>${k}월 흔들기 (×2배)</button>`).join('')}</div>` : '';
    // 고르기 창
    const optBtn = (mv, c, label, sub = '') => `<button class="popt" data-mv="${mv}">${plainArt(c)}<b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    const trio = c => `<div class="trio">${hand.filter(x => !isJ(x) && month(x) === month(c)).map(plainArt).join('')}</div>`;
    let pickUI = '';
    const ch = ctx.choose;
    if (mine && !st.over && st.turn === me) {
      if (st.ask && st.ask.kind === 'kuk') pickUI = `<p>9월 열끗을 어디에 둘까요?</p><div class="popts">${optBtn(MV_KUK, KUK, '열끗', '10짜리로')}${optBtn(MV_KUK + 1, KUKPI, '쌍피', '피 2장으로')}</div>`;
      else if (st.ask) pickUI = `<p>뒤집은 패로 무엇을 먹을까요?</p><div class="popts">${st.ask.opts.map(c => optBtn(MV_FLIP + c, c, typName(c))).join('')}</div>`;
      else if (ch && !st.wait && ch.kind === 'floor') pickUI = `<p>어느 패를 먹을까요?</p><div class="popts">${ch.opts.map(c => optBtn(gostop.pickMove(ch.card, c), c, typName(c))).join('')}</div><button class="pcancel" data-mv="-1">다른 패 내기</button>`;
      else if (ch && !st.wait && ch.kind === 'bomb') pickUI = `<p>${month(ch.card)}월 폭탄을 칠까요?</p>${trio(ch.card)}<p class="gg2">4장 모두 먹기 · 피 뺏기 · 이기면 ×2배</p><div class="acts"><button class="act go" data-mv="-2">폭탄!<small>3장 한꺼번에</small></button><button class="act stop" data-mv="-3">한 장만 내기</button></div><button class="pcancel" data-mv="-1">취소</button>`;
      else if (ch && !st.wait && ch.kind === 'shake') pickUI = `<p>${month(ch.card)}월 3장! 흔들까요?</p>${trio(ch.card)}<p class="gg2">흔든 패는 모두에게 보여요 · 이기면 ×2배</p><div class="acts"><button class="act go" data-mv="-2">흔들기!<small>×2배</small></button><button class="act stop" data-mv="-3">그냥 내기</button></div><button class="pcancel" data-mv="-1">취소</button>`;
      if (pickUI) pickUI = `<div class="gogo gpick">${pickUI}</div>`;
    }
    const gwText = st.gw >= 0 ? ` · 광팔이 ${ctx.nameOf(pl[st.gw])} +${won(st.gwPay * st.act.length)}원` : '';
    const gwPanel = st.gw >= 0 && me === st.gw ? `<div class="gwhand"><b>광팔이 완료! 판 패 ${st.gwSold.length}장 → +${won(st.gwPay * st.act.length)}원</b><div class="gwcards">${st.gwSold.length ? st.gwSold.map(c => hwArt(c, 'md')).join('') : '<span style="color:#cfe;font:13px Jua">광·쌍피가 없었어요</span>'}</div><span class="mny">내 돈 ${money(st.gw)}원${debt(st.gw)}</span></div>` : '';
    // 손패 자리는 줄 수를 고정한다 (맞고 2줄 · 고스톱 1줄). 맞고에서 5장 이하가 되면 한 줄로 크게
    const bombs = mine ? st.bombs[me] : 0, handN = hand.length + bombs;
    const handCls = !st.isMatgo ? 'one' : handN <= 5 ? 'big' : 'two';
    return `<div class="gtable">
      <div class="gbar">${st.isMatgo ? '2인 맞고' : '3인 고스톱'} ${st.goal}점 · 점당 ${won(st.point)}원${gwText}</div>
      <div class="gopps c${opps.length}">${opps.map(i => panel(i, false)).join('')}</div>
      <div class="gfloor">${groups.join('')}<div class="deck${ctx.deckPulse ? ' deal-pulse' : ''}"><span>${st.pile.length - st.pi}</span></div>
        <p class="glog">${esc(ctx.msg || '')}</p>${pickUI ? '' : shakeBar}${goUI}${pickUI}</div>
      ${mine ? `<div class="gbottom">${panel(me, true)}<div class="ghand2 ${handCls}${myTurnNow ? ' my' : ''}">${hand.map(c => `<button class="hcb${myTurnNow && (fm.has(month(c)) || isJ(c)) ? ' match' : ''}" data-mv="${c}">${hwArt(c)}</button>`).join('')}${`<button class="hcb bombc" data-mv="${MV_PASS}" aria-label="폭탄패: 뒤집기만"><span class="hc"><b>💣</b><small>뒤집기만</small></span></button>`.repeat(bombs)}</div></div>` : gwPanel}
    </div>`;
  }
  gostop.table = gsTable;
  gostop.art = plainArt;
  // 내가 이겼을 때의 결과 화면 머리말: 나무 간판 + 획득 금액 + 보유 금액 (금화는 HwFX가 그린다)
  gostop.winHead = function (st, me) {
    const best = st.res && (st.res.go >= 3 || st.res.score >= 20);
    return `<div class="wsign"><b>${best ? '최고의 승리!' : '승리!'}</b></div>
      <p class="wlab">획득 금액</p><p class="wamt" data-count="${st.delta[me]}">+${won(st.delta[me])}원</p>
      <p class="wlab">내 보유 금액</p><p class="wtot">${won(st.bank0[me] + st.delta[me])}원</p>`;
  };
  // 결과 비교 무대 (고스톱): 승자가 먹은 패(총통이면 손패)와, 졌다면 내가 먹은 패
  gostop.stage = function (st, spec, me, ctx) {
    if (!st.over || !st.winIdx || !st.winIdx.length) return '';
    const pl = spec.pl, w = me >= 0 && st.winIdx.includes(me) ? me : st.winIdx[0];
    const entry = (i, role) => {
      const s = gsScore(st.cap[i]), ct = role === 'win' && st.lastEv && st.lastEv.kind === 'chongtong';
      const cards = ct ? st.hands[i].map(c => hwArt(c, 'md')).join('') : capHTML(st.cap[i], 'md');
      const label = ct ? esc(st.res.title) : `${s.total}점 카드`;
      const sub = ct ? '' : `광${s.gN} · 열${s.yN} · 띠${s.dN} · 피${s.piN}${st.go[i] ? ' · ' + st.go[i] + '고' : ''}`;
      return `<div class="rhand ${role}" data-seat="${i}" style="--pc:${ctx.colorOf(pl[i])}">
        <div class="rav">${ctx.avatarOf ? ctx.avatarOf(pl[i], role === 'win' ? 'dance' : 'idle') : ''}</div>
        <div class="rbody"><b class="rwho">${esc(ctx.nameOf(pl[i]))}${role === 'win' ? ' 승리' : ' (나)'}</b>
          <div class="rcards gs">${cards}</div><p class="rname">${label}</p>${sub ? `<small class="rsub">${sub}</small>` : ''}</div>
      </div>`;
    };
    const meLoser = me >= 0 && me !== w && st.act.includes(me);
    return `<div class="rstage" style="--fx:${fx.ms(1500)}ms">${entry(w, 'win')}${meLoser ? entry(me, 'lose') : ''}</div>`;
  };
  Object.assign(window.MG.games, { gostop });
}
