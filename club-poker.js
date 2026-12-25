// 세븐 포커 마스터 · 홀덤 마스터: 테이블 진행과 화면. 규칙과 컴퓨터 상대는 poker-core.js, 혼자서도 하는 놀이는 poker-solo.js, 판 시작·끝·창은 club-ui.js
// 온라인: 지금 판의 시작 칩과 수 목록을 모두가 접속 정보(cq)에 싣는다. 자기 차례의 수는 자기가 붙이고, 다 같이 고르는 카드와 컴퓨터의 수는 방장이 붙인다.
(function () {
  const P = window.POKER; let X, A, M, Q = null, S = null; // S: poker-solo.js
  const now = () => Date.now(), sum = P.sum, esc = s => A.esc(s), fx = ms => window.MG.fx ? window.MG.fx.ms(ms) : ms, me = () => Q.seat, slot = i => Q.pl[i], cpu = i => X.isCpu(Q.pl[i]);
  const short = n => { const a = Math.abs(n), s = n < 0 ? '-' : ''; return a >= 1e8 ? s + +(a / 1e8).toFixed(1) + '억' : a >= 1e6 ? s + Math.round(a / 1e4).toLocaleString('ko-KR') + '만' : a >= 1e5 ? s + +(a / 1e4).toFixed(1) + '만' : s + a.toLocaleString('ko-KR'); };

  // ---------- 놀이 목록. t: cash 진짜 돈으로 여러 판, tour 같은 칩으로 끝까지, solo 각자 푸는 놀이 ----------
  const CHO = '처음 네 장에서 한 장을 버리고 한 장을 골라 모두에게 보여 줘요.', TOURH = '모두 같은 칩으로 시작하고 판돈이 점점 올라가요. 칩을 다 잃으면 탈락!';
  const MODES = {
    poker2: {
      std: { n: '정통 세븐 포커', i: '♠️', d: '한 장 버리고 한 장 열고, 일곱 장 승부', t: 'cash', rule: 'std', how: [CHO, '그다음 세 장은 펼쳐서, 마지막 장은 뒤집어서 받아요. 카드를 받을 때마다 돈을 걸어요.', '펼친 카드가 가장 높은 사람(보스)이 먼저 걸어요.', '일곱 장 가운데 가장 좋은 다섯 장으로 겨뤄요. 백스트레이트(A2345)는 마운틴 다음으로 높고, 끝까지 같으면 ♠ ♦ ♥ ♣ 순서예요.'] },
      fast: { n: '번개 포커', i: '⚡', d: '다섯 장으로 시작, 10초 안에 결정', t: 'cash', rule: 'fast', time: 10, v: 1, how: ['두 장은 뒤집어서, 세 장은 펼쳐서 받고 바로 시작해요.', '한 번 걸고, 남은 두 장을 한꺼번에 받고, 한 번 더 걸면 끝!', '차례마다 10초예요.'] },
      hilo: { n: '하이로우', i: '↕️', d: '가장 높은 패와 낮은 패가 반씩', t: 'cash', rule: 'hilo', v: 1, how: ['진행은 정통 세븐 포커와 같아요.', '마지막에 하이, 로우, 스윙 가운데 하나를 골라요. 하이 1등과 로우 1등이 판돈을 반씩 나눠요.', '스윙은 둘 다 노려요. 둘 다 이기면 다 갖지만 하나라도 지면 못 받아요.', '로우는 A가 가장 낮고 스트레이트와 플러시는 따지지 않아요. 최고는 5-4-3-2-A예요.'] },
      low: { n: '로우 포커', i: '⬇️', d: '낮은 패가 이기는 거꾸로 포커', t: 'cash', rule: 'low', v: 1, how: ['진행은 정통 세븐 포커와 같지만 가장 낮은 패가 이겨요.', 'A가 가장 낮아요. 같은 숫자가 겹치면 나빠요.', '스트레이트와 플러시는 따지지 않아서 최고는 5-4-3-2-A예요.'] },
      badugi: { n: '로우바둑이', i: '🐶', d: '네 장이 무늬도 숫자도 모두 다르게', t: 'cash', rule: 'badugi', max: 5, v: 1, how: ['네 장을 받고, 세 번까지 원하는 카드를 바꿀 수 있어요.', '무늬 네 가지, 숫자 네 가지가 모두 다르면 메이드예요. 가장 큰 숫자가 낮을수록 좋아요.', '최고는 A-2-3-4, 골프예요. 메이드가 없으면 세 장(베이스), 두 장(투베이스)으로 견줘요.'] },
      draw: { n: '카드 바꾸기 포커', i: '🔄', d: '다섯 장 받고 세 장까지 바꾸기', t: 'cash', rule: 'draw', v: 1, how: ['다섯 장을 모두 뒤집어서 받아요.', '한 번 건 다음 세 장까지 바꾸고, 다시 한 번 걸어요.', '몇 장을 바꿨는지 보고 상대 패를 짐작해 보세요.'] },
      joker: { n: '조커 포커', i: '🃏', d: '무엇이든 되는 조커가 두 장', t: 'cash', rule: 'joker', v: 1, how: ['정통 세븐 포커에 조커 두 장을 넣었어요.', '조커는 가장 좋은 카드로 바뀌어요.', '같은 숫자 다섯 장, 파이브카드가 가장 높아요.'] },
      indian: { n: '인디언 포커', i: '🪶', d: '내 카드만 나에게 안 보여요', t: 'cash', rule: 'indian', v: 1, how: ['한 장씩 받아서 이마에 붙여요. 다른 사람 카드는 보이는데 내 카드만 안 보여요.', '상대의 눈치를 보며 걸어요. 숫자가 높으면 이기고, A가 가장 높아요.'] },
      mix: { n: '돌아가며 포커', i: '🎠', d: '판마다 규칙이 바뀌어요', t: 'cash', mix: ['std', 'hilo', 'joker', 'badugi', 'low', 'draw', 'fast', 'indian'], max: 5, v: 1, how: ['판마다 다른 포커가 나와요. 여덟 가지가 돌아가며 나와요.', '새 판이 시작될 때 어떤 규칙인지 크게 알려 드려요.'] },
      tour: { n: '토너먼트', i: '🏆', d: '마지막까지 남으면 상금', t: 'tour', rule: 'std', v: 1, how: [TOURH, '마지막까지 남은 사람이 1등이에요. 네 명부터는 2등도 상금을 받아요.'] },
      surv: { n: '도장 깨기', i: '🔥', d: '1대1로 이길수록 센 상대가', t: 'tour', pl: 'one', rule: 'std', how: ['컴퓨터와 1대1로 겨뤄서 칩을 모두 따면 이겨요.', '이길 때마다 한 단계 센 상대가 나와요. 몇 연승까지 갈 수 있을까요?'] },
      grid: { n: '포커 땅', i: '🔲', d: '5×5 판에 놓아 족보 열 줄 만들기', t: 'solo', v: 1, how: ['카드가 한 장씩 나와요. 빈칸을 눌러 놓으세요. 한 번 놓으면 못 옮겨요.', '가로 다섯 줄, 세로 다섯 줄이 저마다 족보가 돼요.', '원페어 2, 투페어 5, 트리플 10, 스트레이트 15, 플러시 20, 풀하우스 25, 포카드 50, 스트레이트 플러시 75, 로열 100점이에요.', '모두 같은 카드를 같은 순서로 받아요.'] },
      combo: { n: '포커 괴물 잡기', i: '👾', d: '족보로 공격! 부적을 모아 괴물 셋', t: 'solo', v: 1, how: ['여덟 장 가운데 다섯 장까지 골라 내면 족보만큼 괴물을 공격해요.', '마음에 안 드는 카드는 버리고 새로 받을 수 있어요.', '괴물을 잡으면 부적을 하나 골라요. 부적에 맞는 족보를 노려 보세요.', '공격을 다 쓰기 전에 괴물 셋을 모두 잡으면 성공이에요.'] },
      quiz: { n: '족보 퀴즈', i: '🎓', d: '처음이라면 여기서 족보 익히기', t: 'solo', v: 1, how: ['열 문제가 나와요. 빨리 맞힐수록 점수가 커요.', '틀려도 까닭을 알려 드려요.'] }
    },
    holdem2: {
      std: { n: '정통 홀덤', i: '♦️', d: '내 두 장과 바닥 다섯 장으로 승부', t: 'cash', rule: 'he', how: ['두 장을 받고, 바닥에 세 장(플랍), 한 장(턴), 한 장(리버)이 차례로 열려요.', '내 카드와 바닥 카드 일곱 장 가운데 가장 좋은 다섯 장으로 겨뤄요.', '원하는 만큼 걸 수 있고, 가진 칩을 모두 거는 올인도 돼요.', '딜러(D) 다음 두 사람은 카드를 보기 전에 돈을 먼저 내요(SB, BB).'] },
      fast: { n: '번개 홀덤', i: '⚡', d: '8초 안에 결정하세요', t: 'cash', rule: 'he', time: 8, v: 1, how: ['정통 홀덤과 같지만 차례마다 8초예요.', '시간이 다 되면 저절로 체크하거나 다이해요.'] },
      short: { n: '숏덱 홀덤', i: '✂️', d: '2~5를 뺀 서른여섯 장, 큰 패가 펑펑', t: 'cash', rule: 'short', v: 1, how: ['2, 3, 4, 5를 빼고 해서 좋은 패가 자주 나와요.', '플러시가 풀하우스를 이겨요.', 'A-6-7-8-9도 스트레이트예요.'] },
      omaha: { n: '오마하', i: '4️⃣', d: '네 장 받아서 꼭 두 장만 쓰기', t: 'cash', rule: 'omaha', v: 1, how: ['네 장을 받아요. 그 가운데 꼭 두 장, 바닥에서 꼭 세 장을 써야 해요.', '한 번에 걸 수 있는 돈은 판돈만큼까지예요.'] },
      pine: { n: '파인애플', i: '🍍', d: '세 장 받고 플랍 뒤에 한 장 버리기', t: 'cash', rule: 'pine', v: 1, how: ['세 장을 받아요.', '바닥에 세 장이 열리고 건 다음, 내 카드 한 장을 버려요. 그 뒤는 홀덤과 같아요.'] },
      bomb: { n: '폭탄 홀덤', i: '💣', d: '다 같이 걸고 시작, 바닥이 두 벌', t: 'cash', rule: 'bomb', v: 1, how: ['모두 똑같이 돈을 내고 바로 바닥 카드를 열어요.', '바닥이 두 벌이에요. 한 벌에서 이길 때마다 판돈의 반을 가져요.', '두 벌을 다 이기면 모두 내 것!'] },
      push: { n: '올인 아니면 다이', i: '🚀', d: '두 장만 보고 한 번에 결정', t: 'cash', rule: 'push', stack: 10, v: 1, how: ['두 장을 보고 올인하거나 다이하거나, 딱 한 번만 정해요.', '판마다 같은 칩으로 새로 시작해요.'] },
      mix: { n: '돌아가며 홀덤', i: '🎠', d: '판마다 규칙이 바뀌어요', t: 'cash', mix: ['he', 'bomb', 'short', 'pine', 'omaha', 'push'], v: 1, how: ['판마다 다른 홀덤이 나와요. 여섯 가지가 돌아가며 나와요.', '새 판이 시작될 때 어떤 규칙인지 크게 알려 드려요.'] },
      tour: { n: '토너먼트', i: '🏆', d: '마지막까지 남으면 상금', t: 'tour', rule: 'he', v: 1, how: [TOURH, '마지막까지 남은 사람이 1등이에요. 네 명부터는 2등도 상금을 받아요.'] },
      spin: { n: '행운의 토너먼트', i: '🎰', d: '셋이서! 상금은 최대 100배', t: 'tour', rule: 'he', seats: 3, v: 1, how: ['시작할 때 돌림판이 상금을 정해요. 참가비의 2배부터 100배까지!', '셋이 겨뤄서 마지막에 남은 한 사람이 다 가져요.'] },
      bounty: { n: '현상금 사냥', i: '🎯', d: '상대를 탈락시키면 바로 상금', t: 'tour', rule: 'he', v: 1, how: [TOURH, '참가비의 반은 저마다의 현상금이에요. 누군가를 탈락시키면 그 현상금을 바로 받아요.', '나머지 반은 1등이 가져요.'] },
      surv: { n: '도장 깨기', i: '🔥', d: '1대1로 이길수록 센 상대가', t: 'tour', pl: 'one', rule: 'he', how: ['컴퓨터와 1대1로 겨뤄서 칩을 모두 따면 이겨요.', '이길 때마다 한 단계 센 상대가 나와요. 몇 연승까지 갈 수 있을까요?'] },
      race: { n: '이길 패 고르기', i: '🏇', d: '네 벌 가운데 이길 패는?', t: 'solo', v: 1, how: ['네 벌 가운데 끝까지 갔을 때 이길 패를 고르세요.', '일찍 고를수록 점수가 커요. 처음 100점, 세 장 열리면 60점, 네 장 30점, 다섯 장 10점.', '여섯 판을 해요. 틀리면 0점이에요.'] },
      quiz: { n: '홀덤 퀴즈', i: '🎓', d: '처음이라면 여기서 족보 익히기', t: 'solo', v: 1, how: ['열 문제가 나와요. 빨리 맞힐수록 점수가 커요.', '틀려도 까닭을 알려 드려요.'] }
    }
  };
  Object.values(MODES).forEach(l => Object.values(l).forEach(m => { m.pl = m.pl || 'all'; }));
  const RN = { std: '세븐 포커', fast: '번개 포커', hilo: '하이로우', low: '로우 포커', badugi: '로우바둑이', draw: '카드 바꾸기', joker: '조커 포커', indian: '인디언 포커', he: '텍사스 홀덤', short: '숏덱', omaha: '오마하', pine: '파인애플', bomb: '폭탄 홀덤', push: '올인 아니면 다이' };
  const LV = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128], FEE = 50, SPIN = [[2, 55], [3, 25], [5, 13], [10, 5], [50, 1.8], [100, .2]];
  const table = () => Q && Q.D.t !== 'solo';

  // ---------- 판 만들기 ----------
  function launch(g, o, m, lv, hs, seed) {
    const D = MODES[g][m], stage = o.stage >= 0, pl = hs.slice(); let kc = [];
    if (D.t === 'solo') { if (pl.length < 2 && !stage && !o.daily && m !== 'combo') pl.push(90, 91); }
    else {
      const want = stage ? Math.max(o.boss ? 2 : 3, hs.length) : D.pl === 'one' ? 2 : D.seats || o.n; if (D.pl === 'one') pl.splice(1); for (let i = 0; pl.length < Math.min(want, D.max || 6); i++) pl.push(90 + (D.pl === 'one' ? o.sv % 5 : i));
      if (D.seats) pl.splice(D.seats); const st = A.stakeOf(g), k = D.stack || 100;
      const pot = POT.spec(!stage && D.pl !== 'one', pl);
      kc = pl.map(s => { if (D.t === 'tour' || stage) return 3000; if (pot) return D.stack ? Math.min(st * k, pot.b[s]) : pot.b[s]; // 금액을 정한 방: 가진 돈을 모두 들고 앉고, 다시 채우지 않는다
        const p = A.players().find(x => x.presence.s === s), w = X.isCpu(s) ? A.econ() && A.econ().getProfile(s).money : s === X.mySlot() ? M.money() : p && p.presence.lk && +p.presence.lk.money; return Math.floor(Math.max(st * Math.min(20, k), Math.min(st * k, Number.isFinite(w) ? w : st * k)) / 10) * 10; });
    }
    return { pl, opt: { kc, hd: stage ? o.boss ? 10 : 6 : o.hd } };
  }
  function clean(o, pl) { const int = X.int, kc = Array.isArray(o.kc) ? pl.map((_, i) => int(o.kc[i], 0, 1e8)) : []; return { kc, hd: int(o.hd, 1, 60) }; }
  const fee = () => Q.o.stake * FEE, purse = i => Q.o.pot.b[slot(i)] + Q.net[i], feeOf = i => Q.o.pot ? Math.min(fee(), Q.o.pot.b[slot(i)]) : fee();
  const pay = n => { if (Q.o.pot) POT.pay(Q.o.pot, n); else M.pay(n); };
  function begin(q) {
    Q = q; if (q.D.t === 'solo') { S.begin(q); return; }
    const n = q.pl.length; Object.assign(q, { cash: q.D.t === 'cash' && q.o.stage < 0, tour: q.D.t === 'tour' || q.o.stage >= 0, net: Array(n).fill(0), bust: Array(n).fill(0), ko: Array(n).fill(0), paidNet: Array(n).fill(0), hist: [], emo: null, emSeen: {}, away: {}, big: null, sel: [], pre: '' });
    if (q.D.mix) { q.mixl = P.shuffle(q.D.mix.slice(), P.rng(q.seed + 5)); if (q.mixl[0] !== q.D.mix[0]) q.mixl = [q.D.mix[0], ...q.mixl.filter(x => x !== q.D.mix[0])]; }
    if (q.m === 'spin') { let x = P.rng(q.seed + 77)() * 100, i = 0; while ((x -= SPIN[i][1]) > 0 && i < 5) i++; q.mult = SPIN[i][0]; }
    hand(0, q.o.kc); if (q.mult) { q.st0 = now() + 2600; Q.spinAt = now(); }
  }
  const per = () => Q.m === 'surv' ? 6 : 4, level = h => Math.min(LV.length - 1, Math.floor(h / per()));
  const anteAt = h => Q.cash ? Q.o.stake : (Q.g === 'poker2' ? 50 : 100) * LV[level(h)];
  function hand(h, base) {
    const n = Q.pl.length; let btn = (Math.abs(Q.seed) + h) % n; for (let k = 0; k < n && !(base[btn] > 0); k++) btn = (btn + 1) % n;
    const rule = Q.mixl ? Q.mixl[h % Q.mixl.length] : Q.D.rule; Object.assign(Q, { h, base: base.slice(), log: [], cfg: { rule, seed: Q.seed * 97 + h * 7919 | 0, chips: base.slice(), btn, ante: anteAt(h) }, mk: 0, mkAt: now(), endAt: 0, stl: false, peeled: false, sel: [], pk: '', pre: '', rz: 0, botAt: null, turnAt: now(), odds: null, tip: null, skip: false, said: null });
    Q.st = P.replay(Q.cfg, []); if (h && (Q.mixl || Q.tour && h % per() === 0)) { const t = Q.mixl ? `🎠 ${RN[rule]}` : `판돈이 올랐어요! ${short(anteAt(h))}`; setTimeout(() => X.pop(t), 250); } if (Q.view) Q.view.fresh = true;
  }
  const human = () => Q.pl.filter((_, i) => !cpu(i)).length > 1, limit = () => (Q.D.time || (human() ? 25 : 0)) * 1000;
  const runout = () => Q.st.over && !Q.st.res.fold && Q.mk < Q.st.marks.length - 1, caught = () => Q.mk >= Q.st.marks.length - 1;
  const picking = () => Q.st.phase && Q.st.phase !== 'bet' && Q.st.phase !== 'over', myPick = () => picking() && caught() && Q.st.need.includes(me()) && Q.pk !== pkId(), pkId = () => `${Q.h}.${Q.st.step}`;
  const myTurn = () => !Q.over && Q.st.phase === 'bet' && Q.st.turn === me() && me() >= 0 && caught();

  // ---------- 주고받기 ----------
  const j36 = a => a.map(x => x.toString(36)).join('.'), p36 = (s, n) => { if (typeof s !== 'string' || s.length > 90) return null; const a = s.split('.').map(x => parseInt(x, 36)); return a.length === n && a.every(Number.isFinite) ? a : null; };
  function presence() { if (!table()) return S.presence(); return { h: Q.h, c: j36(Q.base), l: Q.log.join(','), n: j36(Q.net), b: j36(Q.bust), o: j36(Q.ko), k: Q.pk ? Q.pk + ':' + Q.pkv : 0, e: Q.emo || 0 }; }
  function merge(ps) {
    if (!table()) { S.merge(ps); return; } const n = Q.pl.length;
    ps.forEach(p => {
      const z = p.presence.cq, i = Q.pl.indexOf(p.presence.s), h = X.int(z.h, 0, 999), log = typeof z.l === 'string' && z.l.length < 2000 ? z.l.split(',').filter(x => /^[a-z0-9]{1,12}$/.test(x)) : [];
      if (Array.isArray(z.e) && Q.emSeen[p.presence.s] !== z.e[0]) { const old = Q.emSeen[p.presence.s] === undefined; Q.emSeen[p.presence.s] = z.e[0]; if (!old || now() - Q.t0 > 4000) fly(i, X.int(z.e[1], 0, n - 1), String(z.e[2])); }
      if (i < 0 && !p.presence.h) return;
      if (h > Q.h && (p.presence.h || i >= 0)) { const c = p36(z.c, n), net = p36(z.n, n), b = p36(z.b, n), o = p36(z.o, n); if (!c || c.some(x => x < 0 || x > 1e9)) return; if (!Q.stl && Q.st.over) settle(); if (net) { Q.net = net; } if (b) Q.bust = b; if (o) Q.ko = o; payUp(); hand(h, c); setLog(log); }
      else if (h === Q.h) { const m = Math.min(log.length, Q.log.length), fits = log.slice(0, m).join() === Q.log.slice(0, m).join(); if (fits && log.length > Q.log.length || !fits && p.presence.h && !X.O().host) setLog(log); }
      if (X.lead() && typeof z.k === 'string' && picking()) { const w = z.k.split(':'); if (w[0] === pkId() && Q.st.need.includes(i) && w[1] && w[1].startsWith(`k${i}x`)) post(w[1]); }
    });
    X.draw();
  }
  function post(a) { if (Q.over || Q.st.over) return false; const n = Q.st.log.length; setLog(Q.log.concat(a)); if (Q.st.log.length === n) { Q.log = Q.st.log.slice(); return false; } A.pushPresence(); X.draw(); return true; }
  function setLog(l) {
    const was = Q.st, had = was.log.length, mine = was.turn === me(); Q.st = P.replay(Q.cfg, l); Q.log = Q.st.log.slice(); const st = Q.st; if (st.log.length === had && st.turn === was.turn) return; Q.turnAt = now(); Q.botAt = null; Q.tip = null; Q.rz = 0; if (st.step !== was.step) { Q.sel = []; }
    if (st.marks.length !== was.marks.length) Q.mkAt = now();
    if (st.log.length > had && st.last) {
      const { who, act } = st.last, ch = cpu(who) ? who % 4 : A.charOfSlot(slot(who)); if (Q.said !== Q.h + ':' + st.log.length && typeof act === 'string' && !['choice', 'drop', 'draw', 'hilo'].includes(act)) {
        Q.said = Q.h + ':' + st.log.length; const s = X.sfx(); if (act === '체크') s?.tick(); else if (act === '다이') s?.unplace(); else s?.chip(); if (act === '올인') { s?.lift(); X.pop('올인!'); A.buzz(60); } const v = A.voice(); if (v) ['체크', '콜', '하프', '풀', '다이'].includes(act) ? v.bet(act, ch) : v.speak(act + '!', ch, { force: true });
      }
    }
    if (st.turn === me() && me() >= 0 && !st.over && !(mine && had === st.log.length)) A.buzz(25);
  }

  // ---------- 한 판의 끝: 칩과 돈, 기록 ----------
  function payUp() { // 진짜 돈 놀이는 판마다 바로 주고받는다
    if (!Q.cash) return; Q.pl.forEach((s, i) => { const d = Q.net[i] - Q.paidNet[i]; if (!d) return; Q.paidNet[i] = Q.net[i]; if (i === me()) pay(d); else if (Q.o.pot) { if (X.isCpu(s)) POT.payCpu(Q.o.pot, s, d); } else if (X.isCpu(s) && A.econ()) A.econ().applyDelta(A.econ().getProfile(s), d); });
  }
  function settle() {
    if (Q.stl || !Q.st.over) return; const st = Q.st, res = st.res, i = me(); Q.stl = true; Q.net = Q.net.map((x, k) => x + st.chips[k] - Q.base[k]);
    if (Q.tour) st.chips.forEach((c, k) => { if (c > 0 || !(Q.base[k] > 0)) return; Q.bust[k] = Q.h + 1; const p = res.pots.filter(x => x.tag !== 'back' && x.in.includes(k)).pop(); if (p && p.win[0] !== k) Q.ko[p.win[0]]++; });
    payUp(); Q.hist.unshift({ h: Q.h, rule: Q.cfg.rule, board: st.board.slice(), b2: st.board2.slice(), pot: P.pot(st), rows: Q.pl.map((s, k) => ({ s, k, in: Q.base[k] > 0, fold: st.fold[k], cards: st.hands[k], show: !res.fold && !st.fold[k] || k === i, nm: !res.fold && !st.fold[k] ? P.label(st, k) : '', d: st.chips[k] - Q.base[k] })) }); Q.hist.length = Math.min(12, Q.hist.length);
    if (i < 0 || !(Q.base[i] > 0)) return; M.count('hands'); M.score(5);
    const won = st.chips[i] - Q.base[i], ev = st.r.ev, top = !st.fold[i] && ['kr', 'std'].includes(ev) && !st.r.jk && st.hands[i].length + st.board.length >= 5 ? P.catOf(res.v ? res.v[i] : P.val(st.r, st.hands[i], st.board), ev) : -1;
    if (won > 0) { M.count('pots'); if (Q.cash) M.best('pot', won); if (res.fold) M.count('steal'); if (st.act[i] && st.act[i][0] === '올인' || st.chips[i] - won === 0) M.count('allin'); if (top >= 0 && !res.fold) { M.count('c' + top); M.best('hand', res.v[i]); if (!Q.big || res.v[i] > Q.big.v) Q.big = { v: res.v[i], cards: P.best5(st, i), nm: P.label(st, i) }; } }
    const jp = Q.cash && !Q.o.pot && (Q.cfg.rule === 'std' || Q.cfg.rule === 'he') && !res.fold; if (Q.cash) { M.d.jack = Math.min(5e7, M.d.jack + 2000); if (jp && top >= 7) { const roy = top === 8 && P.digit(res.v[i], 0) >= 12 && P.label(st, i) === '로열 플러시', v = Math.round(M.d.jack * (roy ? 1 : top === 8 ? .3 : .05) / 1000) * 1000; M.d.jack = Math.max(1e6, M.d.jack - v); M.pay(v); Q.jp = (Q.jp || 0) + v; M.count('jack'); A.toast(`🎰 잭팟! ${P.label(st, i)} +${M.won(v)}`, 'plus'); X.sfx()?.winFanfare(); } }
    M.save();
  }
  const alive = c => c.map((x, i) => x > 0 ? i : -1).filter(i => i >= 0);
  function ended() { const st = Q.st, a = alive(st.chips); if (Q.cash) return Q.h + 1 >= Q.o.hd || !!Q.o.pot && Q.pl.filter((s, i) => !cpu(i) && Q.o.pot.b[s] + Q.net[i] + (Q.stl ? 0 : st.chips[i] - Q.base[i]) > 0).length < 2; return a.length < 2 || !a.some(i => !cpu(i)) || Q.o.stage >= 0 && Q.h + 1 >= Q.o.hd; }
  function advance() { const c = Q.st.chips.slice(); if (Q.o.pot && Q.cash) c.forEach((_, i) => { c[i] = Q.D.stack ? Math.min(Q.D.stack * Q.o.stake, purse(i)) : purse(i); }); else if (Q.cash) c.forEach((x, i) => { if (Q.D.stack || x < Q.o.stake) c[i] = Math.max(Q.o.kc[i], Q.o.stake * 20 > Q.o.kc[i] && !Q.D.stack ? Q.o.stake * 20 : Q.o.kc[i]); }); hand(Q.h + 1, c); A.pushPresence(); X.draw(); }
  const place = () => Q.pl.map((_, i) => i).sort((a, b) => Q.cash ? Q.net[b] - Q.net[a] : Q.st.chips[b] - Q.st.chips[a] || Q.bust[b] - Q.bust[a] || Q.base[b] - Q.base[a]);
  function finishAll() {
    const l = place(); let w, stars = 1; if (Q.cash) w = Q.pl.filter((_, i) => Q.net[i] > 0); else if (Q.o.stage >= 0) { const c = Q.st.chips, top = l[0], ok = !cpu(top) || l.some(i => !cpu(i) && c[i] === c[top]); w = ok ? Q.pl.filter(s => !X.isCpu(s)) : [-1]; stars = c[top] >= 6000 ? 3 : c[top] >= 4500 ? 2 : 1; } else w = [Q.pl[l[0]]];
    X.finish({ wins: w, stars, pts: 20 + 5 * Q.h, delay: 300 });
  }
  function money() { // 끝날 때 정산. show 는 화면에 보일 돈, pay 는 이제 줄 돈
    if (!table()) return null; const i = me(); if (i < 0) return { show: 0, pay: 0 }; if (Q.cash) return { show: Q.net[i], pay: 0 }; if (Q.o.stage >= 0 || Q.D.pl === 'one') return null;
    const l = place(), n = Q.pl.length, f = fee(), r = l.indexOf(i); let win = 0; if (Q.m === 'spin') win = r ? 0 : f * Q.mult; else if (Q.m === 'bounty') { win = Q.ko[i] * f / 2 + (r ? 0 : n * f / 2 + f / 2); } else win = n > 3 ? r === 0 ? n * f * .7 : r === 1 ? n * f * .3 : 0 : r ? 0 : n * f;
    if (Q.o.pot) win *= Q.pl.reduce((t, _, k) => t + feeOf(k), 0) / (n * f); const mine = feeOf(i); Q.prize = Math.round(win); if (r === 0) M.count('cup'); if (Q.ko[i]) M.count('ko', Q.ko[i]); Q.bonus.push(`${r + 1}등 · 상금 ${M.won(Q.prize)} · 참가비 ${M.won(mine)}${Q.m === 'bounty' && Q.ko[i] ? ` · 현상금 ${Q.ko[i]}명` : ''}`); return { show: Q.prize - mine, pay: Q.prize - mine };
  }
  function drop() { if (!Q) return; if (table()) { const i = me(); if (!Q.over && i >= 0) { if (Q.cash && !Q.stl && !Q.st.over && Q.st.put[i]) { pay(-Q.st.put[i]); A.toast(`나가면서 건 돈 ${M.won(Q.st.put[i])}은 돌려받지 못해요`, 'minus'); } else if (Q.cash && !Q.stl && Q.st.over) settle(); else if (Q.tour && Q.o.stage < 0 && Q.D.pl !== 'one') { pay(-feeOf(i)); A.toast(`토너먼트 참가비 -${M.won(feeOf(i))}`, 'minus'); } } } else S.drop(); Q = null; }

  // ---------- 시간 ----------
  function gone(i) { if (cpu(i) || i === me()) return false; const here = X.O().peers.some(p => p.presence.s === slot(i) && p.presence.gid === Q.gid); if (here) { delete Q.away[i]; return false; } if (!Q.away[i]) Q.away[i] = now(); const w = now() - Q.away[i]; if (w > 12000 && !Q['told' + i]) { Q['told' + i] = 1; A.toast(`${A.nameOf(slot(i))}님이 자리를 비워서 저절로 쉬어 가요`); } return w > 12000; }
  function tick(t) {
    Q = X.Q; if (!table()) { S.tick(t); return; } if (Q.st0) { if (t < Q.st0) return; Q.st0 = 0; Q.mkAt = Q.turnAt = t; X.draw(); } const st = Q.st, i = me();
    if (!caught()) { if (t - Q.mkAt > fx(runout() ? 1500 : 380)) { Q.mk++; Q.mkAt = t; Q.turnAt = t; Q.odds = null; X.draw(); } return; }
    if (st.over) {
      if (!Q.endAt) { if (t - Q.mkAt < fx(st.res.fold ? 250 : 900) || t - Q.turnAt < fx(700)) return; Q.endAt = t; settle(); cheer(); A.pushPresence(); X.draw(); return; }
      const hold = fx(st.res.fold ? 2600 : 6500), w = t - Q.endAt; if (w > hold || Q.skip || w > 900 && quick()) { if (ended()) finishAll(); else if (X.lead()) advance(); } return;
    }
    const L = limit(), w = t - Q.turnAt;
    if (st.phase === 'bet') {
      const s = st.turn; if (s === i) { if (Q.pre && w > 350) { const p = Q.pre, call = P.callOf(st, i); Q.pre = ''; if (p === 'fold') { post(call ? 'f' : 'c'); return; } if (p === 'check' && !call || p === 'call') { post('c'); return; } X.draw(); } if (L && w > L) { post(P.callOf(st, i) ? 'f' : 'c'); A.toast('시간이 다 됐어요', 'warn'); } return; }
      if (!X.lead()) return; if (cpu(s)) { if (!Q.botAt) Q.botAt = t + (quick() ? 120 : fx(st.cur > st.sp[s] && st.cur - st.sp[s] > st.chips[s] * .4 ? 1500 : 650) + Math.random() * fx(700)); if (t > Q.botAt) post(P.bot(st, s, X.lvOf(slot(s)))); }
      else if (gone(s) && w > 700 || L && w > L + 4000) post(P.callOf(st, s) ? 'f' : 'c'); return;
    }
    if (Q.pre) Q.pre = ''; if (L && st.need.includes(i) && Q.pk !== pkId() && w > L) sendPick(P.botPick(st, i, 5));
    if (X.lead()) { const s = st.need.find(k => cpu(k) ? w > (quick() ? 100 : fx(500 + 420 * k)) : gone(k) || L && w > L + 4000); if (s !== undefined) post(cpu(s) ? P.botPick(st, s, X.lvOf(slot(s))) : P.botPick(st, s, 5)); }
  }
  const quick = () => !Q.pl.some((_, i) => !cpu(i) && !Q.st.fold[i]); // 사람이 모두 다이하면 빨리 돌린다
  function sendPick(a) { Q.sel = []; Q.pkv = a; Q.pk = pkId(); X.sfx()?.flip(); if (X.lead()) post(a); else A.pushPresence(); X.draw(); }
  function cheer() {
    const st = Q.st, r = st.res, s = X.sfx(); s?.chip(); setTimeout(() => X.sfx()?.chip(), 160); if (r.win.includes(me())) s?.bingoPop();
    if (!r.fold && ['kr', 'std', 'short'].includes(st.r.ev)) { const c = Math.max(...r.win.map(i => P.catOf(Math.max(r.v[i], r.v2[i] || 0), st.r.ev))); if (c >= 6) { const w = r.win.find(i => P.catOf(Math.max(r.v[i], r.v2[i] || 0), st.r.ev) === c); X.pop(`✨ ${P.label(st, w, true, (r.v2[w] || 0) > r.v[w])} ✨`); A.buzz(90); Q.view?.spark(); } }
    if (Q.tour) Q.bust.forEach((b, i) => { if (b === Q.h + 1) A.toast(`${esc(X.nameOf(slot(i)))} 탈락!`, i === me() ? 'minus' : 'info'); });
  }

  // ---------- 카드 그림 ----------
  const SP = ['M12 2C6 8 2.500 10.800 2.500 14.600c0 2.700 2 4.400 4.400 4.400 1.600 0 3-.7 4-2-.2 2-.9 3.600-2.400 5h7c-1.500-1.400-2.200-3-2.400-5 1 1.300 2.400 2 4 2 2.400 0 4.400-1.700 4.400-4.400C21.500 10.800 18 8 12 2Z', 'M12 1.500 20.500 12 12 22.500 3.500 12Z', 'M12 21C5 15 2 11.500 2 7.800 2 4.900 4.200 3 6.800 3 9 3 11 4.300 12 6.200 13 4.300 15 3 17.200 3 19.800 3 22 4.900 22 7.800 22 11.500 19 15 12 21Z', 'M12 2a4.600 4.600 0 0 1 3.900 7A4.700 4.700 0 1 1 13.100 16c.2 2.600.9 4.400 2.400 6h-7c1.500-1.600 2.200-3.400 2.400-6A4.700 4.700 0 1 1 8.100 9 4.600 4.600 0 0 1 12 2Z'];
  const suit = s => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SP[s]}" fill="currentColor"/></svg>`, PIC = { 9: '🤵', 10: '👸', 11: '🤴' };
  const NM = ['스페이드', '다이아', '하트', '클로버'], inner = c => c > 51 ? '<b>JOKER</b><em>🤡</em>' : `<b>${P.RANKS[c >> 2]}</b><u>${suit(c & 3)}</u><em>${PIC[c >> 2] || suit(c & 3)}</em>`;
  const cardCls = c => c == null || c < 0 ? 'pk back' : c > 51 ? 'pk jk' : `pk s${c & 3}${PIC[c >> 2] ? ' pic' : ''}`;
  const card = (c, cls = '', at = '') => `<i class="${cardCls(c)} ${cls}" ${c >= 0 && c < 52 ? `aria-label="${NM[c & 3]} ${P.RANKS[c >> 2]}"` : ''} ${at}>${c == null || c < 0 ? '' : inner(c)}</i>`;
  const skin = () => `pf-${M.d.use.felt} pb-${M.d.use.back}${M.d.four ? ' four' : ''}`;

  // ---------- 테이블 ----------
  const SPOT = { 1: ['t'], 2: ['l', 'r'], 3: ['l', 't', 'r'], 4: ['l2', 'l', 'r', 'r2'], 5: ['l2', 'l', 't', 'r', 'r2'] };
  function board(stage) { if (!table()) { S.board(stage); return; } if (!Q.view || Q.view.stage !== stage) Q.view = View(stage); Q.view.sync(); }
  function View(stage) {
    const bot = Math.max(0, me()), n = Q.pl.length, opp = P.range(n - 1, k => (bot + k + 1) % n), spot = SPOT[n - 1];
    stage.innerHTML = `<div class="pkt"><div class="pk-oval"></div><div class="pk-mid"><p class="pk-info"></p><div class="pk-bd a"></div><div class="pk-bd b"></div><div class="pk-pot"><i class="pk-chip"></i><b></b></div><p class="pk-say"></p></div>${opp.map((i, k) => `<button class="pk-seat at-${spot[k]}" data-b="aim:${i}" data-i="${i}"><span class="pk-top"><span class="pk-av"></span><span class="pk-id"><b></b><small></small></span></span><span class="pk-cs"></span><span class="pk-act"></span><span class="pk-bet"></span><span class="pk-dl">D</span></button>`).join('')}<div class="pk-me" data-i="${bot}"><div class="pk-hn"></div><span class="pk-cs"></span><div class="pk-row"><span class="pk-top"><span class="pk-av"></span><span class="pk-id"><b></b><small></small></span></span><span class="pk-act"></span><span class="pk-bet"></span><span class="pk-dl">D</span><span class="pk-tools"></span></div></div><div class="pk-fx"></div></div>`;
    const T = stage.firstElementChild, $ = s => T.querySelector(s), seat = P.range(n, i => T.querySelector(`[data-i="${i}"]`)), potEl = $('.pk-pot'), fxl = $('.pk-fx'); let size = '', first = true, spWas = Array(n).fill(0), hWas = Q.h, ended = false;
    const set = (e, h) => { if (e && e._h !== h) { e._h = h; e.innerHTML = h; } }, mid = e => { const a = e.getBoundingClientRect(), b = T.getBoundingClientRect(); return [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top]; };
    const move = (from, to, html, ms = 420, delay = 0, land) => { const [x, y] = mid(from), [u, v] = mid(to), e = document.createElement('span'); e.className = 'pk-fly'; e.innerHTML = html; fxl.appendChild(e); const an = e.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,-50%)`, opacity: 1 }, { transform: `translate(${(x + u) / 2}px,${(y + v) / 2 - 26}px) translate(-50%,-50%) scale(1.15)`, offset: .5 }, { transform: `translate(${u}px,${v}px) translate(-50%,-50%)`, opacity: .9 }], { duration: fx(ms), delay, easing: 'ease-in-out', fill: 'backwards' }); an.onfinish = () => { e.remove(); land && land(); }; setTimeout(() => e.remove(), fx(ms) + delay + 400); };
    // 카드 줄: 바뀐 카드만 고쳐서 움직임이 끊기지 않게 한다
    function cards(box, l, quiet) {
      while (box.children.length > l.length) box.lastElementChild.remove();
      l.forEach((x, k) => {
        let e = box.children[k]; const key = x.c + (x.cv ? 'v' : ''); if (!e) { e = document.createElement('i'); box.appendChild(e); }
        if (e._k !== key) { const was = e._k; e._k = key; e.innerHTML = x.c < 0 ? '' : inner(x.c) + (x.cv ? '<s class="pk-cover"></s>' : ''); if (x.c >= 0 && x.c < 52) e.setAttribute('aria-label', `${NM[x.c & 3]} ${P.RANKS[x.c >> 2]}`); else e.removeAttribute('aria-label');
          if (!quiet) { if (was === undefined || x.fresh) { const [a, b] = mid(potEl), [u, v] = mid(e); e.animate([{ transform: `translate(${a - u}px,${b - v}px) rotate(-120deg) scale(.5)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: fx(330), delay: (x.d || 0) * fx(70), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); if (!(k % 2)) setTimeout(() => X.sfx()?.cardDeal(), (x.d || 0) * fx(70)); } else if (x.c >= 0) { e.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1.08)' }, { transform: 'none' }], { duration: fx(260) }); X.sfx()?.flip(); } } }
        const cl = `${cardCls(x.c)} ${x.cls || ''}`; if (e.className !== cl) e.className = cl; if (x.at != null) e.dataset.c = x.at; else delete e.dataset.c;
      });
    }
    function sync() {
      const st = Q.st, mk = st.marks[Math.min(Q.mk, st.marks.length - 1)] || { b: 0, h: 0 }, W = stage.clientWidth, H = stage.clientHeight - 14, me0 = me(), done = !!Q.endAt, open = st.over && !st.res.fold, cnt0 = Math.max(...st.hands.map(h => h.length)), big = st.r.steps.includes('choice') || Q.cfg.rule === 'fast', skinNow = skin();
      const key = [W, H, cnt0 > 4, st.r.two, st.board.length > 0 || Q.g === 'holdem2'].join(); if (key !== size) { size = key; const two = st.r.two, he = Q.g === 'holdem2'; const mw = Math.min(he ? cnt0 > 3 ? 62 : 70 : 58, (W - 20) / (big ? 7 : Math.max(5, cnt0)) - 4, H * (cnt0 > 3 && he || two ? .13 : .15)), bw = Math.min(56, (W - 40) / 5 - 5, H * (two ? .088 : .115)), ow = Math.min(34, big ? W * .072 : W * .085, H * .068); T.style.cssText = `--mw:${mw.toFixed(1)}px;--bw:${bw.toFixed(1)}px;--ow:${ow.toFixed(1)}px`; }
      T.className = `pkt ${skinNow}${big ? ' seven' : ''}${Q.g === 'holdem2' ? ' he' : ''}${st.r.two ? ' two' : ''}${done ? ' done' : ''}${cnt0 > 4 && !big ? ' five' : ''}${H < 480 ? ' tight' : ''}${H < 440 ? ' low' : ''}`; const still = first || Q.h !== hWas && document.hidden, newHand = Q.h !== hWas; if (newHand) { hWas = Q.h; spWas = Array(n).fill(0); T.querySelectorAll('.pk-cs,.pk-bd').forEach(e => { e.innerHTML = ''; }); ended = false; }
      const hl = new Set(), hb = [new Set(), new Set()]; if (done && open) st.res.pots.filter(p => p.tag !== 'back').forEach(p => p.win.forEach(i => P.best5(st, i, p.tag).forEach(c => { if (st.hands[i].includes(c)) hl.add(c); else hb[p.tag === 'b2' ? 1 : 0].add(c); })));
      if (runout() && !Q.odds && !st.r.steps.includes('draw')) Q.odds = P.equity(st, 0, 240, { open: 1, b: mk.b, h: mk.h }); if (caught()) Q.odds = null;
      seat.forEach((e, i) => {
        const mine = e.classList.contains('pk-me'), self = i === me0, av = e.querySelector('.pk-av'), inG = Q.base[i] > 0, fold = st.fold[i], won = done && st.res.win.includes(i), turn = st.turn === i && caught() && !st.over || picking() && caught() && st.need.includes(i), ch = done ? st.chips[i] : st.chips[i] - (st.over ? st.res.gain[i] : 0);
        e.classList.toggle('turn', turn); e.classList.toggle('fold', fold && inG); e.classList.toggle('out', !inG); e.classList.toggle('won', won); e.classList.toggle('lose', done && open && !fold && !won); e.style.setProperty('--pc', A.colorOf(slot(i)));
        const ex = won ? 5 : done && open && !fold ? 2 : !inG ? 2 : fold ? 6 : st.act[i] && st.act[i][0] === '올인' ? 4 : null; set(av, A.faceOf(slot(i), ex)); set(e.querySelector('.pk-id b'), esc(X.nameOf(slot(i)))); set(e.querySelector('.pk-id small'), !inG ? '탈락' : ch ? short(ch) : '올인'); e.querySelector('.pk-dl').hidden = i !== st.btn;
        const a = st.act[i], bub = Q.odds && !fold && inG ? `<em class="odds">${Math.round(Q.odds[i] * 100)}%</em>` : done && open && !fold && inG ? `<em class="nm">${st.r.hl ? ['', '하이 ', '로우 ', '스윙 '][st.decl[i]] : ''}${esc(P.label(st, i, !mine, st.r.two && st.res.v2[i] > st.res.v[i]))}</em>` : a && inG && !(done && !fold) ? `<em class="${{ 다이: 'no', 체크: 'ck', 콜: 'cl', 올인: 'al', SB: 'bl', BB: 'bl', 패스: 'ck' }[a[0]] || (/교환/.test(a[0]) ? 'ck' : 'up')}">${a[0]}</em>` : ''; set(e.querySelector('.pk-act'), bub);
        const sp = st.sp[i], bet = e.querySelector('.pk-bet'); set(bet, done && st.res.gain[i] > 0 ? `<i class="pk-chip"></i>+${short(st.res.gain[i])}` : !st.over && sp ? `<i class="pk-chip"></i>${short(sp)}` : ''); bet.classList.toggle('win', done && st.res.gain[i] > 0); if (!still && sp > spWas[i] && !st.over) move(av, potEl, '<i class="pk-chip"></i>'); spWas[i] = sp;
        const hand = inG ? st.hands[i].slice(0, mk.h) : [], hideUp = st.phase === 'choice', last = big && Q.cfg.rule !== 'fast' && hand.length === 7;
        const l = hand.map((c, k) => { const up = st.ups[i][k] && !hideUp, see = st.r.blind ? !self || st.over : self || up || open && !fold, out = fold && !up && !self; return { c: see && !out ? c : -1, d: k + ((i - st.btn + n) % n) * .6, at: self && (mine && (myPick() || last && !st.over)) ? k : null, cv: self && last && k === 6 && !Q.peeled && !st.over && M.d.peel, cls: (self && up && (big || st.r.steps.includes('choice')) ? 'up ' : '') + (hl.has(c) && !fold ? 'hl ' : done && open && !fold ? 'dim ' : '') + (self && myPick() && Q.sel.includes(k) ? st.phase === 'choice' ? Q.sel[0] === k ? 'bye ' : 'show ' : 'bye ' : '') }; });
        cards(e.querySelector('.pk-cs'), !mine && fold && !l.some(x => x.c >= 0) ? [] : l, still);
      });
      cards($('.pk-bd.a'), st.board.slice(0, mk.b).map((c, k) => ({ c, d: mk.b === 3 ? k * 2 : 0, cls: hb[0].has(c) ? 'hl' : done && open ? 'dim' : '' })), still); cards($('.pk-bd.b'), st.board2.slice(0, mk.b).map((c, k) => ({ c, d: mk.b === 3 ? k * 2 + 3 : 0, cls: hb[1].has(c) ? 'hl' : done && open ? 'dim' : '' })), still);
      set(potEl.querySelector('b'), short(P.pot(st))); potEl.classList.toggle('empty', done);
      set($('.pk-info'), Q.mult && Q.st0 ? '' : [Q.mixl ? RN[Q.cfg.rule] : '', Q.g === 'holdem2' && !st.r.bombs ? `블라인드 ${short(Math.floor(st.ante / 2))}/${short(st.ante)}` : `기본 ${short(st.ante * (st.r.bombs ? 3 : 1))}`, Q.cash && !st.r.jk && ['std', 'he'].includes(Q.cfg.rule) ? `🎰 ${short(M.d.jack)}` : ''].filter(Boolean).join(' · '));
      const w = st.res, say = done ? w.fold ? `<b>${esc(X.nameOf(slot(w.win[0])))}</b> 승리! 모두 다이` : winText() : ''; set($('.pk-say'), say);
      if (done && !ended) { ended = true; if (!still) w.gain.forEach((g, i) => { if (g > 0) for (let k = 0; k < 4; k++) move(potEl, seat[i].querySelector('.pk-av'), '<i class="pk-chip"></i>', 560, k * 90); }); }
      if (me0 >= 0) { const h = st.hands[me0], hl0 = Q.base[me0] > 0 && !st.r.blind && mk.h && !(big && h.length === 7 && !Q.peeled && !st.over && M.d.peel && mk.h === 7) ? st.over && !done && !st.fold[me0] ? '' : lab(st, me0, mk) : ''; set($('.pk-hn'), Q.tip ? `💡 ${Q.tip}` : picking() && myPick() ? '' : hl0); set($('.pk-tools'), `<button data-b="sheet:hands" aria-label="족보">📖</button><button data-b="sheet:past" aria-label="지난 판">📜</button>${human() ? '' : `<button data-b="tip" aria-label="힌트" ${myTurn() && !Q.tip ? '' : 'disabled'}>💡<small>${X.costOf('hint') ? '' : M.d.tk.hint}</small></button>`}`); }
      spinner(); first = false;
    }
    function lab(st, i, mk) { if (st.fold[i] && !st.over) return '다이한 판이에요'; const two = st.r.two ? ` / ${P.name(P.val(st.r, st.hands[i], st.board2.slice(0, mk.b)), st.r.ev, true)}` : ''; return P.name(P.val(st.r, st.hands[i], st.board.slice(0, mk.b)), st.r.ev, !!two) + two + (st.r.hl ? ` · 로우 ${P.name(P.rateLow(st.hands[i]), 'low')}` : ''); }
    function winText() { const st = Q.st, r = st.res, l = r.pots.filter(p => p.tag !== 'back'), t = { hi: '하이', lo: '로우', b1: '윗바닥', b2: '아랫바닥' }, seen = new Set(), o = []; l.forEach(p => { const k = p.tag + p.win.join(); if (seen.has(k)) return; seen.add(k); o.push(`${t[p.tag] ? t[p.tag] + ' ' : ''}<b>${p.win.map(i => esc(X.nameOf(slot(i)))).join(', ')}</b> ${p.tag === 'lo' ? P.name(r.lo[p.win[0]], 'low') : p.tag === 'hi' ? P.name(r.v[p.win[0]], st.r.ev) : P.label(st, p.win[0], false, p.tag === 'b2')}`); }); return o.slice(0, 3).join('<br>'); }
    function spinner() { let e = T.querySelector('.pk-spin'); if (!Q.mult || !Q.st0) { e?.remove(); return; } if (e) return; e = document.createElement('div'); e.className = 'pk-spin'; const f = Q.o.stake * FEE; e.innerHTML = `<p>이번 상금은?</p><div><b>${P.range(18, k => `<span>${SPIN[[0, 1, 0, 2, 1, 3, 0, 4, 1, 5][k % 10]][0]}배</span>`).join('')}<span>${Q.mult}배</span></b></div><small>${M.won(f * Q.mult)}</small>`; T.appendChild(e); e.querySelector('b').animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-18 / 19 * 100}%)` }], { duration: 1900, easing: 'cubic-bezier(.15,.7,.15,1)', fill: 'forwards' }); setTimeout(() => { e.classList.add('on'); X.sfx()?.bingoPop(); }, 1900); }
    // 마지막 카드 쪼기: 끌어서 조금씩 보거나 눌러서 바로 연다
    let drag = null; T.addEventListener('pointerdown', e => { const c = e.target.closest('.pk-cover'); if (!c) return; e.preventDefault(); drag = { c, y: e.clientY, x: e.clientX, m: 0 }; try { T.setPointerCapture(e.pointerId); } catch {} });
    T.addEventListener('pointermove', e => { if (!drag) return; const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y); drag.m = Math.max(drag.m, d); drag.c.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px)`; });
    const up = () => { if (!drag) return; const d = drag; drag = null; if (d.m < 8 || d.m > d.c.offsetHeight * .7) { Q.peeled = true; X.sfx()?.flip(); X.draw(); } else d.c.style.transform = ''; }; T.addEventListener('pointerup', up); T.addEventListener('pointercancel', up);
    T.addEventListener('click', e => { const c = e.target.closest('.pk-me [data-c]'); if (c) tapCard(+c.dataset.c); });
    return { stage, sync, T, seat, spark() { for (let k = 0; k < 16; k++) { const e = document.createElement('span'); e.className = 'pk-fly'; e.textContent = ['✨', '⭐', '🌟', '💫'][k % 4]; fxl.appendChild(e); const [x, y] = mid(potEl), a = k / 16 * 6.283, r = 90 + k % 3 * 40; e.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.3)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r}px) translate(-50%,-50%) scale(1.5)`, opacity: 0 }], { duration: 1100, easing: 'ease-out', fill: 'forwards' }).onfinish = () => e.remove(); } }, throwAt(a, b, em) { if (!seat[b]) return; const from = a >= 0 && seat[a] ? seat[a].querySelector('.pk-av') : potEl, to = seat[b].querySelector('.pk-av'); move(from, to, `<span class="pk-em">${em}</span>`, 620, 0, () => { X.sfx()?.clack(); to.animate([{ transform: 'none' }, { transform: 'rotate(-14deg) scale(1.15)' }, { transform: 'rotate(14deg) scale(1.1)' }, { transform: 'none' }], { duration: 420 }); const s = document.createElement('span'); s.className = 'pk-fly'; const [x, y] = mid(to); s.innerHTML = `<span class="pk-em big">${{ '🍅': '💥', '🥚': '🍳', '💣': '💥', '💦': '🌊' }[em] || em}</span>`; fxl.appendChild(s); s.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.6)`, opacity: 1 }, { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1.4)`, opacity: 1, offset: .5 }, { transform: `translate(${x}px,${y - 20}px) translate(-50%,-50%) scale(1.3)`, opacity: 0 }], { duration: 1100, fill: 'forwards' }).onfinish = () => s.remove(); }); } };
  }
  const EMO = ['🍅', '❤️', '👏', '🌹', '🥚', '💦', '💣', '👍'];
  function fly(from, to, em) { if (!EMO.includes(em)) return; Q.view?.throwAt(from, to, em); }
  function live($) {
    if (!table()) { S.live($); return; } const L = limit(), t = now(), run = L && caught() && !Q.st.over ? Math.max(0, 1 - (t - Q.turnAt) / L) : -1; if (Q.view) Q.view.seat.forEach(e => e.style.setProperty('--p', e.classList.contains('turn') ? run < 0 ? 1 : run.toFixed(3) : 0));
    const e = $.querySelector('#cbTime'), x = run >= 0 && (myTurn() || myPick()) ? Math.ceil(run * L / 1000) + '초' : Q.cash ? `${Q.h + 1}/${Q.o.hd}판` : `${Q.h + 1}판째`; if (e && e.textContent !== x) e.textContent = x;
  }

  // ---------- 아래 단추 ----------
  function tapCard(k) {
    if (!myPick()) return; const ph = Q.st.phase, at = Q.sel.indexOf(k); X.sfx()?.lift(); if (at >= 0) Q.sel.splice(at, 1); else if (ph === 'choice') { if (Q.sel.length > 1) Q.sel.pop(); Q.sel.push(k); } else if (ph === 'drop') Q.sel = [k]; else if (ph === 'draw') { if (Q.sel.length >= Q.st.r.max) { A.toast(`${Q.st.r.max}장까지 바꿀 수 있어요`); return; } Q.sel.push(k); } X.draw();
  }
  const btn = (a, t, s = '', cls = '', off) => `<button class="pk-b ${cls}" data-b="${a}" ${off ? 'disabled' : ''}><b>${t}</b>${s ? `<small>${s}</small>` : ''}</button>`;
  function foot() {
    if (!table()) return S.foot(); const st = Q.st, i = me(); if (Q.over) return Q.shown && Q.hide ? '<div class="qz-helps"><button data-b="back"><b>결과 보기</b></button></div>' : '<div class="pk-foot"></div>'; const box = (h, c = '') => `<div class="pk-foot ${c}">${h}</div>`, tell = t => box(`<p class="cb-tell">${t}</p>`);
    if (Q.endAt) return box(`<p class="cb-tell">${ended() ? '곧 결과가 나와요' : i >= 0 && Q.base[i] > 0 ? `이번 판 <b>${st.chips[i] - Q.base[i] >= 0 ? '+' : ''}${short(st.chips[i] - Q.base[i])}</b>` : '곧 다음 판이에요'}</p>${X.lead() && !ended() ? btn('next', '다음 판 ▶', '', 'go') : ''}`);
    if (Q.st0) return tell('상금을 정하고 있어요'); if (i < 0) return tell('구경하는 중이에요'); if (!(Q.base[i] > 0)) return tell('탈락했어요. 남은 승부를 구경하세요'); if (st.over) return tell(runout() ? '카드를 여는 중…' : ''); if (st.fold[i]) return tell(quick() ? '빨리 돌리는 중…' : '다이했어요. 다음 판을 기다려요');
    if (picking() && caught()) {
      const ph = st.phase, s = Q.sel; if (!myPick()) return tell('다른 사람이 고르는 중…');
      if (ph === 'choice') return box(`<p class="cb-tell">${s.length < 1 ? '<b>버릴</b> 카드를 누르세요' : s.length < 2 ? '모두에게 <b>보여 줄</b> 카드를 누르세요' : '이대로 할까요?'}</p>${btn('pick', '좋아요', '', 'go', s.length < 2)}`);
      if (ph === 'drop') return box(`<p class="cb-tell">${s.length ? '이 카드를 버릴까요?' : '<b>버릴</b> 카드 한 장을 누르세요'}</p>${btn('pick', '버리기', '', 'go', !s.length)}`);
      if (ph === 'draw') return box(`<p class="cb-tell">바꿀 카드를 누르세요 (${st.r.max}장까지)</p>${btn('pick', s.length ? `${s.length}장 바꾸기` : '안 바꿀래요', '', 'go')}`);
      return box(`<p class="cb-tell">어느 쪽으로 겨룰까요?</p><div class="pk-g3">${btn('hilo:1', '하이', '높은 패', 'up')}${btn('hilo:2', '로우', '낮은 패', 'call')}${btn('hilo:3', '스윙', '둘 다!', 'die')}</div>`);
    }
    if (!myTurn()) { const p = (k, t) => `<button class="pk-pre${Q.pre === k ? ' on' : ''}" data-b="pre:${k}">${t}</button>`; return box(`<p class="cb-tell">${st.turn >= 0 && caught() ? `${esc(X.nameOf(slot(st.turn)))} 생각 중…` : '카드를 나누는 중…'}</p>${st.chips[i] ? `<div class="pk-pres">${p('fold', '체크 아니면 다이')}${p('check', '체크')}${p('call', '무조건 콜')}</div>` : ''}`); }
    const op = P.options(st, i), f = op.find(o => o[0] === 'f'), c = op.find(o => o[0] === 'c'), ups = op.filter(o => o !== f && o !== c), base = btn(f ? 'mv:f' : '', '다이', '', 'die', !f) + btn('mv:c', c[1], c[2] ? short(c[2]) : '', 'call');
    if (st.r.bet === 'kr') { const names = [st.cur ? '따당' : '삥', '쿼터', '하프', '풀']; return box(`<div class="pk-g4">${names.map(nm => { const o = ups.find(x => x[1] === nm); return o ? btn('mv:' + o[0], o[3] ? '올인' : nm, short(o[2]), 'up') : btn('', nm, '', 'up', true); }).join('')}</div><div class="pk-g2">${base}</div>`, 'bet'); }
    if (st.r.po) return box(`<div class="pk-g2">${base}</div>${ups.length ? `<div class="pk-g1">${btn('mv:' + ups[0][0], '🚀 올인', short(ups[0][2]), 'up')}</div>` : ''}`, 'bet');
    if (!ups.length) return box(`<div class="pk-g2">${base}</div>`, 'bet'); const max = P.toMax(st, i), min = Math.min(max, st.cur + st.minr); if (!Q.rz || Q.rz > max || Q.rz < min) Q.rz = min;
    return box(`<div class="pk-pres">${ups.map(o => `<button class="pk-pre" data-b="rz:${parseInt(o[0].slice(1), 36)}">${o[1]}</button>`).join('')}</div><label class="pk-rz"><span>${short(min)}</span><input id="pkRz" type="range" min="0" max="1000" aria-label="올릴 금액"><span>${short(max)}</span></label><div class="pk-g3">${base}${btn('raise', st.cur ? '레이즈' : '베팅', '<span id="pkRv"></span>', 'up')}</div>`, 'bet');
  }
  function rzSync() { const e = document.getElementById('pkRz'), v = document.getElementById('pkRv'); if (!e || !myTurn()) return; const st = Q.st, i = me(), max = P.toMax(st, i), min = Math.min(max, st.cur + st.minr); if (document.activeElement !== e || !Q.rzOn) e.value = max > min ? Math.round(1000 * Math.sqrt((Q.rz - min) / (max - min))) : 1000; const t = (Q.rz >= st.sp[i] + st.chips[i] ? '올인 ' : '') + short(Q.rz - st.sp[i]); if (v && v.textContent !== t) v.textContent = t; }
  function rzIn(e) { const st = Q.st, i = me(), max = P.toMax(st, i), min = Math.min(max, st.cur + st.minr), x = e.value / 1000, u = Math.max(10, Math.pow(10, Math.floor(Math.log10(Math.max(10, st.ante))) - 1) * 5); let v = min + (max - min) * x * x; v = x >= .995 ? max : Math.round(v / u) * u; Q.rz = Math.max(min, Math.min(max, v)); Q.rzOn = true; rzSync(); Q.rzOn = false; }
  function act(k, a) {
    if (!table()) return S.act(k, a); const st = Q.st, i = me(), enc = v => `k${i}x${v.toString(36)}`;
    if (k === 'mv') { if (myTurn() && a) { A.buzz(18); post(a); } } else if (k === 'raise') { if (!myTurn()) return true; const all = st.sp[i] + st.chips[i]; A.buzz(18); post((Q.rz >= all ? 'a' : 'r') + Math.min(Q.rz, all).toString(36)); } else if (k === 'rz') { Q.rz = +a; X.sfx()?.tick(); }
    else if (k === 'pre') { Q.pre = Q.pre === a ? '' : a; X.sfx()?.tick(); } else if (k === 'next') { Q.skip = true; X.sfx()?.btn(); }
    else if (k === 'pick') { if (!myPick()) return true; const s = Q.sel; if (st.phase === 'choice') { if (s.length === 2) sendPick(enc(s[1] * 4 + s[0])); } else if (st.phase === 'drop') { if (s.length) sendPick(enc(s[0])); } else sendPick(enc(s.reduce((m, x) => m | 1 << x, 0))); } else if (k === 'hilo') { if (myPick()) sendPick(enc(+a)); }
    else if (k === 'aim') { if (i < 0 || +a === i) return true; Q.aim = +a; X.S().csheet = 'throw'; } else if (k === 'throw') { X.S().csheet = ''; if (now() - (Q.emAt || 0) < 1500) return true; Q.emAt = now(); Q.emo = [Q.emAt % 1e6, Q.aim, a]; A.pushPresence(); const q = Q, to = Q.aim; setTimeout(() => { if (Q === q) fly(i, to, a); }, 30); M.count('throw'); if (cpu(to) && Math.random() < .5) setTimeout(() => { if (Q === q && !Q.over) fly(to, i, ['❤️', '👏', '🌹', '👍'].includes(a) ? ['❤️', '👍'][to % 2] : EMO[[0, 4, 5][to % 3]]); }, 1500 + Math.random() * 1200); }
    else if (k === 'tip') tip(); else return false; return true;
  }
  function tip() {
    if (!myTurn() || Q.tip || !X.payHelp('hint')) return; const st = Q.st, i = me(), e = P.equity(st, i, 400, { smart: 1 }).eq, call = P.callOf(st, i), odds = call / (P.pot(st) + call), fair = 1 / P.seats(st).length;
    Q.tip = `이길 확률 약 ${Math.round(e * 100)}% · ${call ? e < odds - .02 ? '다이가 나아요' : e > Math.max(.55, fair * 1.7) ? '올려도 좋아요' : '콜 할 만해요' : e > fair * 1.4 ? '걸어 볼 만해요' : '체크하세요'}`; A.voice()?.say('hint', A.myChar());
  }

  // ---------- 창: 족보, 지난 판, 던지기 ----------
  const HANDS = [[9, '파이브카드', [48, 49, 50, 51, 52], 'jk'], [8, '로열 플러시', [48, 44, 40, 36, 32], 'roy'], [8, '스트레이트 플러시', [30, 26, 22, 18, 14]], [7, '포카드', [44, 45, 46, 47, 9]], [6, '풀하우스', [40, 41, 42, 28, 29]], [5, '플러시', [50, 38, 26, 18, 6]], [4, '마운틴', [48, 45, 42, 39, 32], 'kr'], [4, '백스트레이트', [48, 1, 6, 11, 12], 'kr'], [4, '스트레이트', [32, 29, 26, 23, 16]], [3, '트리플', [36, 37, 38, 20, 5]], [2, '투페어', [48, 50, 24, 25, 9]], [1, '원페어', [44, 46, 33, 19, 4]], [0, '하이카드', [48, 37, 26, 15, 4]]];
  const LOWH = [['5-4-3-2-A', [12, 9, 6, 3, 48]], ['6-4-3-2-A', [16, 9, 6, 3, 48]], ['7-5-4-3-2', [20, 13, 10, 7, 0]], ['8-7-5-3-A', [24, 21, 14, 7, 48]], ['K 탑', [44, 21, 14, 7, 0]], ['페어가 있는 패', [48, 49, 6, 11, 16]]], BADH = [['골프', [48, 1, 6, 11]], ['세컨드', [48, 1, 6, 15]], ['서드', [48, 1, 10, 15]], ['메이드', [0, 17, 30, 35]], ['베이스', [48, 1, 6, 10]], ['투베이스', [48, 1, 5, 4]]];
  function chances() { // 끝까지 갔을 때 내 패가 무엇이 될지 무작위로 나눠 보고 센다
    const st = Q && table() ? Q.st : null, i = Q ? Q.seat : -1; if (!st || i < 0 || st.over || st.fold[i] || !(Q.base[i] > 0) || !['kr', 'std', 'short'].includes(st.r.ev) || st.r.blind || st.r.steps.includes('draw')) return null; const b = st.board, h = st.hands[i], he = Q.g === 'holdem2', seen = new Set(h.concat(b, st.board2)); st.hands.forEach((x, j) => x.forEach((c, k) => { if (st.ups[j][k]) seen.add(c); })); const d = P.deckOf(st.r).filter(c => !seen.has(c)), o = Array(10).fill(0), S = 500, nh = st.r.om ? 4 : 2; for (let t = 0; t < S; t++) { P.shuffle(d); const v = he ? P.val(st.r, h.slice(0, nh), b.concat(d.slice(0, 5 - b.length))) : P.rate(h.slice(0, h.length === 4 && st.phase === 'choice' ? 3 : 7).concat(d.slice(0, 7 - (h.length === 4 && st.phase === 'choice' ? 3 : h.length))), 'kr'); o[P.catOf(v, st.r.ev)]++; } return o.map(x => x / S * 100);
  }
  function handSheet() {
    const st = Q && table() ? Q.st : null, g = Q ? Q.g : M.kind(), ev = st ? st.r.ev : g === 'poker2' ? 'kr' : 'std', row = (n, c, x = '', on) => `<div class="pk-hr${on ? ' on' : ''}"><span>${n}</span><div class="${skin()}">${c.map(y => card(y, 'xs')).join('')}</div><em>${x}</em></div>`;
    if (ev === 'low' || ev === 'bad') return M.sheet('족보', `<p class="sub">위에 있을수록 좋은 패예요.</p><div class="pk-hands">${(ev === 'low' ? LOWH : BADH).map(x => row(x[0], x[1])).join('')}</div>`, 'pkh'); if (ev === 'one') return M.sheet('족보', '<p class="sub">A가 가장 높고 2가 가장 낮아요. 숫자가 같으면 ♠ ♦ ♥ ♣ 순서예요.</p>', 'pkh');
    const ch = chances(), i = Q ? Q.seat : -1, has = st && i >= 0 && st.hands[i].length && !st.fold[i], v = has ? P.val(st.r, st.hands[i], st.board) : -1, c = v < 0 ? -1 : P.catOf(v, ev); let l = HANDS.filter(x => x[3] === 'jk' ? st && st.r.jk : x[3] !== 'kr' || ev === 'kr'); if (ev === 'short') { l = l.map(x => x[0] === 0 ? [0, x[1], [48, 37, 30, 27, 16]] : x[0] === 5 ? [5, x[1], [50, 38, 30, 26, 18]] : x[0] === 3 ? [3, x[1], [36, 37, 38, 24, 21]] : x[0] === 2 ? [2, x[1], [48, 50, 24, 25, 17]] : x[0] === 1 ? [1, x[1], [44, 46, 33, 27, 16]] : x[0] === 7 ? [7, x[1], [44, 45, 46, 47, 17]] : x); const a = l.findIndex(x => x[0] === 6), b = l.findIndex(x => x[0] === 5); [l[a], l[b]] = [l[b], l[a]]; }
    const nm = has ? P.name(v, ev, true) : ''; return M.sheet('족보', `<p class="sub">위에 있을수록 높아요.${ch ? ' 오른쪽은 끝까지 갔을 때 될 확률이에요.' : ''}</p><div class="pk-hands">${l.map(x => row(x[1], x[2], ch && !['roy', 'kr'].includes(x[3]) ? ch[x[0]] ? ch[x[0]] < 1 ? '1% 아래' : Math.round(ch[x[0]]) + '%' : '-' : '', c === x[0] && (nm === x[1] || !['roy', 'kr'].includes(x[3]) && nm !== '로열 플러시' && !(ev === 'kr' && ['마운틴', '백스트레이트'].includes(nm))))).join('')}</div>`, 'pkh');
  }
  const SHEETS = {
    hands: handSheet,
    past: () => { const l = Q && Q.hist || []; return M.sheet('지난 판', l.length ? `<div class="pk-past ${skin()}">${l.map(x => `<section><h3>${x.h + 1}판 ${Q.mixl ? RN[x.rule] : ''}<small>판돈 ${short(x.pot)}</small></h3>${x.board.length ? `<div class="pk-pb">${x.board.map(c => card(c, 'xs')).join('')}${x.b2.length ? `<br>${x.b2.map(c => card(c, 'xs')).join('')}` : ''}</div>` : ''}${x.rows.filter(r => r.in).map(r => `<p><b>${esc(X.nameOf(r.s))}</b><span>${r.show ? r.cards.map(c => card(c, 'xs')).join('') : r.fold ? '다이' : ''}</span><small>${r.nm}</small><em class="${r.d > 0 ? 'plus' : r.d < 0 ? 'minus' : ''}">${r.d > 0 ? '+' : ''}${short(r.d)}</em></p>`).join('')}</section>`).join('')}</div>` : '<p class="sub">아직 끝난 판이 없어요.</p>', 'pkh'); },
    throw: () => Q && Q.aim != null ? M.sheet(`${esc(X.nameOf(slot(Q.aim)))}에게`, `<div class="pk-throw">${EMO.map(e => `<button data-b="throw:${e}">${e}</button>`).join('')}</div>`) : ''
  };

  // ---------- 순위와 끝 ----------
  function rows() { if (!table()) return S.rows(); const l = place(); return l.map((i, r) => ({ slot: slot(i), me: i === me(), v: 1e6 - r, txt: Q.cash ? `${Q.net[i] >= 0 ? '+' : ''}${short(Q.net[i])}` : `${r + 1}등${Q.st.chips[i] ? ' · 칩 ' + short(Q.st.chips[i]) : ''}${Q.m === 'bounty' && Q.ko[i] ? ` · 🎯${Q.ko[i]}` : ''}` })); }
  function record(q) {
    if (!table()) { S.record(q); return; } if (q.o.stage >= 0) return; const l = place(), i = me(), r = l.indexOf(i); if (Q.jp) Q.bonus.push(`🎰 잭팟 ${M.won(Q.jp)}`); if (Q.D.pl === 'one' && q.good) M.count('foe' + q.lv);
    if (Q.pl.some((_, k) => cpu(k))) { const z = M.rated(M.foeRate(q.lv), Q.cash ? Q.net[i] > 0 ? 1 : Q.net[i] < 0 ? 0 : .5 : r === 0 ? 1 : r < l.length / 2 ? .5 : 0); if (z.up) q.bonus.push(`🎓 ${z.up}으로 올랐어요!`); q.rd = z.d; } if (q.good && q.lv >= 1 && !q.co && Q.pl.length > 2) M.count('foe' + q.lv);
  }
  const headline = () => table() ? Q.big ? `최고 패 ${Q.big.nm}` : `${Q.h + 1}판` : S.headline();
  function status() { if (!table()) return S.status(); if (Q.over) return ''; const st = Q.st; if (Q.tour) return Q.o.stage >= 0 ? `${Q.h + 1}/${Q.o.hd}판 · 칩 1등이 되세요` : Q.m === 'surv' ? `상대 ${M.FOES[Q.lv - 1].join(' ')}` : `남은 사람 ${alive(Q.base).length}/${Q.pl.length}`; const s = st.street; return Q.g === 'holdem2' ? ['', '프리플랍', '플랍', '턴', '리버'][st.r.bombs ? s + 1 : st.board.length ? st.board.length - 1 : 1] || '' : Q.rnd ? '상대 ' + CPU.count(Q.gid, Q.pl) : `상대 실력 ${Q.lv}단계`; }
  function share() { const b = table() ? Q.big : S.big(); X.shareCanvas(g => { if (!b) return; const w = 150, y = 380; g.textAlign = 'center'; b.cards.slice(0, 5).forEach((c, k, a) => { const x = 450 - (a.length * (w + 12) - 12) / 2 + k * (w + 12), red = (c & 3) === 1 || (c & 3) === 2; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, w, w * 1.4, 18); g.fill(); g.fillStyle = c > 51 ? '#7048e8' : red ? '#e03131' : '#18203f'; g.font = '64px Jua, sans-serif'; g.fillText(c > 51 ? '★' : P.RANKS[c >> 2], x + w / 2, y + 84); if (c < 52) { g.save(); g.translate(x + w / 2 - 38, y + 106); g.scale(3.2, 3.2); g.fill(new Path2D(SP[c & 3])); g.restore(); } }); g.fillStyle = '#ffe066'; g.font = '58px Jua, sans-serif'; g.fillText(b.nm, 450, 700, 820); }, 850); }

  window.ClubPoker = {
    MODES, SHEETS, FEE, VER: P.VER,
    init(x) { X = x; A = x.A; M = x.M; S = window.PokerSolo; S.init(Object.assign(Object.create(x), { card, skin, short, inner, cardCls })); A.app.addEventListener('input', e => { if (e.target.id === 'pkRz' && Q && table()) rzIn(e.target); }); },
    launch, clean, begin, drop, presence, merge, tick, live(r) { live(r); if (table()) rzSync(); }, rows, record, status, headline, board, foot, act, share, money, table, tapCell(i, k) { if (!table()) S.tapCell(i, k); }, call: () => table() ? '' : S.call(),
    pause(d) { if (!table()) { S.pause(d); return; } Q.turnAt += d; Q.mkAt += d; if (Q.endAt) Q.endAt += d; if (Q.st0) Q.st0 += d; if (Q.botAt) Q.botAt += d; Q.t0 += d; }
  };
})();
