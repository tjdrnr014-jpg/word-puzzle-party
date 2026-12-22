// 낱말 퀴즈의 기록과 모으기: 출석, 미션, 여행 지도 별, 도감, 배지, 실력표, 주간 순위, 돌림판, 꾸미기, 설정, 배경음악
// 모두 이 기기(localStorage)에만 저장한다. 친구 점수는 같은 방에 있을 때 받은 것을 모아 둔다.
(function () {
  const Z = window.QZ, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A, D, DEX, RECENT, REPORTS; // A: game.js 가 넘겨준 도구
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }; // 이 기기 날짜로 센 날 번호
  const thisWeek = () => Math.floor((today() + 3) / 7); // 월요일에 바뀐다
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
  const int = v => Math.max(0, Math.floor(+v) || 0);

  const BLANK = { att: { last: 0, run: 0, days: [] }, stars: {}, mis: { d: 0, c: {}, got: [] }, tp: {}, best: {}, n: {}, wk: { w: 0, s: 0 }, fr: {}, title: '', wheel: 0,
    hats: ['none'], hat: 'none', bgs: ['topic'], bg: 'topic', tk: { cho: 2, wipe: 2, letter: 2, word: 1 }, font: 0, night: 0, kb: 0, bgm: 0, word: { d: 0, run: 0, ok: 0 }, seen: {}, streak: 0, keep: null, calm: 0 };
  const save = () => A.store.set('qm', D);
  const HATS = [['none', '', '없음', 0], ['cap', '🧢', '야구 모자', 20000], ['bow', '🎀', '리본', 20000], ['straw', '👒', '밀짚모자', 40000], ['grad', '🎓', '학사모', 60000], ['tophat', '🎩', '신사 모자', 100000], ['helmet', '⛑️', '안전모', 60000], ['crown', '👑', '왕관', 300000]];
  const BGS = [['topic', '주제 따라', 0], ['sky', '맑은 하늘', 20000], ['forest', '숲속', 20000], ['sea', '바닷속', 40000], ['sunset', '노을', 40000], ['cherry', '벚꽃', 60000], ['space', '우주', 100000], ['gold', '황금 궁전', 300000]];
  const HELP = { cho: ['초성 보기', 1000], wipe: ['가짜 지우기', 2000], letter: ['한 글자 열기', 3000], word: ['낱말 열기', 5000] };

  // ---------- 미션 ----------
  const MISSIONS = [
    ['words', 20, '낱말 20개 맞히기'], ['games', 3, '아무 놀이나 3판 하기'], ['combo', 5, '연속으로 5개 맞히기'], ['speed', 15, '스피드 퀴즈 15문제 맞히기'],
    ['cho', 5, '초성 퀴즈 5문제 맞히기'], ['emoji', 5, '이모지 퀴즈 5문제 맞히기'], ['find', 7, '낱말 찾기에서 7개 찾기'], ['nohint', 1, '힌트 없이 십자말 한 판 풀기'],
    ['daily', 1, '오늘의 퍼즐 풀기'], ['today', 1, '오늘의 낱말 맞히기'], ['chain', 8, '끝말잇기로 낱말 8개 잇기'], ['stage', 2, '여행 지도 2단계 풀기'], ['hard', 3, '어려운 낱말 3개 맞히기'], ['land', 1, '땅따먹기 한 판 하기'],
    ['block', 1, '글자 블록 퍼즐 한 판 채우기'], ['blk', 10, '글자 블록으로 낱말 10개 채우기'], ['wheel', 1, '낱말 바퀴 한 판 끝내기'], ['bonus', 3, '낱말 바퀴에서 보너스 낱말 3개'], ['group', 1, '끼리끼리 한 판 끝내기'], ['spell', 10, '맞춤법 10문제 맞히기'], ['match', 15, '뜻 짝맞추기 15쌍 잇기'], ['bosswin', 1, '낱말 괴물 물리치기'], ['gold', 2, '황금 낱말 2번 맞히기']
  ];
  const REWARD = 20000;
  function missions() {
    const d = today();
    if (D.mis.d !== d) { D.mis = { d, c: {}, got: [] }; save(); }
    return Z.shuffle(MISSIONS, Z.rng(d * 13 + 5)).slice(0, 3).map(([k, goal, text]) => ({ k, goal, text, now: Math.min(goal, int(D.mis.c[k])), got: D.mis.got.includes(k) }));
  }
  function count(k, by = 1, max) { // max: 더하지 않고 가장 큰 값을 남긴다
    const before = missions().filter(x => x.now >= x.goal).length;
    D.n[k] = max ? Math.max(int(D.n[k]), by) : int(D.n[k]) + by;
    D.mis.c[k] = max ? Math.max(int(D.mis.c[k]), by) : int(D.mis.c[k]) + by;
    if (missions().filter(x => x.now >= x.goal).length > before) A.toast('🎯 미션을 해냈어요! 내 기록에서 상금을 받으세요', 'plus');
    checkBadges(); save();
  }

  // ---------- 배지(칭호) ----------
  const st = () => Object.values(D.stars), sum = a => a.reduce((x, y) => x + y, 0);
  const BADGES = [
    ['🌱', '첫걸음', '첫 낱말 맞히기', () => [D.n.words, 1]], ['📗', '낱말 수집가', '낱말 100개 맞히기', () => [D.n.words, 100]], ['📚', '걸어 다니는 사전', '낱말 1,000개 맞히기', () => [D.n.words, 1000]],
    ['🔥', '불붙은 머리', '연속 10개 맞히기', () => [D.n.combo, 10]], ['⚡', '번개 손', '스피드 퀴즈 한 판 20문제', () => [D.best.speedN, 20]], ['🐣', '초성 박사', '초성 퀴즈 50문제', () => [D.n.cho, 50]],
    ['🙂', '그림 해독가', '이모지 퀴즈 50문제', () => [D.n.emoji, 50]], ['🔍', '매의 눈', '낱말 찾기 100개', () => [D.n.find, 100]], ['🚩', '땅 부자', '땅따먹기 10번 이기기', () => [D.n.landwin, 10]],
    ['🔗', '끝없는 말', '끝말잇기 한 판 20번 잇기', () => [D.best.chain, 20]], ['🎉', '파티 주인공', '낱말 파티 우승 3번', () => [D.n.partywin, 3]], ['🏁', '빠른 풀이', '먼저 풀기 10번 이기기', () => [D.n.racewin, 10]],
    ['🧠', '혼자서도 척척', '힌트 없이 십자말 20판', () => [D.n.nohint, 20]], ['💎', '어려운 말 사냥꾼', '어려운 낱말 100개', () => [D.n.hard, 100]], ['🗺️', '여행자', '여행 지도 10단계', () => [st().length, 10]],
    ['✈️', '세계 일주', '여행 지도 50단계', () => [st().length, 50]], ['⭐', '별 모으기', '별 60개', () => [sum(st()), 60]], ['📅', '개근상', '7일 이어서 출석', () => [D.n.runmax, 7]],
    ['🏆', '한 달 개근', '30일 이어서 출석', () => [D.n.runmax, 30]], ['🟩', '오늘도 맞혔다', '오늘의 낱말 10번 맞히기', () => [D.n.today, 10]],
    ['🧱', '블록 장인', '글자 블록 20판', () => [D.n.block, 20]], ['🎯', '바퀴 달인', '낱말 바퀴 20판', () => [D.n.wheel, 20]], ['🧺', '정리왕', '끼리끼리 20판', () => [D.n.group, 20]], ['✍️', '맞춤법 박사', '맞춤법 100문제', () => [D.n.spell, 100]], ['🗡️', '괴물 사냥꾼', '괴물 10마리', () => [D.n.bosswin, 10]]
  ];
  let had = null;
  function checkBadges() {
    const now = BADGES.filter(b => { const [c, g] = b[3](); return int(c) >= g; }).map(b => b[1]);
    if (had) now.filter(n => !had.includes(n)).forEach(n => { A.toast(`🏅 새 배지 '${n}'!`, 'plus'); A.sfx()?.bingoPop(); });
    if (!D.title && now.length) D.title = now[0];
    had = now;
  }

  // ---------- 낱말 하나를 맞히거나 틀렸을 때 ----------
  function word(w, ok) {
    const t = Z.topicOf(w) || '우리나라', r = D.tp[t] = D.tp[t] || [0, 0];
    r[ok ? 0 : 1]++;
    if (!ok) { save(); return; }
    if (!DEX.has(w)) { DEX.add(w); A.store.set('qdex', [...DEX].join(' ')); }
    RECENT = RECENT.filter(x => x !== w).concat(w).slice(-300); A.store.set('qrecent', RECENT);
    if (Z.isHard(w)) count('hard');
    count('words');
  }
  function score(n) { const w = thisWeek(); if (D.wk.w !== w) D.wk = { w, s: 0 }; D.wk.s += Math.round(n); save(); }
  const pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); };
  const best = (k, v, low) => { const old = D.best[k]; if (old == null || (low ? v < old : v > old)) { D.best[k] = v; save(); return old != null; } return false; };

  // 오늘의 퍼즐을 풀면 출석 도장을 찍는다
  function attend() {
    const d = today();
    if (D.att.last === d) return 0;
    D.att.run = D.att.last === d - 1 ? D.att.run + 1 : 1; D.att.last = d;
    D.att.days = D.att.days.concat(d).slice(-62);
    count('runmax', D.att.run, true);
    if (D.att.run % 7 === 0) { ['cho', 'wipe', 'letter', 'word'].forEach(k => D.tk[k]++); A.toast('🎫 7일 출석! 힌트표 4장을 받았어요', 'plus'); }
    save();
    return A.econ() ? A.econ().dailyReward(D.att.run) : 0;
  }

  // ---------- 돌림판 ----------
  const WHEEL = [['5,000원', 5000, 22], ['초성표', 'cho', 16], ['1만원', 10000, 20], ['지우기표', 'wipe', 12], ['2만원', 20000, 14], ['글자표', 'letter', 9], ['5만원', 50000, 5], ['10만원', 100000, 2]];
  let spin = null; // { i, at }
  function doSpin() {
    if (D.wheel === today() || spin) return;
    let x = Math.random() * sum(WHEEL.map(w => w[2])), i = 0;
    while ((x -= WHEEL[i][2]) > 0) i++;
    spin = { i }; D.wheel = today(); save(); A.sfx()?.dealBurst(8); A.render();
    const el = document.querySelector('.qz-wheel svg');
    if (el) el.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * 5 - i * 45 - 22.5}deg)` }], { duration: 3200, easing: 'cubic-bezier(.15,.7,.15,1)', fill: 'forwards' });
    setTimeout(() => {
      const v = WHEEL[i][1];
      if (typeof v === 'number') { pay(v); A.pushPresence(); } else { D.tk[v]++; }
      save(); spin = null; D.wheelGot = i; A.sfx()?.winFanfare(); A.toast(`🎡 ${WHEEL[i][0]} 당첨!`, 'plus'); A.render();
    }, 3300);
  }

  // ---------- 배경음악: 부드러운 다섯 음 가락을 바로 만들어 낸다 ----------
  let bgmT = 0, bgmAC = null, bgmN = 0;
  function bgm(on) {
    clearInterval(bgmT); bgmT = 0;
    if (!on || !D.bgm) return;
    const NOTES = [392, 440, 523, 587, 659, 784], BASS = [131, 165, 196, 147];
    bgmT = setInterval(() => {
      if (document.hidden || A.sfx()?.isMuted()) return;
      try {
        bgmAC = bgmAC || new (window.AudioContext || window.webkitAudioContext)();
        if (bgmAC.state === 'suspended') { bgmAC.resume(); return; }
        const t = bgmAC.currentTime, play = (f, len, v) => { const o = bgmAC.createOscillator(), g = bgmAC.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(bgmAC.destination); o.start(t); o.stop(t + len + .05); };
        const n = bgmN++, r = Z.rng(Math.floor(n / 32) * 7 + n % 16 * 31);
        if (n % 8 === 0) play(BASS[n / 8 % 4], 1.8, .035);
        if (r() < .62) play(NOTES[Math.floor(r() * 6)], .7, .022);
      } catch { clearInterval(bgmT); }
    }, 300);
  }

  // ---------- 창 그리기 ----------
  const X = '<button class="qz-x" data-q="sheet:" aria-label="닫기">✕</button>';
  const sheet = (title, body, cls = '') => `<div class="modal qz-modal" role="dialog" aria-label="${title}"><div class="res qz-sheet ${cls}"><header><h2>${title}</h2>${X}</header>${body}</div></div>`;
  const bar = (v, g) => `<i class="qz-bar"><u style="width:${Math.min(100, v / g * 100)}%"></u></i>`;
  const V = { post: -1, tab: 'mis', page: 0, dex: '', word: '', map: -1 }; // 창 안에서 보고 있는 자리
  const pager = (p, n) => n > 1 ? `<div class="qz-pager"><button data-q="page:${p - 1}" ${p ? '' : 'disabled'} aria-label="앞쪽">◀</button><span>${p + 1} / ${n}</span><button data-q="page:${p + 1}" ${p < n - 1 ? '' : 'disabled'} aria-label="뒤쪽">▶</button></div>` : '';
  const nextStage = () => { let n = 0; while (D.stars[n]) n++; return n; };
  const stageName = n => { const s = Z.STOPS[n % Z.STOPS.length], lap = Math.floor(n / Z.STOPS.length); return { icon: s.icon, name: s.name + (lap ? ` ${lap + 1}바퀴` : ''), hue: hueOf(n) }; };
  const hueOf = n => Math.abs(Z.hash(Z.STOPS[n % Z.STOPS.length].name)) % 360;
  const card = (i, big) => { const s = Z.STOPS[i]; return `<span class="tp-post${big ? ' big' : ''}" style="--h:${hueOf(i)}"><b>${s.icon}</b><u>${s.name}</u></span>`; };
  const KIND = { block: '글자 블록 퍼즐', cross: '뜻풀이 십자말', wheel: '낱말 바퀴', find: '낱말 찾기', group: '끼리끼리', boss: '괴물 물리치기' };

  function mapSheet(host) {
    const cur = nextStage(); if (V.map < 0) V.map = Math.floor(cur / 10);
    const at = i => { const r = Math.floor(i / 3), c = i % 3; return [r % 2 ? 82 - c * 32 : 18 + c * 32, 11 + r * 25.5]; };
    const pts = Array.from({ length: 10 }, (_, i) => at(i));
    const nodes = pts.map(([x, y], i) => {
      const n = V.map * 10 + i, s = stageName(n), star = D.stars[n] || 0;
      return `<button class="qz-stop${n === cur ? ' cur' : ''}${n > cur ? ' far' : ''}" style="left:${x}%;top:${y}%" data-q="stage:${n}" ${n > cur || !host ? 'disabled' : ''}><b>${n > cur ? (Z.stage(n).m === 'boss' ? '👾' : '🔒') : s.icon}</b><span>${n + 1}. ${s.name}</span><em>${'★'.repeat(star)}${star ? '☆'.repeat(3 - star) : ''}</em></button>`;
    }).join('');
    const q = Z.stage(cur);
    return sheet('낱말 여행 지도', `<div class="qz-map tp-map" style="--mh:${hueOf(V.map * 10)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="7 6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>${nodes}</div>
      <div class="qz-pager"><button data-q="mappage:-1" ${V.map ? '' : 'disabled'} aria-label="앞쪽 지도">◀</button><span>⭐ ${sum(st())}개 · ${cur}단계까지 옴</span><button data-q="mappage:1" ${V.map < Math.floor(cur / 10) + 1 ? '' : 'disabled'} aria-label="다음 지도">▶</button></div>
      <p class="sub">이번 여행은 <b>${KIND[q.m]}</b>${D.streak ? ` · 연속 성공 ${D.streak}번` : ''}<br>세 단계를 이어서 깨면 힌트표가 든 상자를 받아요.</p>
      ${host ? `<button class="btn" data-q="stage:${cur}">${cur + 1}단계 ${stageName(cur).name} 떠나기 <small>${Z.LEVELS[q.lv].name}</small></button>` : '<p class="sub">방장이 되면 여행을 떠날 수 있어요.</p>'}`, 'map');
  }

  function dailySheet(host) {
    const d = today(), first = new Date(), y = first.getFullYear(), m = first.getMonth(), lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate(), num = first.getDate();
    const cells = Array.from({ length: lead }, () => '<i></i>').concat(Array.from({ length: len }, (_, i) => { const on = D.att.days.includes(d - num + i + 1); return `<i class="${on ? 'on' : ''}${i + 1 === num ? ' now' : ''}">${on ? '🌸' : i + 1}</i>`; })).join('');
    const done = D.att.last === d, run = D.att.last >= d - 1 ? D.att.run : 0, wd = D.word.d === d;
    return sheet('오늘의 퍼즐', `<div class="qz-cal"><b>${m + 1}월 출석 도장</b><div>${'일월화수목금토'.split('').map(x => `<u>${x}</u>`).join('')}${cells}</div></div>
      <p class="sub">${run ? `${run}일째 이어서 왔어요!` : '오늘의 퍼즐을 풀면 도장을 찍어 드려요.'} 7일마다 힌트표 4장을 받아요.</p>
      ${host ? `<button class="btn" data-q="daily" >오늘의 퍼즐 ${done ? '다시 풀기' : `풀기 <small>+${won(A.econ() ? A.econ().dailyReward(run + 1) : 0)}</small>`}</button>
      <button class="btn ghost" data-q="today" ${wd ? 'disabled' : ''}>오늘의 낱말 ${wd ? (D.word.ok ? '맞혔어요!' : '내일 또 만나요') : '맞히기 (6번 안에)'}</button>` : '<p class="sub">방장이 시작할 수 있어요.</p>'}`);
  }

  function recSheet() {
    const tabs = [['mis', '미션'], ['dex', '도감'], ['post', '엽서'], ['bdg', '배지'], ['skill', '실력'], ['rank', '순위']];
    let b = '';
    if (V.tab === 'mis') {
      const ms = missions();
      b = `<div class="qz-list">${ms.map(x => `<div class="qz-row"><span><b>${x.text}</b>${bar(x.now, x.goal)}<small>${x.now} / ${x.goal}</small></span>${x.got ? '<em>받음</em>' : `<button class="hint" data-q="claim:${x.k}" ${x.now >= x.goal ? '' : 'disabled'}>+2만원</button>`}</div>`).join('')}</div><p class="sub">세 개를 모두 받으면 힌트표도 한 장 드려요. 미션은 날마다 바뀌어요.</p>
        <div class="qz-tk">${Object.keys(HELP).map(k => `<span>${HELP[k][0]}표 <b>${D.tk[k]}</b></span>`).join('')}</div>`;
    } else if (V.tab === 'dex') {
      if (!V.dex) {
        const by = {}; DEX.forEach(w => { const t = Z.topicOf(w); if (t) by[t] = (by[t] || 0) + 1; });
        b = `<p class="sub">모은 낱말 <b>${DEX.size.toLocaleString()}</b> / ${Z.WORD_COUNT.toLocaleString()} · 어려운 낱말은 금색이에요</p><div class="qz-dex">${Z.TOPICS.concat(Z.SPECIALS.filter(t => t !== '난센스')).map(t => `<button data-q="dex:${t}"><b>${Z.ICON[t]} ${t}</b><small>${by[t] || 0}개</small></button>`).join('')}</div>`;
      } else {
        const l = [...DEX].filter(w => Z.topicOf(w) === V.dex).sort((x, y) => Z.isHard(y) - Z.isHard(x) || x.localeCompare(y, 'ko')), n = Math.max(1, Math.ceil(l.length / 27)); V.page = Math.min(V.page, n - 1);
        b = `<button class="hint" data-q="dex:">← ${Z.ICON[V.dex]} ${V.dex}</button><div class="qz-words">${l.slice(V.page * 27, V.page * 27 + 27).map(w => `<button class="${Z.isHard(w) ? 'gold' : ''}${V.word === w ? ' on' : ''}" data-q="mean:${w}">${w}</button>`).join('') || '<p class="sub">아직 모은 낱말이 없어요. 한 판 풀면 채워져요!</p>'}</div>
          <p class="qz-mean">${V.word ? `<b>${V.word}</b> ${esc(Z.meaning(V.word))}` : '낱말을 누르면 뜻이 나와요.'}</p>${pager(V.page, n)}`;
      }
    } else if (V.tab === 'post') {
      const L = Z.STOPS.length, has = i => Object.keys(D.stars).some(n => n % L === i), got = Z.STOPS.filter((_, i) => has(i)).length, pg = Math.ceil(L / 40); V.page = Math.min(V.page, pg - 1);
      b = `<p class="sub">여행한 곳마다 엽서를 한 장씩 받아요. <b>${got}</b> / ${L}</p><div class="tp-posts">${Z.STOPS.slice(V.page * 40, V.page * 40 + 40).map((s, k) => { const i = V.page * 40 + k; return has(i) ? `<button data-q="post:${i}" aria-label="${s.name} 엽서">${card(i)}</button>` : `<i>${i + 1}</i>`; }).join('')}</div>${pager(V.page, pg)}${V.post >= 0 ? `<button class="tp-zoom" data-q="post:-1" aria-label="엽서 닫기">${card(V.post, 1)}</button>` : ''}`;
    } else if (V.tab === 'bdg') {
      const pg = Math.ceil(BADGES.length / 12); V.page = Math.min(V.page, pg - 1);
      b = `<div class="qz-bdg">${BADGES.slice(V.page * 12, V.page * 12 + 12).map(([i, n, d, f]) => { const [c, g] = f(), ok = int(c) >= g; return `<button class="${ok ? 'ok' : ''}${D.title === n ? ' on' : ''}" ${ok ? `data-q="title:${n}"` : 'disabled'}><b>${i}</b><span>${n}</span><small>${ok ? d : `${d} (${int(c)}/${g})`}</small></button>`; }).join('')}</div>${pager(V.page, pg)}<p class="sub">받은 배지를 누르면 이름 옆에 붙는 칭호가 돼요.</p>`;
    } else if (V.tab === 'skill') {
      const rows = Z.ALL_TOPICS.filter(t => D.tp[t]).map(t => [t, D.tp[t][0], D.tp[t][0] + D.tp[t][1]]).sort((x, y) => y[1] / y[2] - x[1] / x[2]);
      b = `<div class="qz-skill">${Z.ALL_TOPICS.map(t => { const r = D.tp[t] || [0, 0], n = r[0] + r[1], p = n ? Math.round(r[0] / n * 100) : 0; return `<div><span>${Z.ICON[t]} ${t}</span>${bar(p, 100)}<b>${n ? p + '%' : '-'}</b></div>`; }).join('')}</div>
        <p class="sub">${rows.length > 1 ? `<b>${rows[0][0]}</b>에 가장 강하고, <b>${rows[rows.length - 1][0]}</b> 문제를 더 풀어 보면 좋아요.` : '문제를 풀수록 어느 분야가 강한지 보여요.'}</p>
        <p class="sub">최고 기록: 스피드 ${int(D.best.speed)}점 · 이모지 ${int(D.best.emoji)}점 · 끝말잇기 ${int(D.best.chain)}번</p>`;
    } else {
      const w = thisWeek(), me = { n: A.S().nick || '나', s: D.wk.w === w ? D.wk.s : 0, t: D.title, me: 1 };
      const l = Object.keys(D.fr).filter(n => D.fr[n].w === w && n !== me.n).map(n => ({ n, s: D.fr[n].s, t: D.fr[n].t })).concat(me).sort((x, y) => y.s - x.s).slice(0, 8);
      b = `<div class="qz-list">${l.map((r, i) => `<div class="qz-row${r.me ? ' me' : ''}"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i><span><b>${esc(r.n)}</b><small>${esc(r.t || '')}</small></span><strong>${r.s.toLocaleString()}점</strong></div>`).join('')}</div><p class="sub">이번 주에 같은 방에서 만난 친구들과의 순위예요. 월요일마다 새로 시작해요.</p>`;
    }
    return sheet('내 기록', `<div class="qz-tabs">${tabs.map(([k, n]) => `<button class="${V.tab === k ? 'on' : ''}" data-q="tab:${k}">${n}</button>`).join('')}</div><div class="qz-body">${b}</div>`, 'rec');
  }

  function wheelSheet() {
    const col = ['#ffd43b', '#74c0fc', '#ffa94d', '#b197fc', '#69db7c', '#f783ac', '#ff8787', '#ffe066'], done = D.wheel === today() && !spin;
    const seg = WHEEL.map((w, i) => { const p = a => [100 + 96 * Math.sin(a), 100 - 96 * Math.cos(a)].map(v => v.toFixed(1)).join(' '), a = i * Math.PI / 4; return `<path d="M100 100 L${p(a)} A96 96 0 0 1 ${p(a + Math.PI / 4)}Z" fill="${col[i]}" stroke="#fff" stroke-width="2"/><text x="100" y="32" transform="rotate(${i * 45 + 22.5} 100 100)" text-anchor="middle" font-size="13" fill="#18203f" font-family="Jua">${w[0]}</text>`; }).join('');
    return sheet('매일 돌림판', `<div class="qz-wheel"><i>▼</i><svg viewBox="0 0 200 200" ${done && D.wheelGot != null ? `style="transform:rotate(${-D.wheelGot * 45 - 22.5}deg)"` : ''}>${seg}<circle cx="100" cy="100" r="15" fill="#fff"/></svg></div>
      <p class="sub">하루에 한 번 돌릴 수 있어요. 힌트표는 십자말에서 돈 대신 써요.</p><button class="btn" data-q="spin" ${done || spin ? 'disabled' : ''}>${spin ? '두구두구…' : done ? '내일 또 돌려요' : '돌리기'}</button>`);
  }

  function decoSheet() {
    const c = A.myChar(), h = HATS.find(x => x[0] === D.hat) || HATS[0], money = A.econ() ? A.econ().me().money : 0;
    const item = (kind, id, face, name, cost, owned, on) => `<button class="${on ? 'on' : ''}" data-q="buy:${kind}:${id}" ${owned || money >= cost ? '' : 'disabled'}>${face}<span>${name}</span><small>${on ? '쓰는 중' : owned ? '가지고 있음' : won(cost)}</small></button>`;
    return sheet('꾸미기', `<div class="qz-me">${face(c, D.hat)}<span><b>${esc(A.S().nick || '나')}</b><small>${esc(D.title || '칭호 없음')}</small><small>가진 돈 ${won(money)}</small></span></div>
      <h3>모자</h3><div class="qz-shop">${HATS.map(x => item('hat', x[0], `<b>${x[1] || '🚫'}</b>`, x[2], x[3], D.hats.includes(x[0]), h[0] === x[0])).join('')}</div>
      <h3>배경</h3><div class="qz-shop">${BGS.map(x => item('bg', x[0], `<b class="qz-sw bg-${x[0]}"></b>`, x[1], x[2], D.bgs.includes(x[0]), D.bg === x[0])).join('')}</div>`, 'deco');
  }
  const face = (c, hat) => { const h = HATS.find(x => x[0] === hat); return `<span class="qz-face"><img src="img/emo/${c}-0.webp" alt="" draggable="false">${h && h[1] ? `<i>${h[1]}</i>` : ''}</span>`; };

  function setSheet() {
    const pick = (k, l) => `<div class="qz-seg">${l.map((n, i) => `<button class="${D[k] === i ? 'on' : ''}" data-q="set:${k}:${i}">${n}</button>`).join('')}</div>`;
    return sheet('낱말 게임 설정', `<div class="qz-set"><label>글자 크기</label>${pick('font', ['보통', '크게', '아주 크게'])}<label>화면</label>${pick('night', ['낮', '밤'])}<label>답 쓰는 방법</label>${pick('kb', ['글자 블록', '키보드로 쓰기'])}<label>느긋하게 <small>(혼자 할 때 시간 1.5배)</small></label>${pick('calm', ['끄기', '켜기'])}<label>놀이 중 배경음악</label>${pick('bgm', ['끄기', '켜기'])}</div>
      <p class="sub">신고한 문제 ${REPORTS.length}개. 신고한 낱말은 내가 만드는 판에 다시 나오지 않아요.</p>${REPORTS.length ? '<button class="btn ghost" data-q="copyrep">신고한 문제 복사하기</button>' : ''}`);
  }

  // 창 안의 버튼. 처리했으면 true
  function act(k, a, b) {
    if (k === 'post') V.post = +a;
    else if (k === 'tab') { V.tab = a; V.page = 0; V.post = -1; V.dex = V.word = ''; }
    else if (k === 'page') V.page = Math.max(0, +a);
    else if (k === 'dex') { V.dex = a; V.page = 0; V.word = ''; }
    else if (k === 'mean') V.word = a;
    else if (k === 'title') D.title = a;
    else if (k === 'mappage') V.map = Math.max(0, V.map + +a);
    else if (k === 'claim') {
      const m = missions().find(x => x.k === a && x.now >= x.goal && !x.got); if (!m) return true;
      D.mis.got.push(a); pay(REWARD); A.sfx()?.chip(); A.toast('🎯 미션 상금 +20,000원', 'plus');
      if (D.mis.got.length === 3) { D.tk.letter++; A.toast('🎫 미션을 모두 끝냈어요! 글자표 1장', 'plus'); }
      A.pushPresence();
    } else if (k === 'spin') { doSpin(); return true; }
    else if (k === 'set') { D[a] = +b; if (a === 'bgm') bgm(A.S().screen === 'quiz'); }
    else if (k === 'buy') {
      const hat = a === 'hat', own = hat ? D.hats : D.bgs, it = (hat ? HATS : BGS).find(x => x[0] === b); if (!it) return true;
      const cost = hat ? it[3] : it[2];
      if (!own.includes(b)) { if (!A.econ() || A.econ().me().money < cost) return true; pay(-cost); own.push(b); A.sfx()?.chip(); A.toast(`🛍️ ${hat ? it[2] : it[1]} 샀어요 (-${won(cost)})`, 'minus'); }
      D[hat ? 'hat' : 'bg'] = b; A.pushPresence();
    } else if (k === 'copyrep') { navigator.clipboard?.writeText(REPORTS.map(r => `${r.w}: ${r.q}`).join('\n')).then(() => A.toast('복사했어요'), () => A.toast('복사하지 못했어요', 'warn')); return true; }
    else return false;
    save(); return true;
  }

  // 방에 있는 친구의 이번 주 점수·칭호를 적어 둔다
  function learn(list) {
    const w = thisWeek(); let ch = false;
    list.forEach(p => {
      const q = p.presence.qm; if (p.sameTab || !q || typeof q !== 'object' || int(q.w) !== w) return;
      const n = String(p.presence.n || '').slice(0, 8), s = Math.min(int(q.s), 9999999), t = BADGES.some(b => b[1] === q.t) ? q.t : ''; if (!n) return;
      if (!D.fr[n] || D.fr[n].w !== w || D.fr[n].s !== s || D.fr[n].t !== t) { D.fr[n] = { w, s, t }; ch = true; }
    });
    if (ch) { const ks = Object.keys(D.fr); if (ks.length > 40) ks.filter(k => D.fr[k].w !== w).forEach(k => delete D.fr[k]); save(); }
  }

  window.QuizMeta = {
    init(api) {
      A = api;
      const s = A.store.get('qm', null) || {}; D = JSON.parse(JSON.stringify(BLANK));
      Object.keys(s).forEach(k => { D[k] = D[k] && typeof D[k] === 'object' && !Array.isArray(D[k]) ? Object.assign(D[k], s[k]) : s[k]; });
      DEX = new Set(String(A.store.get('qdex', '')).split(' ').filter(Boolean)); RECENT = A.store.get('qrecent', []); REPORTS = A.store.get('qrep', []);
      missions(); checkBadges();
    },
    get d() { return D; }, HELP, HATS, today, won, save, count, word, score, pay, best, attend, act, learn, face, sheet, card, stageName,
    ding: n => window.TripMeta ? window.TripMeta.ding(n) : A.sfx()?.correct(), tock: () => window.TripMeta ? window.TripMeta.tock() : A.sfx()?.tick(), nextStage, bgm,
    sheets: { map: mapSheet, daily: dailySheet, rec: recSheet, wheel: wheelSheet, deco: decoSheet, set: setSheet },
    open(k) { V.page = 0; V.dex = V.word = ''; if (k === 'map') V.map = -1; },
    avoid: () => new Set(RECENT.concat(REPORTS.map(r => r.w))),
    banned: () => new Set(REPORTS.map(r => r.w)),
    report(w, q) { if (!REPORTS.some(r => r.w === w)) { REPORTS = REPORTS.concat({ w, q }).slice(-100); A.store.set('qrep', REPORTS); } },
    presence: () => ({ w: D.wk.w, s: D.wk.s, t: D.title, h: D.hat }),
    hatOf: p => p && p.presence.qm && HATS.some(h => h[0] === p.presence.qm.h) ? p.presence.qm.h : 'none',
    dots: () => ({ daily: D.att.last !== today(), rec: missions().some(m => m.now >= m.goal && !m.got), wheel: D.wheel !== today() })
  };
})();
