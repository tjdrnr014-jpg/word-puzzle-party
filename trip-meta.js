// 타일 여행의 기록과 모으기: 여행 지도 별, 엽서, 출석, 미션, 배지, 주간 순위, 돌림판, 꾸미기, 설정, 소리
// 모두 이 기기(localStorage)에만 저장한다. 친구 점수는 같은 방에 있을 때 받은 것을 모아 둔다. 창 모양은 quiz.css 의 qz- 스타일을 같이 쓴다.
(function () {
  const T = window.TRIP, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A, D; // A: game.js 가 넘겨준 도구, D: 저장된 기록
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
  const thisWeek = () => Math.floor((today() + 3) / 7); // 월요일에 바뀐다
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원', int = v => Math.max(0, Math.floor(+v) || 0), sum = a => a.reduce((x, y) => x + y, 0);
  const BLANK = { att: { last: 0, run: 0, days: [] }, stars: {}, mis: { d: 0, c: {}, got: [] }, best: {}, n: {}, wk: { w: 0, s: 0 }, fr: {}, title: '', wheel: 0, sets: ['food', 'maj', 'shape'], set: 'food', bgs: ['trip'], bg: 'trip',
    tk: { hint: 2, shuffle: 2, magnet: 2, slot: 1 }, night: 0, big: 0, calm: 0, bgm: 0, streak: 0, seen: {}, keep: null };
  const save = () => A.store.set('tripm', D);
  const HELP = { undo: ['되돌리기', 0, '↩️'], hint: ['힌트', 1000, '💡'], shuffle: ['섞기', 2000, '🔀'], magnet: ['자석', 3000, '🧲'], slot: ['한 칸 더', 5000, '➕'] };
  const BGS = [['trip', '여행지 따라', 0], ['sky', '맑은 하늘', 20000], ['forest', '숲속', 20000], ['sea', '바닷속', 40000], ['sunset', '노을', 40000], ['cherry', '벚꽃', 60000], ['space', '우주', 100000], ['gold', '황금 궁전', 300000]];

  // ---------- 미션 ----------
  const MISSIONS = [['match', 40, '타일 묶음 40개 모으기'], ['games', 3, '아무 놀이나 3판 하기'], ['combo', 5, '5번 이어서 모으기'], ['stage', 2, '여행 지도 2단계 깨기'], ['nohelp', 1, '도움 없이 한 판 깨기'], ['daily', 1, '오늘의 판 깨기'], ['maj', 1, '마작 짝맞추기 한 판 깨기'],
    ['link', 1, '사천성 한 판 깨기'], ['mem', 1, '기억하기 한 판 하기'], ['boss', 1, '괴물 물리치기'], ['time', 12, '시간 도전에서 12묶음 모으기'], ['gold', 3, '황금 타일 3번 모으기'], ['grab', 1, '타일 쟁탈전 한 판 하기'], ['pair', 1, '두 장 모으기 한 판 깨기']];
  function missions() {
    const d = today(); if (D.mis.d !== d) { D.mis = { d, c: {}, got: [] }; save(); }
    return T.shuffle(MISSIONS.slice(), T.rng(d * 17 + 3)).slice(0, 3).map(([k, goal, text]) => ({ k, goal, text, now: Math.min(goal, int(D.mis.c[k])), got: D.mis.got.includes(k) }));
  }
  function count(k, by = 1, max) { // max: 더하지 않고 가장 큰 값을 남긴다
    const full = () => missions().filter(x => x.now >= x.goal).length, before = full();
    [D.n, D.mis.c].forEach(o => { o[k] = max ? Math.max(int(o[k]), by) : int(o[k]) + by; });
    if (full() > before) A.toast('🎯 미션을 해냈어요! 내 기록에서 상금을 받으세요', 'plus');
    checkBadges(); save();
  }

  // ---------- 배지 ----------
  const st = () => Object.values(D.stars), posts = () => new Set(Object.keys(D.stars).map(n => n % T.STOPS.length)).size;
  const BADGES = [['🌱', '첫 묶음', '타일 한 묶음 모으기', () => [D.n.match, 1]], ['🧺', '타일 수집가', '타일 500묶음', () => [D.n.match, 500]], ['🏺', '타일 박사', '타일 3,000묶음', () => [D.n.match, 3000]], ['🔥', '멈추지 않는 손', '10번 이어서 모으기', () => [D.n.combo, 10]], ['🧘', '혼자 힘으로', '도움 없이 20판', () => [D.n.nohelp, 20]],
    ['🧳', '떠나요', '여행 지도 5단계', () => [st().length, 5]], ['✈️', '세계 여행자', '여행 지도 40단계', () => [st().length, 40]], ['🌙', '달나라까지', '엽서 40장 모두', () => [posts(), 40]], ['⭐', '별 바구니', '별 60개', () => [sum(st()), 60]], ['🎯', '완벽한 여행', '별 셋 20번', () => [st().filter(x => x === 3).length, 20]],
    ['🀄', '마작 달인', '짝맞추기 20판', () => [D.n.maj, 20]], ['🧵', '길 잇는 사람', '사천성 20판', () => [D.n.link, 20]], ['🧠', '코끼리 기억력', '기억하기 별 셋 5번', () => [D.n.mem3, 5]], ['🗡️', '괴물 사냥꾼', '괴물 10마리', () => [D.n.boss, 10]], ['⏱️', '번개 손', '시간 도전 한 판 20묶음', () => [D.best.timeN, 20]],
    ['🏁', '빠른 손', '먼저 치우기 10승', () => [D.n.racewin, 10]], ['🥷', '타일 쟁탈왕', '쟁탈전 10승', () => [D.n.grabwin, 10]], ['🎉', '파티 주인공', '타일 파티 우승 3번', () => [D.n.partywin, 3]], ['📅', '개근상', '7일 이어서 출석', () => [D.n.runmax, 7]], ['💛', '황금 손', '황금 타일 50번', () => [D.n.gold, 50]]];
  let had = null;
  function checkBadges() {
    const now = BADGES.filter(b => { const [c, g] = b[3](); return int(c) >= g; }).map(b => b[1]);
    if (had) now.filter(n => !had.includes(n)).forEach(n => { A.toast(`🏅 새 배지 '${n}'!`, 'plus'); A.sfx()?.bingoPop(); });
    if (!D.title && now.length) D.title = now[0];
    had = now;
  }
  function score(n) { const w = thisWeek(); if (D.wk.w !== w) D.wk = { w, s: 0 }; D.wk.s += Math.round(n); save(); }
  const pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); }, money = () => A.econ() ? A.econ().me().money : 0;
  const best = (k, v, low) => { const old = D.best[k]; if (old == null || (low ? v < old : v > old)) { D.best[k] = v; save(); return old != null; } return false; };
  function attend() { // 오늘의 판을 깨면 도장을 찍는다
    const d = today(); if (D.att.last === d) return 0;
    D.att.run = D.att.last === d - 1 ? D.att.run + 1 : 1; D.att.last = d; D.att.days = D.att.days.concat(d).slice(-62); count('runmax', D.att.run, true);
    if (D.att.run % 7 === 0) { Object.keys(D.tk).forEach(k => D.tk[k]++); A.toast('🎫 7일 출석! 도움표 4장을 받았어요', 'plus'); }
    save(); return A.econ() ? A.econ().dailyReward(D.att.run) : 0;
  }

  // ---------- 돌림판 ----------
  const WHEEL = [['5,000원', 5000, 22], ['힌트표', 'hint', 16], ['1만원', 10000, 20], ['섞기표', 'shuffle', 12], ['2만원', 20000, 14], ['자석표', 'magnet', 9], ['5만원', 50000, 5], ['10만원', 100000, 2]];
  let spin = null;
  function doSpin() {
    if (D.wheel === today() || spin) return;
    let x = Math.random() * sum(WHEEL.map(w => w[2])), i = 0; while ((x -= WHEEL[i][2]) > 0) i++;
    spin = { i }; D.wheel = today(); D.wheelGot = i; const v = WHEEL[i][1]; // 도는 동안 창을 닫아도 상품은 잃지 않는다
    if (typeof v === 'number') pay(v); else D.tk[v]++;
    save(); A.sfx()?.dealBurst(8); A.render();
    const el = document.querySelector('.tp-wheel svg'); if (el) el.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * 5 - i * 45 - 22.5}deg)` }], { duration: 3200, easing: 'cubic-bezier(.15,.7,.15,1)', fill: 'forwards' });
    setTimeout(() => { spin = null; A.pushPresence(); A.sfx()?.winFanfare(); A.toast(`🎡 ${WHEEL[i][0]} 당첨!`, 'plus'); A.render(); }, 3300);
  }

  // ---------- 소리: 이어서 모을수록 높아지는 종소리와 잔잔한 배경음악 ----------
  let ac = null, bgmT = 0, bgmN = 0;
  const muted = () => document.hidden || A.sfx()?.isMuted();
  function note(freq, len, vol, delay = 0, type = 'triangle') {
    if (muted()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') { ac.resume(); return; }
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + .05);
    } catch {}
  }
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
  const ding = n => { const f = SCALE[Math.min(n, 10)]; note(f, .35, .12); note(f * 1.5, .4, .07, .07); if (n > 3) note(f * 2, .45, .05, .14); }, tock = () => { note(330, .07, .1); note(1500, .03, .035, 0, 'square'); };
  function bgm(on) {
    clearInterval(bgmT); if (!on || !D.bgm) return; const N = [330, 392, 440, 523, 587, 659], B = [110, 147, 131, 98];
    bgmT = setInterval(() => { const n = bgmN++, r = T.rng(Math.floor(n / 32) * 11 + n % 16 * 37); if (n % 8 === 0) note(B[n / 8 % 4], 2, .035); if (r() < .55) note(N[Math.floor(r() * 6)], .8, .02, 0, 'sine'); }, 340);
  }

  // ---------- 창 ----------
  const sheet = (title, body, cls = '') => `<div class="modal qz-modal" role="dialog" aria-label="${title}"><div class="res qz-sheet ${cls}"><header><h2>${title}</h2><button class="qz-x" data-r="sheet:" aria-label="닫기">✕</button></header>${body}</div></div>`;
  const bar = (v, g) => `<i class="qz-bar"><u style="width:${Math.min(100, v / g * 100)}%"></u></i>`;
  const V = { tab: 'mis', map: -1, post: -1, page: 0 };
  const nextStage = () => { let n = 0; while (D.stars[n]) n++; return n; };
  const stageName = n => { const s = T.STOPS[n % T.STOPS.length], lap = Math.floor(n / T.STOPS.length); return { icon: s[1], name: s[0] + (lap ? ` ${lap + 1}바퀴` : ''), hue: s[2] }; };
  const KIND = { trio: '세 장 모으기', pair: '두 장 모으기', maj: '마작 짝맞추기', boss: '괴물 물리치기' };

  function mapSheet(host) {
    const cur = nextStage(); if (V.map < 0) V.map = Math.floor(cur / 10);
    const pts = Array.from({ length: 10 }, (_, i) => { const r = Math.floor(i / 3), c = i % 3; return [r % 2 ? 82 - c * 32 : 18 + c * 32, 11 + r * 25.5]; });
    const nodes = pts.map(([x, y], i) => { const n = V.map * 10 + i, s = stageName(n), star = D.stars[n] || 0, q = T.stage(n); return `<button class="qz-stop${n === cur ? ' cur' : ''}${n > cur ? ' far' : ''}${q.m === 'boss' ? ' boss' : ''}" style="left:${x}%;top:${y}%" data-r="stage:${n}" ${n > cur || !host ? 'disabled' : ''}><b>${n > cur ? (q.m === 'boss' ? '👾' : '🔒') : s.icon}</b><span>${n + 1}. ${s.name}</span><em>${'★'.repeat(star)}${star ? '☆'.repeat(3 - star) : ''}</em></button>`; }).join('');
    const q = T.stage(cur), news = T.NEWS[cur];
    return sheet('타일 여행 지도', `<div class="qz-map tp-map" style="--mh:${stageName(V.map * 10).hue}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="7 6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>${nodes}</div>
      <div class="qz-pager"><button data-r="mappage:-1" ${V.map ? '' : 'disabled'} aria-label="앞쪽 지도">◀</button><span>⭐ ${sum(st())}개 · ${cur}단계까지 옴</span><button data-r="mappage:1" ${V.map < Math.floor(cur / 10) + 1 ? '' : 'disabled'} aria-label="다음 지도">▶</button></div>
      <p class="sub">${news ? `새로 나와요: ${T.OBS[news][0]} <b>${T.OBS[news][1]}</b>` : `이번 여행은 <b>${KIND[q.m]}</b> · ${T.LEVELS[q.lv].name}`}${D.streak ? ` · 연속 성공 ${D.streak}번` : ''}<br>세 단계를 이어서 깨면 도움표가 든 상자를 받아요.</p>
      ${host ? `<button class="btn" data-r="stage:${cur}">${cur + 1}단계 ${stageName(cur).name} 떠나기</button>` : '<p class="sub">방장이 되면 여행을 떠날 수 있어요.</p>'}`, 'map');
  }
  function dailySheet(host) {
    const d = today(), t = new Date(), y = t.getFullYear(), m = t.getMonth(), lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate(), num = t.getDate();
    const cells = '<i></i>'.repeat(lead) + Array.from({ length: len }, (_, i) => { const on = D.att.days.includes(d - num + i + 1); return `<i class="${on ? 'on' : ''}${i + 1 === num ? ' now' : ''}">${on ? '🏆' : i + 1}</i>`; }).join('');
    const done = D.att.last === d, run = D.att.last >= d - 1 ? D.att.run : 0, got = D.att.days.filter(x => x > d - num && x <= d).length;
    return sheet('오늘의 판', `<div class="qz-cal"><b>${m + 1}월 트로피 ${got}개</b><div>${[...'일월화수목금토'].map(x => `<u>${x}</u>`).join('')}${cells}</div></div><p class="sub">${run ? `${run}일째 이어서 왔어요!` : '오늘의 판을 깨면 트로피를 받아요.'} 7일마다 도움표 4장을 드려요.</p>
      ${host ? `<button class="btn" data-r="daily">오늘의 판 ${done ? '다시 하기' : `하기 <small>+${won(A.econ() ? A.econ().dailyReward(run + 1) : 0)}</small>`}</button>` : '<p class="sub">방장이 시작할 수 있어요.</p>'}`);
  }
  const card = (i, big) => { const s = T.STOPS[i]; return `<span class="tp-post${big ? ' big' : ''}" style="--h:${s[2]}"><b>${s[1]}</b><u>${s[0]}</u></span>`; };
  function recSheet() {
    const tabs = [['mis', '미션'], ['post', '엽서'], ['bdg', '배지'], ['best', '기록'], ['rank', '순위']]; let b = '';
    if (V.tab === 'mis') b = `<div class="qz-list">${missions().map(x => `<div class="qz-row"><span><b>${x.text}</b>${bar(x.now, x.goal)}<small>${x.now} / ${x.goal}</small></span>${x.got ? '<em>받음</em>' : `<button class="hint" data-r="claim:${x.k}" ${x.now >= x.goal ? '' : 'disabled'}>+2만원</button>`}</div>`).join('')}</div><p class="sub">세 개를 모두 받으면 자석표도 한 장 드려요. 미션은 날마다 바뀌어요.</p><div class="qz-tk">${Object.keys(D.tk).map(k => `<span>${HELP[k][2]} ${HELP[k][0]}표 <b>${D.tk[k]}</b></span>`).join('')}</div>`;
    else if (V.tab === 'post') {
      const has = i => Object.keys(D.stars).some(n => n % T.STOPS.length === i);
      b = `<p class="sub">여행한 곳마다 엽서를 한 장씩 받아요. <b>${posts()}</b> / ${T.STOPS.length}</p><div class="tp-posts">${T.STOPS.map((s, i) => has(i) ? `<button data-r="post:${i}" aria-label="${s[0]} 엽서">${card(i)}</button>` : `<i>${i + 1}</i>`).join('')}</div>${V.post >= 0 && has(V.post) ? `<button class="tp-zoom" data-r="post:-1" aria-label="엽서 닫기">${card(V.post, 1)}</button>` : ''}`;
    } else if (V.tab === 'bdg') b = `<div class="qz-bdg">${BADGES.map(([i, n, d, f]) => { const [c, g] = f(), ok = int(c) >= g; return `<button class="${ok ? 'ok' : ''}${D.title === n ? ' on' : ''}" ${ok ? `data-r="title:${n}"` : 'disabled'}><b>${i}</b><span>${n}</span><small>${ok ? d : `${d} (${int(c)}/${g})`}</small></button>`; }).join('')}</div><p class="sub">받은 배지를 누르면 순위표에 붙는 칭호가 돼요.</p>`;
    else if (V.tab === 'best') { const t = k => D.best[k] ? A.fmt(D.best[k]) : '-'; b = `<div class="qz-list">${[['지금까지 모은 타일', int(D.n.match).toLocaleString() + '묶음'], ['가장 길게 이어서 모으기', int(D.n.combo) + '번'], ['시간 도전 최고 점수', int(D.best.time).toLocaleString() + '점'], ['가장 빠른 세 장 모으기', t('trio')], ['가장 빠른 마작 짝맞추기', t('maj')], ['가장 빠른 사천성', t('link')], ['물리친 괴물', int(D.n.boss) + '마리'], ['연속 단계 성공', D.streak + '번']].map(([n, v]) => `<div class="qz-row"><span><b>${n}</b></span><strong>${v}</strong></div>`).join('')}</div>`; }
    else {
      const w = thisWeek(), me = { n: A.S().nick || '나', s: D.wk.w === w ? D.wk.s : 0, t: D.title, me: 1 };
      const l = Object.keys(D.fr).filter(n => D.fr[n].w === w && n !== me.n).map(n => ({ n, s: D.fr[n].s, t: D.fr[n].t })).concat(me).sort((x, y) => y.s - x.s).slice(0, 8);
      b = `<div class="qz-list">${l.map((r, i) => `<div class="qz-row${r.me ? ' me' : ''}"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i><span><b>${esc(r.n)}</b><small>${esc(r.t || '')}</small></span><strong>${r.s.toLocaleString()}점</strong></div>`).join('')}</div><p class="sub">이번 주에 같은 방에서 만난 친구들과의 순위예요. 월요일마다 새로 시작해요.</p>`;
    }
    return sheet('내 기록', `<div class="qz-tabs">${tabs.map(([k, n]) => `<button class="${V.tab === k ? 'on' : ''}" data-r="tab:${k}">${n}</button>`).join('')}</div><div class="qz-body">${b}</div>`, 'rec');
  }
  function wheelSheet() {
    const col = ['#ffd43b', '#74c0fc', '#ffa94d', '#b197fc', '#69db7c', '#f783ac', '#ff8787', '#ffe066'], done = D.wheel === today() && !spin;
    const seg = WHEEL.map((w, i) => { const p = a => [100 + 96 * Math.sin(a), 100 - 96 * Math.cos(a)].map(v => v.toFixed(1)).join(' '), a = i * Math.PI / 4; return `<path d="M100 100 L${p(a)} A96 96 0 0 1 ${p(a + Math.PI / 4)}Z" fill="${col[i]}" stroke="#fff" stroke-width="2"/><text x="100" y="32" transform="rotate(${i * 45 + 22.5} 100 100)" text-anchor="middle" font-size="13" fill="#18203f" font-family="Jua">${w[0]}</text>`; }).join('');
    return sheet('매일 돌림판', `<div class="qz-wheel tp-wheel"><i>▼</i><svg viewBox="0 0 200 200" ${done && D.wheelGot != null ? `style="transform:rotate(${-D.wheelGot * 45 - 22.5}deg)"` : ''}>${seg}<circle cx="100" cy="100" r="15" fill="#fff"/></svg></div><p class="sub">하루에 한 번 돌릴 수 있어요. 도움표는 놀이할 때 돈 대신 써요.</p><button class="btn" data-r="spin" ${done || spin ? 'disabled' : ''}>${spin ? '두구두구…' : done ? '내일 또 돌려요' : '돌리기'}</button>`);
  }
  function decoSheet() {
    const S = window.TripArt.SETS; Object.keys(S).forEach(window.TripArt.inject);
    const item = (kind, id, face, name, cost, own, on) => `<button class="${on ? 'on' : ''}" data-r="buy:${kind}:${id}" ${own || money() >= cost ? '' : 'disabled'}>${face}<span>${name}</span><small>${on ? '쓰는 중' : own ? '가지고 있음' : won(cost)}</small></button>`;
    return sheet('꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b></p><h3>타일 그림</h3><div class="tp-sets">${Object.keys(S).map(k => item('set', k, `<b>${[0, 7, 15, 28].map(i => `<i>${window.TripArt.face(k, i)}</i>`).join('')}</b>`, S[k][0], S[k][2], D.sets.includes(k), D.set === k)).join('')}</div><h3>배경</h3><div class="qz-shop">${BGS.map(x => item('bg', x[0], `<b class="qz-sw bg-${x[0] === 'trip' ? 'topic' : x[0]}"></b>`, x[1], x[2], D.bgs.includes(x[0]), D.bg === x[0])).join('')}</div>`, 'deco');
  }
  function setSheet() {
    const pick = (k, l) => `<div class="qz-seg">${l.map((n, i) => `<button class="${D[k] === i ? 'on' : ''}" data-r="set:${k}:${i}">${n}</button>`).join('')}</div>`;
    return sheet('타일 여행 설정', `<div class="qz-set"><label>타일 크기 <small>(다음 판부터)</small></label>${pick('big', ['보통', '크게'])}<label>화면</label>${pick('night', ['낮', '밤'])}<label>느긋하게 <small>(혼자나 같이할 때 받침 두 칸 더)</small></label>${pick('calm', ['끄기', '켜기'])}<label>놀이 중 배경음악</label>${pick('bgm', ['끄기', '켜기'])}</div><p class="sub">느긋하게를 켜면 별은 두 개까지 받아요. 시간 제한이 없는 놀이에서는 천천히 해도 괜찮아요.</p>`);
  }

  function act(k, a, b) { // 창 안의 버튼. 처리했으면 true
    if (k === 'tab') { V.tab = a; V.post = -1; }
    else if (k === 'post') V.post = +a;
    else if (k === 'title') { D.title = a; A.pushPresence(); }
    else if (k === 'mappage') V.map = Math.max(0, V.map + +a);
    else if (k === 'claim') {
      const m = missions().find(x => x.k === a && x.now >= x.goal && !x.got); if (!m) return true;
      D.mis.got.push(a); pay(20000); A.sfx()?.chip(); A.toast('🎯 미션 상금 +20,000원', 'plus');
      if (D.mis.got.length === 3) { D.tk.magnet++; A.toast('🎫 미션을 모두 끝냈어요! 자석표 1장', 'plus'); }
      A.pushPresence();
    } else if (k === 'spin') { doSpin(); return true; }
    else if (k === 'set') { D[a] = +b; if (a === 'bgm') bgm(A.S().screen === 'trip'); }
    else if (k === 'buy') {
      const set = a === 'set', own = set ? D.sets : D.bgs, S = window.TripArt.SETS, it = set ? S[b] && [b, S[b][0], S[b][2]] : BGS.find(x => x[0] === b); if (!it) return true;
      if (!own.includes(b)) { if (money() < it[2]) return true; pay(-it[2]); own.push(b); A.sfx()?.chip(); A.toast(`🛍️ ${it[1]} 샀어요 (-${won(it[2])})`, 'minus'); }
      D[set ? 'set' : 'bg'] = b; A.pushPresence();
    } else return false;
    save(); return true;
  }
  function learn(list) { // 방에 있는 친구의 이번 주 점수를 적어 둔다
    const w = thisWeek(); let ch = false;
    list.forEach(p => {
      const q = p.presence.tm; if (p.sameTab || !q || typeof q !== 'object' || int(q.w) !== w) return;
      const n = String(p.presence.n || '').slice(0, 8), s = Math.min(int(q.s), 9999999), t = BADGES.some(b => b[1] === q.t) ? q.t : ''; if (!n) return;
      if (!D.fr[n] || D.fr[n].w !== w || D.fr[n].s !== s || D.fr[n].t !== t) { D.fr[n] = { w, s, t }; ch = true; }
    });
    if (ch) { const ks = Object.keys(D.fr); if (ks.length > 40) ks.filter(k => D.fr[k].w !== w).forEach(k => delete D.fr[k]); save(); }
  }
  window.TripMeta = {
    init(api) {
      A = api; const s = A.store.get('tripm', null) || {}; D = JSON.parse(JSON.stringify(BLANK));
      Object.keys(s).forEach(k => { D[k] = D[k] && typeof D[k] === 'object' && !Array.isArray(D[k]) ? Object.assign(D[k], s[k]) : s[k]; });
      if (!window.TripArt.SETS[D.set]) D.set = 'food';
      missions(); checkBadges();
    },
    get d() { return D; }, HELP, today, won, money, save, count, score, pay, best, attend, act, learn, sheet, card, stageName, nextStage, bgm, ding, tock,
    sheets: { map: mapSheet, daily: dailySheet, rec: recSheet, wheel: wheelSheet, deco: decoSheet, set: setSheet },
    open(k) { V.post = -1; if (k === 'map') V.map = -1; },
    presence: () => ({ w: D.wk.w, s: D.wk.s, t: D.title }),
    dots: () => ({ daily: D.att.last !== today(), rec: missions().some(m => m.now >= m.goal && !m.got), wheel: D.wheel !== today() })
  };
})();
