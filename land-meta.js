// 세계 땅부자의 기록과 모으기: 여행 별, 출석, 미션, 명소 도감, 배지, 주간 순위, 특기, 주사위·판 꾸미기, 설정, 소리
// 모두 이 기기(localStorage)에만 저장한다. 창 모양은 quiz.css 의 qz- 스타일을 같이 쓴다.
(function () {
  const W = window.LAND, ART = window.LandArt, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A, D;
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }, thisWeek = () => Math.floor((today() + 3) / 7); // 월요일에 바뀐다
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원', int = v => Math.max(0, Math.floor(+v) || 0), sum = a => a.reduce((x, y) => x + y, 0);
  const BLANK = { att: { last: 0, run: 0, days: [] }, stars: {}, mis: { d: 0, c: {}, got: [] }, best: {}, n: {}, dex: {}, wk: { w: 0, s: 0 }, fr: {}, title: '', skill: 'pay', dice: ['white'], die: 'white', boards: ['tour', 'sea'], board: 'tour', fast: 0, voice: 1, bgm: 0, tip: 1, seen: {} };
  const save = () => A.store.set('landm', D);

  // ---------- 미션 ----------
  const MISSIONS = [['games', 2, '아무 놀이나 2판 하기'], ['buy', 10, '땅 10곳 사기'], ['lm', 2, '명소 2개 세우기'], ['wins', 1, '한 번 이기기'], ['take', 3, '상대 땅 3곳 사 오기'], ['toll', 500, '통행료 500만원 받기'], ['fest', 3, '축제 3번 열기'], ['card', 6, '행운 카드 6장 뽑기'], ['stage', 1, '여행 지도 한 단계 깨기'], ['daily', 1, '오늘의 도전 이기기'], ['double', 5, '더블 5번 나오기'], ['lap', 10, '판 10바퀴 돌기'], ['gold', 15, '보물 사냥에서 보물 15개 모으기'], ['paint', 15, '색칠하기에서 15칸 차지하기']];
  function missions() {
    const d = today(); if (D.mis.d !== d) { D.mis = { d, c: {}, got: [] }; save(); } let r = d * 31 + 7; const l = MISSIONS.slice(), out = [];
    while (out.length < 3) { r = (r * 1103515245 + 12345) % 2147483648; out.push(l.splice(r % l.length, 1)[0]); }
    return out.map(([k, goal, text]) => ({ k, goal, text, now: Math.min(goal, int(D.mis.c[k])), got: D.mis.got.includes(k) }));
  }
  function count(k, by = 1, max) {
    if (!by) return; const full = () => missions().filter(x => x.now >= x.goal).length, before = full();
    [D.n, D.mis.c].forEach(o => { o[k] = max ? Math.max(int(o[k]), by) : int(o[k]) + by; });
    if (full() > before) A.toast('🎯 미션을 해냈어요! 내 기록에서 상금을 받으세요', 'plus'); checkBadges(); save();
  }
  // 명소 도감: 내가 세운 명소를 지도마다 모은다
  const cityIds = W.CITY, allLm = cityIds.length * 3;
  const collect = (map, i) => { const k = map + i, first = !D.dex[k]; D.dex[k] = int(D.dex[k]) + 1; save(); return first; };

  // ---------- 배지 ----------
  const st = () => Object.values(D.stars), got = () => Object.keys(D.dex).length;
  const BADGES = [['🎲', '첫 여행', '한 판 하기', () => [D.n.games, 1]], ['🥇', '첫 승리', '한 번 이기기', () => [D.n.wins, 1]], ['🏆', '승부사', '30번 이기기', () => [D.n.wins, 30]], ['🏠', '집 부자', '땅 100곳 사기', () => [D.n.buy, 100]], ['🗼', '명소 건축가', '명소 20개', () => [D.n.lm, 20]], ['📖', '명소 수집가', '도감 30곳', () => [got(), 30]], ['🌏', '명소 박사', '도감 모두', () => [got(), allLm]],
    ['💰', '통행료 부자', '통행료 1억원', () => [D.n.toll, 10000]], ['💎', '큰 손님', '한 번에 500만원 받기', () => [D.n.big, 500]], ['🌈', '색깔 독점', '색깔 독점 승리', () => [D.n.wcolor, 1]], ['🏁', '세계 일주', '판 30바퀴 돌기', () => [D.n.lap, 30]], ['🏖️', '관광 독점', '관광지 독점 승리', () => [D.n.wtour, 1]], ['📏', '한 줄 부자', '한 줄 독점 승리', () => [D.n.wline, 1]], ['🎆', '축제 왕', '축제 30번', () => [D.n.fest, 30]], ['🤝', '흥정의 달인', '땅 30곳 사 오기', () => [D.n.take, 30]],
    ['😈', '대왕을 이겼다', '욕심쟁이 대왕 3번 이기기', () => [D.n.boss, 3]], ['🧭', '보물 사냥꾼', '보물 200개', () => [D.n.gold, 200]], ['🎨', '색칠 대장', '색칠 200칸', () => [D.n.paint, 200]], ['🗺️', '여행가', '여행 10단계', () => [st().length, 10]], ['⭐', '별 바구니', '별 60개', () => [sum(st()), 60]], ['📅', '개근상', '7일 이어서 출석', () => [D.n.runmax, 7]], ['👑', '세계 땅부자', '재산 3,000만원 넘기기', () => [D.best.asset, 3000]]];
  let had = null;
  function checkBadges() {
    const now = BADGES.filter(b => { const [c, g] = b[3](); return int(c) >= g; }).map(b => b[1]);
    if (had) now.filter(n => !had.includes(n)).forEach(n => { A.toast(`🏅 새 배지 '${n}'!`, 'plus'); A.sfx()?.bingoPop(); }); if (!D.title && now.length) D.title = now[0]; had = now;
  }
  function score(n) { const w = thisWeek(); if (D.wk.w !== w) D.wk = { w, s: 0 }; D.wk.s += Math.round(n); save(); }
  const pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); }, money = () => A.econ() ? A.econ().me().money : 0;
  const best = (k, v) => { const old = int(D.best[k]); if (v > old) { D.best[k] = v; save(); return old > 0; } return false; };
  function attend() { const d = today(); if (D.att.last === d) return 0; D.att.run = D.att.last === d - 1 ? D.att.run + 1 : 1; D.att.last = d; D.att.days = D.att.days.concat(d).slice(-62); count('runmax', D.att.run, true); save(); return A.econ() ? A.econ().dailyReward(D.att.run) : 0; }

  // ---------- 소리 ----------
  let ac = null, bgmT = 0, bgmN = 0; const muted = () => document.hidden || A.sfx()?.isMuted();
  function note(f, len, vol, delay = 0, type = 'triangle', to = 0) {
    if (muted()) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') { ac.resume(); return; } const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + .03); } catch {}
  }
  const SC = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349], S = {
    hop: n => note(SC[n % 12] * .75, .09, .11, 0, 'triangle', SC[n % 12]), dice: () => { for (let i = 0; i < 7; i++) note(300 + Math.random() * 500, .04, .12, i * .08 + Math.random() * .03, 'square', 140); }, land: () => note(180, .12, .25, 0, 'triangle', 80),
    coin: (n = 5) => { for (let i = 0; i < n; i++) { note(1319, .07, .07, i * .07); note(1976, .12, .06, i * .07 + .035); } }, build: () => [0, .13, .26].forEach((d, i) => { note(170, .06, .24, d, 'square', 90); note(784 + i * 200, .09, .06, d + .02); }), pay: () => [784, 659, 523, 392].forEach((f, i) => note(f, .13, .12, i * .09)),
    lm: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { note(f, .3, .13, i * .09); note(f / 2, .3, .07, i * .09, 'sawtooth'); }); }, bad: () => { note(200, .35, .2, 0, 'sawtooth', 70); note(120, .4, .2, .1, 'triangle', 50); }, card: () => { note(700, .06, .1, 0, 'sine', 1400); note(1400, .15, .08, .07); }, fest: () => [659, 784, 988, 1319, 988, 1319].forEach((f, i) => note(f, .13, .1, i * .08, 'square')),
    fly: () => note(260, .8, .1, 0, 'sawtooth', 1200), warn: () => [880, 660, 880, 660].forEach((f, i) => note(f, .13, .12, i * .14, 'square')), take: () => [392, 523, 659, 523, 784].forEach((f, i) => note(f, .11, .13, i * .07, 'square')), turn: () => { note(880, .1, .1); note(1175, .16, .1, .09); }
  };
  function bgm(on) { clearInterval(bgmT); if (!on || !D.bgm) return; const T = [523, 0, 659, 784, 0, 659, 523, 0, 587, 0, 698, 880, 0, 698, 587, 0, 494, 0, 587, 784, 0, 587, 494, 0, 523, 659, 784, 1047, 784, 0, 659, 0], B = [131, 147, 98, 131]; bgmT = setInterval(() => { const n = bgmN++ % 32; if (T[n]) note(T[n], .16, .028, 0, 'square'); if (n % 2 === 0) note(B[n >> 3] * (n % 4 ? 2 : 1), .16, .055); }, 190); }

  // ---------- 창 ----------
  const sheet = (title, body, cls = '') => `<div class="modal qz-modal" role="dialog" aria-label="${title}"><div class="res qz-sheet ${cls}"><header><h2>${title}</h2><button class="qz-x" data-ld="sheet:" aria-label="닫기">✕</button></header>${body}</div></div>`;
  const bar = (v, g) => `<i class="qz-bar"><u style="width:${Math.min(100, v / g * 100)}%"></u></i>`, V = { tab: 'mis', map: -1, dex: 'world' };
  const nextStage = () => { let n = 0; while (D.stars[n]) n++; return n; };
  const stageName = n => { const s = W.stage(n), M = W.MAPS[s.map], c = [1, 2, 4, 7, 10, 12, 15, 18, 23, 30][n % 10]; return { icon: { classic: '🎲', gold: '💎', paint: '🎨', deal: '🎁', quick: '⚡', cards: '🃏', boss: '😈' }[s.m] || '🎲', name: M.names[c], map: M }; };

  function mapSheet(host) {
    const cur = nextStage(), MO = window.LandUI.MODES; if (V.map < 0) V.map = Math.floor(cur / 10);
    const pts = Array.from({ length: 10 }, (_, i) => { const r = Math.floor(i / 3), c = i % 3; return [r % 2 ? 82 - c * 32 : 18 + c * 32, 11 + r * 25.5]; });
    const nodes = pts.map(([x, y], i) => { const n = V.map * 10 + i, s = stageName(n), star = D.stars[n] || 0; return `<button class="qz-stop${n === cur ? ' cur' : ''}${n > cur ? ' far' : ''}" style="left:${x}%;top:${y}%" data-ld="stage:${n}" ${n > cur || !host ? 'disabled' : ''}><b>${n > cur ? (i === 9 ? '😈' : '🔒') : s.icon}</b><span>${n + 1}. ${s.name}</span><em>${'★'.repeat(star)}${star ? '☆'.repeat(3 - star) : ''}</em></button>`; }).join(''), q = W.stage(cur);
    return sheet('땅부자 여행 지도', `<div class="qz-map ld-map m-${W.stage(V.map * 10).map}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="7 6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>${nodes}</div>
      <div class="qz-pager"><button data-ld="mappage:-1" ${V.map ? '' : 'disabled'} aria-label="앞쪽 지도">◀</button><span>${stageName(V.map * 10).map.i} ⭐ ${sum(st())}개</span><button data-ld="mappage:1" ${V.map < Math.floor(cur / 10) + 1 ? '' : 'disabled'} aria-label="다음 지도">▶</button></div>
      <p class="sub">이번에는 <b>${MO[q.m].n}</b> · ${W.LEVELS[q.lv]}<br>빨리 이기거나 크게 이기면 별이 세 개! 친구와 하면 한편이 돼요.</p>${host ? `<button class="btn" data-ld="stage:${cur}">${cur + 1}단계 ${stageName(cur).name} 떠나기</button>` : '<p class="sub">방장이 되면 여행을 떠날 수 있어요.</p>'}`, 'map');
  }
  function dailySheet(host) {
    const d = today(), t = new Date(), y = t.getFullYear(), m = t.getMonth(), lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate(), num = t.getDate();
    const cells = '<i></i>'.repeat(lead) + Array.from({ length: len }, (_, i) => { const on = D.att.days.includes(d - num + i + 1); return `<i class="${on ? 'on' : ''}${i + 1 === num ? ' now' : ''}">${on ? '🏆' : i + 1}</i>`; }).join(''), done = D.att.last === d, run = D.att.last >= d - 1 ? D.att.run : 0, q = window.LandUI.daily();
    return sheet('오늘의 도전', `<div class="qz-cal"><b>${m + 1}월 트로피 ${D.att.days.filter(x => x > d - num && x <= d).length}개</b><div>${[...'일월화수목금토'].map(x => `<u>${x}</u>`).join('')}${cells}</div></div><p class="sub">오늘은 <b>${window.LandUI.MODES[q.m].n}</b> · ${W.MAPS[q.map].n}<br>${run ? `${run}일째 이어서 왔어요!` : '이기면 트로피와 상금을 드려요.'}</p>
      ${host ? `<button class="btn" data-ld="daily">오늘의 도전 ${done ? '다시 하기' : `하기 <small>+${won(A.econ() ? A.econ().dailyReward(run + 1) : 0)}</small>`}</button>` : '<p class="sub">방장이 시작할 수 있어요.</p>'}`);
  }
  function recSheet() {
    const tabs = [['mis', '미션'], ['dex', '도감'], ['bdg', '배지'], ['best', '기록'], ['rank', '순위']]; let b = '';
    if (V.tab === 'mis') b = `<div class="qz-list">${missions().map(x => `<div class="qz-row"><span><b>${x.text}</b>${bar(x.now, x.goal)}<small>${x.now} / ${x.goal}</small></span>${x.got ? '<em>받음</em>' : `<button class="hint" data-ld="claim:${x.k}" ${x.now >= x.goal ? '' : 'disabled'}>+2만원</button>`}</div>`).join('')}</div><p class="sub">세 개를 모두 받으면 3만원을 더 드려요. 미션은 날마다 바뀌어요.</p>`;
    else if (V.tab === 'dex') b = `<div class="qz-seg">${Object.keys(W.MAPS).map(k => `<button class="${V.dex === k ? 'on' : ''}" data-ld="dex:${k}">${W.MAPS[k].i} ${cityIds.filter(i => D.dex[k + i]).length}</button>`).join('')}</div><p class="sub">내가 세운 명소 <b>${got()}</b> / ${allLm}</p><div class="ld-dex">${cityIds.map(i => { const n = int(D.dex[V.dex + i]); return `<div class="${n ? '' : 'no'}">${ART.pic(V.dex, i)}<b>${n ? W.MAPS[V.dex].names[i] : '???'}</b><small>${n ? n + '번' : ''}</small></div>`; }).join('')}</div>`;
    else if (V.tab === 'bdg') b = `<div class="qz-bdg">${BADGES.map(([i, n, d, f]) => { const [c, g] = f(), ok = int(c) >= g; return `<button class="${ok ? 'ok' : ''}${D.title === n ? ' on' : ''}" ${ok ? `data-ld="title:${n}"` : 'disabled'}><b>${i}</b><span>${n}</span><small>${ok ? d : `${d} (${int(c)}/${g})`}</small></button>`; }).join('')}</div><p class="sub">받은 배지를 누르면 순위표에 붙는 칭호가 돼요.</p>`;
    else if (V.tab === 'best') b = `<div class="qz-list">${[['지금까지 한 판', int(D.n.games) + '판'], ['이긴 판', int(D.n.wins) + '판'], ['가장 많았던 재산', int(D.best.asset).toLocaleString() + '만원'], ['한 번에 받은 가장 큰 통행료', int(D.n.big).toLocaleString() + '만원'], ['세운 명소', int(D.n.lm) + '개'], ['독점 승리', int(D.n.wcolor) + int(D.n.wline) + int(D.n.wtour) + '번'], ['보물 사냥 최고', int(D.best.gold) + '개'], ['색칠하기 최고', int(D.best.paint) + '점'], ['여행 지도', nextStage() + '단계']].map(([n, v]) => `<div class="qz-row"><span><b>${n}</b></span><strong>${v}</strong></div>`).join('')}</div>`;
    else {
      const w = thisWeek(), me = { n: A.S().nick || '나', s: D.wk.w === w ? D.wk.s : 0, t: D.title, me: 1 }, l = Object.keys(D.fr).filter(n => D.fr[n].w === w && n !== me.n).map(n => ({ n, s: D.fr[n].s, t: D.fr[n].t })).concat(me).sort((x, y) => y.s - x.s).slice(0, 8);
      b = `<div class="qz-list">${l.map((r, i) => `<div class="qz-row${r.me ? ' me' : ''}"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i><span><b>${esc(r.n)}</b><small>${esc(r.t || '')}</small></span><strong>${r.s.toLocaleString()}점</strong></div>`).join('')}</div><p class="sub">이번 주에 같은 방에서 만난 친구들과의 순위예요. 월요일마다 새로 시작해요.</p>`;
    }
    return sheet('내 기록', `<div class="qz-tabs">${tabs.map(([k, n]) => `<button class="${V.tab === k ? 'on' : ''}" data-ld="tab:${k}">${n}</button>`).join('')}</div><div class="qz-body">${b}</div>`, 'rec');
  }
  const skillSheet = () => sheet('내 특기 고르기', `<p class="sub">돈을 쓰는 놀이에서 처음부터 끝까지 힘이 되는 특기예요. 모두 공짜!</p><div class="ld-skills">${Object.keys(W.SKILLS).map(k => { const s = W.SKILLS[k]; return `<button class="${D.skill === k ? 'on' : ''}" data-ld="skill:${k}"><b>${s[1]}</b><span>${s[0]}<small>${s[2]}</small></span></button>`; }).join('')}</div>`);
  function decoSheet() {
    const item = (kind, id, face, name, cost, own, on) => `<button class="${on ? 'on' : ''}" data-ld="buy:${kind}:${id}" ${own || money() >= cost ? '' : 'disabled'}>${face}<span>${name}</span><small>${on ? '쓰는 중' : own ? '가지고 있음' : won(cost)}</small></button>`, B = ART.BOARDS;
    return sheet('꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b></p><h3>주사위</h3><div class="qz-shop ld-shop">${Object.keys(ART.DICE).map(k => item('die', k, ART.die(k, 'flat'), ART.DICE[k][0], ART.DICE[k][1], D.dice.includes(k), D.die === k)).join('')}</div><h3>판</h3><div class="qz-shop ld-shop">${Object.keys(B).map(k => item('board', k, `<b class="qz-sw" style="background:${k === 'tour' ? 'conic-gradient(#3aa9e8 33%,#8ed081 0 66%,#4b3f9c 0)' : `linear-gradient(${B[k][2]},${B[k][3]})`}"></b>`, B[k][0], B[k][1], D.boards.includes(k), D.board === k)).join('')}</div>`, 'deco');
  }
  function setSheet() {
    const pick = (k, l) => `<div class="qz-seg">${l.map((n, i) => `<button class="${D[k] === i ? 'on' : ''}" data-ld="set:${k}:${i}">${n}</button>`).join('')}</div>`;
    return sheet('세계 땅부자 설정', `<div class="qz-set"><label>움직이는 빠르기</label>${pick('fast', ['보통', '빠르게', '아주 빠르게'])}<label>판 아래 한 줄 설명</label>${pick('tip', ['끄기', '켜기'])}<label>말로 알려 주기</label>${pick('voice', ['끄기', '켜기'])}<label>놀이 중 배경음악</label>${pick('bgm', ['끄기', '켜기'])}</div>`);
  }
  function act(k, a, b) {
    if (k === 'tab') V.tab = a; else if (k === 'dex') { if (W.MAPS[a]) V.dex = a; } else if (k === 'title') { D.title = a; A.pushPresence(); } else if (k === 'mappage') V.map = Math.max(0, V.map + +a);
    else if (k === 'claim') { const m = missions().find(x => x.k === a && x.now >= x.goal && !x.got); if (!m) return true; D.mis.got.push(a); const all = D.mis.got.length === 3; pay(all ? 50000 : 20000); A.sfx()?.chip(); A.toast(all ? '🎯 미션을 모두 끝냈어요! +50,000원' : '🎯 미션 상금 +20,000원', 'plus'); A.pushPresence(); }
    else if (k === 'set') { if (!['fast', 'voice', 'bgm', 'tip'].includes(a)) return true; D[a] = int(b); if (a === 'bgm') bgm(A.S().screen === 'land'); } else if (k === 'skill') { if (!W.SKILLS[a]) return true; D.skill = a; A.pushPresence(); }
    else if (k === 'buy') {
      const die = a === 'die', own = die ? D.dice : D.boards, it = (die ? ART.DICE : ART.BOARDS)[b]; if (!it) return true;
      if (!own.includes(b)) { if (money() < it[1]) return true; pay(-it[1]); own.push(b); A.sfx()?.chip(); A.toast(`🛍️ ${it[0]} 샀어요 (-${won(it[1])})`, 'minus'); } D[a] = b; if (die) S.dice(); A.pushPresence();
    } else return false;
    save(); return true;
  }
  function learn(list) { // 방에 있는 친구의 이번 주 점수를 적어 둔다
    const w = thisWeek(); let ch = false;
    list.forEach(p => { const q = p.presence.lm; if (p.sameTab || !q || typeof q !== 'object' || int(q.w) !== w) return; const n = String(p.presence.n || '').slice(0, 8), s = Math.min(int(q.s), 9999999), t = BADGES.some(b => b[1] === q.t) ? q.t : ''; if (!n) return; if (!D.fr[n] || D.fr[n].w !== w || D.fr[n].s !== s || D.fr[n].t !== t) { D.fr[n] = { w, s, t }; ch = true; } });
    if (ch) { const ks = Object.keys(D.fr); if (ks.length > 40) ks.filter(k => D.fr[k].w !== w).forEach(k => delete D.fr[k]); save(); }
  }
  window.LandMeta = {
    init(api) { A = api; const s = A.store.get('landm', null) || {}; D = JSON.parse(JSON.stringify(BLANK)); Object.keys(s).forEach(k => { D[k] = D[k] && typeof D[k] === 'object' && !Array.isArray(D[k]) ? Object.assign(D[k], s[k]) : s[k]; }); if (!ART.DICE[D.die]) D.die = 'white'; if (!ART.BOARDS[D.board]) D.board = 'tour'; if (!W.SKILLS[D.skill]) D.skill = 'pay'; missions(); checkBadges(); },
    get d() { return D; }, today, won, money, save, count, collect, score, pay, best, attend, act, learn, sheet, stageName, nextStage, bgm, S,
    sheets: { map: mapSheet, daily: dailySheet, rec: recSheet, skill: skillSheet, deco: decoSheet, set: setSheet }, open(k) { if (k === 'map') V.map = -1; },
    presence: () => ({ w: D.wk.w, s: D.wk.s, t: D.title, k: D.skill, d: D.die }), dots: () => ({ daily: D.att.last !== today(), rec: missions().some(m => m.now >= m.goal && !m.got) })
  };
})();
