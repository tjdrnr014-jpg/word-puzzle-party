// 비시바시게임의 기록과 모으기: 게임별 최고 기록, 탑, 오늘의 도전, 미션, 배지, 주간 순위, 버튼 꾸미기, 설정, 소리
// 모두 이 기기(localStorage)에만 저장한다. 창 모양은 quiz.css 의 qz- 스타일을 같이 쓴다.
(function () {
  const B = window.BISHI, ART = window.BishiArt, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A, D;
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }, thisWeek = () => Math.floor((today() + 3) / 7); // 월요일에 바뀐다
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원', int = v => Math.max(0, Math.floor(+v) || 0), sum = a => a.reduce((x, y) => x + y, 0);
  const BLANK = { att: { last: 0, run: 0, days: [] }, best: {}, gr: {}, tower: {}, mis: { d: 0, c: {}, got: [] }, n: {}, wk: { w: 0, s: 0 }, fr: {}, title: '', skins: ['arcade'], skin: 'arcade', bgm: 1, shake: 1, pen: 1, seen: {} };
  const save = () => A.store.set('bishim', D), RANK = { S: 5, A: 4, B: 3, C: 2, D: 1 };

  // ---------- 미션 ----------
  const MISSIONS = [['press', 500, '버튼 500번 누르기'], ['games', 12, '짧은 게임 12개 하기'], ['s', 3, 'S 등급 3번 받기'], ['a', 6, 'A 등급 넘게 6번 받기'], ['floor', 2, '탑 2층 오르기'], ['daily', 1, '오늘의 도전 성공하기'], ['record', 4, '내 최고 기록 4번 깨기'], ['cup', 1, '대회를 끝까지 한 번 하기'], ['mash', 4, '마구 누르기 게임 4개 하기'], ['brain', 4, '머리 쓰기 게임 4개 하기'], ['time', 4, '딱 맞추기 게임 4개 하기'], ['fast', 4, '재빠르게 게임 4개 하기'], ['first', 4, '한 판에서 1등 4번 하기'], ['heart', 8, '하트 지키기에서 8판 버티기']];
  function missions() { const d = today(); if (D.mis.d !== d) { D.mis = { d, c: {}, got: [] }; save(); } return B.shuffle(MISSIONS, B.rng(d * 29 + 3)).slice(0, 3).map(([k, goal, text]) => ({ k, goal, text, now: Math.min(goal, int(D.mis.c[k])), got: D.mis.got.includes(k) })); }
  function count(k, by = 1, max) {
    if (!by) return; const full = () => missions().filter(x => x.now >= x.goal).length, before = full();
    [D.n, D.mis.c].forEach(o => { o[k] = max ? Math.max(int(o[k]), by) : int(o[k]) + by; }); if (full() > before) A.toast('🎯 미션을 해냈어요! 내 기록에서 상금을 받으세요', 'plus'); checkBadges(); save();
  }
  // ---------- 배지 ----------
  const grs = k => Object.values(D.gr).filter(g => RANK[g] >= RANK[k]).length, fl = () => Object.keys(D.tower).length, ALL = B.GAMES.length;
  const BADGES = [['🔴', '첫 버튼', '짧은 게임 1개', () => [D.n.games, 1]], ['👆', '바쁜 손가락', '버튼 2,000번', () => [D.n.press, 2000]], ['🖐️', '번개 손', '버튼 20,000번', () => [D.n.press, 20000]], ['🎮', '골고루 놀기', '모든 게임 해 보기', () => [Object.keys(D.gr).length, ALL]], ['🌟', '첫 S', 'S 등급 게임 1개', () => [grs('S'), 1]], ['💫', 'S 수집가', 'S 등급 게임 10개', () => [grs('S'), 10]],
    ['👑', '비시바시 왕', '모든 게임 S 등급', () => [grs('S'), ALL]], ['🅰️', '우등생', 'A 넘는 게임 20개', () => [grs('A'), 20]], ['🗼', '탑 나들이', '탑 5층', () => [fl(), 5]], ['🏙️', '높은 곳', '탑 20층', () => [fl(), 20]], ['☁️', '구름 위', '탑 50층', () => [fl(), 50]], ['⭐', '별 부자', '탑 별 60개', () => [sum(Object.values(D.tower)), 60]],
    ['❤️', '끈질긴 하트', '하트 지키기 15판', () => [D.best.heart, 15]], ['💖', '안 죽어요', '하트 지키기 30판', () => [D.best.heart, 30]], ['🥇', '대회 우승', '대회 1등 1번', () => [D.n.wins, 1]], ['🏆', '우승 단골', '대회 1등 15번', () => [D.n.wins, 15]], ['🎉', '다 이겼다', '대회 한 번에 판마다 1등', () => [D.n.sweep, 1]], ['😜', '벌칙 요정', '꼴찌 벌칙 5번', () => [D.n.pen, 5]], ['🤝', '짝꿍', '편먹기 5번 이기기', () => [D.n.team, 5]], ['📅', '개근상', '7일 이어서 도전', () => [D.n.runmax, 7]], ['🎨', '멋쟁이 버튼', '버튼 모양 4개', () => [D.skins.length, 4]]];
  let had = null;
  function checkBadges() {
    const now = BADGES.filter(b => { const [c, g] = b[3](); return int(c) >= g; }).map(b => b[1]);
    if (had) now.filter(n => !had.includes(n)).forEach(n => { A.toast(`🏅 새 배지 '${n}'!`, 'plus'); A.sfx()?.bingoPop(); }); if (!D.title && now.length) D.title = now[0]; had = now;
  }
  function score(n) { const w = thisWeek(); if (D.wk.w !== w) D.wk = { w, s: 0 }; D.wk.s += Math.round(n); save(); }
  const pay = n => { if (n && A.econ()) A.econ().applyDelta(A.econ().me(), n); }, money = () => A.econ() ? A.econ().me().money : 0;
  // 짧은 게임 하나를 끝냈을 때: 최고 기록은 단계마다 따로, 등급은 가장 좋은 것
  function played(id, lv, v, g) { const k = id + lv, old = D.best[k], rec = old != null && v > old; if (old == null || v > old) D.best[k] = v; if (!D.gr[id] || RANK[g] > RANK[D.gr[id]]) D.gr[id] = g; count('games'); count(B.BY[id].c); if (rec) count('record'); if (g === 'S') count('s'); if (RANK[g] > 3) count('a'); score(B.ratio(id, lv, v) * 100 * lv); return rec; }
  const top = (k, v) => { const old = D.best[k]; if (old == null || v > old) { D.best[k] = v; save(); return old != null; } return false; };
  function attend() {
    const d = today(); if (D.att.last === d) return 0; D.att.run = D.att.last === d - 1 ? D.att.run + 1 : 1; D.att.last = d; D.att.days = D.att.days.concat(d).slice(-62); count('runmax', D.att.run, true); save(); return A.econ() ? A.econ().dailyReward(D.att.run) : 0;
  }
  const nextFloor = () => { let n = 0; while (D.tower[n]) n++; return n; };
  const daily = () => ({ lv: [2, 1, 2, 2, 3, 2, 1][today() % 7], g: B.order(today() * 7331, 5), seed: today() * 7331 });

  // ---------- 소리 ----------
  let ac = null, bgmT = 0, bgmN = 0;
  const muted = () => document.hidden || A.sfx()?.isMuted();
  const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; } catch { return null; } };
  function note(f, len, vol, delay = 0, type = 'triangle', to = 0) {
    if (muted() || !ctx()) return; try { const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + .03); } catch {}
  }
  let nb = null;
  function hiss(len, vol, f, delay = 0, to = 0) { if (muted() || !ctx()) return; try { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const t = ac.currentTime + delay, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; q.type = 'bandpass'; q.Q.value = 1; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(q); q.connect(g); g.connect(ac.destination); s.start(t, Math.random() * .4); s.stop(t + len); } catch {} }
  const SC = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568];
  const SND = {
    blow: p => { hiss(.09, .16, 700 + p * 900); note(180 + p * 420, .07, .09, 0, 'sine', 240 + p * 480); }, pop: () => { hiss(.16, .5, 1500, 0, 300); note(420, .14, .3, 0, 'square', 70); }, shake: () => { hiss(.05, .2, 3200); note(240 + Math.random() * 60, .05, .1, 0, 'sine', 160); }, boom: () => { note(120, .6, .42, 0, 'sawtooth', 34); hiss(.55, .4, 500, 0, 90); }, step: n => { note(n ? 150 : 120, .07, .28, 0, 'triangle', 60); hiss(.03, .1, 900); },
    key: n => note(SC[Math.max(0, n | 0) % 12], .14, .17), brush: () => hiss(.08, .2, 2600 + Math.random() * 900), ok: n => { const i = Math.min(9, Math.max(0, Math.floor(n || 0) - 1)); note(SC[i], .09, .15); note(SC[i + 2], .16, .15, .06); }, no: () => { note(170, .24, .2, 0, 'sawtooth', 90); note(128, .26, .16, .05, 'square', 70); }, dud: () => note(140, .06, .12, 0, 'sine', 90), lift: () => note(420, .1, .13, 0, 'sine', 760), tick: () => note(990, .05, .13, 0, 'sine'),
    alarm: () => { note(1047, .1, .14, 0, 'square'); note(1319, .14, .12, .09, 'square'); }, growl: () => { note(95, .4, .34, 0, 'sawtooth', 60); hiss(.3, .15, 220); }, pull: () => { hiss(.07, .2, 420); note(210, .08, .16, 0, 'triangle', 280); }, water: p => { note(300 + p * 500, .09, .12, 0, 'sine', 420 + p * 600); hiss(.06, .07, 1700); }, drop: () => note(700, .12, .13, 0, 'sine', 260), jump: () => note(300, .16, .17, 0, 'square', 720), clap: () => { hiss(.09, .55, 1500); hiss(.05, .3, 2600, .015); }, splash: () => { hiss(.35, .32, 1500, 0, 500); note(500, .2, .14, .05, 'sine', 1200); },
    cheer: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, .2, .13, i * .06)); hiss(.5, .07, 2400, .1); }, thud: () => { note(90, .2, .4, 0, 'triangle', 40); hiss(.1, .16, 300); }, coin: () => { note(988, .07, .14, 0, 'square'); note(1319, .2, .12, .07, 'square'); }, splat: () => { hiss(.18, .42, 650, 0, 200); note(230, .14, .22, 0, 'sine', 70); }, throw: () => hiss(.15, .17, 600, 0, 1900), swish: () => hiss(.11, .15, 1100, 0, 2400), spin: () => { note(620, .16, .11, 0, 'sine', 1240); hiss(.12, .1, 2000); }, crash: () => { hiss(.35, .42, 4200); [2100, 2700, 3300].forEach((f, i) => note(f, .22, .07, i * .03)); },
    drum: b => { if (b === 2) { hiss(.1, .42, 1900); note(900, .05, .1, 0, 'square', 500); } else { note(b ? 230 : 120, .18, .48, 0, 'triangle', b ? 110 : 46); hiss(.04, .16, 900); } }
  };
  const snd = (k, a) => { if (SND[k]) SND[k](a); };
  const TAP = { jelly: () => note(260, .1, .14, 0, 'sine', 520), heart: () => note(880, .08, .08, 0, 'sine', 1100), fruit: () => note(520, .06, .1, 0, 'triangle', 340), paw: () => note(760, .1, .07, 0, 'triangle', 1180), donut: () => note(200, .09, .16, 0, 'sine', 120), flower: () => note(1175, .1, .06, 0, 'sine'), robot: () => note(330, .06, .08, 0, 'square', 660), gold: () => { note(1319, .15, .07); note(1976, .18, .05, .03); } };
  const tap = () => (TAP[D.skin] || (() => note(210, .05, .12, 0, 'triangle', 120)))();
  function bgm(on, sp = 1) {
    clearInterval(bgmT); if (!on || !D.bgm) return; const CH = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]], M = [0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 1, 0, 2, 1, 2, 0];
    bgmT = setInterval(() => { if (muted()) return; const n = bgmN++, c = CH[(n >> 4) % 4], s = n % 16; if (s % 4 === 0) note(c[0] / 2, .13, .085, 0, 'triangle'); if (s % 4 === 2) c.forEach(f => note(f, .06, .02, 0, 'square')); if ('1011011010110110'[s] === '1') note(c[M[(s + (n >> 5)) % 16]] * 2, .09, .026, 0, 'square'); if (s % 8 === 4) hiss(.05, .045, 2200); }, 128 / sp);
  }

  // ---------- 창 ----------
  const sheet = (title, body, cls = '') => `<div class="modal qz-modal" role="dialog" aria-label="${title}"><div class="res qz-sheet ${cls}"><header><h2>${title}</h2><button class="qz-x" data-bs="sheet:" aria-label="닫기">✕</button></header>${body}</div></div>`;
  const bar = (v, g) => `<i class="qz-bar"><u style="width:${Math.min(100, v / g * 100)}%"></u></i>`, V = { tab: 'mis', cat: 'mash', map: -1 };
  function towerSheet(host) {
    const cur = nextFloor(); if (V.map < 0) V.map = Math.floor(cur / 6); const lo = V.map * 6;
    const row = Array.from({ length: 6 }, (_, i) => lo + 5 - i).map(n => { const f = B.floor(n), s = D.tower[n] || 0; return `<button class="bs-fl${n === cur ? ' cur' : ''}" style="--h:${(n * 23) % 360}" data-bs="floor:${n}" ${n > cur || !host ? 'disabled' : ''}><b>${n + 1}층</b><span>${n > cur ? '🔒 🔒 🔒' : f.g.map(g => B.BY[g].i).join(' ')}</span><em>${s ? '★'.repeat(s) + '☆'.repeat(3 - s) : n === cur ? '도전!' : ''}</em></button>`; }).join('');
    return sheet('비시바시 탑', `<div class="bs-tower"><i>${lo > 40 ? '🌙' : lo > 17 ? '☁️' : '🚩'}</i>${row}</div><div class="qz-pager"><button data-bs="mappage:-1" ${V.map ? '' : 'disabled'} aria-label="아래층">▼</button><span>⭐ ${sum(Object.values(D.tower))}개 · ${cur}층까지 옴</span><button data-bs="mappage:1" ${V.map < Math.floor(cur / 6) + 1 ? '' : 'disabled'} aria-label="위층">▲</button></div><p class="sub">층마다 게임 세 개를 해요. 친구가 있으면 점수를 평균 내서 함께 올라가요.</p>${host ? `<button class="btn" data-bs="floor:${cur}">${cur + 1}층 도전하기</button>` : '<p class="sub">방장이 되면 탑에 오를 수 있어요.</p>'}`);
  }
  function dailySheet(host) {
    const d = today(), t = new Date(), y = t.getFullYear(), m = t.getMonth(), lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate(), num = t.getDate(), q = daily();
    const cells = '<i></i>'.repeat(lead) + Array.from({ length: len }, (_, i) => { const on = D.att.days.includes(d - num + i + 1); return `<i class="${on ? 'on' : ''}${i + 1 === num ? ' now' : ''}">${on ? '🏆' : i + 1}</i>`; }).join('');
    const done = D.att.last === d, run = D.att.last >= d - 1 ? D.att.run : 0, got = D.att.days.filter(x => x > d - num && x <= d).length;
    return sheet('오늘의 도전', `<div class="qz-cal"><b>${m + 1}월 트로피 ${got}개</b><div>${[...'일월화수목금토'].map(x => `<u>${x}</u>`).join('')}${cells}</div></div><p class="bs-today">${q.g.map(g => `<span><b>${B.BY[g].i}</b>${B.BY[g].n}</span>`).join('')}</p><p class="sub">${run ? `${run}일째 이어서 왔어요!` : '다섯 게임 평균이 B 등급이면 트로피를 드려요.'}</p>${host ? `<button class="btn" data-bs="daily">오늘의 도전 ${done ? '다시 하기' : `하기 <small>+${won(A.econ() ? A.econ().dailyReward(run + 1) : 0)}</small>`}</button>` : '<p class="sub">방장이 시작할 수 있어요.</p>'}`);
  }
  function dexSheet(host, lv) {
    const l = B.GAMES.filter(g => g.c === V.cat);
    return sheet('골라 하기', `<div class="qz-tabs bs-cats">${Object.keys(B.CATS).map(k => `<button class="${V.cat === k ? 'on' : ''}" data-bs="cat:${k}">${B.CATS[k][1]}<br>${B.CATS[k][0]}</button>`).join('')}</div><div class="qz-body"><div class="bs-dex">${l.map(g => { const v = D.best[g.id + lv]; return `<button data-bs="one:${g.id}" ${host ? '' : 'disabled'}><b>${g.i}</b><span>${g.n}</span><small>${g.d}</small><em>${v == null ? '기록 없음' : '최고 ' + B.text(g.id, v)}</em>${D.gr[g.id] ? `<i class="gr g${D.gr[g.id]}">${D.gr[g.id]}</i>` : ''}</button>`; }).join('')}</div></div><p class="sub">${host ? `누르면 바로 시작해요 · ${B.LEVELS[lv]} 단계 기록이에요` : '방장이 게임을 고를 수 있어요.'}</p>`, 'rec');
  }
  function recSheet() {
    const tabs = [['mis', '미션'], ['bdg', '배지'], ['best', '기록'], ['rank', '순위']]; let b = '';
    if (V.tab === 'mis') b = `<div class="qz-list">${missions().map(x => `<div class="qz-row"><span><b>${x.text}</b>${bar(x.now, x.goal)}<small>${x.now} / ${x.goal}</small></span>${x.got ? '<em>받음</em>' : `<button class="hint" data-bs="claim:${x.k}" ${x.now >= x.goal ? '' : 'disabled'}>+2만원</button>`}</div>`).join('')}</div><p class="sub">미션은 날마다 바뀌어요.</p>`;
    else if (V.tab === 'bdg') b = `<div class="qz-bdg">${BADGES.map(([i, n, d, f]) => { const [c, g] = f(), ok = int(c) >= g; return `<button class="${ok ? 'ok' : ''}${D.title === n ? ' on' : ''}" ${ok ? `data-bs="title:${n}"` : 'disabled'}><b>${i}</b><span>${n}</span><small>${ok ? d : `${d} (${int(c)}/${g})`}</small></button>`; }).join('')}</div><p class="sub">받은 배지를 누르면 순위표에 붙는 칭호가 돼요.</p>`;
    else if (V.tab === 'best') b = `<div class="qz-list">${[['버튼 누른 횟수', int(D.n.press).toLocaleString() + '번'], ['해 본 짧은 게임', int(D.n.games).toLocaleString() + '번'], ['S 등급 받은 게임', `${grs('S')} / ${ALL}`], ['탑', `${fl()}층 · 별 ${sum(Object.values(D.tower))}개`], ['하트 지키기', int(D.best.heart) + '판'], ['대회 우승', int(D.n.wins) + '번'], ['꼴찌 벌칙', int(D.n.pen) + '번']].map(([n, v]) => `<div class="qz-row"><span><b>${n}</b></span><strong>${v}</strong></div>`).join('')}</div><p class="sub">게임마다의 최고 기록은 '골라 하기'에서 볼 수 있어요.</p>`;
    else {
      const w = thisWeek(), me = { n: A.S().nick || '나', s: D.wk.w === w ? D.wk.s : 0, t: D.title, me: 1 }, l = Object.keys(D.fr).filter(n => D.fr[n].w === w && n !== me.n).map(n => ({ n, s: D.fr[n].s, t: D.fr[n].t })).concat(me).sort((x, y) => y.s - x.s).slice(0, 8);
      b = `<div class="qz-list">${l.map((r, i) => `<div class="qz-row${r.me ? ' me' : ''}"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i><span><b>${esc(r.n)}</b><small>${esc(r.t || '')}</small></span><strong>${r.s.toLocaleString()}점</strong></div>`).join('')}</div><p class="sub">이번 주에 같은 방에서 만난 친구들과의 순위예요. 월요일마다 새로 시작해요.</p>`;
    }
    return sheet('내 기록', `<div class="qz-tabs">${tabs.map(([k, n]) => `<button class="${V.tab === k ? 'on' : ''}" data-bs="tab:${k}">${n}</button>`).join('')}</div><div class="qz-body">${b}</div>`, 'rec');
  }
  const btns = (skin, label) => [0, 1, 2].map(b => `<i class="bs-dome s-${skin} c${b}"><u>${label ? label[b] : ART.SKINS[skin][2][b]}</u></i>`).join('');
  function decoSheet() {
    return sheet('버튼 꾸미기', `<p class="sub">가진 돈 <b>${won(money())}</b> · 버튼마다 소리도 달라요</p><div class="bs-skins">${Object.keys(ART.SKINS).map(k => { const [n, cost] = ART.SKINS[k], own = D.skins.includes(k), on = D.skin === k; return `<button class="${on ? 'on' : ''}" data-bs="buy:${k}" ${own || money() >= cost ? '' : 'disabled'}><span class="bs-mini">${btns(k)}</span><b>${n}</b><small>${on ? '쓰는 중' : own ? '가지고 있음' : won(cost)}</small></button>`; }).join('')}</div>`, 'deco');
  }
  function setSheet() {
    const pick = (k, l) => `<div class="qz-seg">${l.map((n, i) => `<button class="${D[k] === i ? 'on' : ''}" data-bs="set:${k}:${i}">${n}</button>`).join('')}</div>`;
    return sheet('비시바시게임 설정', `<div class="qz-set"><label>놀이 중 배경음악</label>${pick('bgm', ['끄기', '켜기'])}<label>화면 흔들림</label>${pick('shake', ['끄기', '켜기'])}<label>꼴찌 벌칙 <small>(내가 방장일 때, 사람이 둘 이상이면)</small></label>${pick('pen', ['없이', '있어요'])}</div><p class="sub">컴퓨터에서는 키보드 1, 2, 3 이나 ← ↓ → 로도 누를 수 있어요.</p>`);
  }
  function act(k, a, b) {
    if (k === 'tab') V.tab = a; else if (k === 'cat') { if (B.CATS[a]) V.cat = a; } else if (k === 'title') { D.title = a; A.pushPresence(); } else if (k === 'mappage') V.map = Math.max(0, V.map + +a);
    else if (k === 'claim') { const m = missions().find(x => x.k === a && x.now >= x.goal && !x.got); if (!m) return true; D.mis.got.push(a); pay(20000); A.sfx()?.chip(); A.toast('🎯 미션 상금 +20,000원', 'plus'); A.pushPresence(); }
    else if (k === 'set') { if (!['bgm', 'shake', 'pen'].includes(a)) return true; D[a] = +b; if (a === 'bgm') bgm(A.S().screen === 'bishi'); }
    else if (k === 'buy') { const it = ART.SKINS[a]; if (!it) return true; if (!D.skins.includes(a)) { if (money() < it[1]) return true; pay(-it[1]); D.skins.push(a); A.sfx()?.chip(); A.toast(`🛍️ ${it[0]} 샀어요 (-${won(it[1])})`, 'minus'); checkBadges(); } D.skin = a; tap(); A.pushPresence(); }
    else return false; save(); return true;
  }
  function learn(list) { // 방에 있는 친구의 이번 주 점수를 적어 둔다
    const w = thisWeek(); let ch = false;
    list.forEach(p => { const q = p.presence.bm; if (p.sameTab || !q || typeof q !== 'object' || int(q.w) !== w) return; const n = String(p.presence.n || '').slice(0, 8), s = Math.min(int(q.s), 9999999), t = BADGES.some(b => b[1] === q.t) ? q.t : ''; if (!n) return; if (!D.fr[n] || D.fr[n].w !== w || D.fr[n].s !== s || D.fr[n].t !== t) { D.fr[n] = { w, s, t }; ch = true; } });
    if (ch) { const ks = Object.keys(D.fr); if (ks.length > 40) ks.filter(k => D.fr[k].w !== w).forEach(k => delete D.fr[k]); save(); }
  }
  window.BishiMeta = {
    init(api) { A = api; const s = A.store.get('bishim', null) || {}; D = JSON.parse(JSON.stringify(BLANK)); Object.keys(s).forEach(k => { D[k] = D[k] && typeof D[k] === 'object' && !Array.isArray(D[k]) ? Object.assign(D[k], s[k]) : s[k]; }); if (!ART.SKINS[D.skin]) D.skin = 'arcade'; missions(); checkBadges(); },
    get d() { return D; }, today, won, money, save, count, score, pay, played, top, attend, act, learn, sheet, nextFloor, daily, bgm, snd, tap, btns,
    sheets: { tower: towerSheet, daily: dailySheet, dex: dexSheet, rec: recSheet, deco: decoSheet, set: setSheet }, open(k) { if (k === 'tower') V.map = -1; },
    presence: () => ({ w: D.wk.w, s: D.wk.s, t: D.title }), dots: () => ({ daily: D.att.last !== today(), rec: missions().some(m => m.now >= m.goal && !m.got) })
  };
})();
