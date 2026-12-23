// 두더지 팡팡의 기록과 모으기: 여행 별, 출석, 미션, 도감, 배지, 주간 순위, 돌림판, 망치·마당 꾸미기, 설정, 소리
// 모두 이 기기(localStorage)에만 저장한다. 창 모양은 quiz.css 의 qz- 스타일을 같이 쓴다.
(function () {
  const W = window.WHACK, ART = window.WhackArt, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A, D;
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }, thisWeek = () => Math.floor((today() + 3) / 7); // 월요일에 바뀐다
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원', int = v => Math.max(0, Math.floor(+v) || 0), sum = a => a.reduce((x, y) => x + y, 0);
  const BLANK = { att: { last: 0, run: 0, days: [] }, stars: {}, mis: { d: 0, c: {}, got: [] }, best: {}, n: {}, dex: {}, wk: { w: 0, s: 0 }, fr: {}, title: '', wheel: 0, hams: ['wood'], ham: 'wood', yards: ['grass'], yard: 'tour', bgm: 0, shake: 1, tk: { heart: 1, time: 1, fever: 1 }, use: '', seen: {} };
  const save = () => A.store.set('whackm', D);
  // 시작할 때 하나를 골라 들고 가는 도움 (표가 있을 때만)
  const HELP = { heart: ['든든', '🛡️', '첫 폭탄을 한 번 막아 줘요'], time: ['시간', '⏰', '5초 더 길게 해요'], fever: ['피버', '🌟', '피버로 시작해요'] };

  // ---------- 미션 ----------
  const MISSIONS = [['hit', 120, '두더지 120마리 잡기'], ['games', 3, '아무 놀이나 3판 하기'], ['combo', 25, '25번 이어서 때리기'], ['stage', 2, '여행 2단계 깨기'], ['fever', 4, '피버 4번 터뜨리기'], ['daily', 1, '오늘의 도전 깨기'], ['gold', 5, '황금 두더지 5마리 잡기'], ['helmet', 15, '헬멧 두더지 15마리 잡기'],
    ['ninja', 8, '닌자 두더지 8마리 잡기'], ['nobomb', 1, '폭탄을 한 번도 안 때리고 한 판'], ['king', 2, '대장 두더지 2번 쫓아내기'], ['order', 5, '숫자·계산·낱말 문제 5개 풀기'], ['vs', 1, '누군가와 겨루는 놀이 한 판'], ['farm', 1, '당근밭 지켜 내기']];
  function missions() {
    const d = today(); if (D.mis.d !== d) { D.mis = { d, c: {}, got: [] }; save(); }
    return W.shuffle(MISSIONS, W.rng(d * 23 + 5)).slice(0, 3).map(([k, goal, text]) => ({ k, goal, text, now: Math.min(goal, int(D.mis.c[k])), got: D.mis.got.includes(k) }));
  }
  function count(k, by = 1, max) {
    if (!by) return; const full = () => missions().filter(x => x.now >= x.goal).length, before = full();
    [D.n, D.mis.c].forEach(o => { o[k] = max ? Math.max(int(o[k]), by) : int(o[k]) + by; });
    if (full() > before) A.toast('🎯 미션을 해냈어요! 내 기록에서 상금을 받으세요', 'plus'); checkBadges(); save();
  }
  const caught = o => { Object.keys(o).forEach(k => { D.dex[k] = int(D.dex[k]) + o[k]; }); };

  // ---------- 배지 ----------
  const st = () => Object.values(D.stars), kinds = () => Object.keys(W.KIND).filter(k => D.dex[k]).length;
  const BADGES = [['🌱', '첫 두더지', '두더지 1마리', () => [D.n.hit, 1]], ['🔨', '망치질 선수', '두더지 1,000마리', () => [D.n.hit, 1000]], ['🏆', '두더지 박사', '두더지 10,000마리', () => [D.n.hit, 10000]], ['🔥', '불붙은 손', '50번 이어서 때리기', () => [D.n.combo, 50]], ['🌟', '피버 부자', '피버 50번', () => [D.n.fever, 50]],
    ['🧳', '떠나요', '여행 5단계', () => [st().length, 5]], ['🗺️', '온 동네 한 바퀴', '여행 40단계', () => [st().length, 40]], ['⭐', '별 바구니', '별 60개', () => [sum(st()), 60]], ['🎯', '완벽한 여행', '별 셋 20번', () => [st().filter(x => x === 3).length, 20]], ['📖', '두더지 도감', '모든 종류 잡기', () => [kinds(), Object.keys(W.KIND).length]],
    ['👑', '대장 사냥꾼', '대장 두더지 20번', () => [D.n.king, 20]], ['🥷', '닌자보다 빠르게', '닌자 100마리', () => [D.n.ninja, 100]], ['💛', '황금 손', '황금 두더지 100마리', () => [D.n.gold, 100]], ['🧘', '차분한 손', '폭탄 없이 20판', () => [D.n.nobomb, 20]], ['🥕', '당근 지킴이', '당근밭 10번 지키기', () => [D.n.farm, 10]],
    ['🧠', '똑똑한 망치', '문제 200개', () => [D.n.order, 200]], ['🐘', '코끼리 기억력', '따라 치기 10단계', () => [D.best.memo, 10]], ['⚡', '번개 반응', '평균 0.45초 안에', () => [D.best.quick ? (D.best.quick <= 450 ? 1 : 0) : 0, 1]], ['🥇', '으뜸 망치', '겨루기 20승', () => [D.n.wins, 20]], ['🎉', '파티 주인공', '파티 우승 3번', () => [D.n.partywin, 3]], ['📅', '개근상', '7일 이어서 출석', () => [D.n.runmax, 7]]];
  let had = null;
  function checkBadges() {
    const now = BADGES.filter(b => { const [c, g] = b[3](); return int(c) >= g; }).map(b => b[1]);
    if (had) now.filter(n => !had.includes(n)).forEach(n => { A.toast(`🏅 새 배지 '${n}'!`, 'plus'); A.sfx()?.bingoPop(); }); if (!D.title && now.length) D.title = now[0]; had = now;
  }
  function score(n) { const w = thisWeek(); if (D.wk.w !== w) D.wk = { w, s: 0 }; D.wk.s += Math.round(n); save(); }
  const pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); }, money = () => A.econ() ? A.econ().me().money : 0;
  const best = (k, v, low) => { const old = D.best[k]; if (old == null || (low ? v < old : v > old)) { D.best[k] = v; save(); return old != null; } return false; };
  function attend() {
    const d = today(); if (D.att.last === d) return 0; D.att.run = D.att.last === d - 1 ? D.att.run + 1 : 1; D.att.last = d; D.att.days = D.att.days.concat(d).slice(-62); count('runmax', D.att.run, true);
    if (D.att.run % 7 === 0) { Object.keys(D.tk).forEach(k => D.tk[k]++); A.toast('🎫 7일 출석! 도움표 3장을 받았어요', 'plus'); } save(); return A.econ() ? A.econ().dailyReward(D.att.run) : 0;
  }

  // ---------- 돌림판 ----------
  const WHEEL = [['5,000원', 5000, 22], ['든든표', 'heart', 14], ['1만원', 10000, 20], ['시간표', 'time', 14], ['2만원', 20000, 14], ['피버표', 'fever', 11], ['5만원', 50000, 5], ['10만원', 100000, 2]];
  let spin = null;
  function doSpin() {
    if (D.wheel === today() || spin) return; let x = Math.random() * sum(WHEEL.map(w => w[2])), i = 0; while ((x -= WHEEL[i][2]) > 0) i++;
    spin = { i }; D.wheel = today(); D.wheelGot = i; const v = WHEEL[i][1]; if (typeof v === 'number') pay(v); else D.tk[v]++; save(); A.sfx()?.dealBurst(8); A.render();
    const el = document.querySelector('.wk-wheel svg'); if (el) el.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * 5 - i * 45 - 22.5}deg)` }], { duration: 3200, easing: 'cubic-bezier(.15,.7,.15,1)', fill: 'forwards' });
    setTimeout(() => { spin = null; A.pushPresence(); A.sfx()?.winFanfare(); A.toast(`🎡 ${WHEEL[i][0]} 당첨!`, 'plus'); A.render(); }, 3300);
  }

  // ---------- 소리 ----------
  let ac = null, bgmT = 0, bgmN = 0;
  const muted = () => document.hidden || A.sfx()?.isMuted();
  function note(f, len, vol, delay = 0, type = 'triangle', to = 0) {
    if (muted()) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') { ac.resume(); return; } const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + .03); } catch {}
  }
  const SOUND = { // 망치마다 때리는 소리가 다르다
    wood: () => { note(190, .09, .3, 0, 'triangle', 80); note(620, .04, .1, 0, 'square', 300); }, toy: () => { note(900, .06, .14, 0, 'square', 1500); note(1500, .09, .12, .06, 'square', 700); }, pan: () => { note(1180, .35, .14, 0, 'triangle', 1100); note(1770, .3, .08, 0, 'sine'); note(160, .07, .2, 0, 'triangle', 70); },
    leek: () => { note(260, .07, .22, 0, 'sine', 520); note(140, .06, .18, .01, 'triangle', 60); }, fish: () => { note(300, .1, .22, 0, 'sine', 120); note(500, .08, .1, .05, 'sine', 800); }, duck: () => { note(700, .08, .16, 0, 'sawtooth', 1100); note(1000, .1, .12, .08, 'sawtooth', 600); },
    guitar: () => { [196, 294, 392, 494].forEach((f, i) => note(f, .4, .08, i * .015, 'sawtooth')); }, bolt: () => { note(1800, .12, .1, 0, 'sawtooth', 200); note(120, .12, .28, 0, 'triangle', 50); }, gold: () => { note(1319, .25, .1); note(1976, .3, .08, .04); note(170, .07, .25, 0, 'triangle', 70); }
  };
  const bonk = (id, combo) => { (SOUND[id] || SOUND.wood)(); if (combo > 4) note([523, 587, 659, 784, 880, 1047, 1175, 1319][Math.min(7, Math.floor(combo / 5))], .16, .06, .03); };
  const boom = () => { note(110, .5, .4, 0, 'sawtooth', 32); note(70, .6, .35, .02, 'triangle', 28); }, clang = () => { note(1500, .12, .12, 0, 'square', 1300); note(2300, .1, .06); }, peep = () => note(500, .05, .035, 0, 'sine', 820), dud = () => note(150, .06, .12, 0, 'sine', 90), rise = () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, .16, .13, i * .06)), key = i => note([392, 440, 494, 523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568, 1760][i % 16], .3, .16);
  function bgm(on, quick) {
    clearInterval(bgmT); if (!on || !D.bgm) return; const N = [392, 440, 523, 587, 659, 784], B = [131, 98, 110, 147];
    bgmT = setInterval(() => { const n = bgmN++, r = W.rng(Math.floor(n / 32) * 11 + n % 16 * 37); if (n % 4 === 0) note(B[(n >> 4) % 4] * (n % 8 ? 1.5 : 1), .16, .06); if (r() < .6) note(N[Math.floor(r() * 6)], .13, .03, 0, 'square'); }, quick ? 130 : 165);
  }

  // ---------- 창 ----------
  const sheet = (title, body, cls = '') => `<div class="modal qz-modal" role="dialog" aria-label="${title}"><div class="res qz-sheet ${cls}"><header><h2>${title}</h2><button class="qz-x" data-wk="sheet:" aria-label="닫기">✕</button></header>${body}</div></div>`;
  const bar = (v, g) => `<i class="qz-bar"><u style="width:${Math.min(100, v / g * 100)}%"></u></i>`, V = { tab: 'mis', map: -1 };
  const nextStage = () => { let n = 0; while (D.stars[n]) n++; return n; };
  const stageName = n => { const s = W.STOPS[n % W.STOPS.length], lap = Math.floor(n / W.STOPS.length); return { icon: s[1], name: s[0] + (lap ? ` ${lap + 1}바퀴` : ''), hue: s[2] }; };

  function mapSheet(host) {
    const cur = nextStage(), MO = window.WhackUI.MODES; if (V.map < 0) V.map = Math.floor(cur / 10);
    const pts = Array.from({ length: 10 }, (_, i) => { const r = Math.floor(i / 3), c = i % 3; return [r % 2 ? 82 - c * 32 : 18 + c * 32, 11 + r * 25.5]; });
    const nodes = pts.map(([x, y], i) => { const n = V.map * 10 + i, s = stageName(n), star = D.stars[n] || 0, q = W.stage(n), boss = q.m === 'boss'; return `<button class="qz-stop${n === cur ? ' cur' : ''}${n > cur ? ' far' : ''}${boss ? ' boss' : ''}" style="left:${x}%;top:${y}%" data-wk="stage:${n}" ${n > cur || !host ? 'disabled' : ''}><b>${n > cur ? (boss ? '👑' : '🔒') : s.icon}</b><span>${n + 1}. ${s.name}</span><em>${'★'.repeat(star)}${star ? '☆'.repeat(3 - star) : ''}</em></button>`; }).join('');
    const q = W.stage(cur), news = W.NEWS[cur];
    return sheet('두더지 여행 지도', `<div class="qz-map tp-map" style="--mh:${stageName(V.map * 10).hue}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="7 6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>${nodes}</div>
      <div class="qz-pager"><button data-wk="mappage:-1" ${V.map ? '' : 'disabled'} aria-label="앞쪽 지도">◀</button><span>⭐ ${sum(st())}개 · ${cur}단계까지 옴</span><button data-wk="mappage:1" ${V.map < Math.floor(cur / 10) + 1 ? '' : 'disabled'} aria-label="다음 지도">▶</button></div>
      <p class="sub">이번에는 <b>${MO[q.m].n}</b> · ${W.LEVELS[q.lv]}${news ? `<br>새로 나와요: <b>${W.KIND[news].n}</b>` : ''}</p>${host ? `<button class="btn" data-wk="stage:${cur}">${cur + 1}단계 ${stageName(cur).name} 떠나기</button>` : '<p class="sub">방장이 되면 여행을 떠날 수 있어요.</p>'}`, 'map');
  }
  function dailySheet(host) {
    const d = today(), t = new Date(), y = t.getFullYear(), m = t.getMonth(), lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate(), num = t.getDate();
    const cells = '<i></i>'.repeat(lead) + Array.from({ length: len }, (_, i) => { const on = D.att.days.includes(d - num + i + 1); return `<i class="${on ? 'on' : ''}${i + 1 === num ? ' now' : ''}">${on ? '🏆' : i + 1}</i>`; }).join('');
    const done = D.att.last === d, run = D.att.last >= d - 1 ? D.att.run : 0, got = D.att.days.filter(x => x > d - num && x <= d).length;
    return sheet('오늘의 도전', `<div class="qz-cal"><b>${m + 1}월 트로피 ${got}개</b><div>${[...'일월화수목금토'].map(x => `<u>${x}</u>`).join('')}${cells}</div></div><p class="sub">${run ? `${run}일째 이어서 왔어요!` : '별을 하나라도 받으면 트로피를 드려요.'} 7일마다 도움표 3장을 드려요.</p>
      ${host ? `<button class="btn" data-wk="daily">오늘의 도전 ${done ? '다시 하기' : `하기 <small>+${won(A.econ() ? A.econ().dailyReward(run + 1) : 0)}</small>`}</button>` : '<p class="sub">방장이 시작할 수 있어요.</p>'}`);
  }
  function recSheet() {
    const tabs = [['mis', '미션'], ['dex', '도감'], ['bdg', '배지'], ['best', '기록'], ['rank', '순위']]; let b = '';
    if (V.tab === 'mis') b = `<div class="qz-list">${missions().map(x => `<div class="qz-row"><span><b>${x.text}</b>${bar(x.now, x.goal)}<small>${x.now} / ${x.goal}</small></span>${x.got ? '<em>받음</em>' : `<button class="hint" data-wk="claim:${x.k}" ${x.now >= x.goal ? '' : 'disabled'}>+2만원</button>`}</div>`).join('')}</div><p class="sub">세 개를 모두 받으면 피버표도 한 장 드려요. 미션은 날마다 바뀌어요.</p>`;
    else if (V.tab === 'dex') b = `<p class="sub">잡아 본 종류 <b>${kinds()}</b> / ${Object.keys(W.KIND).length}</p><div class="wk-dex">${Object.keys(W.KIND).map(k => { const n = int(D.dex[k]); return `<div class="${n ? '' : 'no'}">${ART.kind(k)}<span><b>${n ? W.KIND[k].n : '???'}</b><small>${n ? W.KIND[k].d : '아직 못 만났어요.'}</small>${n ? `<em>${n.toLocaleString()}번</em>` : ''}</span></div>`; }).join('')}</div>`;
    else if (V.tab === 'bdg') b = `<div class="qz-bdg">${BADGES.map(([i, n, d, f]) => { const [c, g] = f(), ok = int(c) >= g; return `<button class="${ok ? 'ok' : ''}${D.title === n ? ' on' : ''}" ${ok ? `data-wk="title:${n}"` : 'disabled'}><b>${i}</b><span>${n}</span><small>${ok ? d : `${d} (${int(c)}/${g})`}</small></button>`; }).join('')}</div><p class="sub">받은 배지를 누르면 순위표에 붙는 칭호가 돼요.</p>`;
    else if (V.tab === 'best') { const p = k => int(D.best[k]).toLocaleString() + '점'; b = `<div class="qz-list">${[['지금까지 잡은 두더지', int(D.n.hit).toLocaleString() + '마리'], ['가장 길게 이어서 때리기', int(D.n.combo) + '번'], ['신나는 1분', p('classic')], ['끝까지 버티기', D.best.survive ? int(D.best.survive / 1000) + '초' : '-'], ['번개 반응 평균', D.best.quick ? (D.best.quick / 1000).toFixed(2) + '초' : '-'], ['따라 치기', int(D.best.memo) + '단계'], ['대왕 두더지 연타', int(D.best.mash) + '번'], ['모자 색 맞추기', p('color')], ['숫자 순서', p('num')], ['계산 두더지', p('math')], ['낱말 두더지', p('word')]].map(([n, v]) => `<div class="qz-row"><span><b>${n}</b></span><strong>${v}</strong></div>`).join('')}</div>`; }
    else {
      const w = thisWeek(), me = { n: A.S().nick || '나', s: D.wk.w === w ? D.wk.s : 0, t: D.title, me: 1 }, l = Object.keys(D.fr).filter(n => D.fr[n].w === w && n !== me.n).map(n => ({ n, s: D.fr[n].s, t: D.fr[n].t })).concat(me).sort((x, y) => y.s - x.s).slice(0, 8);
      b = `<div class="qz-list">${l.map((r, i) => `<div class="qz-row${r.me ? ' me' : ''}"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i><span><b>${esc(r.n)}</b><small>${esc(r.t || '')}</small></span><strong>${r.s.toLocaleString()}점</strong></div>`).join('')}</div><p class="sub">이번 주에 같은 방에서 만난 친구들과의 순위예요. 월요일마다 새로 시작해요.</p>`;
    }
    return sheet('내 기록', `<div class="qz-tabs">${tabs.map(([k, n]) => `<button class="${V.tab === k ? 'on' : ''}" data-wk="tab:${k}">${n}</button>`).join('')}</div><div class="qz-body">${b}</div>`, 'rec');
  }
  function wheelSheet() {
    const col = ['#ffd43b', '#74c0fc', '#ffa94d', '#b197fc', '#69db7c', '#f783ac', '#ff8787', '#ffe066'], done = D.wheel === today() && !spin;
    const seg = WHEEL.map((w, i) => { const p = a => [100 + 96 * Math.sin(a), 100 - 96 * Math.cos(a)].map(v => v.toFixed(1)).join(' '), a = i * Math.PI / 4; return `<path d="M100 100 L${p(a)} A96 96 0 0 1 ${p(a + Math.PI / 4)}Z" fill="${col[i]}" stroke="#fff" stroke-width="2"/><text x="100" y="32" transform="rotate(${i * 45 + 22.5} 100 100)" text-anchor="middle" font-size="13" fill="#18203f" font-family="Jua">${w[0]}</text>`; }).join('');
    return sheet('매일 돌림판', `<div class="qz-wheel wk-wheel"><i>▼</i><svg viewBox="0 0 200 200" ${done && D.wheelGot != null ? `style="transform:rotate(${-D.wheelGot * 45 - 22.5}deg)"` : ''}>${seg}<circle cx="100" cy="100" r="15" fill="#fff"/></svg></div><p class="sub">하루에 한 번 돌릴 수 있어요. 도움표는 혼자 하거나 여행할 때 하나씩 들고 가요.</p><button class="btn" data-wk="spin" ${done || spin ? 'disabled' : ''}>${spin ? '두구두구…' : done ? '내일 또 돌려요' : '돌리기'}</button>`);
  }
  function decoSheet() {
    const item = (kind, id, face, name, cost, own, on) => `<button class="${on ? 'on' : ''}" data-wk="buy:${kind}:${id}" ${own || money() >= cost ? '' : 'disabled'}>${face}<span>${name}</span><small>${on ? '쓰는 중' : own ? '가지고 있음' : won(cost)}</small></button>`;
    const Y = ART.YARDS, sw = k => `<b class="wk-sw" style="background:linear-gradient(${Y[k][2].join()} 45%,${Y[k][3].join()} 46%)"></b>`;
    return sheet('꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b></p><h3>망치 <small>(소리도 달라요)</small></h3><div class="qz-shop wk-hams">${Object.keys(ART.HAM).map(k => item('ham', k, ART.hammer(k), ART.HAM[k][0], ART.HAM[k][1], D.hams.includes(k), D.ham === k)).join('')}</div><h3>마당</h3><div class="qz-shop">${item('yard', 'tour', '<b class="wk-sw">🗺️</b>', '여행지 따라', 0, true, D.yard === 'tour')}${Object.keys(Y).map(k => item('yard', k, sw(k), Y[k][0], Y[k][1], D.yards.includes(k), D.yard === k)).join('')}</div>`, 'deco');
  }
  function setSheet() {
    const pick = (k, l) => `<div class="qz-seg">${l.map((n, i) => `<button class="${D[k] === i ? 'on' : ''}" data-wk="set:${k}:${i}">${n}</button>`).join('')}</div>`;
    return sheet('두더지 팡팡 설정', `<div class="qz-set"><label>놀이 중 배경음악</label>${pick('bgm', ['끄기', '켜기'])}<label>화면 흔들림</label>${pick('shake', ['끄기', '켜기'])}<label>들고 갈 도움 <small>(혼자 하거나 여행할 때 한 판에 하나)</small></label><div class="wk-help"><button class="${D.use ? '' : 'on'}" data-wk="use:"><b>🙅</b><span>안 쓰기</span><small>표를 아껴요</small></button>${Object.keys(HELP).map(k => `<button class="${D.use === k ? 'on' : ''}" data-wk="use:${k}" ${D.tk[k] ? '' : 'disabled'}><b>${HELP[k][1]}</b><span>${HELP[k][0]}표 ${D.tk[k]}장</span><small>${HELP[k][2]}</small></button>`).join('')}</div></div>`);
  }
  function act(k, a, b) {
    if (k === 'tab') V.tab = a; else if (k === 'title') { D.title = a; A.pushPresence(); } else if (k === 'mappage') V.map = Math.max(0, V.map + +a);
    else if (k === 'claim') { const m = missions().find(x => x.k === a && x.now >= x.goal && !x.got); if (!m) return true; D.mis.got.push(a); pay(20000); A.sfx()?.chip(); A.toast('🎯 미션 상금 +20,000원', 'plus'); if (D.mis.got.length === 3) { D.tk.fever++; A.toast('🎫 미션을 모두 끝냈어요! 피버표 1장', 'plus'); } A.pushPresence(); }
    else if (k === 'spin') { doSpin(); return true; } else if (k === 'set') { if (a !== 'bgm' && a !== 'shake') return true; D[a] = +b; if (a === 'bgm') bgm(A.S().screen === 'whack'); }
    else if (k === 'use') { if (a && !D.tk[a]) return true; D.use = a; }
    else if (k === 'buy') {
      const ham = a === 'ham', own = ham ? D.hams : D.yards, it = (ham ? ART.HAM : ART.YARDS)[b]; if (!ham && b === 'tour') { D.yard = b; save(); return true; } if (!it) return true;
      if (!own.includes(b)) { if (money() < it[1]) return true; pay(-it[1]); own.push(b); A.sfx()?.chip(); A.toast(`🛍️ ${it[0]} 샀어요 (-${won(it[1])})`, 'minus'); }
      D[ham ? 'ham' : 'yard'] = b; if (ham) bonk(b, 0); A.pushPresence();
    } else return false;
    save(); return true;
  }
  function learn(list) { // 방에 있는 친구의 이번 주 점수를 적어 둔다
    const w = thisWeek(); let ch = false;
    list.forEach(p => { const q = p.presence.wm; if (p.sameTab || !q || typeof q !== 'object' || int(q.w) !== w) return; const n = String(p.presence.n || '').slice(0, 8), s = Math.min(int(q.s), 9999999), t = BADGES.some(b => b[1] === q.t) ? q.t : ''; if (!n) return; if (!D.fr[n] || D.fr[n].w !== w || D.fr[n].s !== s || D.fr[n].t !== t) { D.fr[n] = { w, s, t }; ch = true; } });
    if (ch) { const ks = Object.keys(D.fr); if (ks.length > 40) ks.filter(k => D.fr[k].w !== w).forEach(k => delete D.fr[k]); save(); }
  }
  window.WhackMeta = {
    init(api) { A = api; const s = A.store.get('whackm', null) || {}; D = JSON.parse(JSON.stringify(BLANK)); Object.keys(s).forEach(k => { D[k] = D[k] && typeof D[k] === 'object' && !Array.isArray(D[k]) ? Object.assign(D[k], s[k]) : s[k]; }); if (!ART.HAM[D.ham]) D.ham = 'wood'; if (D.yard !== 'tour' && !ART.YARDS[D.yard]) D.yard = 'tour'; missions(); checkBadges(); },
    get d() { return D; }, HELP, today, won, money, save, count, caught, score, pay, best, attend, act, learn, sheet, stageName, nextStage, bgm, bonk, boom, clang, peep, dud, rise, key,
    sheets: { map: mapSheet, daily: dailySheet, rec: recSheet, wheel: wheelSheet, deco: decoSheet, set: setSheet }, open(k) { if (k === 'map') V.map = -1; },
    presence: () => ({ w: D.wk.w, s: D.wk.s, t: D.title, h: D.ham }), dots: () => ({ daily: D.att.last !== today(), rec: missions().some(m => m.now >= m.goal && !m.got), wheel: D.wheel !== today() })
  };
})();
