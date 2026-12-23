{
const COLORS = ['var(--p0)', 'var(--p1)', 'var(--p2)', 'var(--p3)'];
const DEFAULT_NAMES = ['파랑', '주황', '보라', '분홍'];
const HINTS = 3;
const TURN_SEC = 30; // 턴 타이머 게이지 길이(초). 지금은 표시만 하고 자동으로 두지는 않는다
const HEARTS = 3; // 주제 라운드: 낱말을 틀릴 때마다 하트 1개 차감
const HINT_COST = { coop: 5000, race: 1000 }; // 주제 라운드: 힌트 1번 쓸 때 빠지는 돈
const STANDALONE = !!window.NP_STANDALONE; // 로그인 없이 쓰는 따로 올린 버전
const SHARE = STANDALONE ? '' : '<claude-share></claude-share>';
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fxms = b => (window.MG && window.MG.fx) ? window.MG.fx.ms(b) : b; // 연출 속도 설정(MG.fx)을 반영한 시간
const store = {
  get(k, d) { try { const v = localStorage.getItem('nmpz:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nmpz:' + k, JSON.stringify(v)); } catch {} }
};

let S; // 화면과 판 상태 (JSON으로 저장 가능)
let P = null; // 현재 퍼즐 (단계 번호로 다시 만든다)
let roomNS, roomState = 'wait'; // 온라인 기능: wait | ok | none
let O = null; // 온라인 방 상태 (저장하지 않음)
const key = (r, c) => r + ',' + c;

const econ = () => window.ECON;
const isCpu = s => econ() ? econ().isCpuSlot(s) : s === 9;
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstallPrompt = e; if (S && S.screen === 'home') render(); });
function stakeOf(kind) {
  const r = econ() ? econ().stakeRule(kind) : { def: 1000, min: 1000, max: 10000, step: 1000 };
  const cur = S.stakes && S.stakes[kind];
  if (Number.isFinite(cur)) return Math.max(r.min, Math.min(r.max, cur));
  return r.def;
}
function freshState() {
  return {
    screen: 'home', count: 2, mode: 'coop', level: 6, lines: 3, kind: 'word', rooms: null, roomsErr: '', joinCode: '', rname: '',
    names: store.get('names2', DEFAULT_NAMES.slice()), flip: false, auto: true, zoom: store.get('zoom2', 1),
    nick: store.get('nick', ''), char: (c => Number.isInteger(c) && c >= 0 && c < 4 ? c : null)(store.get('char', null)), needChar: false, code: '', err: '', game: null, clears: store.get('clears', {}),
    exitModal: false, resignModal: false, installModal: false, profModal: false, profTab: 'wallet', profMsg: '',
    cpuAdd: 0, stakes: store.get('stakes', {}),
    bankModal: false, bankPw: false, bankMsg: '', speedModal: false, recModal: false, recMode: 'coop', recLevel: 0,
    topic: store.get('topic', '랜덤')
  };
}

const sfx = () => window.SFX;
const voice = () => window.VOICE;
const sndBtn = () => `<button class="sndbtn" id="fsBtn" aria-label="전체화면">⛶</button><button class="endbtn" id="endGame" type="button">게임 끝내기</button><button class="sndbtn" id="speedBtn" aria-label="연출 속도">⏱</button><button class="sndbtn" id="sndToggle" aria-label="소리 켜기/끄기">${sfx() && sfx().isMuted() ? '🔇' : '🔊'}</button>`;
function charOfSlot(slot) {
  if (isCpu(slot) && econ()) return econ().getProfile(slot).char % 4;
  if (slot === 9) return 3;
  if (O && slot === O.slot) return myChar();
  if (O) {
    const p = players().find(x => x.presence.s === slot);
    if (p && Number.isInteger(p.presence.ci) && p.presence.ci >= 0 && p.presence.ci < 4) return p.presence.ci;
  }
  return slot >= 0 ? slot % 4 : myChar();
}
function lookOfSlot(slot) {
  if (!econ()) return { eq: {}, bankrupt: 0, money: 1000000, bankDebt: 0, peerDebt: 0 };
  if (isCpu(slot)) return econ().cpuLook(slot);
  if (O && slot === O.slot) return econ().myLook();
  if (O) {
    const p = players().find(x => x.presence.s === slot);
    if (p && p.presence.lk && typeof p.presence.lk === 'object') return p.presence.lk;
  }
  return econ().myLook();
}
function debtOfSlot(slot) {
  const lk = lookOfSlot(slot);
  return Math.round((lk.bankDebt || 0) + (lk.peerDebt || 0));
}
function brOfSlot(slot) {
  const lk = lookOfSlot(slot);
  return lk.bankrupt || 0;
}
function isGameActive() {
  if (S.screen === 'play' && S.game && !S.game.end) return true;
  if (S.screen === 'mg' && O && O.mg && !O.mg.st.over) return true;
  if (S.screen === 'mole' && O && O.mole && !O.mole.over) return true;
  if (S.screen === 'tile' && O && O.tile && !O.tile.over) return true;
  if (S.screen === 'quiz' && O && O.quiz && !O.quiz.over) return true;
  if (S.screen === 'trip' && O && O.trip && !O.trip.over) return true;
  if (S.screen === 'club' && O && O.club && !O.club.over) return true;
  return false;
}
// 뒤로가기 가드: 처음 한 번만 기록을 하나 더 쌓아 두고, 뒤로가기를 누르면 다시 쌓으면서 직전 화면으로 이동한다
let backGuard = false;
function syncBackGuard() {
  if (backGuard) return;
  backGuard = true;
  try { history.replaceState({ np: 0 }, ''); history.pushState({ np: 1 }, ''); } catch {}
}
function goBack() {
  if (!S.profModal && !S.exitModal && (window.QuizUI?.closeSheet() || window.TripUI?.closeSheet() || window.ClubUI?.closeSheet())) { render(); return; }
  if (S.profModal || S.installModal || S.resignModal || S.bankModal || S.speedModal || S.recModal) {
    S.profModal = S.installModal = S.resignModal = S.bankModal = S.speedModal = S.recModal = false; S.bankPw = false; render(); return;
  }
  if (S.exitModal) { S.exitModal = false; render(); return; }
  if (S.screen === 'play' || S.screen === 'mg' || S.screen === 'mole' || S.screen === 'tile' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club' || S.screen === 'result') {
    if (isGameActive()) { S.exitModal = 'end'; render(); return; }
    exitToLobby(); return;
  }
  if (S.screen === 'lobby') { leaveRoom(); return; }
  if (S.screen === 'create') { S.err = ''; S.screen = 'home'; render(); return; }
  // 첫 화면에서는 페이지를 벗어나지 않고 그대로 둔다
}
function exitToLobby() {
  S.exitModal = false;
  if (O && (S.game || O.mg || O.mole || O.tile || O.quiz || O.trip || O.club)) {
    O.skip = S.game ? S.game.gid : O.tile ? O.tile.spec.gid : O.quiz ? O.quiz.gid : O.trip ? O.trip.gid : O.club ? O.club.gid : O.mg.spec.gid;
    if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
    if (O.moleTimer) clearInterval(O.moleTimer);
    S.game = null; O.mg = null; O.mole = null; dropTile(); O.moleTimer = null; S.screen = 'lobby'; pushPresence(); render();
  } else if (O) { S.screen = 'lobby'; render(); }
  else { S.screen = 'menu'; S.game = null; render(); }
}
function exitToHome() {
  S.exitModal = false;
  if (O) {
    if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
    if (O.moleTimer) clearInterval(O.moleTimer);
    leaveRoom();
  } else {
    S.game = null; S.screen = 'home'; render();
  }
}
function renderExitModal() {
  if (!S.exitModal) return;
  const online = !!O, end = S.exitModal === 'end';
  app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="게임 나가기 확인"><div class="res">
    <h2>게임을 끝낼까요?</h2>
    <p class="sub">진행 중인 판이 있어요. ${end ? '끝내면 이전 화면으로 돌아가요.' : '어떻게 할까요?'}</p>
    <div class="exit-btns">
      <button class="btn" id="exitKeep">계속하기</button>
      ${!end && online ? '<button class="btn ghost" id="exitLobby">대기실로</button>' : ''}
      ${end ? '<button class="btn danger" id="exitLobby">게임 끝내기</button>' : '<button class="btn danger" id="exitEnd">게임 끝내기</button>'}
    </div>
  </div></div>`);
}

function newBoard(owner) {
  // cells: 칸 → { ti: 글자 블록 번호(-1은 비움), p: 넣은 사람(0~3, 'h'는 힌트), t: 시각 }
  // hold: 다 채워졌지만 아직 판정을 기다리는 낱말(교차 낱말) / paid: 적립이 끝난 낱말 / anchor: 낱말 입력을 시작한 칸
  return { owner, cells: {}, sel: null, dir: 'h', help: '', helpSub: '', helpAt: 0, mistakes: 0, hints: HINTS, doneAt: 0, right: [], hold: [], paid: [], anchor: null };
}

function startGame(spec) {
  dropTile();
  const online = !!spec;
  const level = online ? spec.level : S.level, mode = online ? spec.mode : S.mode;
  const num = online ? spec.num : (spec === undefined && S.nextNum) || newNum();
  const topic = online && spec.topic && TOPIC_WORDS[spec.topic] ? spec.topic : '';
  S.nextNum = 0;
  // 참가자는 방장이 보낸 퍼즐(spec.pz)을 그대로 쓴다. 없을 때(예전 버전 방장)만 직접 만든다.
  P = online && spec.pz ? spec.pz : makePuzzle(level, num, topic);
  const n = online ? 4 : S.count;
  S.game = {
    level, num, topic, mode, online, gid: online ? spec.gid : '', start: Date.now(), end: 0, turn: online ? Math.max(0, O.slot) : 0,
    boards: mode === 'coop' || online ? [newBoard(online ? O.slot : -1)] : Array.from({ length: n }, (_, i) => newBoard(i)),
    score: Array(n).fill(0), miss: Array(n).fill(0), finishOrder: [],
    stake: online ? Math.max(1000, Math.min(10000, Math.round(+spec.stake || 1000))) : 0, earned: 0, winner: -1, reveal: false, delta: 0, raceT: 0
  };
  const di = dailyInfo();
  S.game.daily = !topic && level === di.level && num === di.num ? di.key : ''; // 오늘의 퍼즐이면 그날 날짜
  S.game.boards.forEach(b => { b.sel = null; b.dir = 'h'; });
  S.screen = 'play';
  if (online) { mergePeers(); pushPresence(); }
  render();
}

// ---------- 퍼즐 도우미 ----------
const cellAt = k => P.cells.find(c => key(c.r, c.c) === k);
const entry = (b, k) => { const e = b.cells[k]; return e && e.ti >= 0 ? e : null; };
const isOpen = (b, c) => !c.given && !entry(b, key(c.r, c.c));
const letter = (b, c) => c.given ? c.ch : (entry(b, key(c.r, c.c)) ? P.tray[entry(b, key(c.r, c.c)).ti] : '');
const wordCells = wi => P.words[wi].cells.map(([r, c]) => cellAt(key(r, c)));
const wordFull = (b, wi) => wordCells(wi).every(c => !isOpen(b, c));
const wordRight = (b, wi) => wordCells(wi).every(c => letter(b, c) === c.ch);
// 교차 판정 보류: 입력 중인 낱말이 완성될 때까지, 먼저 채워진 교차 낱말은 판정하지 않고 기다린다
const holdOf = b => b.hold || (b.hold = []);
const holdWord = (b, wi) => { const h = holdOf(b); if (!h.includes(wi)) h.push(wi); };
const releaseHold = (b, wi) => { const h = holdOf(b), i = h.indexOf(wi); if (i >= 0) h.splice(i, 1); };
const isHeld = (b, wi) => { if (!holdOf(b).includes(wi)) return false; if (!wordFull(b, wi)) { releaseHold(b, wi); return false; } return true; };
const usedTiles = b => new Set(Object.values(b.cells).filter(e => e.ti >= 0).map(e => e.ti));
const isLocked = (b, c) => { if (c.given) return true; const e = entry(b, key(c.r, c.c)); return !!e && (e.p === 'h' || c.words.some(wi => wordRight(b, wi))); };
function nextEmpty(b, from) {
  const order = P.cells.slice().sort((a, z) => a.r - z.r || a.c - z.c);
  if (from) {
    const fc = cellAt(from);
    for (const wi of fc.words) {
      const cs = wordCells(wi);
      const i = cs.indexOf(fc);
      const next = cs.slice(i + 1).concat(cs.slice(0, i)).find(c => isOpen(b, c));
      if (next) return key(next.r, next.c);
    }
    const i = order.indexOf(fc);
    const n = order.slice(i + 1).concat(order.slice(0, i)).find(c => isOpen(b, c));
    return n ? key(n.r, n.c) : null;
  }
  const f = order.find(c => isOpen(b, c));
  return f ? key(f.r, f.c) : null;
}
// 선택한 칸이 속한 낱말 (가로 d=0, 세로 d=1). 가로·세로가 만나는 칸은 b.dir 로 고른다
const wordDir = (c, d) => c.words.find(wi => P.words[wi].d === d);
function selWord(b) {
  if (!b.sel) return null;
  const c = cellAt(b.sel); if (!c) return null;
  const hw = wordDir(c, 0), vw = wordDir(c, 1);
  if (hw != null && vw != null) return b.dir === 'v' ? vw : hw;
  return hw != null ? hw : vw != null ? vw : null;
}
// 낱말을 맞힌 사람: 마지막으로 글자를 넣은 사람 (힌트로만 채웠으면 'h')
function solverOf(b, wi) {
  let best = null;
  wordCells(wi).forEach(c => { const e = entry(b, key(c.r, c.c)); if (e && e.p !== 'h' && (!best || e.t >= best.t)) best = e; });
  return best ? best.p : 'h';
}
const pcolor = p => p === 'h' ? 'var(--hint)' : COLORS[p] || 'var(--ink)';
function showHelp(bi, text, sub) {
  const b = S.game.boards[bi];
  b.help = text; b.helpSub = sub || ''; const at = b.helpAt = Date.now();
  setTimeout(() => {
    if (b.helpAt !== at) return;
    b.help = ''; b.helpSub = '';
    document.querySelector(`[data-panel="${bi}"] .dirhelp`)?.remove();
  }, 1500);
}
function ensureVisible(bi, k) {
  const p = document.querySelector(`[data-panel="${bi}"]`), gw = p && p.querySelector('.gridwrap'), el = p && p.querySelector(`[data-k="${k}"]`);
  if (!gw || !el) return;
  const g = gw.getBoundingClientRect(), r = el.getBoundingClientRect(), m = r.width * 0.6;
  if (r.left < g.left + m) gw.scrollLeft -= g.left + m - r.left; else if (r.right > g.right - m) gw.scrollLeft += r.right - (g.right - m);
  if (r.top < g.top + m) gw.scrollTop -= g.top + m - r.top; else if (r.bottom > g.bottom - m) gw.scrollTop += r.bottom - (g.bottom - m);
}
const boardDone = b => P.words.every((_, wi) => wordRight(b, wi));
// 남은 하트 (주제 라운드만). 함께 풀기는 모두의 실수를 합쳐서 센다
function heartsLeft(b) {
  const g = S.game;
  if (!g || !g.topic) return Infinity;
  const peers = coopOnline() ? gamePeers().reduce((a, p) => a + (+p.presence.m || 0), 0) : 0;
  return Math.max(0, HEARTS - (b.mistakes || 0) - peers);
}
// 하트를 다 쓰면: 함께 풀기는 라운드 실패(정답 공개), 먼저 풀기는 나만 탈락
function heartsOut(bi) {
  const g = S.game, b = g.boards[bi];
  if (g.end || b.doneAt || heartsLeft(b) > 0) return;
  buzz([60, 40, 60]);
  if (g.mode === 'coop') {
    g.failed = true; g.reveal = true; g.end = Date.now();
    finishLevel();
    return;
  }
  if (b.out) return;
  b.out = Date.now(); b.sel = null;
  toast('💔 하트를 다 썼어요! 다른 사람을 기다려요', 'minus');
  if (g.online) raceCheck();
  else if (g.boards.every(x => x.doneAt || x.out)) { g.end = Date.now(); finishLevel(); }
}
const openCount = b => P.cells.filter(c => isOpen(b, c)).length;
const leftCount = b => P.cells.filter(c => !c.given && letter(b, c) !== c.ch).length;
const blankTotal = () => P.cells.filter(c => !c.given).length;
function coopOnline() { return S.game && S.game.online && S.game.mode === 'coop'; }
// 맞힌 낱말 안의 칸을 넣은 사람별로 센다
function scoreOf(b, who) {
  const ks = new Set();
  P.words.forEach((_, wi) => { if (wordRight(b, wi)) wordCells(wi).forEach(c => ks.add(key(c.r, c.c))); });
  return [...ks].filter(k => { const e = entry(b, k); return e && e.p === who; }).length;
}

// ---------- 행동 ----------
function actor(bi) { const g = S.game; return g.online ? O.slot : g.mode === 'coop' ? g.turn : g.boards[bi].owner; }

function forwardOpen(b, fc, wi) {
  if (wi == null) return null;
  const cs = wordCells(wi);
  const i = cs.indexOf(fc);
  if (i < 0) return null;
  // 우측(가로) 또는 아래(세로) 방향의 빈칸만 탐색 (위로 X, 좌로 X)
  const next = cs.slice(i + 1).find(c => isOpen(b, c));
  return next ? key(next.r, next.c) : null;
}

function nextInActiveWord(b, fromK) {
  const fc = cellAt(fromK);
  if (!fc) return null;
  const sw = selWord(b);
  // 1) 현재 방향에서 우측/아래로 이동 가능하면 바로 이동
  const curNext = forwardOpen(b, fc, sw);
  if (curNext) return { k: curNext, dir: P.words[sw].d === 1 ? 'v' : 'h', switched: false };
  // 2) 현재 방향에 우/아래 빈칸이 없으면, 교차 단어의 우측/아래 빈칸만 탐색 (가로 우선)
  const hw = wordDir(fc, 0), vw = wordDir(fc, 1);
  if (hw != null && hw !== sw) {
    const hk = forwardOpen(b, fc, hw);
    if (hk) return { k: hk, dir: 'h', switched: false };
  }
  if (vw != null && vw !== sw) {
    const vk = forwardOpen(b, fc, vw);
    if (vk) return { k: vk, dir: 'v', switched: false };
  }
  // 3) 우로/아래로 갈 수 없는 곳은 배제 (위로/좌로 억지 점프 금지)
  return null;
}

function flyTile(bi, ti, toK, ch) {
  const p = document.querySelector(`[data-panel="${bi}"]`);
  if (!p) return;
  const fromEl = p.querySelector(`[data-tile="${ti}"]`);
  const toEl = p.querySelector(`[data-k="${toK}"]`);
  if (!fromEl || !toEl) return;
  const fr = fromEl.getBoundingClientRect(), tr = toEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'fly-tile';
  el.textContent = ch;
  el.style.left = fr.left + 'px';
  el.style.top = fr.top + 'px';
  el.style.width = fr.width + 'px';
  el.style.height = fr.height + 'px';
  el.style.fontSize = Math.round(fr.width * 0.56) + 'px';
  document.body.appendChild(el);
  try {
    el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(tr.left - fr.left) * 0.5}px,${(tr.top - fr.top) * 0.5 - 24}px) scale(1.18)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${tr.left - fr.left}px,${tr.top - fr.top}px) scale(${(tr.width / Math.max(1, fr.width)).toFixed(2)})`, opacity: 0.95 }
    ], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => el.remove();
    setTimeout(() => el.remove(), 260);
  } catch { el.remove(); }
}

function flashPuzzleEmo(bi, kind) {
  const p = document.querySelector(`[data-panel="${bi}"]`);
  if (!p) return;
  p.querySelector('.pzemo')?.remove();
  const c = myChar();
  const isGood = kind === 'good';
  const el = document.createElement('div');
  el.className = 'pzemo' + (isGood ? '' : ' sad');
  el.innerHTML = `<img src="img/emo/${c}-${isGood ? 5 : 2}.webp" alt="" draggable="false"><span>${isGood ? '정답!' : '아쉽다!'}</span>`;
  p.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

function place(bi, ti) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || b.out || g.end || usedTiles(b).has(ti)) return;
  if (g.online && O.slot < 0) return;
  if (!b.sel || !isOpen(b, cellAt(b.sel))) {
    const nk = nextEmpty(b, null);
    if (nk) { b.sel = nk; const nc = cellAt(nk); b.dir = wordDir(nc, 0) != null ? 'h' : 'v'; }
    else { b.sel = null; showHelp(bi, '먼저 빈칸을 눌러요'); render(); return; }
  }
  const k = b.sel, cell = cellAt(k), who = actor(bi), fx = { bi, pop: [], bad: [] };
  const act = selWord(b) ?? cell.words[0]; // 지금 입력 중인 낱말
  if (!b.anchor || b.anchor.wi !== act) b.anchor = { k, wi: act }; // 이 낱말을 처음 입력한 칸 (오답 때 돌아올 자리)
  const ch = P.tray[ti];
  // 글자 타일이 칸으로 날아가 안착하는 애니메이션 (렌더 전 좌표 확보)
  flyTile(bi, ti, k, ch);
  sfx()?.clack();
  b.cells[k] = { ti, p: who, t: Date.now() };
  let gotGood = false, gotBad = false;
  // 입력 중인 낱말이 다 채워졌을 때만 판정한다. 그때 먼저 채워져 기다리던 교차 낱말도 함께 판정한다.
  const judge = wi => {
    if (!wordFull(b, wi)) return;
    releaseHold(b, wi);
    const ks = wordCells(wi).map(c => key(c.r, c.c));
    if (wordRight(b, wi)) { fx.pop.push(...ks); gotGood = true; creditWord(b, wi, who); }
    else {
      // 틀린 글자가 들어간 칸만 흔든다
      fx.bad.push(...wordCells(wi).filter(c => letter(b, c) !== c.ch).map(c => key(c.r, c.c))); gotBad = true; b.mistakes++; b.streak = 0; if (who >= 0) g.miss[who]++;
      returnLater(bi, wi, b.anchor && b.anchor.wi === wi ? b.anchor.k : k);
    }
    if (b.anchor && b.anchor.wi === wi) b.anchor = null;
  };
  cell.words.forEach(wi => { if (wi !== act && wordFull(b, wi)) holdWord(b, wi); });
  if (wordFull(b, act)) {
    judge(act);
    wordCells(act).forEach(c => c.words.forEach(wj => { if (wj !== act && isHeld(b, wj)) judge(wj); }));
  }
  // 다음 빈칸으로 스마트 자동 이동 (가로: 우측→순환, 세로: 아래→순환)
  const nxt = nextInActiveWord(b, k);
  if (nxt) {
    b.sel = nxt.k;
    b.dir = nxt.dir;
    if (nxt.switched) showHelp(bi, b.dir === 'h' ? '가로 →' : '세로 ↓', '다음 낱말로 이동');
    else { b.help = ''; b.helpAt = 0; }
  } else {
    b.sel = null; b.help = ''; b.helpAt = 0;
  }
  if (!g.online && g.mode === 'coop' && S.auto) g.turn = (g.turn + 1) % S.count;
  checkFinish(bi);
  if (gotBad) heartsOut(bi);
  if (g.online) pushPresence();
  render(fx);
  if (b.sel) ensureVisible(bi, b.sel);
  if (gotGood) buzz(30); else if (gotBad) buzz([40, 30, 40]);
  if (gotGood) {
    setTimeout(() => { sfx()?.correct(); flashPuzzleEmo(bi, 'good'); if (!g.end) voice()?.say('correct', charOfSlot(who >= 0 ? who : myChar())); }, 160);
  } else if (gotBad) {
    setTimeout(() => { sfx()?.wrong(); flashPuzzleEmo(bi, 'bad'); if (!g.end) voice()?.say('wrong', charOfSlot(who >= 0 ? who : myChar())); }, 160);
  }
}

// 틀린 낱말은 빨갛게 잠깐 보여 준 뒤 넣은 글자를 블록 자리로 돌려 보내고, 처음 입력하던 칸으로 커서를 되돌린다
function returnLater(bi, wi, anchorK) {
  const g0 = S.game;
  setTimeout(() => {
    const g = S.game;
    if (g !== g0 || g.end) return;
    const b = g.boards[bi];
    if (!wordFull(b, wi) || wordRight(b, wi)) return;
    // 틀린 글자만 블록으로 돌려보낸다 (맞은 글자는 그대로 두어 바로 고칠 수 있게)
    wordCells(wi).forEach(c => {
      const k = key(c.r, c.c), e = entry(b, k);
      if (e && !isLocked(b, c) && letter(b, c) !== c.ch) b.cells[k] = { ti: -1, p: e.p, t: Date.now() };
    });
    // 커서: 이 낱말의 첫 빈칸(= 처음 틀린 칸). 없으면 처음 입력하던 칸
    const first = wordCells(wi).find(c => isOpen(b, c));
    const ac = anchorK ? cellAt(anchorK) : null;
    const target = first ? key(first.r, first.c) : ac && isOpen(b, ac) ? anchorK : null;
    if (target && (!b.sel || wordCells(wi).some(c => key(c.r, c.c) === b.sel))) { b.sel = target; b.dir = P.words[wi].d === 1 ? 'v' : 'h'; }
    if (g.online) pushPresence();
    render();
    if (b.sel) ensureVisible(bi, b.sel);
  }, fxms(900));
}

// 칸 선택 규칙:
// - 교차 칸이라도 마지막 칸(우/아래 빈칸 없음)이면 가로/세로 글자 배제
// - 위에서 내려온 세로줄과 교차하면 가로줄 우선 (가로/세로 안내 배제)
// - 우측과 아래쪽 모두 갈 수 있을 때만 방향 전환 안내 표시
function tapCell(bi, k) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || b.out || g.end) return;
  const c = cellAt(k);
  if (!c || c.given) return;
  if (entry(b, k)) {
    if (isLocked(b, c) || (g.online && O.slot < 0)) return;
    b.cells[k] = { ti: -1, p: actor(bi), t: Date.now() };
    sfx()?.unplace();
    if (g.online) pushPresence();
  } else {
    sfx()?.tick();
  }
  const hw = wordDir(c, 0), vw = wordDir(c, 1), cross = hw != null && vw != null;
  const canRight = !!forwardOpen(b, c, hw);
  const canDown = !!forwardOpen(b, c, vw);
  const fromAbove = vw != null && wordCells(vw).indexOf(c) > 0;
  const bothWay = cross && canRight && canDown;
  const retap = b.sel === k && cross; // 교차 칸을 한 번 더 누르면 가로 ↔ 세로 전환
  if (retap) {
    b.dir = b.dir === 'v' ? 'h' : 'v';
  } else if (cross) {
    // 위에서 연결된 교차 칸이거나 우측 진행 가능하면 가로 우선
    if (fromAbove && (canRight || !canDown)) b.dir = 'h';
    else if (canRight) b.dir = 'h';
    else if (canDown) b.dir = 'v';
    else b.dir = 'h';
  } else {
    b.dir = hw != null ? 'h' : 'v';
  }
  b.sel = k;
  if (retap || (bothWay && !fromAbove)) {
    showHelp(bi, b.dir === 'h' ? '가로 →' : '세로 ↓', b.dir === 'h' ? '한 번 더 누르면 세로' : '한 번 더 누르면 가로');
  } else {
    b.help = ''; b.helpAt = 0;
  }
  render();
  ensureVisible(bi, k);
}

function hintsLeft(b) {
  if (!coopOnline()) return b.hints;
  return Math.max(0, HINTS - gamePeers().reduce((a, p) => a + (+p.presence.u || 0), 0) - (HINTS - b.hints));
}

function hint(bi) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || b.out || hintsLeft(b) <= 0 || g.end) return;
  if (g.online && O.slot < 0) return;
  // 빈칸이 없으면 틀린 글자 칸을 고친다
  let k = b.sel && isOpen(b, cellAt(b.sel)) ? b.sel : nextEmpty(b, null);
  if (!k) { const w = P.cells.find(c => !c.given && letter(b, c) !== c.ch); if (!w) return; k = key(w.r, w.c); }
  const cell = cellAt(k);
  if (entry(b, k)) b.cells[k] = { ti: -1, p: 'h', t: Date.now() };
  const used = usedTiles(b);
  let ti = P.tray.findIndex((ch, i) => ch === cell.ch && !used.has(i));
  if (ti < 0) { // 그 글자 블록이 엉뚱한 칸에 들어가 있으면 빼 온다
    const wrongK = Object.keys(b.cells).find(x => { const e = entry(b, x); return e && P.tray[e.ti] === cell.ch && !isLocked(b, cellAt(x)); });
    if (!wrongK) return;
    ti = b.cells[wrongK].ti; b.cells[wrongK] = { ti: -1, p: 'h', t: Date.now() };
  }
  b.hints--; b.cells[k] = { ti, p: 'h', t: Date.now() + 1 };
  // 주제 라운드: 힌트를 쓰면 돈이 빠진다 (함께 풀기는 적립금에서)
  const cost = g.topic && g.online && O.slot >= 0 ? HINT_COST[g.mode] || 0 : 0;
  if (cost && econ()) {
    econ().applyDelta(econ().me(), -cost);
    if (g.mode === 'coop') g.earned -= cost;
    g.hintCost = (g.hintCost || 0) + cost;
    toast(`💡 힌트 사용 ${wonStr(-cost)}`, 'minus');
  }
  sfx()?.correct();
  voice()?.say('hint', myChar());
  const fx = { bi, pop: [] };
  cell.words.forEach(wi => { if (wordFull(b, wi)) releaseHold(b, wi); if (wordFull(b, wi) && wordRight(b, wi)) fx.pop.push(...wordCells(wi).map(c => key(c.r, c.c))); });
  b.sel = null;
  checkFinish(bi);
  if (g.online) pushPresence();
  render(fx);
}

function checkFinish(bi) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || !boardDone(b)) return;
  b.doneAt = Date.now();
  if (g.mode === 'coop') { g.end = b.doneAt; finishLevel(); return; }
  if (g.online) { raceCheck(); return; }
  g.finishOrder.push(bi);
  if (g.boards.every(x => x.doneAt || x.out)) { g.end = b.doneAt; finishLevel(); }
}

// 함께 풀기 / 혼자 풀기: 낱말을 맞히면 그 글자수 × 10,000원을 바로 적립한다 (힌트로 완성한 낱말은 제외)
const PER_LETTER = 10000;
// ---------- 토스트 · 진동 ----------
// 화면 위쪽에 짧게 한 개씩 차례로 보여 준다 (겹치지 않게 대기열, 최대 4개)
const toastBox = document.createElement('div');
toastBox.id = 'toastbox';
document.body.appendChild(toastBox);
const toastQ = [];
let toastOn = false;
function toast(text, kind = 'info') {
  if (toastQ.length >= 4) toastQ.shift();
  toastQ.push([String(text), kind]);
  if (!toastOn) nextToast();
}
function nextToast() {
  const it = toastQ.shift();
  if (!it) { toastOn = false; return; }
  toastOn = true;
  const el = document.createElement('div');
  el.className = 'toast t-' + it[1];
  el.textContent = it[0];
  toastBox.appendChild(el);
  setTimeout(() => { el.remove(); nextToast(); }, 1700);
}
const wonStr = n => (n >= 0 ? '+' : '-') + Math.abs(Math.round(n)).toLocaleString('ko-KR') + '원';
// 짧은 진동. 소리를 끄면 진동도 끈다. 지원하지 않는 기기는 조용히 넘어간다
function buzz(ms) {
  try { if (sfx() && sfx().isMuted()) return; if (navigator.vibrate) navigator.vibrate(ms); } catch {}
}
function toastWon(text) { toast(text, 'plus'); }
function creditWord(b, wi, who) {
  const g = S.game;
  if (!g || g.mode !== 'coop' || who === 'h' || !(who >= 0)) return;
  if (!b.paid) b.paid = [];
  if (b.paid.includes(wi)) return;
  b.paid.push(wi);
  const n = P.words[wi].word.length, amt = n * PER_LETTER;
  // 연속 정답 보너스: 틀리지 않고 낱말을 연속으로 맞히면 보너스가 붙고, 틀리면 처음부터 다시 센다
  b.streak = (b.streak || 0) + 1;
  g.maxStreak = Math.max(g.maxStreak || 0, b.streak);
  const bonus = econ() ? econ().streakBonus(b.streak) : 0;
  g.earned += amt + bonus;
  g.bonus = (g.bonus || 0) + bonus;
  if (econ()) econ().applyDelta(econ().me(), amt + bonus);
  toastWon(`+${(amt + bonus).toLocaleString('ko-KR')}원 (${n}글자${bonus ? ` · 🔥${b.streak}연속 보너스 +${bonus.toLocaleString('ko-KR')}` : ''})`);
}

// ---------- 기록 · 오늘의 퍼즐 (이 기기에 저장) ----------
// rec3: { 'coop3': [{ms, miss, hints, d}], 'race6': [...] } 모드+단계별 빠른 순 5개
// daily: { done: { 'YYYY-MM-DD': {ms, miss, hints, level, mode} }, best: 최고 연속일 }
const dailyData = () => { const d = store.get('daily', null); return d && d.done ? d : { done: {}, best: 0 }; };
function dailyStreak(done, fromKey) { let n = 0, k = fromKey; while (done[k] && n < 400) { n++; k = dayShift(k, -1); } return n; }
// 지금 이어지고 있는 연속 출석일 (오늘 아직 안 풀었어도 어제까지 이어졌으면 유지)
function dailyNow(dd, key) { return dailyStreak(dd.done, dd.done[key] ? key : dayShift(key, -1)); }
function recordFinish(g) {
  if (!g || (g.online && O && O.slot < 0)) return;
  const b = g.boards[0];
  const fin = g.mode === 'coop' ? g.end : b.doneAt; // 내 판을 끝내지 못했으면(먼저 풀기에서 졌을 때 등) 기록하지 않는다
  if (!fin || !b.doneAt) return;
  const ms = Math.max(1000, fin - g.start), miss = b.mistakes || 0, hints = HINTS - hintsLeft(b);
  const di = dailyInfo(), md = di.key.slice(5).replace('-', '/');
  // 같은 문제를 다시 푼 것은 기록에 올리지 않는다 ('다시 하기'로 외운 문제 방지)
  const seen = store.get('recseen', []), pk = (g.topic || g.level) + ':' + g.num;
  if (!seen.includes(pk)) {
    // 주제 라운드 기록은 'coopT'/'raceT' 에 모은다
    const rec = store.get('rec3', {}), k = g.mode + (g.topic ? 'T' : g.level), e = { ms, miss, hints, d: md };
    const list = (rec[k] || []).concat(e).sort((x, y) => x.ms - y.ms || x.miss - y.miss);
    const idx = list.indexOf(e);
    rec[k] = list.slice(0, 5);
    g.recRank = idx < 5 ? idx + 1 : 0;
    store.set('rec3', rec);
    seen.push(pk); store.set('recseen', seen.slice(-100));
  }
  if (g.daily) {
    const dd = dailyData();
    if (!dd.done[g.daily]) {
      dd.done[g.daily] = { ms, miss, hints, level: g.level, mode: g.mode };
      const keys = Object.keys(dd.done).sort();
      while (keys.length > 120) delete dd.done[keys.shift()];
      const days = dailyStreak(dd.done, g.daily);
      dd.best = Math.max(dd.best || 0, days);
      g.dailyDays = days;
      g.dailyReward = econ() ? econ().dailyReward(days) : 0;
      if (g.dailyReward) { econ().applyDelta(econ().me(), g.dailyReward); toast(`📅 오늘의 퍼즐 보상 ${wonStr(g.dailyReward)}`, 'plus'); }
      store.set('daily', dd);
    } else g.dailyAgain = true;
  }
}
// 결과 창에 덧붙이는 줄: 연속 정답, 오늘의 퍼즐, 기록 순위
function resultExtras(g) {
  const w = n => n.toLocaleString('ko-KR') + '원';
  let h = '';
  if (g.mode === 'coop' && g.maxStreak >= 3) h += `<p class="sub">🔥 최고 ${g.maxStreak}연속${g.bonus ? ' · 연속 보너스 +' + w(g.bonus) : ''}</p>`;
  if (g.dailyDays) h += `<p class="sub">📅 오늘의 퍼즐 완료! ${g.dailyDays}일 연속${g.dailyReward ? ' · 보상 +' + w(g.dailyReward) : ''}</p>`;
  else if (g.dailyAgain) h += '<p class="sub">📅 오늘의 퍼즐은 이미 완료한 날이에요.</p>';
  if (g.recRank === 1) h += '<p class="sub">🏆 새 최고 기록이에요!</p>';
  else if (g.recRank) h += `<p class="sub">🏅 내 기록 ${g.recRank}위에 올랐어요.</p>`;
  return h;
}

const clearKey = g => g.topic ? 'T:' + g.topic : g.level;
function finishLevel() {
  const lv = clearKey(S.game);
  S.clears = S.clears || {};
  if (!S.game.failed) S.clears[lv] = (S.clears[lv] || 0) + 1;
  S.game.clearNo = S.clears[lv] || 0;
  store.set('clears', S.clears);
  try { recordFinish(S.game); } catch {}
  const g = S.game, revealing = g.mode === 'race' && g.reveal && !g.boards[0].doneAt; // 정답을 보여 주는 동안은 조금 더 기다린다
  setTimeout(() => { if (S.game && S.game.end) { S.screen = 'result'; render(); } }, fxms(revealing ? 2800 : 1500));
}

// ---------- 온라인 ----------
function gamePeers() { // 같은 판을 하는 다른 사람들
  if (!O || !S.game) return [];
  return O.peers.filter(p => !p.sameTab && p.presence.gid === S.game.gid);
}
function players() { // 자리(색)가 있는 사람 모두, 나 포함
  if (!O) return [];
  return O.peers.filter(p => p.presence.s >= 0 && p.presence.s < 4).sort((a, z) => a.presence.s - z.presence.s);
}
const colorOf = s => isCpu(s) ? ['#37b24d', '#f76707', '#ae3ec9', '#1098ad', '#e64980'][(econ() ? econ().cpuIdx(s) : 0) % 5] : COLORS[s] || 'var(--muted)';
const nameOf = slot => { if (isCpu(slot)) return econ() ? econ().cpuName(slot) : '컴퓨터'; const p = players().find(p => p.presence.s === slot); return p ? String(p.presence.n || DEFAULT_NAMES[slot]).slice(0, 8) : DEFAULT_NAMES[slot]; };

// 칸마다 "블록번호.사람.시각" 을 | 로 이어 보낸다. 빈칸은 비워 둔다.
function boardString(b) {
  return P.cells.map(c => { const e = b.cells[key(c.r, c.c)]; return e ? e.ti + '.' + e.p + '.' + e.t.toString(36) : ''; }).join('|');
}

function mergePeers() {
  const g = S.game;
  if (!g || !g.online) return;
  const b = g.boards[0];
  if (g.mode !== 'coop') { raceCheck(); return; }
  if (g.topic && !g.end && heartsLeft(b) <= 0) { heartsOut(0); return; }
  let changed = false;
  for (const p of gamePeers()) {
    const parts = typeof p.presence.b === 'string' ? p.presence.b.split('|') : [];
    if (parts.length !== P.cells.length) continue;
    P.cells.forEach((c, i) => {
      const m = /^(-1|\d{1,2})\.([0-3h])\.([0-9a-z]{1,10})$/.exec(parts[i]);
      if (c.given || !m) return;
      const e = { ti: +m[1], p: m[2] === 'h' ? 'h' : +m[2], t: parseInt(m[3], 36) };
      if (e.ti >= P.tray.length) return;
      const k = key(c.r, c.c), cur = b.cells[k];
      // 나중에 한 것이 이긴다. 같은 시각이면 비우기가 이긴다.
      if (!cur || e.t > cur.t || (e.t === cur.t && e.ti < cur.ti)) { b.cells[k] = e; changed = true; }
    });
  }
  if (!changed) return;
  // 같은 글자 블록이 두 칸에 들어갔으면 먼저 넣은 칸만 남긴다
  const seen = {};
  Object.keys(b.cells).sort((x, y) => b.cells[x].t - b.cells[y].t || (x < y ? -1 : 1)).forEach(k => {
    const e = b.cells[k]; if (e.ti < 0) return;
    if (seen[e.ti]) b.cells[k] = { ti: -1, p: e.p, t: e.t }; else seen[e.ti] = 1;
  });
  if (b.sel && !isOpen(b, cellAt(b.sel))) b.sel = null;
  checkFinish(0);
}

// 먼저 풀기: 누군가 다 풀면 잠깐(동시에 끝낸 사람을 모으는 시간) 기다렸다가 1등을 정하고 바로 끝낸다
function raceCheck() {
  const g = S.game;
  if (!g || !g.online || g.mode !== 'race' || g.end || g.raceT) return;
  const anyDone = g.boards[0].doneAt || gamePeers().some(p => +p.presence.d > 0);
  const allOut = raceRows().every(r => r.out);
  if (!anyDone && !allOut) return;
  g.raceT = setTimeout(() => decideRace(g), 800);
}
function decideRace(g) {
  if (S.game !== g || g.end) return;
  const w = raceRows().find(r => r.ms > 0);
  if (!w) {
    // 모두 하트를 다 썼으면 승자 없이 끝낸다 (판돈 정산 없음)
    if (raceRows().every(r => r.out)) { g.winner = -1; g.allOut = true; g.reveal = true; g.end = Date.now(); finishLevel(); render(); return; }
    g.raceT = 0; return;
  }
  g.winner = w.slot; g.reveal = true; g.end = Date.now();
  settleRace(g);
  finishLevel();
  render();
}
// 정산: 1등이 (참가자 수 - 1) × 판돈을 독식, 나머지는 각자 판돈만큼 잃는다
function settleRace(g) {
  const n = raceRows().length, stake = g.stake || 0;
  if (O.slot < 0 || !stake) return;
  g.delta = g.winner === O.slot ? stake * (n - 1) : -stake;
  if (g.delta && econ()) { econ().applyDelta(econ().me(), g.delta); pushPresence(); toast(`${g.delta > 0 ? '🏆 승리 정산' : '판돈 정산'} ${wonStr(g.delta)}`, g.delta > 0 ? 'plus' : 'minus'); }
}

function raceRows() { // 순위표: [{slot, name, ms, left, miss, me}]
  const g = S.game, me = g.boards[0];
  return players().filter(p => p.presence.gid === g.gid || p.sameTab).map(p => p.sameTab
    ? { slot: O.slot, name: nameOf(O.slot), ms: me.doneAt ? me.doneAt - g.start : 0, left: leftCount(me), miss: me.mistakes, hints: HINTS - me.hints, out: !!me.out, me: true }
    : { slot: p.presence.s, name: nameOf(p.presence.s), ms: +p.presence.d || 0, left: +p.presence.l || 0, miss: +p.presence.m || 0, hints: +p.presence.u || 0, out: !!p.presence.o })
    .sort((a, z) => (a.ms ? a.ms : 1e12 + a.left) - (z.ms ? z.ms : 1e12 + z.left));
}

function pushPresence() {
  if (!O || !O.room) return;
  const g = S.game, pres = { n: O.name, s: O.slot, st: O.st, h: O.host, ch: O.mine, ci: myChar(), lk: econ() ? econ().myLook() : null, k: O.kind, rn: O.rname, c: O.host ? { mode: S.mode, lines: S.lines, tlv: tileLv(), stake: stakeOf(O.kind), cpuAdd: S.cpuAdd, q: O.kind === 'quiz' ? QuizUI.hostOpt() : O.kind === 'trip' ? TripUI.hostOpt() : ClubUI.isClub(O.kind) ? ClubUI.hostOpt() : null } : null, mv: null };
  pres.tl = null; pres.qz = null; pres.qm = O.kind === 'quiz' ? QuizUI.meta() : null;
  pres.tq = null; pres.tm = O.kind === 'trip' ? TripUI.meta() : null;
  pres.cq = null; pres.cm = ClubUI.isClub(O.kind) ? ClubUI.meta() : null;
  if (O.club) {
    Object.assign(pres, { gid: O.club.gid, g: O.host ? O.club.spec : null, cq: ClubUI.presence(), b: null, m: 0, u: 0, l: 0, d: 0 });
  } else if (O.quiz) {
    Object.assign(pres, { gid: O.quiz.gid, g: O.host ? O.quiz.spec : null, qz: QuizUI.presence(), b: null, m: 0, u: 0, l: 0, d: 0 });
  } else if (O.trip) {
    Object.assign(pres, { gid: O.trip.gid, g: O.host ? O.trip.spec : null, tq: TripUI.presence(), b: null, m: 0, u: 0, l: 0, d: 0 });
  } else if (O.tile) {
    Object.assign(pres, { gid: O.tile.spec.gid, g: O.host ? O.tile.spec : null, tl: tilePresence(), b: null, m: 0, u: 0, l: 0, d: 0 });
  } else if (O.mg) {
    Object.assign(pres, { gid: O.mg.spec.gid, g: O.host ? O.mg.spec : null, mv: O.mg.mine, b: null, m: 0, u: 0, l: 0, d: 0 });
  } else if (g && g.online) {
    const b = g.boards[0];
    // 방장은 자기가 만든 퍼즐 전체(pz, 300자 안팎)와 퍼즐 버전(pv)을 함께 보낸다 → 모두가 똑같은 문제를 푼다
    Object.assign(pres, { gid: g.gid, g: O.host ? { gid: g.gid, level: g.level, num: g.num, topic: g.topic || '', mode: g.mode, stake: g.stake, pz: packPuzzle(P), pv: PUZZLE_VER } : null, b: boardString(b), m: b.mistakes, u: HINTS - b.hints, l: leftCount(b), d: b.doneAt ? b.doneAt - g.start : 0, o: b.out ? 1 : 0 });
  } else Object.assign(pres, { gid: null, g: null, b: null, m: 0, u: 0, l: 0, d: 0 });
  pres.ms = O.host && O.mole ? O.mole : null;
  pres.mh = O.moleHit || null;
  O.room.presence(pres).catch(() => {});
  // 방 목록에 보일 정보 (바뀌었을 때만 보낸다)
  if (O.room.meta) {
    const meta = { k: O.kind, nm: O.rname || '', h: O.host ? 1 : 0, p: (O.mg && !O.mg.st.over) || (O.tile && !O.tile.over) || (O.quiz && !O.quiz.over) || (O.trip && !O.trip.over) || (O.club && !O.club.over) || (g && g.online && !g.end) ? 1 : 0, s: O.slot >= 0 ? 1 : 0 };
    const ms = JSON.stringify(meta);
    if (ms !== O.metaStr) { O.metaStr = ms; O.room.meta(meta); }
  }
}

function needChar() { // 캐릭터를 아직 안 골랐으면 안내하고 true
  if (S.char != null) return false;
  S.needChar = true; render();
  return true;
}
const CODE_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
async function enterRoom(code, create, kind, rname) {
  const nick = (document.getElementById('nick')?.value || S.nick || '').trim().slice(0, 8);
  S.nick = nick; store.set('nick', nick);
  if (!roomNS) return;
  if (S.char == null) { S.err = '캐릭터를 먼저 골라 주세요.'; S.needChar = true; render(); return; }
  code = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (code.length < 4) { S.err = '방 코드 4자리를 넣어 주세요.'; render(); return; }
  if (!create && S.joinCode && S.joinCode !== '*' && code !== S.joinCode) { S.err = '방 코드가 맞지 않아요.'; render(); return; }
  if (!create && !kind && S.rooms) { const r = S.rooms.find(r => r.code === code); if (r) { kind = r.k; rname = r.nm; } }
  S.err = '방에 들어가는 중…'; render();
  let room;
  try { room = await roomNS.join('np-' + code); } catch (e) { S.err = '방에 들어가지 못했어요. 잠시 뒤 다시 해 주세요.'; render(); return; }
  if (STANDALONE) try { history.replaceState(null, '', '#' + code); } catch {}
  O = { room, code, st: 0, slot: -1, host: create, name: nick || '플레이어', peers: [], ready: false, chat: [], mine: [], seen: {}, open: false, unread: 0,
    kind: MG.games[kind] ? kind : 'word', joinAt: Date.now(), typing: false, rname: String(rname || '').slice(0, 20), mg: null, tile: null, quiz: null, trip: null, club: null, mole: null, moleHit: null, moleSeen: {}, moleAnimSeen: {}, moleTimer: null, moleUnsub: null, moleEventMode: typeof room.emit === 'function' && typeof room.on === 'function', round: 0, skip: '', metaStr: '' };
  if (O.moleEventMode) O.moleUnsub = room.on('mole.hit', event => {
    if (!O || O.room !== room || !O.host || !O.mole || O.mole.over || !event || !event.data) return;
    const sender = O.peers.find(p => !p.sameTab && p.peer === event.from);
    if (!sender) return;
    const slot = Number(sender.presence.s), data = event.data;
    if (!Number.isInteger(slot) || !O.mole.roster.some(x => x.slot === slot)) return;
    if (data.gid !== O.mole.gid || typeof data.spawnId !== 'string') return;
    acceptMoleHit(slot, data.spawnId);
  });
  EMO.forEach((e, i) => { if (e.c === myChar()) new Image().src = `img/emo/${e.c}-${e.k}.webp`; }); // 내 이모티콘 미리 받아 두기
  S.err = ''; S.code = code; S.screen = 'lobby'; S.game = null; S.joinCode = '';
  room.onPeers(ch => { if (O && O.room === room) { O.peers = ch.peers.filter(p => p.kind === 'viewer'); onPeersUpdate(); } }, () => { if (O && O.room === room) { S.err = '연결이 끊겼어요.'; leaveRoom(); } });
  pushPresence();
  render(); renderChat();
  setTimeout(() => { if (!O || O.room !== room) return; pickSlot(); O.ready = true; pushPresence(); onPeersUpdate(); }, 1500);
}

function pickSlot() {
  learnKind();
  const taken = O.peers.filter(p => !p.sameTab).map(p => p.presence.s);
  const availableSlots = O.kind === 'mole' ? [0, 1] : [0, 1, 2, 3];
  O.slot = availableSlots.find(s => !taken.includes(s)) ?? -1; // 두더지 잡기는 2자리, 나머지 게임은 4자리
  O.st = Date.now();
}

function leaveRoom() {
  if (econ()) {
    const settled = econ().settlePeerDebtsToBank();
    if (settled > 0) S.err = `유저에게 빌린 ${econ().fmtWon(settled)}을 은행에서 자동 대출해 상환했어요.`;
  }
  if (O && O.moleUnsub) { try { O.moleUnsub(); } catch (e) {} }
  if (O && O.moleTimer) clearInterval(O.moleTimer);
  dropTile();
  if (O && O.room) O.room.leave().catch(() => {});
  if (STANDALONE) try { history.replaceState(null, '', location.pathname); } catch {}
  O = null; S.game = null; S.screen = 'home'; render(); renderChat();
}
// 방장(또는 먼저 온 사람)의 상태에서 방의 게임 종류와 이름을 배운다
function learnKind() {
  if (O.host) return;
  const src = O.peers.filter(p => !p.sameTab && MG.games[p.presence.k]).sort((a, z) => (z.presence.h ? 1 : 0) - (a.presence.h ? 1 : 0))[0];
  if (src) { O.kind = src.presence.k; if (src.presence.rn) O.rname = String(src.presence.rn).slice(0, 20); }
}

function onPeersUpdate() {
  if (!O) return;
  const wasHost = O.host;
  readChat();
  learnKind();
  let dirty = false;
  const others = O.peers.filter(p => !p.sameTab);
  if (!O.host) syncMoleFromPeers(others);
  else if (O.mole && !O.moleEventMode) processMoleHits(others);
  if (O.ready) {
    // 같은 색을 고른 사람이 있으면 다시 고르기
    if (O.slot >= 0 && others.some(p => p.presence.s === O.slot && (+p.presence.st < O.st || (+p.presence.st === O.st && p.peer < myPeer())))) { pickSlot(); dirty = true; }
    // 방장 정하기
    const hosts = others.filter(p => p.presence.h && p.presence.s >= 0);
    const lowest = Math.min(...others.filter(p => p.presence.s >= 0).map(p => p.presence.s), 9);
    if (!O.host && !hosts.length && O.slot >= 0 && O.slot < lowest) { O.host = true; dirty = true; }
    if (O.host && hosts.some(p => p.presence.s < O.slot)) { O.host = false; dirty = true; }
    if (O.host && O.slot < 0) { O.host = false; dirty = true; }
  }
  // 진행 중 방장이 이탈해 새 방장이 선출되면 오래된 판을 이어받지 않고 안전하게 중단한다.
  // 새 방장이 ms:null 상태를 게시하면 나머지 참가자도 대기실로 돌아간다.
  if (!wasHost && O.host && O.kind === 'mole' && O.mole && !O.mole.over) {
    if (O.moleTimer) clearInterval(O.moleTimer);
    O.moleTimer = null; O.mole = null; O.moleHit = null; O.moleSeen = {};
    S.screen = 'lobby'; dirty = true;
  }
  // 두더지 잡기는 턴제 MG 엔진과 분리한 실시간 모드로 동기화
  if (!O.host) {
    const h = others.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
    if (h && h.presence.ms && h.presence.ms.gid && h.presence.ms.gid !== O.skip && O.kind === 'mole') syncMoleFromPeers(others);
    if (h && !h.presence.ms && O.mole) { if (O.moleTimer) clearInterval(O.moleTimer); O.mole = null; S.screen = 'lobby'; pushPresence(); render(); return; }
  }
  // 방장이 시작한 판 따라가기
  if (!O.host) {
    const h = others.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
    const spec = h && h.presence.g;
    // 판이 끝난 뒤 방장이 대기실로 가면 같이 대기실로
    if (h && !spec && ((O.mg && O.mg.st.over) || (O.tile && O.tile.over) || (O.quiz && O.quiz.over) || (O.trip && O.trip.over) || (O.club && O.club.over && !O.club.alone) || (S.game && S.game.end))) {
      if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
      O.mg = null; dropTile(); S.game = null; S.screen = 'lobby'; pushPresence(); render(); return;
    }
    if (spec && spec.kind === 'quiz') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && QuizUI.follow(spec)) return;
    } else if (spec && spec.kind === 'trip') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && TripUI.follow(spec)) return;
    } else if (spec && ClubUI.isClub(spec.kind)) {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && ClubUI.follow(spec)) return;
    } else if (spec && spec.kind === 'tile') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && Array.isArray(spec.pl) && (!O.tile || O.tile.spec.gid !== spec.gid) && O.ready) {
        // 같이하기는 중간에 들어와도 끼어들 수 있고, 겨루기는 처음부터 있던 사람만 한다
        if (!spec.opt || spec.opt.mode !== 'race' || spec.pl.includes(O.slot)) { startTile(spec); return; }
      }
    } else
    if (spec && typeof spec.gid === 'string' && spec.gid !== O.skip && spec.kind && spec.kind !== 'word' && MG.games[spec.kind] && Array.isArray(spec.pl) && (!O.mg || O.mg.spec.gid !== spec.gid)) {
      const bank = {};
      if (spec.opt && spec.opt.bank && typeof spec.opt.bank === 'object') for (const k in spec.opt.bank) if (/^\d{1,2}$/.test(k) && isFinite(+spec.opt.bank[k])) bank[k] = Math.round(+spec.opt.bank[k]);
      const stake = spec.opt && isFinite(+spec.opt.stake) ? Math.round(+spec.opt.stake) : stakeOf(spec.kind);
      startMini({ gid: spec.gid, kind: spec.kind, pl: spec.pl.slice(0, 6).map(x => +x), opt: { lines: spec.opt && +spec.opt.lines === 5 ? 5 : 3, stake, bank }, seed: +spec.seed | 0 });
      return;
    }
    if (spec && typeof spec.gid === 'string' && spec.gid !== O.skip && !spec.kind && (!S.game || S.game.gid !== spec.gid) && (spec.mode === 'coop' || spec.mode === 'race')) {
      const level = Math.max(1, Math.min(6, +spec.level || 1)), num = Math.max(1, Math.floor(+spec.num || 1));
      const topic = typeof spec.topic === 'string' && TOPIC_WORDS[spec.topic] ? spec.topic : '';
      const pz = spec.pz ? unpackPuzzle(spec.pz, level, num, topic) : null;
      if (+spec.pv !== PUZZLE_VER) toast(pz ? '방장과 앱 버전이 달라요. 새로고침을 권해요' : '방장과 퍼즐 버전이 달라요. 새로고침해 주세요', 'warn');
      startGame({ gid: spec.gid, level, num, topic, pz, mode: spec.mode, stake: +spec.stake || 1000 });
      return;
    }
  }
  mergePeers();
  if (O.mg) mergeMoves();
  if (O.tile) mergeTile();
  if (O.quiz) QuizUI.merge();
  if (O.kind === 'quiz') QuizUI.learn();
  if (O.trip) TripUI.merge();
  if (O.kind === 'trip') TripUI.learn();
  if (O.club) ClubUI.merge();
  ClubUI.learn();
  if (dirty) pushPresence();
  if (S.screen === 'lobby' || S.screen === 'play' || S.screen === 'result' || S.screen === 'mg' || S.screen === 'mole' || S.screen === 'tile' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') render();
}
function myPeer() { const me = O.peers.find(p => p.sameTab); return me ? me.peer : ''; }

// topic: 주제 이름 ('' 이면 예전 단계 판 — 오늘의 퍼즐)
function hostStart(level, num, topic = '') {
  if (O && O.kind === 'mole') return; // 두더지는 업데이트 준비 중 (잠금)
  S.level = level;
  if (O && O.kind !== 'word') { hostStartMini(); return; }
  if (O) { O.mg = null; dropTile(); }
  startGame({ gid: Math.random().toString(36).slice(2, 10), level, num: num || newNum(), topic: TOPIC_WORDS[topic] ? topic : '', mode: S.mode, stake: stakeOf('word') });
}
// 대기실에서 고른 주제 ('랜덤'이면 매 판 새로 뽑는다)
const pickTopic = () => TOPIC_WORDS[S.topic] ? S.topic : TOPICS[Math.floor(Math.random() * TOPICS.length)];

// ---------- 오목 · 오셀로 · 빙고 (온라인 방) ----------
// 각자 자기가 둔 수를 [순번, 수] 로 상태에 싣고, 모두의 수를 순번대로 모아 판을 다시 만든다.

// ---------- 실시간 캐릭터 두더지 잡기 ----------
function hostStartMole() {
  if (!O || !O.host) return;
  if (O.moleTimer) clearInterval(O.moleTimer);
  const roster = players().filter(p => p.presence.s >= 0 && p.presence.s < 2).slice(0, 2)
    .map(p => ({ slot: p.presence.s, name: String(p.presence.n || nameOf(p.presence.s)).slice(0, 8), char: Number.isInteger(p.presence.ci) ? p.presence.ci : p.presence.s % 4 }));
  if (!roster.some(p => p.slot === O.slot)) roster.push({ slot: O.slot, name: O.name, char: myChar() });
  roster.sort((a, b) => a.slot - b.slot);
  if (!roster.length) { S.err = '참가자 정보를 확인한 뒤 다시 시작해 주세요.'; render(); return; }
  const mode = roster.length === 1 ? 'solo' : 'duo';
  const now = Date.now();
  O.mole = { mode, gid: Math.random().toString(36).slice(2, 10), startedAt: now, endsAt: now + 60000,
    roster, scores: roster.map(p => ({ slot: p.slot, score: 0, hits: 0 })), spawns: [], respawns: [], catchEffects: [], seq: 0, over: false, lastHit: null, nextSpawnAt: now + 350 };
  O.moleSeen = {}; O.moleAnimSeen = {}; O.moleHit = null; S.game = null; S.screen = 'mole';
  pushPresence(); render();
  O.moleTimer = setInterval(moleHostTick, 160);
}
function moleReward(score) {
  return Math.max(0, Number(score) || 0) * 5000;
}
function moleWon(value) {
  const n = Math.max(0, Number(value) || 0);
  return n.toLocaleString('ko-KR') + '원';
}
function finalizeMoleRewards(m) {
  if (!m || !m.rewardSettled) {
    if (!m) return;
    // 실제 현금 지급이 아닌 게임 결과 금액의 1회 확정/표시 단계
    m.rewardSettled = true;
    m.rewardResults = (m.scores || []).map(row => ({
      slot: row.slot,
      score: Math.max(0, Number(row.score) || 0),
      amount: moleReward(row.score)
    }));
    m.rewardSettledAt = Date.now();
  }
}
// 캐릭터 노출 시간: 개체마다 1.5~2.5초 사이 무작위 (구멍에 들어가기 전에 잡아야 점수가 들어간다)
const MOLE_MIN_LIFE = 1500, MOLE_MAX_LIFE = 2500, MOLE_HIT_GRACE = 250;
function moleLife(now) {
  const dur = Math.round(MOLE_MIN_LIFE + Math.random() * (MOLE_MAX_LIFE - MOLE_MIN_LIFE));
  return { dur, expiresAt: now + dur };
}
// 방장은 자기 시계(expiresAt), 참가자는 처음 받은 시각 + dur(기기 간 시계 차이 영향 제거)로 판단
function moleSpawnAlive(spawn, now) {
  if (O && O.host) return now < spawn.expiresAt;
  if (!O) return false;
  if (!O.moleLocalExp) O.moleLocalExp = {};
  if (O.moleLocalExp[spawn.id] == null) O.moleLocalExp[spawn.id] = Date.now() + (Number(spawn.dur) || MOLE_MAX_LIFE);
  return now < O.moleLocalExp[spawn.id];
}
function moleHostTick() {
  if (!O || !O.host || !O.mole) return;
  const m = O.mole, now = Date.now(); let changed = false;
  if (!Array.isArray(m.spawns)) m.spawns = m.spawn ? [{ ...m.spawn, hole: (m.seq || 0) % 9 }] : [];
  if (Array.isArray(m.catchEffects)) { const effects = m.catchEffects.filter(effect => now - effect.at < 2200); if (effects.length !== m.catchEffects.length) { m.catchEffects = effects; changed = true; } }
  if (!m.over && now >= m.endsAt) { m.over = true; m.spawns = []; finalizeMoleRewards(m); changed = true; }
  if (!m.over) {
    const alive = m.spawns.filter(spawn => now < spawn.expiresAt + MOLE_HIT_GRACE);
    if (alive.length !== m.spawns.length) { m.spawns = alive; changed = true; }
    // 잡힌 캐릭터는 약 1.1초 뒤 다시 구멍에서 등장한다.
    if (m.spawns.length < 9 && Array.isArray(m.respawns) && m.respawns.length) {
      const occupied = new Set(m.spawns.map(spawn => spawn.hole));
      const free = Array.from({ length: 9 }, (_, i) => i).filter(i => !occupied.has(i));
      const dueIndex = m.respawns.findIndex(item => item.dueAt <= now);
      if (dueIndex >= 0 && free.length) {
        const item = m.respawns.splice(dueIndex, 1)[0];
        const r = Math.random(), kind = r < .14 ? 'bonus' : r < .30 ? 'bad' : 'normal';
        m.spawns.push({ id: m.gid + '-' + (++m.seq), hole: free[Math.floor(Math.random() * free.length)], targetSlot: item.targetSlot, kind, ...moleLife(now) });
        changed = true;
      }
    }
    // 9개 구멍에 최대 9개까지 동시 등장. 같은 캐릭터도 여러 구멍에 중복 등장할 수 있다.
    if (m.spawns.length < 9 && now >= m.nextSpawnAt) {
      const occupied = new Set(m.spawns.map(spawn => spawn.hole));
      const free = Array.from({ length: 9 }, (_, i) => i).filter(i => !occupied.has(i));
      if (free.length) {
        const target = m.mode === 'solo' ? null : m.roster[Math.floor(Math.random() * m.roster.length)];
        const r = Math.random(), kind = m.mode === 'solo' ? 'mole' : (r < .14 ? 'bonus' : r < .30 ? 'bad' : 'normal');
        m.spawns.push({ id: m.gid + '-' + (++m.seq), hole: free[Math.floor(Math.random() * free.length)], targetSlot: target ? target.slot : null, kind, ...moleLife(now) });
        m.nextSpawnAt = now + 220 + Math.random() * 330;
        changed = true;
      }
    }
  }
  if (changed) { pushPresence(); render(); }
  if (m.over && O.moleTimer) { clearInterval(O.moleTimer); O.moleTimer = null; pushPresence(); render(); }
}
function syncMoleFromPeers(others) {
  if (!O || O.host) return;
  const h = others.filter(p => p.presence.h).sort((a, b) => a.presence.s - b.presence.s)[0];
  const state = h && h.presence.ms;
  if (!state || typeof state.gid !== 'string' || !Array.isArray(state.roster)) return;
  O.mole = state; S.game = null; S.screen = 'mole';
}
function processMoleHits(others) {
  if (!O || !O.host || !O.mole || O.mole.over) return;
  for (const p of others) {
    const hit = p.presence.mh;
    if (!hit || typeof hit.id !== 'string' || O.moleSeen[p.peer + ':' + hit.id]) continue;
    O.moleSeen[p.peer + ':' + hit.id] = 1;
    if (hit.gid !== O.mole.gid || !(O.mole.spawns || []).some(spawn => hit.spawnId === spawn.id)) continue;
    const slot = +p.presence.s;
    if (!O.mole.roster.some(x => x.slot === slot) || +hit.slot !== slot) continue;
    acceptMoleHit(slot, hit.spawnId); break;
  }
}
function acceptMoleHit(slot, spawnId) {
  const m = O && O.mole;
  if (!O || !O.host || !m || m.over || !Array.isArray(m.spawns)) return;
  const index = m.spawns.findIndex(spawn => spawn.id === spawnId && Date.now() <= spawn.expiresAt + MOLE_HIT_GRACE);
  if (index < 0) return;
  const spawn = m.spawns[index], kind = spawn.kind, delta = kind === 'bonus' ? 3 : kind === 'bad' ? -2 : 1;
  const row = m.scores.find(x => x.slot === slot); if (!row) return;
  row.score = Math.max(0, row.score + delta); if (delta > 0) row.hits++;
  const at = Date.now(), target = m.roster.find(player => player.slot === spawn.targetSlot);
  m.lastHit = { slot, kind, delta, at };
  if (!Array.isArray(m.catchEffects)) m.catchEffects = [];
  m.catchEffects.push({ id: m.gid + '-catch-' + spawn.id, slot, targetSlot: spawn.targetSlot, char: target ? target.char : 0, hole: spawn.hole, kind, delta, at });
  if (m.mode === 'duo' && spawn.targetSlot != null) {
    if (!Array.isArray(m.respawns)) m.respawns = [];
    m.respawns.push({ targetSlot: spawn.targetSlot, dueAt: at + 1100 });
  }
  m.catchEffects = m.catchEffects.slice(-12);
  m.spawns.splice(index, 1);
  m.nextSpawnAt = Math.min(m.nextSpawnAt || Date.now(), Date.now() + 120);
  pushPresence(); render();
}
function moleHit(spawnId) {
  if (!O || !O.mole || O.mole.over || !(O.mole.spawns || []).some(spawn => spawn.id === spawnId)) return;
  if (!O.moleSent) O.moleSent = {};
  if (O.moleSent[spawnId]) return; // 같은 개체 중복 전송 방지
  O.moleSent[spawnId] = Date.now();
  if (!O.host) render(); // 누른 즉시 내 화면에서 숨김(방장 판정 전 반응)
  if (O.host) acceptMoleHit(O.slot, spawnId);
  else if (O.moleEventMode) {
    O.room.emit({ type: 'mole.hit', data: { gid: O.mole.gid, spawnId } }).catch(() => {});
  } else {
    O.moleHit = { id: Math.random().toString(36).slice(2) + Date.now().toString(36), gid: O.mole.gid, spawnId, slot: O.slot };
    pushPresence();
  }
}
function renderMole() {
  const m = O.mole, now = Date.now(), remain = Math.max(0, Math.ceil((m.endsAt - now) / 1000));
  const rows = m.roster.map(p => ({ ...p, ...(m.scores.find(x => x.slot === p.slot) || { score: 0, hits: 0 }) }))
    .map(row => ({ ...row, reward: moleReward(row.score) }))
    .sort((a, b) => b.score - a.score || b.hits - a.hits);
  const spawns = (m.spawns || (m.spawn ? [m.spawn] : [])).filter(spawn => moleSpawnAlive(spawn, now) && !(O.moleSent && O.moleSent[spawn.id]));
  const byHole = new Map(spawns.map(spawn => [spawn.hole ?? ((m.seq || 1) - 1) % 9, spawn]));
  const last = m.lastHit && now - m.lastHit.at < 1300 ? m.lastHit : null;
  // 망태기 UI는 플레이어별 성공적으로 잡은 횟수(hits)를 담긴 수량으로 표시한다.
  const baskets = rows.map(row => `<div class="mole-basket ${row.slot === O.slot ? 'mine' : ''}" data-basket-slot="${row.slot}"><div class="mole-basket-art" aria-hidden="true">🧺<span>${row.hits}</span></div><div class="mole-basket-info"><b><i class="mole-dot" style="background:${MoleSVG.userColor(row.slot)}"></i>${esc(row.name)}${row.slot === O.slot ? ' (나)' : ''}</b><small>${row.hits}개 수집 · ${row.score}점</small></div></div>`).join('');
  const cells = Array.from({ length: 9 }, (_, i) => {
    const spawn = byHole.get(i);
    if (!spawn) return `<div class="mole-cell" data-hole="${i}"><div class="mole-empty"><span>🕳️</span></div></div>`;
    const target = spawn.targetSlot == null ? null : m.roster.find(p => p.slot === spawn.targetSlot);
    const label = m.mode === 'solo' ? '두더지 잡기' : '캐릭터 잡기';
    const caption = m.mode === 'solo' ? '두더지 +1' : spawn.kind === 'bonus' ? '+3 보너스!' : spawn.kind === 'bad' ? '방해 캐릭터 -2' : '+1 잡기!';
    const alt = m.mode === 'solo' ? '두더지' : (target ? esc(target.name) : '캐릭터');
    const owner = target || m.roster[0] || { slot: 0, char: 0, name: '두더지' };
    const art = Number.isInteger(owner.char) ? owner.char : 0, uc = MoleSVG.userColor(owner.slot), mine = !!target && target.slot === O.slot;
    const tagName = m.mode === 'solo' ? '두더지' : owner.name;
    return `<div class="mole-cell" data-hole="${i}"><button class="mole-hole ${spawn.kind}${mine ? ' mine' : ''}" style="--uc:${uc}" data-mole-hit="${esc(spawn.id)}" aria-label="${label} - ${alt}"><span class="mole-art">${MoleSVG.char(art, 'pop', uc)}</span><b>${caption}</b><i class="mole-tag">${esc(tagName)}${mine ? ' (나)' : ''}</i></button></div>`;
  }).join('');
  app.innerHTML = `<div class="top slim"><button class="home" id="home" aria-label="대기실로">⌂</button><h1>🎯 캐릭터 두더지 잡기</h1><span class="time" id="moleTime">${remain}초</span>${sndBtn()}</div>
    <main class="mole-screen"><div class="mole-status"><b>${m.over ? '게임 종료!' : m.mode === 'solo' ? '튀어나오는 두더지를 잡아라!' : '상대 캐릭터를 잡아라!'}</b><span>${m.over ? '최종 순위' : m.mode === 'solo' ? '두더지 +1점' : '일반 +1 · 보너스 +3 · 방해 -2'}</span></div>
    <section class="mole-baskets" aria-label="플레이어별 망태기"><div class="mole-baskets-title">🧺 잡은 대상 보관 망태기</div><div class="mole-baskets-list">${baskets}</div></section>
    <div class="mole-board">${cells}</div>
    <p class="mole-feedback">${last ? `${esc(nameOf(last.slot))} ${last.delta > 0 ? '+' : ''}${last.delta}점!` : (m.over ? '수고했어요!' : '여러 구멍에서 동시에 등장합니다. 빠르게 눌러 주세요.')}</p>
    <section class="mole-scores"><h2>${m.over ? '최종 결과 및 보상' : '실시간 점수'}</h2>${rows.map((r,i) => `<div class="mole-score ${r.slot === O.slot ? 'mine' : ''}"><b>${i+1}위</b><span><img src="img/emo/${r.char}-0.webp" alt=""><strong><i class="mole-dot" style="background:${MoleSVG.userColor(r.slot)}"></i>${esc(r.name)}${r.slot === O.slot ? ' (나)' : ''}</strong></span><b>${r.score}점</b><small>${m.over ? '보상 ' + moleWon(r.reward) : r.hits + '회'}</small></div>`).join('')}</section>
    ${m.over ? `<p class="mole-final">${rows[0] ? esc(rows[0].name) + '님 우승!' : '게임 종료'}</p><p class="mole-reward-note">보상 계산: 최종 점수 × 5,000원 · 실제 현금 지급은 포함되지 않습니다.</p><button class="btn" id="home">대기실로</button>` : ''}</main>`;
  animateMoleCatchEffects(m);
}
let moleSfxContext = null;
function playMoleCatchSound(kind) {
  try {
    if (sfx() && sfx().isMuted && sfx().isMuted()) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    moleSfxContext = moleSfxContext || new AC();
    const ac = moleSfxContext;
    if (ac.state === 'suspended') ac.resume();
    const start = ac.currentTime + 0.015;
    const tone = (offset, duration, frequency, endFrequency, wave, volume) => {
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(frequency, start + offset);
      if (endFrequency) osc.frequency.exponentialRampToValueAtTime(endFrequency, start + offset + duration);
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(volume, start + offset + Math.min(0.025, duration / 3));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + duration);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(start + offset); osc.stop(start + offset + duration + 0.03);
    };
    if (kind === 'bonus') {
      tone(0, .16, 660, 880, 'sine', .16);
      tone(.09, .2, 880, 1320, 'sine', .14);
      tone(.19, .25, 1320, 1760, 'triangle', .12);
    } else if (kind === 'bad') {
      tone(0, .22, 240, 145, 'sawtooth', .11);
      tone(.16, .28, 175, 90, 'triangle', .1);
    } else {
      tone(0, .09, 520, 760, 'triangle', .13);
      tone(.07, .12, 760, 980, 'sine', .1);
    }
  } catch {}
}
function animateMoleCatchEffects(m) {
  if (!O || !m || !Array.isArray(m.catchEffects)) return;
  if (!O.moleAnimSeen) O.moleAnimSeen = {};
  if (!O.moleSoundSeen) O.moleSoundSeen = {};
  for (const effect of m.catchEffects) {
    if (!effect || !effect.id) continue;
    if (!O.moleSoundSeen[effect.id] && Date.now() - effect.at <= 1900) {
      O.moleSoundSeen[effect.id] = true;
      playMoleCatchSound(effect.kind || (effect.delta === -2 ? 'bad' : effect.delta === 3 ? 'bonus' : 'normal'));
    }
    if (O.moleAnimSeen[effect.id] || Date.now() - effect.at > 1900) continue;
    const source = app.querySelector(`.mole-cell[data-hole="${Number(effect.hole)}"]`);
    const target = app.querySelector(`.mole-basket[data-basket-slot="${Number(effect.slot)}"] .mole-basket-art`);
    if (!source || !target) continue;
    O.moleAnimSeen[effect.id] = true;
    const from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
    const ch = Number.isInteger(effect.char) ? effect.char : 0, uc = MoleSVG.userColor(effect.targetSlot != null ? effect.targetSlot : (m.roster[0] ? m.roster[0].slot : 0));
    const flyer = document.createElement('div');
    flyer.setAttribute('aria-hidden', 'true');
    flyer.className = 'mole-flyer';
    flyer.innerHTML = MoleSVG.char(ch, 'cheer', uc);
    const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
    flyer.style.cssText = `left:${cx}px;top:${cy}px;`;
    document.body.appendChild(flyer);
    const dx = to.left + to.width / 2 - cx, dy = to.top + to.height / 2 - cy;
    // 1) 잡히면 만세! (제자리에서 폴짝)
    const cheer = flyer.animate([
      { transform: 'translate(-50%,-50%) scale(1)' },
      { transform: 'translate(-50%,-68%) scale(1.12)', offset: .45 },
      { transform: 'translate(-50%,-50%) scale(1)' }
    ], { duration: 520, easing: 'ease-out', fill: 'forwards' });
    cheer.onfinish = () => {
      // 2) 뒤돌아 망태기로 달려간다 (손 없이 소매만, 다리가 번갈아 움직임)
      flyer.innerHTML = MoleSVG.char(ch, 'run', uc);
      flyer.classList.add('running');
      const run = flyer.animate([
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * .6}px),calc(-50% + ${dy * .6}px)) scale(.8)`, opacity: 1, offset: .7 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.22)`, opacity: .2 }
      ], { duration: 680, easing: 'cubic-bezier(.35,.1,.5,1)', fill: 'forwards' });
      run.onfinish = () => flyer.remove();
    };
    setTimeout(() => flyer.remove(), 1700);
  }
}
function hostStartMini() {
  if (O.kind === 'mole') { hostStartMole(); return; }
  if (O.kind === 'tile') { hostStartTile(); return; }
  if (O.kind === 'quiz') { QuizUI.hostStart(); return; }
  if (O.kind === 'trip') { TripUI.hostStart(); return; }
  if (ClubUI.isClub(O.kind)) { ClubUI.hostStart(); return; }
  const G = MG.games[O.kind];
  const humans = players().map(p => p.presence.s).filter(s => s >= 0 && s < 4).slice(0, G.max);
  let pl = humans.slice();
  const maxCpu = Math.max(0, G.max - pl.length);
  const wantCpu = Math.max(humans.length < 2 ? 1 : 0, Math.min(maxCpu, S.cpuAdd || 0));
  for (let i = 0; i < wantCpu; i++) pl.push(90 + i);
  if (pl.length < 2) pl.push(90);
  const stake = stakeOf(O.kind);
  // 지속 자금(경제 시스템)에서 각 플레이어 현재 잔고 주입
  const prev = O.lastEnd && O.lastEnd.kind === O.kind ? O.lastEnd : null;
  const bank = {};
  pl.forEach(s => {
    if (isCpu(s) && econ()) bank[s] = econ().getProfile(s).money;
    else if (s === O.slot && econ()) bank[s] = econ().me().money;
    else {
      const peer = players().find(p => p.presence.s === s);
      bank[s] = peer && peer.presence.lk && Number.isFinite(peer.presence.lk.money) ? peer.presence.lk.money : (econ() ? econ().START_MONEY : 1000000);
    }
  });
  let r = O.round % pl.length;
  if (O.kind === 'gostop' && prev && pl.includes(prev.winner)) r = pl.indexOf(prev.winner);
  O.round++;
  pl = pl.slice(r).concat(pl.slice(0, r));
  startMini({ gid: Math.random().toString(36).slice(2, 10), kind: O.kind, pl, opt: { lines: S.lines, stake, bank }, seed: Math.floor(Math.random() * 1e9) });
}
function startMini(spec) {
  S.game = null; dropTile();
  const G = MG.games[spec.kind];
  const st0 = G.replay(spec, []);
  O.mg = {
    spec, mine: [], moves: [], st: st0, shown: false,
    pending: -1, lifted: false, flipped: new Set(), bingoHit: 0,
    prevLen: 0, prevRound: st0.round || 0, prevBoard: spec.kind === 'holdem' ? 0 : 0,
    newBoardFrom: null, newHandFrom: null, deckPulse: false, dealtGid: ''
  };
  S.screen = 'mg';
  mergeMoves(); pushPresence(); render();
}

// 빙고 큰 숫자 팝 + 상대방 숫자 칸으로 비행 애니메이션
function showBingoFX(num, callerSlot, isMe) {
  const col = colorOf(callerSlot);
  const el = document.createElement('div');
  el.className = 'fxnum ' + (isMe ? 'pop-me' : 'pop-op');
  el.innerHTML = `<b style="--nc:${col}">${num}</b><span>${esc(isMe ? '나' : nameOf(callerSlot))}</span>`;
  document.body.appendChild(el);
  sfx()?.bingoPop();
  voice()?.say('bingo', charOfSlot(callerSlot), num);
  if (isMe) {
    setTimeout(() => el.remove(), 1500);
    return;
  }
  setTimeout(() => {
    const target = document.querySelector(`.bingo .bc[data-mv="${num}"]`);
    if (!target) { el.remove(); return; }
    const er = el.getBoundingClientRect(), tr = target.getBoundingClientRect();
    const dx = (tr.left + tr.width / 2) - (er.left + er.width / 2);
    const dy = (tr.top + tr.height / 2) - (er.top + er.height / 2);
    const sc = Math.max(0.25, tr.width / Math.max(1, er.width));
    try {
      el.animate([
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(${sc.toFixed(2)})`, opacity: 0.9 }
      ], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => {
        el.remove();
        sfx()?.clack();
        target.classList.add('bingo-hit');
        setTimeout(() => target.classList.remove('bingo-hit'), 600);
      };
      setTimeout(() => el.remove(), 560);
    } catch { el.remove(); }
  }, 650);
}

// 카드 뭉치에서 각 플레이어 / 바닥으로 카드가 날아가 분배되는 모션
function dealCardsFX(countPerSeat, isHwatu) {
  const deck = document.querySelector('.carddeck, .deck');
  const targets = [...document.querySelectorAll('.seat, .mezone')];
  if (!deck || !targets.length) return;
  const dr = deck.getBoundingClientRect();
  let delay = 0;
  for (let r = 0; r < countPerSeat; r++) {
    targets.forEach(t => {
      const tr = t.getBoundingClientRect();
      setTimeout(() => {
        const fc = document.createElement('div');
        fc.className = 'fly-card' + (isHwatu ? ' hw-back' : '');
        fc.style.left = (dr.left + dr.width / 2 - 15) + 'px';
        fc.style.top = (dr.top + dr.height / 2 - 21) + 'px';
        document.body.appendChild(fc);
        sfx()?.cardDeal();
        const dx = (tr.left + tr.width / 2) - (dr.left + dr.width / 2);
        const dy = (tr.top + tr.height / 2) - (dr.top + dr.height / 2);
        try {
          fc.animate([
            { transform: 'translate(0,0) rotate(0deg) scale(.85)', opacity: 1 },
            { transform: `translate(${dx}px,${dy}px) rotate(${(Math.random() * 24 - 12).toFixed(0)}deg) scale(1)`, opacity: 0.9 }
          ], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => { fc.remove(); sfx()?.cardLand(); };
          setTimeout(() => fc.remove(), 340);
        } catch { fc.remove(); }
      }, delay);
      delay += 85;
    });
  }
}

function dealBoardFX(fromIdx, count) {
  const deck = document.querySelector('.carddeck');
  const slots = [...document.querySelectorAll('.board .pc')].slice(fromIdx, fromIdx + count);
  if (!deck || !slots.length) return;
  const dr = deck.getBoundingClientRect();
  slots.forEach((slot, k) => {
    const tr = slot.getBoundingClientRect();
    setTimeout(() => {
      const fc = document.createElement('div');
      fc.className = 'fly-card';
      fc.style.left = (dr.left + dr.width / 2 - 15) + 'px';
      fc.style.top = (dr.top + dr.height / 2 - 21) + 'px';
      document.body.appendChild(fc);
      sfx()?.cardDeal();
      const dx = (tr.left + tr.width / 2) - (dr.left + dr.width / 2);
      const dy = (tr.top + tr.height / 2) - (dr.top + dr.height / 2);
      try {
        fc.animate([
          { transform: 'translate(0,0) scale(.8)', opacity: 1 },
          { transform: `translate(${dx}px,${dy}px) scale(1.05)`, opacity: 0.95 }
        ], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => { fc.remove(); sfx()?.cardLand(); };
        setTimeout(() => fc.remove(), 320);
      } catch { fc.remove(); }
    }, k * 110);
  });
}

function mergeMoves() {
  const m = O.mg, G = MG.games[m.spec.kind], all = [];
  const add = list => { if (Array.isArray(list)) for (const x of list) if (Array.isArray(x) && x[0] >= 0 && x[0] < 700 && all[x[0]] === undefined) all[x[0]] = +x[1]; };
  add(m.mine);
  O.peers.forEach(p => { if (!p.sameTab && p.presence.gid === m.spec.gid) add(p.presence.mv); });
  let n = 0; while (all[n] !== undefined) n++;
  const prevSt = m.st;
  const prevLen = m.prevLen || 0;
  m.moves = all.slice(0, n);
  m.st = G.replay(m.spec, m.moves);
  m.newBoardFrom = null;
  m.newHandFrom = null;
  // 새 수(이벤트) 감지 → 게임별 효과음 · 캐릭터 음성 · 카드/빙고 모션 트리거
  if (m.moves.length > prevLen && m.prevInit) {
    const kind = m.spec.kind;
    if (kind === 'bingo') {
      const lastMv = m.moves[m.moves.length - 1];
      const callerIdx = (m.moves.length - 1) % m.spec.pl.length;
      const callerSlot = m.spec.pl[callerIdx];
      m.bingoHit = lastMv;
      setTimeout(() => showBingoFX(lastMv, callerSlot, callerSlot === O.slot), 40);
    } else if (kind === 'omok' || kind === 'othello') {
      sfx()?.clack();
      if (kind === 'othello' && prevSt) {
        const flipped = new Set();
        for (let i = 0; i < 64; i++) if (prevSt.b[i] >= 0 && m.st.b[i] >= 0 && prevSt.b[i] !== m.st.b[i]) flipped.add(i);
        m.flipped = flipped;
        if (flipped.size) setTimeout(() => sfx()?.flip(), 90);
        setTimeout(() => { if (m.flipped === flipped) m.flipped = new Set(); }, 500);
      }
      if (m.st.turn === (m.spec.pl.indexOf(O.slot))) { m.pending = -1; m.lifted = false; }
      if (kind === 'omok' && m.st.over && m.st.winners.length) voice()?.say('omok', charOfSlot(m.st.winners[0]));
    } else if (kind === 'poker' || kind === 'holdem') {
      const la = m.st.lastAction;
      if (la) {
        const slot = m.spec.pl[la.who];
        if (la.act === '체크') sfx()?.tick();
        else if (la.act === '다이') sfx()?.unplace();
        else sfx()?.chip();
        voice()?.bet(la.act, charOfSlot(slot));
      }
      if (m.st.round > (m.prevRound || 0)) {
        if (kind === 'holdem') {
          const prevShown = [0, 3, 4, 5][Math.min(3, m.prevRound || 0)];
          const curShown = m.st.over && m.st.showdown ? 5 : [0, 3, 4, 5][Math.min(3, m.st.round)];
          if (curShown > prevShown) {
            m.newBoardFrom = prevShown;
            setTimeout(() => dealBoardFX(prevShown, curShown - prevShown), 80);
          }
        } else {
          const prevV = Math.min(7, 3 + (m.prevRound || 0));
          m.newHandFrom = prevV;
          setTimeout(() => dealCardsFX(1, false), 80);
        }
      }
    } else if (kind === 'gostop') {
      m.deckPulse = true;
      setTimeout(() => { if (O && O.mg === m) m.deckPulse = false; }, 320);
      // 치는 소리·외침은 패가 바닥에 닿는 순간에 맞춰 HwMotion.play 가 낸다
      const ev = m.st.lastEv, who = ev ? ev.who : m.st.lastMv ? m.st.lastMv.p : 0;
      m.hwCue = { card: G.isCard(m.moves[m.moves.length - 1]), ev, combo: m.st.combo, char: charOfSlot(m.spec.pl[who]) };
    }
    if (m.st.turn !== prevSt.turn && m.spec.pl[m.st.turn] !== O.slot) { m.pending = -1; m.lifted = false; }
  }
  m.prevInit = true;
  m.prevLen = m.moves.length;
  m.prevRound = m.st.round || 0;
  if (m.st.over) {
    if (!O.lastEnd || O.lastEnd.gid !== m.spec.gid) {
      const stake = (m.spec.opt && m.spec.opt.stake) || stakeOf(m.spec.kind);
      // 카드/고스톱은 st.delta 그대로, 오목/오셀로/빙고는 판돈(stake) 정산
      const deltas = m.spec.pl.map((s, i) => {
        if (m.st.delta) return Math.round(m.st.delta[i] || 0);
        if (!m.st.winners || !m.st.winners.length) return 0;
        if (m.st.winners.includes(s)) return Math.round((stake * (m.spec.pl.length - m.st.winners.length)) / m.st.winners.length);
        return -stake;
      });
      if (econ()) {
        m.spec.pl.forEach((s, i) => {
          if (isCpu(s)) econ().applyDelta(econ().getProfile(s), deltas[i]);
          else if (s === O.slot) econ().applyDelta(econ().me(), deltas[i]);
        });
        pushPresence();
      }
      const bank = {};
      m.spec.pl.forEach((s, i) => {
        const base = (m.spec.opt && m.spec.opt.bank && m.spec.opt.bank[s] !== undefined) ? m.spec.opt.bank[s] : (econ() ? econ().START_MONEY : 1000000);
        bank[s] = base + deltas[i];
      });
      const prevWin = O.lastEnd && O.lastEnd.kind === m.spec.kind ? O.lastEnd.winner : undefined;
      O.lastEnd = { kind: m.spec.kind, gid: m.spec.gid, bank, deltas, winner: m.st.winners.length ? m.st.winners[0] : prevWin };
      const mi = m.spec.pl.indexOf(O.slot);
      if (mi >= 0 && deltas[mi]) setTimeout(() => toast(`${deltas[mi] > 0 ? '🏆 정산' : '정산'} ${wonStr(deltas[mi])}`, deltas[mi] > 0 ? 'plus' : 'minus'), m.spec.kind === 'gostop' ? fxms(gsEndMs(m)) : 0); // 고스톱은 승부 연출 뒤에
    }
    return;
  }
  // 컴퓨터 차례면 방장이 대신 둔다 (1.5초 딜레이)
  if (isCpu(m.spec.pl[m.st.turn]) && O.host && !m.cpuT) {
    m.cpuT = setTimeout(() => {
      if (!O || O.mg !== m) return;
      m.cpuT = 0;
      if (m.st.over || !isCpu(m.spec.pl[m.st.turn])) return;
      m.mine.push([m.moves.length, G.cpu(m.st)]);
      mergeMoves(); pushPresence(); render();
    }, fxms(m.spec.kind === 'gostop' && !m.st.ask ? 2200 : 1500)); // 고스톱은 패가 다 움직인 뒤에 둔다
  }
}
// 고스톱 마지막 수의 연출(패 이동 + 족보·스톱 외침)이 끝날 때까지 걸리는 시간
function gsEndMs(m) {
  const mv = m.moves[m.moves.length - 1];
  return (mv === undefined || MG.games.gostop.isCard(mv) ? 2700 : 1500) + 950 * (m.st.combo || []).length;
}
function commitMiniMove(v) {
  const m = O && O.mg;
  if (!m) return;
  const G = MG.games[m.spec.kind];
  const isResign = (m.spec.kind === 'omok' || m.spec.kind === 'othello') && (v === 900 || v === 901);
  if (m.st.over || (!isResign && m.spec.pl[m.st.turn] !== O.slot) || !G.legal(m.st, v)) return;
  m.pending = -1; m.lifted = false; m.choose = null;
  if (!isResign) buzz(m.spec.kind === 'gostop' ? 25 : 18); // 착수 · 화투 치기 · 카드 행동 진동
  m.mine.push([m.moves.length, v]);
  mergeMoves(); pushPresence(); render();
}
function miniMove(v) {
  const m = O && O.mg;
  if (!m) return;
  const kind = m.spec.kind, G = MG.games[kind];
  if (m.st.over || m.spec.pl[m.st.turn] !== O.slot) return;
  // 오셀로: 확인 탭 없이 원클릭 즉시 착수
  if (kind === 'othello') {
    if (!G.legal(m.st, v)) return;
    commitMiniMove(v); // 진동은 commitMiniMove 안에서
    return;
  }
  // 오목: 한 번 클릭하면 바로 들어 올려져 있고, 다른 곳을 누르면 이동, [확인] 누르면 착수
  if (kind === 'omok') {
    if (!G.legal(m.st, v)) return;
    if (m.pending === v) {
      sfx()?.tick();
    } else {
      m.pending = v;
      m.lifted = true;
      sfx()?.lift();
    }
    render();
    return;
  }
  // 고스톱: 흔들 수 있거나 먹을 짝을 골라야 하면 먼저 묻는다 (-1 취소, -2 흔들고 내기, -3 그냥 내기)
  if (kind === 'gostop' && !m.st.wait && !m.st.ask) {
    let asked = false;
    if (v < 0) {
      const c = m.choose;
      m.choose = null;
      if (!c || v === -1) { sfx()?.btn(); render(); return; }
      if (v === -2 && c.kind === 'bomb') { commitMiniMove(G.bombMove(m.st, c.card)); return; }
      if (v === -2) {
        commitMiniMove(G.shakeMove(m.st, c.card));
        const at = m.moves.length;
        setTimeout(() => { if (O && O.mg === m && m.moves.length === at && !m.choose) miniMove(c.card); }, fxms(2300)); // 흔든 패를 보여 준 뒤에 그 패를 낸다
        return;
      }
      v = c.card; asked = true;
    }
    if (v < 50 && G.legal(m.st, v)) {
      const opts = G.choices(m.st, v);
      if (!asked && G.bombMove(m.st, v)) m.choose = { kind: 'bomb', card: v };
      else if (!asked && G.shakeMove(m.st, v)) m.choose = { kind: 'shake', card: v };
      else if (opts.length) m.choose = { kind: 'floor', card: v, opts };
      else { commitMiniMove(v); return; }
      sfx()?.lift(); render(); return;
    }
  }
  commitMiniMove(v);
}

// ---------- 타일 맞추기 (혼자 · 같이하기 · 겨루기) ----------
// 같이하기: 모두가 기록 전체를 상태에 싣고 합집합을 만든다 → 누가 나가도 판이 되돌아가지 않는다.
// 겨루기: 같은 판을 각자 치우고, 남은 타일 수와 끝낸 시간만 주고받는다.
const tileLv = () => { const v = +store.get('tileLv', 1); return v >= 1 && v <= 3 ? v : 1; };
const tileNo = () => Math.max(1, Math.floor(+store.get('tileNo', 1)) || 1);
const tileSlots = () => players().filter(p => O.tile && p.presence.gid === O.tile.spec.gid || p.sameTab).map(p => p.presence.s);
function dropTile() {
  window.QuizUI?.drop(); // 새 판이 시작되거나 방을 나갈 때 낱말 퀴즈 판도 함께 치운다
  window.TripUI?.drop();
  window.ClubUI?.drop();
  if (!O || !O.tile) return;
  if (O.tile.view) O.tile.view.destroy();
  clearTimeout(O.tile.raceT);
  O.tile = null;
}
function hostStartTile() {
  const pl = players().map(p => p.presence.s);
  if (!pl.includes(O.slot)) pl.push(O.slot);
  const race = pl.length > 1 && S.mode === 'race', no = tileNo();
  startTile({ gid: Math.random().toString(36).slice(2, 10), kind: 'tile', pl, seed: Math.floor(Math.random() * 1e9),
    opt: { mode: race ? 'race' : 'coop', lv: tileLv(), no: race ? 0 : no, lay: race ? Math.floor(Math.random() * TileGame.LAYOUTS.length) : (no - 1) % TileGame.LAYOUTS.length, cap: race ? 4 : TileGame.capFor(pl.length), stake: stakeOf('tile') } });
}
function startTile(raw) {
  const T = TileGame, o = raw.opt || {}, int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
  const spec = { gid: String(raw.gid).slice(0, 16), kind: 'tile', pl: raw.pl.slice(0, 4).map(x => +x), seed: +raw.seed | 0,
    opt: { mode: o.mode === 'race' ? 'race' : 'coop', lv: int(o.lv, 1, 3), no: int(o.no, 0, 99999), lay: int(o.lay, 0, T.LAYOUTS.length - 1), cap: int(o.cap, 4, 7), stake: int(o.stake, 0, 10000) } };
  dropTile();
  S.game = null; O.mg = null; S.pickGame = false;
  const core = T.create({ lay: spec.opt.lay, lv: spec.opt.lv, seed: spec.seed, cap: spec.opt.cap });
  O.tile = { spec, core, gen: 1, log: new Map(), base: null, st: T.replay(core, []), start: Date.now(), ms: 0, over: false, winner: -1, delta: 0, shown: false, dismissed: false, view: null, raceT: 0, fullShown: false };
  S.screen = 'tile';
  mergeTile(); pushPresence(); render();
}
function tilePresence() {
  const t = O.tile;
  return t.spec.opt.mode === 'race' ? { n: t.st.left + t.st.tray.length, d: t.ms } : { v: t.gen, e: TileGame.pack([...t.log.values()]) };
}
function tileReplay() {
  const t = O.tile, was = t.st;
  t.st = TileGame.replay(t.core, [...t.log.values()], t.base);
  if (t.st.full && !was.full) {
    sfx()?.wrong(); buzz(60);
    setTimeout(() => { if (O && O.tile === t && t.st.full) { t.fullShown = true; render(); } }, 650);
  }
  if (!t.st.full) t.fullShown = false;
}
function tileAct(act) {
  const t = O && O.tile;
  if (!t || t.over || t.ms || O.slot < 0 || !TileGame.can(t.core, t.st, act)) return false;
  let top = 0;
  t.log.forEach(e => { if (e[0] > top) top = e[0]; });
  t.log.set(top + 1 + '.' + O.slot, [top + 1, O.slot, act]);
  tileReplay(); tileCheckEnd(); pushPresence();
  return true;
}
function mergeTile() {
  const t = O.tile, peers = O.peers.filter(p => !p.sameTab && p.presence.gid === t.spec.gid && p.presence.tl);
  if (t.spec.opt.mode === 'race') { tileRaceCheck(); return; }
  if (t.over) return;
  let changed = false;
  for (const p of peers) {
    const v = Math.floor(+p.presence.tl.v) || 0;
    if (v < t.gen || v > 9999) continue;
    if (v > t.gen) { t.gen = v; t.log.clear(); changed = true; } // 누군가 처음부터 다시 시작했다
    TileGame.unpack(p.presence.tl.e).forEach(e => { const k = e[0] + '.' + e[1]; if (!t.log.has(k)) { t.log.set(k, e); changed = true; } });
  }
  if (!changed) return;
  const left = t.st.left;
  tileReplay();
  if (t.st.left < left) sfx()?.cardLand();
  tileCheckEnd(); pushPresence();
}
function tapTile(id) {
  const t = O && O.tile;
  if (!t || t.over || t.st.full || O.slot < 0) return;
  if (!tileAct(id)) { if (t.st.on[id]) { t.view?.shake(id); sfx()?.unplace(); } return; }
  sfx()?.clack(); buzz(12);
  render();
}
function tileRestart() {
  const t = O.tile;
  // 겨루기에서는 다시 쌓아도 이미 쓴 도움은 돌아오지 않는다
  t.base = t.spec.opt.mode === 'race' ? Object.assign({}, t.st.used) : null;
  t.gen++; t.log.clear();
  tileReplay(); pushPresence();
}
function tileHelp(kind) {
  const t = O && O.tile, T = TileGame;
  if (!t || t.over || O.slot < 0) return;
  if (kind === 'again') { sfx()?.dealBurst(3); tileRestart(); render(); return; }
  if (kind === 'undo') {
    const id = t.st.tray[t.st.tray.length - 1];
    if (id === undefined) { toast('되돌릴 타일이 없어요'); return; }
    if (tileAct(T.UNDO + id)) sfx()?.unplace();
  } else if (kind === 'shuffle') {
    if (tileAct(T.SHUFFLE)) sfx()?.dealBurst(4);
  } else if (kind === 'hint') {
    const ids = T.hint(t.core, t.st);
    if (!ids.length) { toast('지금은 보이는 짝이 없어요. 섞기를 써 보세요!'); return; }
    if (!tileAct(T.HINT)) return;
    sfx()?.lift(); render(); t.view?.hint(ids); return;
  }
  render();
}
function tileCheckEnd() {
  const t = O.tile;
  if (t.ms || t.st.left || t.st.tray.length) return;
  t.ms = Math.max(1, Date.now() - t.start);
  if (t.spec.opt.mode === 'race') { tileRaceCheck(); return; }
  t.over = true;
  if (O.slot >= 0) {
    t.delta = t.core.tiles.length / 2 * TileGame.REWARD;
    if (econ()) econ().applyDelta(econ().me(), t.delta);
    store.set('tileNo', Math.max(tileNo(), t.spec.opt.no + 1));
  }
  tileFinish(t);
}
function tileFinish(t) {
  setTimeout(() => { if (O && O.tile === t) { t.shown = true; render(); } }, 1000);
}
function tileRows() { // 겨루기 순위: 끝낸 사람은 빠른 순, 나머지는 적게 남은 순
  const t = O.tile, all = t.core.tiles.length;
  return players().filter(p => p.sameTab || p.presence.gid === t.spec.gid).map(p => {
    const tl = p.sameTab ? tilePresence() : p.presence.tl || {};
    return { slot: p.presence.s, me: p.sameTab, left: Number.isFinite(+tl.n) ? Math.max(0, Math.min(all, +tl.n)) : all, ms: Math.max(0, +tl.d || 0) };
  }).sort((a, b) => (a.ms || 1e12 + a.left) - (b.ms || 1e12 + b.left) || a.slot - b.slot);
}
function tileRaceCheck() { // 누군가 끝내면 거의 같이 끝낸 사람을 잠깐 모은 뒤 1등을 정한다
  const t = O.tile;
  if (t.over || t.raceT || !tileRows().some(r => r.ms)) return;
  t.raceT = setTimeout(() => {
    if (!O || O.tile !== t || t.over) return;
    const rows = tileRows();
    if (!rows.length || !rows[0].ms) { t.raceT = 0; return; }
    t.over = true; t.fullShown = false; t.winner = rows[0].slot; t.rows = rows;
    t.delta = O.slot < 0 ? 0 : t.winner === O.slot ? t.spec.opt.stake * (rows.length - 1) : -t.spec.opt.stake;
    if (t.delta && econ()) econ().applyDelta(econ().me(), t.delta);
    pushPresence(); tileFinish(t); render();
  }, 800);
}
function tileOptionCard() {
  const n = players().length, lv = tileLv();
  return `<section class="card tg-opt"><h2>어떻게 할까요?</h2>
      ${n > 1 ? `<div class="modes tg-modes">
        <button class="mode" data-mode="coop" aria-pressed="${S.mode !== 'race'}"><b>같이하기</b><small>한 판을 다 함께 치워요. 받침도 함께 써요.</small></button>
        <button class="mode" data-mode="race" aria-pressed="${S.mode === 'race'}"><b>겨루기</b><small>같은 판을 각자 치워요. 먼저 치우면 판돈 독식!</small></button>
      </div>` : `<p class="sub" style="text-align:left;margin:0">지금 시작하면 <b>혼자 하기 ${tileNo()}판</b>이에요. 친구가 오면 같이하기 · 겨루기를 골라요.</p>`}
      <div class="tiers tg-lv">${[1, 2, 3].map(v => `<button class="tier" data-tlv="${v}" aria-pressed="${v === lv}"><b>${TileGame.LEVELS[v].name}</b></button>`).join('')}</div>
      <p class="sub tg-rule">밝은 타일을 눌러 받침에 모아요. 같은 그림 두 장이 모이면 사라져요. 받침이 가득 차면 막혀요!</p>
    </section>`;
}
const TG_ICON = {
  undo: '<path d="M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-3" transform="translate(1 -3)"/>',
  hint: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 .9-1 1.6-1 2H9c0-.4 0-1.1-1-2Z"/>',
  shuffle: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>'
};
// 타일 화면은 움직임이 끊기지 않게 판 요소를 그대로 두고 바뀐 부분만 고친다
function renderTile() {
  const t = O.tile, st = t.st, T = TileGame, o = t.spec.opt, race = o.mode === 'race';
  const slots = tileSlots(), multi = !race && slots.length > 1;
  let root = app.querySelector('.tgame');
  if (!root || root.dataset.gid !== t.spec.gid || !t.view) {
    window.TileArt.inject();
    if (t.view) t.view.destroy();
    app.innerHTML = `<div class="tgame" data-gid="${esc(t.spec.gid)}"><div class="top slim"></div><div class="tg-info"></div><div class="tg-stage" id="tgStage"></div><div class="tg-helps"></div></div>`;
    root = app.firstElementChild;
    t.size = '';
  }
  while (root.nextSibling) root.nextSibling.remove(); // 지난번에 띄운 창
  const put = (sel, html) => { const e = root.querySelector(sel); if (e.dataset.h !== html) { e.dataset.h = html; e.innerHTML = html; } };
  put('.top', `<button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button><span class="time" id="tgTime"></span><i class="tg-gap"></i>${sndBtn()}`);
  document.getElementById('tgTime').textContent = fmt(t.over ? t.ms || Date.now() - t.start : Date.now() - t.start);
  const all = t.core.tiles.length, left = st.left + st.tray.length;
  const chip = (s, v, w) => `<div class="tg-p${s === O.slot ? ' me' : ''}" style="--pc:${colorOf(s)};--w0:${w}%"><span>${esc(nameOf(s))}</span><b>${v}</b></div>`;
  put('.tg-info', race ? (t.rows || tileRows()).slice().sort((a, b) => a.slot - b.slot).map(r => chip(r.slot, r.ms ? '완료' : r.left, Math.round((1 - r.left / all) * 100))).join('')
    : multi ? slots.map(s => chip(s, (st.by[s] || 0) + '쌍', 0)).join('') + `<em>${left}장</em>` : `<em>${o.no}판 ${T.LAYOUTS[o.lay][0]} · ${T.LEVELS[o.lv].name} · 남은 타일 ${left}</em>`);
  put('.tg-helps', [['undo', '되돌리기'], ['hint', '힌트'], ['shuffle', '섞기']].map(([k, l]) => { const n = T.HELPS - st.used[k]; return `<button data-thelp="${k}" ${n > 0 && !t.over && O.slot >= 0 ? '' : 'disabled'}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${TG_ICON[k]}</svg><span>${l}</span><b>${n}</b></button>`; }).join(''));
  const stage = document.getElementById('tgStage');
  if (!t.size) t.view = T.View(stage, t.core, { colorOf, multi: !race && t.spec.pl.length > 1, onMatch: () => sfx()?.chip() });
  if (t.view.size() !== t.size) { t.view.resize(); t.size = t.view.size(); }
  t.view.sync(st);
  if (t.fullShown && !t.over && O.slot >= 0) {
    const u = T.HELPS - st.used.undo, sh = T.HELPS - st.used.shuffle;
    app.insertAdjacentHTML('beforeend', `<div class="modal tg-modal" role="dialog" aria-label="받침이 가득 참"><div class="res"><h2>받침이 가득 찼어요</h2>
      <p class="sub">${multi ? '함께 쓰는 받침이에요. 누구든 골라 주세요.' : '도움을 쓰거나 처음부터 다시 해 보세요.'}</p>
      <div class="tg-fail"><button class="btn" data-thelp="undo" ${u > 0 ? '' : 'disabled'}>되돌리기 <small>${u}번 남음</small></button><button class="btn" data-thelp="shuffle" ${sh > 0 ? '' : 'disabled'}>섞기 <small>${sh}번 남음</small></button><button class="btn ghost" data-thelp="again">처음부터 다시</button></div></div></div>`);
  }
  if (t.shown && !t.dismissed) {
    const kind = O.slot < 0 ? null : !race || t.winner === O.slot ? 'win' : 'lose';
    if (kind && !t.sfx) { t.sfx = true; playResultFX(kind, myChar()); }
    const won = `<p class="amt ${t.delta >= 0 ? 'plus' : 'minus'}">${t.delta >= 0 ? '+' : '-'}${Math.abs(t.delta).toLocaleString('ko-KR')}원</p>`;
    const list = race ? t.rows.map((r, i) => `<div class="rank" style="--pc:${colorOf(r.slot)}"><b>${i + 1}</b><span>${esc(nameOf(r.slot))}${r.me ? ' (나)' : ''}</span><small>${r.ms ? fmt(r.ms) : r.left + '장 남음'}</small></div>`).join('')
      : `<h2>${o.no}판 클리어!</h2><p class="sub">${fmt(t.ms)} 걸렸어요${multi ? ' · ' + slots.map(s => `${esc(nameOf(s))} ${st.by[s] || 0}쌍`).join(', ') : ''}</p>`;
    app.insertAdjacentHTML('beforeend', `<div class="modal tg-modal"><div class="res">${kind ? banner(kind, myChar()) : ''}${kind ? won : ''}${list}
      ${O.host ? '' : `<p class="sub">방장이 ${race ? '한 판 더' : '다음 판'}를 누르면 바로 시작해요.</p>`.replace('다음 판를', '다음 판을')}
      <div class="btns" style="margin-top:12px"><button class="btn ghost" id="home">대기실</button>${O.host ? `<button class="btn" id="hostGo">${race ? '한 판 더' : '다음 판'}</button>` : '<button class="btn ghost" id="seeBoard">판 보기</button>'}</div></div></div>`);
  }
}

// ---------- 화면 그리기 ----------
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function render(fx) {
  const ae = document.activeElement, keep = ae && ae.id && ae.tagName === 'INPUT' ? [ae.id, ae.value, ae.selectionStart] : null;
  if (S.screen === 'menu' || S.screen === 'online') S.screen = 'home';
  if (S.screen !== 'home' && S.screen !== 'create' && !O) S.screen = 'home';
  if (S.screen === 'home') renderHome();
  else if (S.screen === 'create') renderCreate();
  else if (S.screen === 'lobby') renderLobby();
  else if (S.screen === 'mg') { if (O && O.mg) renderMini(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'mole') { if (O && O.mole) renderMole(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'tile') { if (O && O.tile) renderTile(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'club') { if (O && O.club) ClubUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'trip') { if (O && O.trip) TripUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'quiz') { if (O && O.quiz) QuizUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (!S.game) { S.screen = 'lobby'; renderLobby(); }
  else { renderGame(); if (S.screen === 'result') renderResult(); }
  if (keep) { const el = document.getElementById(keep[0]); if (el) { el.value = keep[1]; el.focus(); try { el.setSelectionRange(keep[2], keep[2]); } catch {} } }
  if (fx) applyFx(fx);
  renderExitModal();
  renderResignModal();
  renderInstallModal();
  renderProfileModal();
  renderBankModal();
  renderSpeedModal();
  renderRecModal();
  syncBackGuard();
  document.body.classList.toggle('playing', S.screen === 'play' || S.screen === 'result' || S.screen === 'mg' || S.screen === 'tile' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club');
}

function renderResignModal() {
  if (!S.resignModal) return;
  app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="기권 확인"><div class="res">
    <h2>정말 기권할까요?</h2>
    <p class="sub">기권하면 이번 판은 패배 처리되고 판돈이 정산돼요.</p>
    <div class="exit-btns">
      <button class="btn" id="resignCancel">계속 둘게요</button>
      <button class="btn danger" id="resignOk">기권하기</button>
    </div>
  </div></div>`);
}

function renderInstallModal() {
  if (!S.installModal) return;
  app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="바탕화면 아이콘 만들기"><div class="res">
    <h2>바탕화면 아이콘 만들기</h2>
    <p class="sub" style="text-align:left;line-height:1.6">
      <b>안드로이드 (Chrome/삼성 인터넷):</b><br>오른쪽 위 메뉴(⋮) → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b><br><br>
      <b>아이폰 (Safari):</b><br>아래 <b>공유(□↑)</b> 버튼 → <b>홈 화면에 추가</b><br><br>
      아이콘으로 실행하면 주소창과 하단 버튼 없이 <b>전체화면 앱</b>으로 즐길 수 있어요!
    </p>
    <div class="btns" style="margin-top:12px"><button class="btn" id="installClose">확인</button></div>
  </div></div>`);
}

function walletBadgeHTML() {
  if (!econ()) return '';
  const me = econ().me();
  const debt = econ().totalDebt(me);
  return `<button class="top-prof" id="openProfile" type="button" title="지갑/대출/옷장">${esc(S.nick || me.name)}${me.bankrupt ? `<em class="br-mini">파산${me.bankrupt}</em>` : ''} · ${econ().shortWon(me.money)}${debt > 0 ? `<small class="debt-mini">빚${econ().shortWon(debt)}</small>` : ''}</button>`;
}

function renderProfileModal() {
  if (!S.profModal || !econ()) return;
  const E = econ(), me = E.me();
  const debt = E.totalDebt(me);
  const cb = E.canBorrow(me); // 빚이 남아 있으면 다시 빌릴 수 없다
  const peers = O ? players().filter(p => p.presence.s !== O.slot).map(p => nameOf(p.presence.s)) : [];
  const debtEntries = Object.entries(me.peerDebts || {});
  const tab = S.profTab || 'wallet';
  let body = '';
  if (tab === 'wallet') {
    body = `<div class="wallet-box">
      <div class="wallet-row"><span>보유 자금</span><b style="color:var(--p0)">${E.fmtWon(me.money)}</b></div>
      <div class="wallet-row debt"><span>은행 빚 (하루 선이자 10%)</span><b>${E.fmtWon(me.bankDebt)}</b></div>
      <div class="wallet-row debt"><span>유저 빚 (선이자 5%)</span><b>${E.fmtWon(E.peerDebtSum(me))}</b></div>
      <div class="wallet-row"><span>파산 딱지 (500만 초과 시 파산)</span><b style="color:#e03131">${me.bankrupt}개</b></div>
      ${me.bankrupt > 0 ? `<button class="btn" style="height:40px;font-size:15px;margin-top:8px" data-return-badge="1" ${me.money >= E.BADGE_MIN_CASH ? '' : 'disabled'}>딱지 1개 반납 (1,000만↑ 보유 / 500만 지불)</button>` : ''}
    </div>
    <div class="wallet-box">
      <b style="font:15px Jua">🏦 은행 대출 (선이자 10% 차감)</b>
      <div class="loan-grid">
        <button class="bank" data-borrow-bank="100000" ${cb.ok ? '' : 'disabled'}>+10만원 빌리기</button>
        <button class="bank" data-borrow-bank="500000" ${cb.ok ? '' : 'disabled'}>+50만원 빌리기</button>
        <button class="bank" data-borrow-bank="1000000" ${cb.ok ? '' : 'disabled'}>+100만원 빌리기</button>
        <button class="repay" data-repay-bank="all" ${me.bankDebt > 0 && me.money > 0 ? '' : 'disabled'}>은행 빚 상환</button>
      </div>
    </div>
    <div class="wallet-box">
      <b style="font:15px Jua">🤝 유저 대출 (선이자 5% · 나갈 때 자동 은행전환)</b>
      ${peers.length ? `<select class="peer-select" id="peerLoanWho">${peers.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>
      <div class="loan-grid">
        <button class="peer" data-borrow-peer="100000" ${cb.ok ? '' : 'disabled'}>+10만원 빌리기</button>
        <button class="peer" data-borrow-peer="500000" ${cb.ok ? '' : 'disabled'}>+50만원 빌리기</button>
      </div>` : '<p class="sub" style="font-size:12px;margin:4px 0">접속 중인 다른 유저가 있을 때 빌릴 수 있어요.</p>'}
      ${debtEntries.map(([nm, amt]) => `<div class="wallet-row debt" style="font-size:13px;margin-top:6px"><span>${esc(nm)}님 빚</span><span>${E.fmtWon(amt)} <button class="hint" style="height:26px;font-size:12px" data-repay-peer="${esc(nm)}">상환</button></span></div>`).join('')}
    </div>
    ${cb.ok ? '' : `<p class="loan-msg" style="color:#e03131">${esc(cb.msg)}</p>`}
    ${S.profMsg ? `<p class="loan-msg">${esc(S.profMsg)}</p>` : ''}`;
  } else {
    body = ['outfit', 'bag', 'acc', 'car', 'house'].map(cat => {
      const list = E.ITEMS.filter(x => x.cat === cat);
      return `<div class="ward-cat"><h4>${E.CAT_LABELS[cat]} (최고 자금 ${E.shortWon(me.maxMoney)}원)</h4><div class="ward-list">
        ${list.map(it => {
          const locked = it.need > (me.maxMoney || 0);
          const on = me.eq[cat] === it.id;
          return `<button class="ward-it${on ? ' on' : ''}${locked ? ' lock' : ''}" data-equip="${it.id}" ${locked ? 'disabled' : ''}><b>${it.icon || '—'}</b><span>${esc(it.name)}</span><small>${it.need ? (locked ? E.shortWon(it.need) + ' 해금' : '보유') : '기본'}</small></button>`;
        }).join('')}
      </div></div>`;
    }).join('');
  }
  app.insertAdjacentHTML('beforeend', `<div class="modal prof-modal" role="dialog" aria-label="내 지갑과 옷장"><div class="res">
    <div style="display:flex;justify-content:center">${E.renderAvatar(myChar(), E.myLook(), 'idle', S.nick || me.name, E.fmtWon(me.money) + (debt ? ` · 빚 ${E.shortWon(debt)}` : ''))}</div>
    <div class="prof-tabs">
      <button class="${tab === 'wallet' ? 'on' : ''}" data-ptab="wallet">💰 지갑 · 대출</button>
      <button class="${tab === 'ward' ? 'on' : ''}" data-ptab="ward">👗 옷 · 아이템</button>
    </div>
    ${body}
    <div class="btns" style="margin-top:10px"><button class="btn ghost" id="profClose">닫기</button></div>
  </div></div>`);
}

function renderBankModal() {
  if (!S.bankModal || !econ()) return;
  const E = econ(), R = E.bankReport();
  const rows = R.rows.slice().sort((a, z) => (z.bankDebt > 0) - (a.bankDebt > 0) || z.bankDebt - a.bankDebt);
  const row = r => `<div class="bank-row${r.bankDebt > 0 ? ' owe' : ''}">
    <div class="bank-who"><b>${esc(r.kind === 'me' ? (S.nick || r.name) + '(나)' : r.name)}</b>${r.bankrupt ? `<em class="br-mini">파산${r.bankrupt}</em>` : ''}<small>보유 ${E.shortWon(r.money)}원${r.peerDebt ? ` · 유저빚 ${E.shortWon(r.peerDebt)}` : ''}</small></div>
    <div class="bank-debt">${r.bankDebt > 0 ? `<b>${E.fmtWon(r.bankDebt)}</b><small>대출 중</small>` : `<small>${r.canBorrow ? '대출 가능' : '대출 불가'}</small>`}</div>
    <button class="hint" data-reset-one="${r.kind}:${r.idx}">초기화</button></div>`;
  app.insertAdjacentHTML('beforeend', `<div class="modal prof-modal" role="dialog" aria-label="은행 현황"><div class="res">
    <h2>🏦 은행 현황</h2>
    <div class="wallet-box">
      <div class="wallet-row"><span>현재 대출금 합계</span><b>${E.fmtWon(R.totalLoan)}</b></div>
      <div class="wallet-row"><span>누적 이자 수익</span><b style="color:var(--p0)">${E.fmtWon(R.interestIncome)}</b></div>
      <div class="wallet-row" style="font-size:13px;color:var(--muted)"><span>└ 선이자 ${E.fmtWon(R.fees)} · 날짜 이자 ${E.fmtWon(R.interest)}</span><span></span></div>
      <div class="wallet-row"><span>누적 대출 / 상환</span><b>${E.shortWon(R.lent)} / ${E.shortWon(R.repaid)}</b></div>
      <div class="wallet-row"><span>파산으로 떠안은 손실</span><b style="color:#e03131">${E.fmtWon(R.writtenOff)}</b></div>
      <div class="wallet-row"><span>대출 횟수</span><b>${R.loans}회</b></div>
    </div>
    <h3 style="margin:10px 0 6px;font:17px Jua">대출자 목록 · 캐릭터별 초기화</h3>
    <div class="bank-list">${rows.map(row).join('')}</div>
    ${S.bankPw ? `<div class="wallet-box" style="margin-top:10px"><b style="font:15px Jua">전체 초기화</b>
        <p class="sub" style="margin:4px 0 8px">모든 유저·컴퓨터·은행 데이터가 지워져요. 비밀번호를 입력하세요.</p>
        <input id="bankPw" class="codein" type="password" inputmode="numeric" maxlength="8" placeholder="비밀번호" autocomplete="off" style="width:100%;letter-spacing:4px">
        <div class="btns" style="margin-top:8px"><button class="btn ghost" id="bankPwCancel">취소</button><button class="btn danger" id="bankPwOk">전체 초기화</button></div></div>`
      : '<button class="btn danger" id="bankResetAll" style="margin-top:10px;height:46px;font-size:18px">전체 초기화 (비밀번호)</button>'}
    ${S.bankMsg ? `<p class="loan-msg">${esc(S.bankMsg)}</p>` : ''}
    <div class="btns" style="margin-top:10px"><button class="btn ghost" id="bankClose">닫기</button></div>
  </div></div>`);
}
function renderRecModal() {
  if (!S.recModal) return;
  const mode = S.recMode === 'race' ? 'race' : 'coop', lv = S.recLevel || 'T';
  const list = (store.get('rec3', {})[mode + lv]) || [];
  const dd = dailyData(), di = dailyInfo(), cur = dailyNow(dd, di.key), total = Object.keys(dd.done).length;
  const dots = Array.from({ length: 7 }, (_, i) => dayShift(di.key, i - 6)).map(k => `<i class="rdot${dd.done[k] ? ' on' : ''}" title="${k}">${+k.slice(8)}</i>`).join('');
  app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="내 기록"><div class="res">
    <h2>🏆 내 기록</h2>
    <p class="sub">이 기기에 저장된 기록이에요.</p>
    <div class="recpills">${[['coop', '함께 풀기'], ['race', '먼저 풀기']].map(([m, l]) => `<button data-recmode="${m}" aria-pressed="${m === mode}">${l}</button>`).join('')}</div>
    <div class="recpills">${['T', 1, 2, 3, 4, 5, 6].map(t => `<button data-reclv="${t}" aria-pressed="${t === lv}">${t === 'T' ? '주제' : t + '단계'}</button>`).join('')}</div>
    ${list.length ? list.map((r, i) => `<div class="rank" style="--pc:var(--p0)"><b>${i + 1}</b><span>${fmt(r.ms)}</span><small>${esc(r.d)}<br>실수 ${r.miss} · 힌트 ${r.hints}</small></div>`).join('') : '<p class="sub">아직 기록이 없어요. 클리어하면 여기에 쌓여요!</p>'}
    <h3>📅 오늘의 퍼즐</h3>
    <p class="sub">연속 ${cur}일 · 최고 연속 ${dd.best || 0}일 · 총 ${total}번 완료</p>
    <div class="rdots">${dots}</div>
    <div class="btns" style="margin-top:12px"><button class="btn" id="recClose">닫기</button></div>
  </div></div>`);
}
// 대기실(방장)에 보이는 오늘의 퍼즐 카드
function dailyCard() {
  const di = dailyInfo(), dd = dailyData(), done = dd.done[di.key], cur = dailyNow(dd, di.key), E = econ();
  const info = done ? `오늘 완료! ${fmt(done.ms)} · 연속 ${cur}일` : `처음 풀면 보상 ${E ? E.shortWon(E.dailyReward(cur + 1)) : ''}원 · 연속 ${cur}일`;
  return `<section class="card"><h2>📅 오늘의 퍼즐 <small>${di.key.slice(5).replace('-', '/')} · ${di.level}단계 ${TIER_INFO[di.level - 1]}</small></h2>
      <p class="sub" style="text-align:left;margin:0 0 8px">${info}</p>
      <button class="btn small" id="dailyGo" style="width:100%">오늘의 퍼즐로 시작</button></section>`;
}
function renderSpeedModal() {
  if (!S.speedModal || !window.MG || !MG.fx) return;
  const F = MG.fx;
  app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="연출 속도"><div class="res">
    <h2>연출 속도</h2>
    <p class="sub">지금: ${F.label()} · 결과·반응 연출 ${+(F.ms(1500) / 1000).toFixed(2)}초</p>
    <div class="speed-grid">${F.steps.map(([v, l]) => `<button class="mode" data-speed="${v}" aria-pressed="${F.speed === v}"><b>${l}</b><small>${+(1.5 / v).toFixed(2)}초</small></button>`).join('')}</div>
    <div class="btns" style="margin-top:12px"><button class="btn" id="speedClose">확인</button></div>
  </div></div>`);
}

const logo = () => `<div class="logo">${'낱말 퍼즐 파티'.split('').map(ch => ch === ' ' ? '<span class="gap"></span>' : `<span>${ch}</span>`).join('')}</div>`;

function renderMenu() {
  const n = S.count;
  app.innerHTML = `<div class="menu"><div class="menu-in">
    <div class="sharebar">${SHARE}</div>
    ${logo()}
    <p class="tag">빈칸을 누르고 글자 블록을 골라 낱말을 이어 보세요</p>
    <div class="where"><button class="mode" aria-pressed="true"><b>한 기기로</b><small>휴대폰이나 태블릿 하나로 같이 해요.</small></button>
      <button class="mode" id="goOnline" ${roomState === 'none' ? 'disabled' : ''}><b>온라인으로</b><small>${roomState === 'none' ? '이 화면에서는 온라인을 쓸 수 없어요.' : '각자 자기 기기에서 같은 방에 들어와요.'}</small></button></div>
    <section class="card"><h2>몇 명이서 할까요?</h2>
      <div class="row">${[1, 2, 3, 4].map(k => `<button class="num" data-count="${k}" aria-pressed="${k === n}">${k}명<span class="dots">${COLORS.slice(0, k).map(c => `<i style="background:${c}"></i>`).join('')}</span></button>`).join('')}</div>
      <div class="names">${COLORS.slice(0, n).map((c, i) => `<label><i style="background:${c}"></i><input id="name${i}" maxlength="8" value="${esc(S.names[i] || DEFAULT_NAMES[i])}" aria-label="플레이어 ${i + 1} 이름"></label>`).join('')}</div>
    </section>
    ${modeCard(n)}
    <button class="btn" id="go">시작하기</button>
  </div></div>`;
}

function modeCard(n, online) {
  return `<section class="card"><h2>어떻게 할까요?</h2>
      <div class="modes">
        <button class="mode" data-mode="coop" aria-pressed="${S.mode === 'coop'}"><b>함께 풀기</b><small>하나의 판을 같이 채워요. 맞힌 낱말 글자수 × 10,000원이 적립돼요.</small></button>
        <button class="mode" data-mode="race" aria-pressed="${S.mode === 'race'}"><b>${n === 1 ? '시간 재기' : '먼저 풀기'}</b><small>${n === 1 ? '얼마나 빨리 푸는지 기록에 도전해요.' : '같은 문제를 각자 풀어요. 1등이 나오면 바로 끝나고 판돈은 1등이 독식!'}</small></button>
      </div>
      ${!online && S.mode === 'coop' && n > 1 ? `<label class="opt"><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}>한 글자씩 차례대로 돌아가며 넣기</label>` : ''}
      ${!online && S.mode === 'race' && n > 1 ? `<label class="opt"><input type="checkbox" id="flip" ${S.flip ? 'checked' : ''}>마주 앉기 (위쪽 판을 뒤집어 보여 주기)</label>` : ''}
    </section>`;
}
const TIER_INFO = ['아주 쉬움', '쉬움', '보통', '조금 어려움', '어려움', '아주 어려움'];
// 대기실: 주제별 라운드 고르기 (예전 1~6단계 고르기를 대신한다)
const topicCard = () => `<section class="card"><h2>주제 고르기 <small>7×7 작은 판 · 하트 ${HEARTS}개</small></h2>
      <div class="topics">${['랜덤'].concat(TOPICS).map(t => `<button class="topic" data-topic="${esc(t)}" aria-pressed="${(TOPIC_WORDS[S.topic] ? S.topic : '랜덤') === t}">${t === '랜덤' ? '🎲' : TOPIC_ICON[t]} ${esc(t.split('·')[0].replace('생활상식', '생활'))}</button>`).join('')}</div>
    </section>`;
const levelCard = () => `<section class="card"><h2>난이도</h2>
      <div class="tiers">${[1, 2, 3, 4, 5, 6].map(t => `<button class="tier" data-tier="${t}" aria-pressed="${S.level === t}"><b>${t}단계</b><small>${5 + t * 5}글자 · ${TIER_INFO[t - 1]}</small></button>`).join('')}</div>
    </section>`;
const newNum = () => 1 + Math.floor(Math.random() * 99999);

const TITLE = '어서와 우리의 게임 이야';
const gameIcon = k => `<span class="gico g-${k}">${MG.games[k].icon}</span>`;
const newCode = () => { let c = ''; for (let i = 0; i < 4; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return c; };

// 첫 화면: 열린 방 목록 + 방 만들기
function renderHome() {
  const off = roomState !== 'ok';
  const rooms = S.rooms || [];
  const codeRow = `<div class="row join"><input id="code" class="codein" maxlength="4" placeholder="방 코드" value="${esc(S.code.toUpperCase())}" autocomplete="off" autocapitalize="characters"><button class="btn small" id="joinRoom" ${off ? 'disabled' : ''}>입장</button></div>${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}`;
  const list = rooms.map(r => {
    const G = MG.games[r.k] || MG.games.word;
    const open = S.joinCode === r.code;
    return `<div class="room${open ? ' open' : ''}"><button class="rhead" data-room="${esc(r.code)}">${gameIcon(MG.games[r.k] ? r.k : 'word')}<span class="rt"><b>${esc(r.nm || '이름 없는 방')}</b><small>${esc(G.name)} · ${r.n}/${G.max}명 입장${r.playing ? ' · 게임 중' : ''}</small></span><em>${open ? '닫기' : '입장'}</em></button>${open ? codeRow : ''}</div>`;
  }).join('');
  const empty = S.roomsErr ? `<p class="sub">${esc(S.roomsErr)}</p>` : S.rooms ? '<p class="sub">아직 열린 방이 없어요.<br>아래에서 방을 만들어 보세요!</p>' : '<p class="sub">방 목록을 불러오는 중…</p>';
  const pwaBar = `<div class="pwa-bar"><button class="pwa-btn" id="fsBtn">전체화면</button><button class="pwa-btn hi" id="installBtn">📲 아이콘 만들기</button><button class="pwa-btn" id="speedBtn" aria-label="연출 속도">⏱</button></div>`;
  app.innerHTML = `<div class="menu fit"><div class="menu-in">
    <div class="sharebar">${pwaBar}${SHARE}<button class="bank-btn" id="openRec" type="button" style="margin-left:auto">🏆 기록</button><button class="bank-btn" id="openBank" type="button" style="margin-left:0">🏦 은행</button></div>
    <h1 class="title">${TITLE.split(' ').map(w => `<span>${esc(w)}</span>`).join(' ')}</h1>
    <div style="display:flex;gap:8px;align-items:center"><label class="namebar" style="flex:1"><span>내 이름</span><input id="nick" maxlength="8" placeholder="이름 (8자까지)" value="${esc(S.nick)}"></label>${walletBadgeHTML()}</div>
    <div class="charpick${S.needChar ? ' need' : ''}"><span>${S.needChar ? '캐릭터를 먼저 골라 주세요!' : '캐릭터를 고르세요'}</span><div class="chars">${[0, 1, 2, 3].map(c => `<button class="chb${S.char === c ? ' on' : ''}" data-char="${c}" aria-label="캐릭터 ${c + 1}" aria-pressed="${S.char === c}"><img src="img/emo/${c}-0.webp" alt="" draggable="false"></button>`).join('')}</div></div>
    <section class="card rooms"><h2>방 목록 <small>${rooms.length ? rooms.length + '개' : ''}</small></h2>
      <div class="rlist">${S.joinCode === '*' ? `<div class="room open"><div class="rhead plain"><span class="rt"><b>코드로 들어가기</b><small>친구에게 받은 방 코드 4자리</small></span></div>${codeRow}</div>` : ''}
        ${list || empty}
      </div>
    </section>
    <div class="homebtns"><button class="btn ghost" id="byCode" ${off ? 'disabled' : ''}>코드로 들어가기</button><button class="btn" id="mkRoom" ${off ? 'disabled' : ''}>${roomState === 'wait' ? '연결 확인 중…' : roomState === 'none' ? '연결 안 됨' : '방 만들기'}</button></div>
  </div></div>`;
}

// 방 만들기: 게임 고르기
function renderCreate() {
  const def = (S.nick || '플레이어') + '의 방';
  app.innerHTML = `<div class="menu fit"><div class="menu-in">
    <div class="sharebar"><button class="back" id="toHome">← 처음으로</button>${SHARE}</div>
    <h1 class="title small">게임 고르기</h1>
    <label class="namebar"><span>방 이름</span><input id="rname" maxlength="20" placeholder="${esc(def)}" value="${esc(S.rname)}"></label>
    <div class="games">${Object.keys(MG.games).map(k => { const G = MG.games[k]; if (k === 'mole') return `<button class="gcard locked" type="button" disabled aria-disabled="true">${gameIcon(k)}<b>${G.name}</b><small>${G.desc}</small><span class="soon">업데이트 준비 중</span></button>`; return `<button class="gcard" data-game="${k}">${gameIcon(k)}<b>${G.name}</b><small>${G.desc}</small><em>${G.min === 1 ? '1~' + G.max : G.max === 2 ? '2' : '2~' + G.max}명${k !== 'word' && k !== 'mole' && k !== 'tile' && k !== 'quiz' && k !== 'trip' && !ClubUI.isClub(k) ? ' · 혼자면 컴퓨터와' : ''}</em></button>`; }).join('')}</div>
    ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
  </div></div>`;
}

function optionCard() {
  if (O.kind === 'word') return topicCard() + modeCard(Math.max(2, players().length), true) + dailyCard();
  if (O.kind === 'tile') return tileOptionCard();
  if (O.kind === 'quiz') return QuizUI.optionCard(true);
  if (O.kind === 'trip') return TripUI.optionCard(true);
  if (ClubUI.isClub(O.kind)) return ClubUI.optionCard(true);
  if (O.kind === 'mole') return `<section class="card rulecard"><h2>게임 규칙</h2><p class="sub" style="text-align:left;margin:0">60초 동안 구멍에서 튀어나오는 캐릭터를 눌러 잡으세요. 일반 +1점 · 보너스 +3점 · 방해 -2점(최저 0점). 먼저 잡은 사람에게 점수가 들어가요.</p></section>`;
  if (O.kind === 'bingo') return `<section class="card"><h2>어떻게 할까요?</h2><div class="modes">
      ${[3, 5].map(n => `<button class="mode" data-lines="${n}" aria-pressed="${S.lines === n}"><b>${n}줄 빙고</b><small>${n === 3 ? '빠르게 한 판' : '길게 즐기기'}</small></button>`).join('')}</div></section>`;
  if (O.kind === 'poker') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">최대 6인 · 체크 · 콜 · 하프 · 풀 · 다이!</p></section>`;
  if (O.kind === 'holdem') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">최대 6인 · 내 2장 + 공용 5장 · 체크 · 콜 · 하프 · 풀 · 다이!</p></section>`;
  if (O.kind === 'gostop') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">점 100원. 2인 맞고(7점·피박7장↓), 3인 고스톱(3점·피박5장↓), 4인은 광팔이 포함. 고박·멍따·광박·흔들기·총통 정식 룰!</p></section>`;
  return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">${O.kind === 'omok' ? '흑이 먼저 둬요. 가로, 세로, 대각선으로 다섯 알을 먼저 이으면 이겨요.' : '흑이 먼저 둬요. 상대 돌을 내 돌 사이에 끼우면 뒤집혀요. 끝났을 때 돌이 많은 쪽이 이겨요.'} 판마다 먼저 두는 사람이 바뀌어요.</p></section>`;
}

function renderLobby() {
  const G = MG.games[O.kind], max = G.max;
  const ps = players(), watchers = O ? O.peers.filter(p => !(p.presence.s >= 0)).length : 0;
  const host = O.peers.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
  const hc = host && !host.sameTab && host.presence.c;
  const hostText = !hc ? '방장이 시작하면 바로 게임이 열려요.' : O.kind === 'word' ? `방장이 고른 것: ${hc.mode === 'race' ? '먼저 풀기 · 판돈 ' + (+hc.stake || 1000).toLocaleString('ko-KR') + '원' : '함께 풀기'}` : O.kind === 'tile' ? `방장이 고른 것: ${hc.mode === 'race' ? '겨루기 · 판돈 ' + (+hc.stake || 1000).toLocaleString('ko-KR') + '원' : '같이하기'} · ${(TileGame.LEVELS[+hc.tlv] || TileGame.LEVELS[2]).name}` : O.kind === 'bingo' ? `방장이 고른 것: ${+hc.lines === 5 ? 5 : 3}줄 빙고` : '방장이 시작하면 바로 게임이 열려요.';
  app.innerHTML = `<div class="menu fit lob-${O.kind}${O.kind === 'trip' || ClubUI.isClub(O.kind) ? ' lob-quiz' : ''}${S.pickGame ? ' picking' : ''}"><div class="menu-in">
    <div class="sharebar"><button class="back" id="leave">← 방 나가기</button>${SHARE}</div>
    <div class="rtitle">${gameIcon(O.kind)}<span><b>${esc(O.rname || G.name)}</b><small>${esc(G.name)}${ps.length > max ? ` · 이 게임은 ${max}명까지, 나머지는 구경` : ''}</small></span>${O.host ? `<button class="swbtn" id="swGame">${S.pickGame ? '닫기' : '게임 바꾸기'}</button>` : ''}</div>
    ${O.host && S.pickGame ? `<div class="gamerow">${Object.keys(MG.games).map(k => k === 'mole' ? `<button class="gsw locked" type="button" disabled>${gameIcon(k)}<small>준비 중</small></button>` : `<button class="gsw${k === O.kind ? ' on' : ''}" data-switch="${k}">${gameIcon(k)}<small>${MG.games[k].name}</small></button>`).join('')}</div>` : ''}
    <section class="card"><h2>방 코드 <small>(비밀번호)</small></h2>
      <div class="codebox">${O.code.toUpperCase().split('').map(ch => `<span>${esc(ch)}</span>`).join('')}<button class="hint" id="copy">복사</button></div>
      ${STANDALONE ? '<button class="btn small" id="copyLink" style="width:100%;margin-top:10px">초대 링크 복사</button>' : ''}
    </section>
    <section class="card"><h2>참가자 ${ps.length}명 <small>(최대 ${max}명)</small></h2>
      <div class="plist">${(O.kind === 'mole' ? [0, 1] : [0, 1, 2, 3]).map(s => { const p = ps.find(p => p.presence.s === s); return `<div class="pl${p ? '' : ' empty'}" style="--pc:${COLORS[s]}"><i></i><span>${p ? (p.sameTab ? `<button class="namebtn" id="openProfile" type="button">${esc(nameOf(s))}</button>` : esc(nameOf(s))) : '빈자리'}</span>${p && p.sameTab ? '<em>나</em>' : ''}${p && p.presence.h ? '<em>방장</em>' : ''}</div>`; }).join('')}</div>
      ${O.host && O.kind !== 'mole' && (O.kind === 'quiz' ? ps.length > 1 && QuizUI.staked() : O.kind === 'trip' ? ps.length > 1 && TripUI.staked() : ClubUI.isClub(O.kind) ? ps.length > 1 && ClubUI.staked() : (O.kind !== 'word' && O.kind !== 'tile') || (S.mode === 'race' && (O.kind === 'word' || ps.length > 1))) ? (() => {
        const sr = econ() ? econ().stakeRule(O.kind) : { def: 1000, min: 1000, max: 10000, step: 1000, label: '판돈' };
        const maxCpu = Math.max(0, max - ps.length);
        const curCpu = Math.max(ps.length < 2 ? 1 : 0, Math.min(maxCpu, S.cpuAdd || 0));
        return `${O.kind === 'word' || O.kind === 'tile' || O.kind === 'quiz' || O.kind === 'trip' || ClubUI.isClub(O.kind) ? '' : `<div class="cpu-row"><span>컴퓨터 추가 (최대 ${max}인)</span><div class="cpu-ctrl"><button data-cpu-add="-1" ${curCpu <= (ps.length < 2 ? 1 : 0) ? 'disabled' : ''}>－</button><output>${curCpu}명</output><button data-cpu-add="1" ${curCpu >= maxCpu ? 'disabled' : ''}>＋</button></div></div>`}
          <div class="stake-row"><span>${sr.label}</span><div class="stake-ctrl"><button data-stake="-1">－</button><output>${stakeOf(O.kind).toLocaleString('ko-KR')}원</output><button data-stake="1">＋</button></div></div>`;
      })() : ''}
      ${O.kind === 'mole' ? '<p class="sub">두더지 잡기는 업데이트 준비 중이에요. 방장이 [게임 바꾸기]로 다른 게임을 골라 주세요.</p>' : ''}
      ${O.host && O.kind === 'bingo' ? '<p class="sub">빙고는 승자가 판돈 전체(참가자 수 × 판돈)를 가져가요. 예) 3명 · 10만원 → 30만원</p>' : ''}
      ${O.host && O.kind === 'word' && S.mode !== 'race' ? '<p class="sub">함께 풀기는 맞힌 낱말 글자수 × 10,000원이 적립돼요.</p>' : ''}
      ${!O.ready ? '<p class="sub">자리를 정하는 중…</p>' : O.slot < 0 ? '<p class="sub">자리가 다 찼어요. 구경만 할 수 있어요.</p>' : ''}
      ${watchers ? `<p class="sub">구경하는 사람 ${watchers}명</p>` : ''}
    </section>
    ${O.host ? optionCard() + `<button class="btn" id="hostGo" ${O.kind === 'mole' ? 'disabled style="background:#9aa0a6;color:#fff;cursor:not-allowed;opacity:.75"' : ''}>${O.kind === 'mole' ? '업데이트 준비 중' : '다함께 시작'}</button>${O.kind === 'mole' ? '' : G.min > 1 && ps.length < 2 ? '<p class="sub light">혼자 시작하면 컴퓨터와 둬요.</p>' : ''}`
      : O.kind === 'quiz' ? QuizUI.optionCard(false) : O.kind === 'trip' ? TripUI.optionCard(false) : ClubUI.isClub(O.kind) ? ClubUI.optionCard(false) : `<section class="card"><h2>방장을 기다리는 중</h2><p class="sub" style="text-align:left;margin:0">${hostText}</p></section>`}
  </div></div>`;
  if (O.kind === 'quiz') QuizUI.sheets();
  if (O.kind === 'trip') TripUI.sheets();
  if (ClubUI.isClub(O.kind)) ClubUI.sheets();
}

// 오목 · 오셀로 · 빙고 화면
function renderMini() {
  const m = O.mg, G = MG.games[m.spec.kind], st = m.st, pl = m.spec.pl;
  const mySide = pl.indexOf(O.slot);
  const turnSlot = st.over ? -1 : pl[st.turn];
  // 턴 타이머(표시 전용): 차례가 바뀐 시각을 이 기기에서 기록해 남은 시간 게이지와 "고민 중..."을 보여 준다
  const tKey = st.over ? '' : st.turn + ':' + m.moves.length;
  if (m.turnKey !== tKey) { m.turnKey = tKey; m.turnAt = Date.now(); }
  // 게이지는 차례인 사람의 프로필(.tgauge)에 그려지고, 다시 그려도 이어지도록 경과 시간을 음수 지연으로 넘긴다
  const tStyle = `--tsec:${TURN_SEC}s;--tdelay:-${Math.min(TURN_SEC, (Date.now() - m.turnAt) / 1000).toFixed(2)}s`;
  const rows = pl.map((s, i) => {
    let v = '';
    if (m.spec.kind === 'othello') v = st.count[i] + '개';
    else if (m.spec.kind === 'bingo') v = st.lines[i] + '/' + st.goal + '줄';
    else if (G.rowVal) v = G.rowVal(st, i);
    if (s === turnSlot && s !== O.slot) v = (v ? v + ' · ' : '') + '고민 중...';
    return `<div class="pr${s === turnSlot ? ' turn' : ''}" style="--pc:${colorOf(s)}">${s === turnSlot ? '<i class="tgauge"></i>' : ''}${m.spec.kind === 'omok' || m.spec.kind === 'othello' ? `<i class="st${i}"></i>` : '<i class="dot"></i>'}<span>${s === O.slot ? `<button class="namebtn" id="openProfile" type="button">${esc(nameOf(s))}(나)</button>` : esc(nameOf(s))}${brOfSlot(s) ? `<em class="br-mini">파산${brOfSlot(s)}</em>` : ''}${G.side(i) ? ' · ' + G.side(i) : ''}</span>${v ? `<b>${v}</b>` : ''}${s === turnSlot ? '<em>차례</em>' : ''}</div>`;
  }).join('');
  const gone = pl.filter(s => !isCpu(s) && !players().some(p => p.presence.s === s));
  let msg;
  if (st.over) msg = st.resigned >= 0 ? `${nameOf(pl[st.resigned])} 기권! ${st.winners.map(nameOf).join(', ')} 승리!` : st.winners.length ? st.winners.map(nameOf).join(', ') + ' 승리!' : '무승부!';
  else if (gone.length) msg = `${gone.map(nameOf).join(', ')}님이 나갔어요.`;
  else if (turnSlot === O.slot) msg = m.spec.kind === 'bingo' ? '내 차례예요. 부를 숫자를 누르세요!' : st.passed ? '상대가 둘 곳이 없어서 한 번 더 둬요!' : '내 차례예요!';
  else msg = mySide < 0 ? '구경하는 중이에요.' : `${nameOf(turnSlot)} 차례예요…`;
  if (!st.over && !gone.length && G.msg) msg = G.msg(st, m.spec, mySide, nameOf) || msg;
  const last = O.chat.slice(-2);
  if (typeof G.table === 'function') {
    // 카드 게임: 테이블 화면을 통째로 그린다
    const lc = O.chat[O.chat.length - 1];
    const hwFx = m.spec.kind === 'gostop' && window.HwMotion;
    if (hwFx) HwMotion.snap(m.spec.gid);
    app.innerHTML = `<div class="top slim"><button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
      <h1>${G.name}</h1><button class="chatmini" id="chatOpen2">${lc ? `<b style="color:${lc.slot >= 0 ? COLORS[lc.slot] : 'inherit'}">${esc(lc.me ? '나' : lc.name)}</b> ${esc(chatText(lc.text))}` : '채팅'}</button>${sndBtn()}</div>
      <div class="tbl tbl-${m.spec.kind}" style="${tStyle}">${G.table(st, m.spec, mySide, { nameOf, colorOf, debtOf: debtOfSlot, brOf: brOfSlot, msg, newBoardFrom: m.newBoardFrom, newHandFrom: m.newHandFrom, deckPulse: m.deckPulse, choose: m.choose })}</div>`;
    if (hwFx) {
      const cue = m.hwCue; m.hwCue = null;
      const ch = cue ? cue.char : st.lastEv ? charOfSlot(pl[st.lastEv.who]) : 0;
      HwMotion.play(st, cue, { gid: m.spec.gid, sfx: sfx(), say: (k, x) => voice()?.say(k, ch, x), speak: t => voice()?.speak(t, ch) });
    }
    // 새 판 시작 시 카드 뭉치에서 나누어 주는 모션 (한 번만 실행)
    if (m.dealtGid !== m.spec.gid && (m.spec.kind === 'poker' || m.spec.kind === 'holdem') && !st.over && m.moves.length === 0) {
      m.dealtGid = m.spec.gid;
      setTimeout(() => dealCardsFX(m.spec.kind === 'holdem' ? 2 : 3, false), 140);
    }
  } else {
    const isBoard = m.spec.kind === 'omok'; // 확인 바는 오목만 (오셀로는 원클릭 착수)
    const myTurn = !st.over && turnSlot === O.slot;
    const hasPending = isBoard && myTurn && m.pending >= 0;
    const sideN = m.spec.kind === 'omok' ? 15 : 8;
    const pLab = hasPending ? `${Math.floor(m.pending / sideN) + 1}행 ${(m.pending % sideN) + 1}열` : '';
    // 고정 높이 확인 바: 선택 전/후 레이아웃 높이가 절대 변하지 않아 오목판이 작아지지 않음!
    const confirmUI = isBoard ? `<div class="confirmbar">
      <button class="btn ok" data-confirm="1" ${hasPending ? '' : 'disabled'}>${hasPending ? `여기 놓기 확인 (${pLab})` : myTurn ? '둘 곳을 눌러 주세요' : '상대 차례입니다'}</button>
      ${myTurn && hasPending ? '<button class="btn cancel" data-confirm="0">취소</button>' : ''}
      ${!st.over && mySide >= 0 ? '<button class="btn resign" id="resignBtn">기권</button>' : ''}
    </div><p class="lift-hint">${hasPending ? '돌이 들려 있어요! 다른 곳을 누르면 이동 · 확인을 누르면 착수' : (myTurn ? '칸을 한 번 누르면 돌이 들어 올려집니다' : ' ')}</p>`
      : m.spec.kind === 'othello' && !st.over && mySide >= 0 ? '<div class="confirmbar oth-only"><button class="btn resign" id="resignBtn">기권</button></div>' : '';
    app.innerHTML = `<div class="top"><button class="home" id="home" aria-label="대기실로"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
      <h1>${G.name}${m.spec.kind === 'bingo' ? ' · ' + st.goal + '줄' : ''}</h1>${m.spec.kind === 'bingo' && st.last ? `<span class="time">${st.last}</span>` : ''}${sndBtn()}</div>
      <div class="mgwrap" style="${tStyle}"><div class="mgpanel">
        <div class="prs${G.rowVal ? ' col' : ''}">${rows}</div>
        <p class="mgmsg${turnSlot === O.slot ? ' mine' : ''}">${esc(msg)}</p>
        <div class="mgbox" id="mgbox">${G.view(st, m.spec, mySide, nameOf, colorOf, { pending: m.pending, lifted: m.lifted, flipped: m.flipped, bingoHit: m.bingoHit })}</div>
        ${confirmUI}
        ${m.spec.kind === 'bingo' && st.called.size ? `<p class="called">부른 숫자: ${[...st.called].join(', ')}</p>` : ''}
        <button class="chatline" id="chatOpen2">${last.length ? last.map(x => `<div style="--pc:${x.slot >= 0 ? COLORS[x.slot] : 'var(--muted)'}"><b>${esc(x.me ? '나' : x.name)}</b> ${esc(chatText(x.text))}</div>`).join('') : '<div class="dim">채팅을 누르면 메시지를 보낼 수 있어요</div>'}</button>
      </div></div>`;
  }
  const box = document.getElementById('mgbox');
  if (box) {
    const reserve = (m.spec.kind === 'omok' || m.spec.kind === 'othello') ? 176 : 95;
    const side = Math.floor(Math.min(box.clientWidth, Math.max(200, innerHeight - box.getBoundingClientRect().top - reserve)));
    box.style.setProperty('--bs', side + 'px');
  }
  // 카드게임 결과 무대: 승자의 패가 원래 자리에서 중앙으로, (내가 졌다면) 내 패는 하단에서 서서히 커진다
  let stageHTML = '';
  if (st.over && typeof G.stage === 'function') {
    stageHTML = G.stage(st, m.spec, mySide, { nameOf, colorOf, avatarOf: (s, mood) => econ() ? econ().renderAvatar(charOfSlot(s), lookOfSlot(s), mood, '', '') : '' });
  }
  if (st.over && !m.shown) {
    const stageDelay = fxms(m.spec.kind === 'gostop' ? gsEndMs(m) : 700), stageDur = fxms(1500);
    if (stageHTML && !m.stageOn && !m.stageT) m.stageT = setTimeout(() => { if (O && O.mg === m) { m.stageOn = true; m.stageStart = Date.now(); render(); } }, stageDelay);
    m.shownT = m.shownT || setTimeout(() => { if (O && O.mg === m) { m.shown = true; render(); } }, stageHTML ? stageDelay + stageDur + fxms(1800) : fxms(1500));
  }
  if (m.stageOn && !m.shown && stageHTML) {
    app.insertAdjacentHTML('beforeend', `<div class="stage-ov">${stageHTML}</div>`);
    playStage(m, mySide);
  }
  if (m.shown && !m.dismissed) {
    const isHost = O.host;
    const sub = G.resultSub ? G.resultSub(st, m.spec, nameOf) : m.spec.kind === 'othello' ? `흑 ${st.count[0]} : 백 ${st.count[1]}` : m.spec.kind === 'bingo' ? `${st.called.size}개 불렀어요` : `${st.n}수`;
    const resKind = pl.includes(O.slot) ? (st.winners.includes(O.slot) ? 'win' : st.winners.length ? 'lose' : 'draw') : null;
    if (resKind && !m.resultSfx) { m.resultSfx = true; playResultFX(resKind, myChar()); }
    const myDelta = O.lastEnd && O.lastEnd.gid === m.spec.gid && mySide >= 0 ? O.lastEnd.deltas[mySide] : (st.delta && mySide >= 0 ? st.delta[mySide] : 0);
    const castHTML = resKind && econ() ? renderResultCast(pl, O.slot, resKind, st.winners) : '';
    const gwin = resKind === 'win' && typeof G.winHead === 'function' && window.HwFX; // 고스톱 승리: 나무 간판 + 금화
    app.insertAdjacentHTML('beforeend', `<div class="modal${gwin ? ' gwin' : m.spec.kind === 'gostop' ? ' glose' : ''}">${gwin ? HwFX.stacks() : ''}<div class="res">${gwin ? G.winHead(st, mySide) : resKind ? banner(resKind, myChar()) : ''}${stageHTML ? `<div class="res-stage">${stageHTML}</div>` : ''}${castHTML}
      ${mySide >= 0 && !gwin ? `<p class="amt ${myDelta >= 0 ? 'plus' : 'minus'}">${myDelta >= 0 ? '+' : '-'}${Math.abs(myDelta).toLocaleString('ko-KR')}원</p>` : ''}<h2>${esc(msg)}</h2><p class="sub">${sub}</p>

      ${isHost ? '' : '<p class="sub">방장이 한 판 더를 누르면 바로 시작해요.</p>'}
      <div class="btns" style="margin-top:14px"><button class="btn ghost" id="home">대기실</button>${isHost ? '<button class="btn" id="hostGo">한 판 더</button>' : '<button class="btn ghost" id="seeBoard">판 보기</button>'}</div></div></div>`);
    if (gwin) { HwFX.coins(m.spec.gid); HwFX.count(m.spec.gid); }
  }
}

function playStage(m, mySide) {
  const ov = document.querySelector('.stage-ov');
  if (!ov) return;
  const dur = fxms(1500), elapsed = Date.now() - (m.stageStart || Date.now());
  if (elapsed >= dur) return; // 이미 끝난 연출은 다시 하지 않는다 (다시 그려질 때)
  const kind = m.spec.kind, st = m.st;
  ov.querySelectorAll('.rhand').forEach(el => {
    const win = el.classList.contains('win'), fr = el.getBoundingClientRect();
    let kf;
    if (win) {
      const si = +el.dataset.seat;
      let src = null;
      if (kind === 'gostop') {
        if (si === mySide) src = document.querySelector('.gbottom .gpanel');
        else src = document.querySelectorAll('.gopps .gpanel')[st.act.filter(i => i !== mySide).indexOf(si)];
      } else src = document.querySelector(`.tbl [data-seat="${si}"]`);
      const sr = src ? src.getBoundingClientRect() : null;
      const dx = sr ? sr.left + sr.width / 2 - (fr.left + fr.width / 2) : 0, dy = sr ? sr.top + sr.height / 2 - (fr.top + fr.height / 2) : 0;
      el.style.transformOrigin = '50% 50%';
      kf = [{ transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: .35 }, { transform: 'none', opacity: 1 }];
    } else { // 내 패: 화면 하단 제자리에서 서서히 커진다
      el.style.transformOrigin = '50% 100%';
      kf = [{ transform: 'scale(.25)', opacity: .35 }, { transform: 'none', opacity: 1 }];
    }
    try { const a = el.animate(kf, { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' }); a.currentTime = elapsed; } catch {}
  });
}

function stageLayout(n) {
  const wide = innerWidth > innerHeight * 1.1;
  if (n === 1) return [1, 1];
  if (n === 2) return wide ? [2, 1] : [1, 2];
  if (n === 3) return wide ? [3, 1] : [2, 2];
  return [2, 2];
}

function renderGame() {
  const g = S.game;
  if (!P || P.level !== g.level || P.num !== g.num || (P.topic || '') !== (g.topic || '')) P = makePuzzle(g.level, g.num, g.topic || '');
  const coop = g.mode === 'coop', single = coop || g.online;
  const [cols, rows] = single ? [1, 1] : stageLayout(g.boards.length);
  const n = g.online ? players().length : S.count;
  const label = (coop ? (n === 1 ? '혼자 풀기' : '함께 풀기') : (n === 1 ? '시간 재기' : '먼저 풀기'));
  let bottom = '';
  if (false) {
    const b = g.boards[0];
    bottom = `<div class="players">${players().map(p => { const s = p.presence.s; const sc = scoreOf(b, s); return `<div class="chip" aria-pressed="${p.sameTab}" style="--pc:${COLORS[s]}"><i></i><span>${esc(nameOf(s))}${p.sameTab ? ' (나)' : ''}</span><em>${sc}</em></div>`; }).join('')}</div>`;
  } else if (coop && !g.online && S.count > 1) {
    bottom = `<div class="players">${S.names.slice(0, S.count).map((nm, i) => `<button class="chip" data-turn="${i}" aria-pressed="${g.turn === i}" style="--pc:${COLORS[i]}"><i></i><span>${esc(nm)}</span><em>${scoreOf(g.boards[0], i)}</em></button>`).join('')}
      <label class="turnopt"><input type="checkbox" id="auto2" ${S.auto ? 'checked' : ''}>차례대로</label></div>`;
  }
  const strip = false ? `<div class="strip">${raceRows().map(r => `<div class="st" style="--pc:${COLORS[r.slot]}"><span>${esc(r.name)}${r.me ? ' (나)' : ''}</span><div class="tr"><div style="width:${(1 - r.left / Math.max(1, blankTotal())) * 100}%"></div></div><b>${r.ms ? fmt(r.ms) : r.left}</b></div>`).join('')}</div>` : '';
  const keepScroll = [...document.querySelectorAll('.gridwrap')].map(g => [g.scrollLeft, g.scrollTop]);
  app.innerHTML = `<div class="top"><button class="home" id="home" aria-label="${g.online ? '대기실로' : '처음 화면'}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
    <h1>${label} · ${g.end ? (g.clearNo || 1) : ((S.clears && S.clears[clearKey(g)]) || 0) + 1}판째</h1><span class="time" id="time">${fmt((g.end || Date.now()) - g.start)}</span>${sndBtn()}</div>
    ${strip}
    <div class="stage" id="stage" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">
      ${g.boards.map((b, bi) => panelHTML(b, bi, S.flip && !single && rows > 1 && bi < cols)).join('')}
    </div>
    ${bottom}`;
  layout();
  document.querySelectorAll('.gridwrap').forEach((g, i) => { if (keepScroll[i]) { g.scrollLeft = keepScroll[i][0]; g.scrollTop = keepScroll[i][1]; } });
}

function panelHTML(b, bi, flip) {
  const g = S.game, coop = g.mode === 'coop';
  const mine = g.online ? O.slot : coop ? g.turn : b.owner;
  const pc = mine >= 0 ? COLORS[mine] : 'var(--ink)';
  let name;
  if (g.online) name = O.slot < 0 ? '구경 중' : esc(nameOf(O.slot)) + ' (나)';
  else name = coop ? (S.count > 1 ? esc(S.names[g.turn]) + ' 차례' : esc(S.names[0])) : esc(S.names[b.owner]);
  const bad = new Set(), won = {};
  P.words.forEach((_, wi) => {
    if (!wordFull(b, wi) || isHeld(b, wi)) return;
    if (wordRight(b, wi)) won[wi] = pcolor(solverOf(b, wi));
    else wordCells(wi).forEach(c => bad.add(key(c.r, c.c)));
  });
  const sw = selWord(b), hlSet = new Set(sw != null ? wordCells(sw).map(c => key(c.r, c.c)) : []);
  const used = usedTiles(b);
  const map = {}; P.cells.forEach(c => { map[key(c.r, c.c)] = c; });
  let cells = '';
  for (let r = 0; r < P.rows; r++) for (let c = 0; c < P.cols; c++) {
    const k = key(r, c), x = map[k];
    if (!x) { cells += '<div></div>'; continue; }
    if (g.reveal && !b.doneAt && !x.given && letter(b, x) !== x.ch) { cells += `<div class="cell tl reveal" data-k="${k}">${esc(x.ch)}</div>`; continue; } // 1등이 나오면 정답 공개
    const e = entry(b, k);
    let st = bad.has(k) && !x.given ? ' bad' : '', wv = '';
    const cH = won[wordDir(x, 0)], cV = won[wordDir(x, 1)];
    if (cH || cV) { st += ' won'; wv = `--w1:${cH || cV};`; if (cH && cV && cH !== cV) { st += ' split'; wv = `--w1:${cH};--w2:${cV};`; } }
    if (hlSet.has(k)) st += ' hl';
    if (x.given) cells += `<div class="cell tl${st}" data-k="${k}" style="${wv}">${esc(x.ch)}</div>`;
    else if (e) {
      const pc = e.p === 'h' ? 'var(--hint)' : COLORS[e.p];
      cells += `<button class="cell tl put${st}${e.p === 'h' ? ' hinted' : ''}${b.sel === k ? ' sel' : ''}" data-cell="${k}" data-b="${bi}" data-k="${k}" style="--lc:${pc};${wv}" aria-label="${esc(P.tray[e.ti])}">${esc(P.tray[e.ti])}</button>`;
    } else cells += `<button class="cell slot${hlSet.has(k) ? ' hl' : ''}${b.sel === k ? ' sel' : ''}" data-cell="${k}" data-b="${bi}" data-k="${k}" aria-label="빈칸"></button>`;
  }
  let finish = '';
  if (!coop && b.doneAt) {
    if (g.online) { const rank = raceRows().findIndex(r => r.me); finish = `<div class="finish"><b>${rank + 1}등!</b><span>${fmt(b.doneAt - g.start)} · 다른 사람을 기다리는 중</span></div>`; }
    else { const rank = g.finishOrder.indexOf(bi); finish = `<div class="finish"><b>${rank + 1}등!</b><span>${fmt(b.doneAt - g.start)}</span></div>`; }
  }
  if (!coop && b.out && !g.reveal) finish = `<div class="finish"><b>💔 탈락</b><span>하트를 다 썼어요 · 다른 사람을 기다리는 중</span></div>`;
  if (!coop && g.reveal && !b.doneAt) finish = `<div class="revbanner"><b>${g.winner >= 0 ? esc(nameOf(g.winner)) + ' 1등!' : '모두 탈락'}</b><span>정답을 공개했어요</span></div>`;
  if (coop && g.failed) finish = `<div class="revbanner"><b>💔 하트를 다 썼어요</b><span>정답을 공개했어요</span></div>`;
  const hl = hintsLeft(b);
  // 하트 (주제 라운드만)
  const hearts = g.topic ? `<span class="hearts" aria-label="남은 하트 ${heartsLeft(b)}개">${Array.from({ length: HEARTS }, (_, i) => i < heartsLeft(b) ? '❤️' : '🤍').join('')}</span>` : '';
  // 입력창(글자 블록) 바로 위에 고정되는 현재 낱말 안내 바
  const swd = sw != null ? P.words[sw] : null;
  const wordbar = `<div class="wordbar">${swd ? `<b class="wdir">${swd.d ? '세로 ↓' : '가로 →'}</b><span>${swd.cells.length}글자 낱말${hlSet.size && [...hlSet].some(k => map[k] && map[k].words.length > 1) ? ' · 교차 칸 다시 누르면 ↔' : ''}</span>` : '<span>빈칸을 눌러 낱말을 고르세요</span>'}${g.topic ? `<em>${TOPIC_ICON[g.topic] || ''} ${esc(g.topic)}</em>` : ''}${coop && b.streak >= 2 ? `<em class="combo">🔥${b.streak}연속</em>` : ''}</div>`;
  return `<section class="panel pz${flip ? ' flip' : ''}${g.topic ? ' topic' : ''}" data-panel="${bi}" style="--pc:${pc};--sc:${pc}">
    <div class="ph">${g.online ? `<span class="who ppl">${players().map(p => `<span class="pp1${p.sameTab ? ' me' : ''}" style="--pc:${COLORS[p.presence.s]}"><i></i>${esc(nameOf(p.presence.s))}</span>`).join('')}${O.slot < 0 ? '<span class="pp1">구경 중</span>' : ''}</span>` : `<span class="who">${name}</span>`}<button class="zb" data-zoom="-1" aria-label="칸 작게">－</button><button class="zb fit" data-zoom="0" aria-label="화면 맞춤">맞춤</button><button class="zb" data-zoom="1" aria-label="칸 크게">＋</button>${hearts}<button class="hint" data-hint="${bi}" ${hl && !b.doneAt && !b.out ? '' : 'disabled'}>힌트 ${hl}${g.topic && g.online && HINT_COST[g.mode] ? `<small> -${HINT_COST[g.mode] / 1000}천</small>` : ''}</button></div>
    ${g.topic ? `<div class="tbadge">${TOPIC_ICON[g.topic] || '🏷️'} ${esc(g.topic)}</div>` : ''}
    <div class="gridwrap"><div class="grid" style="grid-template-columns:repeat(${P.cols},var(--cell))">${cells}</div></div>
    ${wordbar}
    <div class="tray">${P.tray.map((ch, i) => `<button class="tile${used.has(i) ? ' used' : ''}" data-tile="${i}" data-b="${bi}">${esc(ch)}</button>`).join('')}</div>
    ${b.help ? `<div class="dirhelp"><b>${esc(b.help)}</b>${b.helpSub ? `<small>${esc(b.helpSub)}</small>` : ''}</div>` : ''}
    ${finish}
  </section>`;
}

// 온라인: 위쪽에 "이름(나) : 숫자" 목록과 최근 채팅 2줄
function infoHTML(b) {
  const g = S.game;
  const rows = g.mode === 'coop'
    ? players().map(p => ({ slot: p.presence.s, me: p.sameTab, v: scoreOf(b, p.presence.s) }))
    : raceRows().map(r => ({ slot: r.slot, me: r.me, v: r.ms ? fmt(r.ms) + ' 완료' : '남은 칸 ' + r.left }));
  rows.sort((a, z) => (z.me ? 1 : 0) - (a.me ? 1 : 0));
  const last = O ? O.chat.slice(-2) : [];
  return `<div class="info">
    <div class="scores">${rows.map(r => `<div style="--pc:${COLORS[r.slot]}"><i></i><span>${esc(nameOf(r.slot))}${r.me ? '(나)' : ''}</span> : <b>${esc(r.v)}</b></div>`).join('')}</div>
    <button class="chatline" id="chatOpen2">${last.length ? last.map(m => `<div style="--pc:${m.slot >= 0 ? COLORS[m.slot] : 'var(--muted)'}"><b>${esc(m.me ? '나' : m.name)}</b> ${esc(m.text)}</div>`).join('') : '<div class="dim">채팅을 누르면 메시지를 보낼 수 있어요</div>'}</button>
  </div>`;
}

function layout() {
  document.querySelectorAll('.panel').forEach(p => {
    const W = p.clientWidth, H = p.clientHeight, n = P.tray.length;
    // 하단 타일 영역을 깔끔하고 넉넉하게 확보하면서, 퍼즐판이 화면에 크게 꽉 차도록 자동 맞춤 (스크롤 불필요!)
    let t = Math.min(62, Math.max(34, Math.floor((W - 22) / 6) - 6));
    const trayH = t => Math.ceil(n / Math.max(1, Math.floor((W - 16) / (t + 6)))) * (t + 6) + 20;
    while (t > 30 && trayH(t) > H * 0.34) t -= 2;
    const gh = Math.max(120, H - 42 - 34 - (p.classList.contains('topic') ? 38 : 0) - trayH(t) - 16); // 34: 낱말 안내 바 · 38: 주제 배지
    const gw = Math.max(120, W - 12);
    const big = P.rows <= 7 && P.cols <= 7; // 주제 라운드의 작은 판은 칸과 글자를 더 크게
    const fit = Math.max(22, Math.min(big ? 112 : 86, Math.floor(Math.min(gw / (P.cols * 1.07), gh / (P.rows * 1.07)))));
    const cell = Math.max(20, Math.min(big ? 124 : 108, Math.round(fit * (S.zoom || 1))));
    p.style.setProperty('--cell', cell + 'px');
    p.style.setProperty('--tile', t + 'px');
  });
}

function applyFx(fx) {
  const p = document.querySelector(`[data-panel="${fx.bi}"]`);
  if (!p) return;
  (fx.pop || []).forEach(k => p.querySelector(`[data-k="${k}"]`)?.classList.add('pop'));
  (fx.bad || []).forEach(k => p.querySelector(`[data-k="${k}"]`)?.classList.add('shake'));
}

function renderResult() {
  const g = S.game, total = blankTotal();
  let body;
  if (g.mode === 'coop') {
    const b = g.boards[0];
    let names, score, miss, used;
    if (g.online) {
      const ps = players();
      names = ps.map(p => [p.presence.s, nameOf(p.presence.s)]);
      score = s => scoreOf(b, s);
      miss = b.mistakes + gamePeers().reduce((a, p) => a + (+p.presence.m || 0), 0);
      used = HINTS - hintsLeft(b);
    } else {
      names = S.names.slice(0, S.count).map((nm, i) => [i, nm]);
      score = s => scoreOf(b, s);
      miss = g.miss.reduce((a, x) => a + x, 0); used = HINTS - b.hints;
    }
    const stars = g.failed ? 0 : miss + used === 0 ? 3 : miss + used <= 3 ? 2 : 1;
    const max = Math.max(1, ...names.map(([s]) => score(s)));
    body = `<h2>${g.failed ? '아쉬워요! 하트를 다 썼어요' : '클리어!'}</h2>${g.topic ? `<p class="sub">${TOPIC_ICON[g.topic] || ''} ${esc(g.topic)} 라운드${g.hintCost ? ' · 힌트 -' + g.hintCost.toLocaleString('ko-KR') + '원' : ''}</p>` : ''}<p class="sub">${fmt(g.end - g.start)} · 실수 ${miss} · 힌트 ${used}</p>
      ${g.earned ? `<p class="amt ${g.earned > 0 ? 'plus' : 'minus'}">${wonStr(g.earned)} ${g.earned > 0 ? '적립' : ''}</p>` : ''}
      <div class="stars">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</div>
      ${names.length > 1 ? `<div class="bars">${names.map(([s, nm]) => `<div class="bar" style="--pc:${COLORS[s]}"><span class="nm">${esc(nm)}</span><span class="tr"><div style="width:${score(s) / max * 100}%"></div></span><span class="v">${score(s)}자</span></div>`).join('')}</div>` : ''}`;
  } else if (g.online) {
    const rows = raceRows();
    const wname = g.winner >= 0 ? nameOf(g.winner) : (rows[0] ? rows[0].name : '');
    body = `<h2>${g.allOut ? '모두 하트를 다 썼어요' : esc(wname) + ' 승리!'}</h2><p class="sub">빈칸 ${total}개${g.stake ? ` · 판돈 ${g.stake.toLocaleString('ko-KR')}원` : ''}</p>
      ${g.delta ? `<p class="amt ${g.delta >= 0 ? 'plus' : 'minus'}">${g.delta >= 0 ? '+' : '-'}${Math.abs(g.delta).toLocaleString('ko-KR')}원</p>` : ''}
      ${rows.map((r, i) => `<div class="rank" style="--pc:${COLORS[r.slot]}"><b>${r.ms ? i + 1 : '-'}</b><span>${esc(r.name)}${r.me ? ' (나)' : ''}</span><small>${r.ms ? fmt(r.ms) : r.out ? '💔 탈락' : '남은 칸 ' + r.left}<br>실수 ${r.miss} · 힌트 ${r.hints}</small></div>`).join('')}`;
  } else {
    const order = g.finishOrder.concat(g.boards.map((_, i) => i).filter(i => !g.finishOrder.includes(i)));
    if (S.count === 1) {
      const t = g.end - g.start, k = 'tbest' + g.level, best = store.get(k, 0);
      if (!best || t < best) store.set(k, t);
      body = `<h2>클리어!</h2><p class="sub">이번 기록</p><div class="stars" style="letter-spacing:0">${fmt(t)}</div>
        <p class="sub">${!best || t < best ? '새 최고 기록이에요!' : '최고 기록 ' + fmt(best)} · 실수 ${g.boards[0].mistakes}</p>`;
    } else {
      body = `<h2>${esc(S.names[g.boards[order[0]].owner])} 승리!</h2><p class="sub">빈칸 ${total}개</p>
        ${order.map((bi, r) => { const b = g.boards[bi]; return `<div class="rank" style="--pc:${COLORS[b.owner]}"><b>${b.doneAt ? r + 1 : '-'}</b><span>${esc(S.names[b.owner])}</span><small>${b.doneAt ? fmt(b.doneAt - g.start) : '남은 칸 ' + leftCount(b)}<br>실수 ${b.mistakes} · 힌트 ${HINTS - b.hints}</small></div>`; }).join('')}`;
    }
  }
  const no = g.clearNo || 1;
  const prog = g.failed || g.allOut ? '' : `<p class="sub">${no}번째 클리어!</p>`;
  const isHost = !g.online || (O && O.host);
  const home = `<button class="btn ghost" id="home">${g.online ? '대기실' : '처음으로'}</button>`;
  const btns = !isHost ? home : home + '<button class="btn" id="fresh">다음 문제</button>';
  const wait = isHost ? '' : '<p class="sub">방장이 다음 판을 고르면 바로 시작해요.</p>';
  body += prog + resultExtras(g);
  let resKind = 'win';
  if (g.online && O.slot >= 0) {
    let castHTML = '';
    if (g.mode !== 'coop') {
      const rows = raceRows();
      const wslot = g.winner >= 0 ? g.winner : (rows[0] ? rows[0].slot : -1);
      resKind = g.allOut ? 'draw' : wslot === O.slot ? 'win' : 'lose';
      const winners = [wslot];
      castHTML = renderResultCast(rows.map(r => r.slot), O.slot, resKind, winners);
    }
    if (g.mode === 'coop' && g.failed) resKind = 'lose';
    body = banner(resKind, myChar()) + castHTML + body;
  } else if (!g.online) {
    body = banner('win', myChar()) + body;
  }
  if (!g.resultSfx) { g.resultSfx = true; playResultFX(resKind, myChar()); }
  app.insertAdjacentHTML('beforeend', `<div class="modal"><div class="res">${body}${wait}<div class="btns" style="margin-top:14px">${btns}</div></div></div>`);
}


// ---------- 승리 / 패배 연출 (빵빠레·반짝이·춤 / 좌절음·무릎 꿇기 + 상대 반응!) ----------
function renderResultCast(pl, mySlot, resKind, winners) {
  const E = econ();
  if (!E) return '';
  const meMood = resKind === 'win' ? 'dance' : resKind === 'lose' ? 'kneel' : 'idle';
  const myHTML = `<div class="me-cast">${E.renderAvatar(charOfSlot(mySlot), lookOfSlot(mySlot), meMood, nameOf(mySlot) + '(나)', E.shortWon(lookOfSlot(mySlot).money) + '원')}</div>`;
  const opps = pl.filter(s => s !== mySlot).slice(0, 5);
  const oppHTML = opps.map(s => {
    let mood = 'idle';
    if (resKind === 'win') mood = 'clapCry';        // 내가 이기면 상대는 울면서 박수!
    else if (resKind === 'lose') mood = winners && winners.includes(s) ? 'mockHappy' : 'clapCry'; // 내가 지면 승자 상대는 깔보며 신나함!
    return `<div class="op-cast">${E.renderAvatar(charOfSlot(s), lookOfSlot(s), mood, nameOf(s), E.shortWon(lookOfSlot(s).money) + '원')}</div>`;
  }).join('');
  return `<div class="res-cast">${myHTML}${oppHTML}</div>`;
}
function playResultFX(kind, charIdx) {
  if (kind === 'win') { sfx()?.winFanfare(); voice()?.say('win', charIdx); }
  else if (kind === 'lose') { sfx()?.loseSound(); voice()?.say('lose', charIdx); }
  else { sfx()?.drawSound(); voice()?.say('draw', charIdx); }
}
function banner(kind, charIdx) {
  const c = Number.isInteger(charIdx) && charIdx >= 0 && charIdx < 4 ? charIdx : myChar();
  if (kind === 'win') {
    const sp = [
      ['-64px', '-36px', '22px', '0s', '✨'], ['62px', '-34px', '24px', '.2s', '⭐'],
      ['-76px', '10px', '18px', '.35s', '✨'], ['74px', '12px', '20px', '.1s', '🌟'],
      ['-32px', '-64px', '20px', '.45s', '⭐'], ['34px', '-62px', '22px', '.28s', '✨']
    ].map(([tx, ty, sz, d, ch]) => `<span class="sp" style="--tx:${tx};--ty:${ty};--sz:${sz};--d:${d}">${ch}</span>`).join('');
    return `<div class="ban win" aria-label="승리"><div class="rays"></div>${Array.from({ length: 14 }, (_, i) => `<i class="cf" style="--a:${i * 26}deg;--d:${(i % 4) * 0.08}s;--c:${['#ffd23f', '#ff6b6b', '#4dabf7', '#69db7c', '#e599f7'][i % 5]}"></i>`).join('')}
      <div class="ban-emo dance">${sp}<img src="img/emo/${c}-5.webp" alt="신난 캐릭터" draggable="false"></div>
      <b>승리!</b><em>VICTORY</em></div>`;
  }
  if (kind === 'lose') {
    return `<div class="ban lose" aria-label="패배">${Array.from({ length: 10 }, (_, i) => `<i class="rd" style="--x:${8 + i * 9}%;--d:${(i % 5) * 0.25}s"></i>`).join('')}
      <div class="ban-emo kneel"><div class="puddle"></div><img src="img/emo/${c}-2.webp" alt="좌절한 캐릭터" draggable="false"></div>
      <b>패배…</b><em>DEFEAT</em></div>`;
  }
  return `<div class="ban draw"><div class="ban-emo"><img src="img/emo/${c}-4.webp" alt="무승부" draggable="false"></div><b>무승부</b><em>DRAW</em></div>`;
}

// ---------- 채팅 (온라인 방) ----------
// 각자 최근 메시지 5개를 자기 상태에 실어 보내고, 받은 쪽에서 모아 보여 준다.
const chatBox = document.createElement('div');
chatBox.id = 'chat';
document.body.appendChild(chatBox);
const QUICK = ['좋아요!', '잠깐만요', '한 판 더!', '어려워요 ㅠㅠ'];
// 이모티콘: 캐릭터 4명 × 감정 10가지 (img/emo/캐릭터-감정.webp). 메시지로는 "::e번호" (번호 = 캐릭터*10 + 감정)를 보낸다
const EMO_L = ['기쁨', '분노', '슬픔', '즐거움', '놀람', '신남', '삐짐', '수줍음', '사랑', '감동'];
const EMO = Array.from({ length: 40 }, (_, i) => ({ c: i / 10 | 0, k: i % 10, l: EMO_L[i % 10] }));
const emoImg = i => `<img src="img/emo/${EMO[i].c}-${EMO[i].k}.webp" alt="${EMO[i].l}" draggable="false">`;
const myChar = () => (S.char >= 0 && S.char < 4 ? S.char : 0);
const emoOf = text => { const m = /^::e(\d{1,2})$/.exec(text); return m && EMO[+m[1]] ? +m[1] : -1; };
const chatText = text => { const e = emoOf(text); return e >= 0 ? `(${EMO[e].l})` : text; };
// 받은 채팅을 게임 위에 잠깐 반투명하게 띄운다 (이모티콘은 크게 가운데, 글은 위쪽 말풍선)
const fxBox = document.createElement('div');
fxBox.id = 'fxbox';
document.body.appendChild(fxBox);
// 이모티콘 효과음: 감정(0~9)마다 다른 소리를 Web Audio 로 바로 만들어 낸다 (오디오 파일·audio.js 는 건드리지 않음)
// 0 기쁨 · 1 분노 · 2 슬픔 · 3 즐거움 · 4 놀람 · 5 신남 · 6 삐짐 · 7 수줍음 · 8 사랑 · 9 감동
let emoAC = null;
function emoSound(emo) {
  try {
    if (sfx() && sfx().isMuted && sfx().isMuted()) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    emoAC = emoAC || new AC();
    if (emoAC.state === 'suspended') emoAC.resume();
    const ac = emoAC, t0 = ac.currentTime + 0.02;
    // 음 하나: 시작(초), 길이(초), 높이(Hz), 파형, 음량, 끝 높이(미끄러짐), 떨림
    const tone = (at, dur, f, type = 'sine', vol = 0.18, f2 = 0, vib = 0) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0 + at);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 7; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t0 + at); l.stop(t0 + at + dur + 0.05); }
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(vol, t0 + at + Math.min(0.03, dur / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g); g.connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    };
    switch (emo) {
      case 0: [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.1, 0.22, f, 'sine', 0.2)); break;                       // 기쁨: 밝은 상승 화음
      case 1: tone(0, 0.28, 130, 'sawtooth', 0.22, 80); tone(0.3, 0.32, 110, 'sawtooth', 0.24, 65); tone(0, 0.6, 55, 'square', 0.1); break; // 분노: 낮은 으르렁
      case 2: [440, 392, 330, 262].forEach((f, i) => tone(i * 0.28, 0.4, f, 'sine', 0.16, 0, 4)); break;                  // 슬픔: 느린 하강
      case 3: [659, 784, 659, 784, 1047].forEach((f, i) => tone(i * 0.09, 0.14, f, 'triangle', 0.2)); break;              // 즐거움: 통통 튀는 음
      case 4: tone(0, 0.18, 300, 'square', 0.12, 1300); tone(0.2, 0.12, 1568, 'sine', 0.18); break;                       // 놀람: 쭉 올라가는 소리
      case 5: [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(i * 0.07, 0.12, f, 'square', 0.12)); break;   // 신남: 빠른 팡파르
      case 6: tone(0, 0.22, 330, 'triangle', 0.2, 300, 10); tone(0.26, 0.4, 262, 'triangle', 0.2, 220, 10); break;        // 삐짐: 흥~ 하는 두 음
      case 7: tone(0, 0.12, 988, 'sine', 0.09); tone(0.16, 0.16, 1175, 'sine', 0.08); break;                              // 수줍음: 작고 높은 음
      case 8: tone(0, 0.5, 659, 'sine', 0.14, 0, 3); tone(0.12, 0.5, 784, 'sine', 0.14, 0, 3); tone(0.24, 0.6, 988, 'sine', 0.14, 0, 3); tone(0.24, 0.6, 1319, 'sine', 0.07); break; // 사랑: 부드러운 화음
      case 9: [262, 330, 392, 523].forEach(f => { tone(0, 1.1, f, 'sine', 0.12, 0, 2); }); tone(0.5, 0.8, 784, 'sine', 0.1, 0, 3); break; // 감동: 서서히 퍼지는 화음
    }
  } catch {}
}
// 이모티콘 목소리: 기기의 한국어 음성(SpeechSynthesis)으로 감정별 대사를 읽는다. 감정마다 높낮이·속도가 다르고 캐릭터마다 목소리 높이가 다르다
const EMO_VOICE = [
  ['기뻐요', 1.4, 1.1], ['우, 화나요', 0.6, 0.9], ['흑흑', 0.7, 0.7], ['요, 즐거워요', 1.5, 1.15], ['아따, 깜딱야', 1.6, 1.3],
  ['아싸, 가오리', 1.5, 1.3], ['흥, 흥', 0.8, 0.8], ['아잉', 1.7, 0.85], ['알, 라, 뷰', 1.3, 0.75], ['감동에 눈물이', 0.9, 0.7]
];
const CHAR_PITCH = [1, 1.25, 0.8, 1.1];
function speakEmo(emo, ch) {
  try {
    const ss = window.speechSynthesis;
    if (!ss || (sfx() && sfx().isMuted && sfx().isMuted())) return;
    const d = EMO_VOICE[emo]; if (!d) return;
    const u = new SpeechSynthesisUtterance(d[0]);
    u.lang = 'ko-KR';
    const v = ss.getVoices().find(x => /^ko/i.test(x.lang));
    if (v) u.voice = v;
    u.pitch = Math.max(0.1, Math.min(2, d[1] * (CHAR_PITCH[ch] || 1)));
    u.rate = d[2];
    u.volume = 1;
    ss.cancel();
    setTimeout(() => ss.speak(u), 250); // 효과음이 먼저 나고 이어서 목소리
  } catch {}
}
function showFx(m) {
  const e = emoOf(m.text), el = document.createElement('div'), col = m.slot >= 0 ? COLORS[m.slot] : 'var(--muted)';
  if (e >= 0) { emoSound(EMO[e].k); speakEmo(EMO[e].k, EMO[e].c); } // 보낼 때와 받을 때 모두 감정에 맞는 소리 + 목소리
  if (e >= 0) { el.className = 'fxemo'; el.innerHTML = emoImg(e) + `<span style="background:${col}">${esc(m.me ? '나' : m.name)}</span>`; document.body.appendChild(el); }
  else { el.className = 'fxmsg'; el.innerHTML = `<b style="color:${col}">${esc(m.me ? '나' : m.name)}</b> ${esc(m.text)}`; fxBox.appendChild(el); }
  setTimeout(() => el.remove(), 2700);
}

function readChat() {
  let added = false;
  for (const p of O.peers) {
    if (p.sameTab || !Array.isArray(p.presence.ch)) continue;
    for (const m of p.presence.ch.slice(-5)) {
      if (!Array.isArray(m) || typeof m[1] !== 'string') continue;
      const id = p.peer + ':' + m[0];
      if (O.seen[id]) continue;
      O.seen[id] = 1;
      const s = p.presence.s;
      const msg = { slot: s >= 0 && s < 4 ? s : -1, name: String(p.presence.n || '플레이어').slice(0, 8), text: m[1].slice(0, 80), t: +m[0] || 0 };
      O.chat.push(msg);
      added = true;
      if (msg.t > O.joinAt - 3000) showFx(msg); // 들어오기 전 메시지는 띄우지 않는다
      if (!O.open) O.unread++;
    }
  }
  if (added) { O.chat = O.chat.slice(-60); if (S.screen === 'play' && !O.open) O.unread = 0; renderChat(); if (S.screen === 'play') render(); }
}

function sendChat(text) {
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!O || !text) return;
  const t = Date.now();
  O.mine = O.mine.concat([[t, text]]).slice(-5);
  const msg = { slot: O.slot, name: O.name, text, t, me: true };
  O.chat.push(msg);
  O.chat = O.chat.slice(-60);
  pushPresence();
  showFx(msg);
  O.typing = false;
  if (emoOf(text) >= 0) O.open = false; // 이모티콘을 보내면 창을 닫아 화면에 뜨는 걸 보이게
  renderChat();
  if (S.screen === 'play') render();
}

function renderChat(focus) {
  document.body.classList.toggle('online', !!O);
  if (!O) { chatBox.innerHTML = ''; return; }
  const inp = document.getElementById('chatIn');
  const draft = inp ? inp.value : '', hadFocus = inp && document.activeElement === inp;
  if (!O.open) {
    chatBox.innerHTML = `<button class="chatbtn" id="chatOpen" aria-label="채팅 열기"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>${O.unread ? `<b>${O.unread > 9 ? '9+' : O.unread}</b>` : ''}</button>`;
    return;
  }
  chatBox.innerHTML = `<div class="chatpanel" role="dialog" aria-label="채팅">
    <div class="chathead"><span>채팅 · 이모티콘</span><button id="chatClose" aria-label="채팅 닫기">✕</button></div>
    <div class="emogrid">${EMO.map((e, i) => e.c === myChar() ? `<button data-emo="${i}" aria-label="${e.l}">${emoImg(i)}<small>${e.l}</small></button>` : '').join('')}</div>
    <div class="quick">${QUICK.map(q => `<button data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    ${O.typing ? `<form class="chatform" id="chatForm"><input id="chatIn" maxlength="80" placeholder="메시지 보내기" autocomplete="off" value="${esc(draft)}"><button class="btn small">보내기</button></form>`
      : '<div class="chatform"><button class="btn small typebtn" id="typeBtn">✏️ 글 쓰기</button></div>'}
  </div>`;
  if (O.typing && (focus === 'type' || hadFocus)) document.getElementById('chatIn').focus();
}

chatBox.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || !O) return;
  if (t.id === 'chatOpen') { O.open = true; O.typing = false; O.unread = 0; renderChat(); }
  else if (t.id === 'chatClose') { O.open = false; O.typing = false; renderChat(); }
  else if (t.id === 'typeBtn') { O.typing = true; renderChat('type'); }
  else if (t.dataset.emo != null) sendChat('::e' + t.dataset.emo);
  else if (t.dataset.quick) sendChat(t.dataset.quick);
});
chatBox.addEventListener('submit', e => {
  e.preventDefault();
  const el = document.getElementById('chatIn');
  if (el) { sendChat(el.value); }
});

// ---------- 입력 ----------
app.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const t = e.target.closest('[data-tile],[data-hint]');
  const mh = e.target.closest('[data-mole-hit]');
  // 두더지: 화면이 자주 다시 그려져 click이 끊기므로 누르는 즉시(pointerdown) 처리
  if (mh && S.screen === 'mole') { e.preventDefault(); sfx()?.tick(); moleHit(mh.dataset.moleHit); return; }
  const tp = e.target.closest('[data-tp]');
  if (tp && S.screen === 'tile') { e.preventDefault(); tapTile(+tp.dataset.tp); return; }
  const mv = e.target.closest('[data-mv]');
  if (mv && S.screen === 'mg') { e.preventDefault(); miniMove(+mv.dataset.mv); return; }
  if (!t || !S.game || S.screen !== 'play') return;
  e.preventDefault();
  if (t.dataset.tile != null) place(+t.dataset.b, +t.dataset.tile);
  else if (t.dataset.hint != null) hint(+t.dataset.hint);
});
app.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  const id = t.id;
  if (id === 'sndToggle') { sfx()?.toggleMute(); render(); return; }
  if (t.dataset.moleHit && S.screen === 'mole') { if (e.detail === 0) { sfx()?.tick(); moleHit(t.dataset.moleHit); } return; } // 키보드 조작만 click으로
  if (t.dataset.tp && S.screen === 'tile') { if (e.detail === 0) tapTile(+t.dataset.tp); return; }
  if (t.dataset.thelp && S.screen === 'tile') { tileHelp(t.dataset.thelp); return; }
  if (t.dataset.tlv) { sfx()?.btn(); store.set('tileLv', +t.dataset.tlv); if (O && O.host) pushPresence(); render(); return; }
  if (id === 'endGame') { sfx()?.btn(); if (isGameActive()) { S.exitModal = 'end'; render(); } else exitToLobby(); return; }
  if (id === 'speedBtn') { sfx()?.btn(); S.speedModal = true; render(); return; }
  if (id === 'speedClose') { sfx()?.btn(); S.speedModal = false; render(); return; }
  if (id === 'openRec') { sfx()?.btn(); S.recModal = true; S.recLevel = 'T'; render(); return; }
  if (id === 'recClose') { sfx()?.btn(); S.recModal = false; render(); return; }
  if (t.dataset.recmode) { sfx()?.tick(); S.recMode = t.dataset.recmode; render(); return; }
  if (t.dataset.reclv) { sfx()?.tick(); S.recLevel = t.dataset.reclv === 'T' ? 'T' : +t.dataset.reclv; render(); return; }
  if (t.dataset.speed != null && window.MG && MG.fx) { MG.fx.set(+t.dataset.speed); sfx()?.tick(); render(); return; }
  if (id === 'openBank') { sfx()?.btn(); S.bankModal = true; S.bankPw = false; S.bankMsg = ''; render(); return; }
  if (id === 'bankClose') { sfx()?.btn(); S.bankModal = false; S.bankPw = false; render(); return; }
  if (id === 'bankResetAll') { sfx()?.btn(); S.bankPw = true; S.bankMsg = ''; render(); document.getElementById('bankPw')?.focus(); return; }
  if (id === 'bankPwCancel') { sfx()?.btn(); S.bankPw = false; render(); return; }
  if (id === 'bankPwOk' && econ()) {
    const r = econ().resetAll(document.getElementById('bankPw')?.value);
    S.bankMsg = r.msg;
    if (r.ok) { S.bankPw = false; sfx()?.correct(); if (O) pushPresence(); } else sfx()?.wrong();
    render(); return;
  }
  if (t.dataset.resetOne != null && econ()) {
    const [kind, idx] = t.dataset.resetOne.split(':');
    const nm = kind === 'me' ? '내' : econ().cpus()[+idx].name + '님의';
    if (!confirm(`${nm} 자산과 대출 상태를 초기화할까요?`)) return;
    const r = econ().resetOne(kind, +idx);
    S.bankMsg = r.msg;
    if (r.ok) { sfx()?.chip(); if (O) pushPresence(); } else sfx()?.wrong();
    render(); return;
  }
  if (id === 'fsBtn') {
    sfx()?.btn();
    const doc = document, el = doc.documentElement;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc)?.catch?.(() => {});
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {});
    return;
  }
  if (id === 'installBtn') {
    sfx()?.btn();
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(() => { deferredInstallPrompt = null; });
    } else { S.installModal = true; render(); }
    return;
  }
  if (id === 'installClose') { sfx()?.btn(); S.installModal = false; render(); return; }
  if (id === 'resignBtn') { sfx()?.btn(); S.resignModal = true; render(); return; }
  if (id === 'resignCancel') { sfx()?.btn(); S.resignModal = false; render(); return; }
  if (id === 'resignOk') {
    sfx()?.btn(); S.resignModal = false;
    if (O && O.mg) { const mySide = O.mg.spec.pl.indexOf(O.slot); if (mySide >= 0) commitMiniMove(900 + mySide); }
    return;
  }
  if (id === 'openProfile') { sfx()?.btn(); S.profModal = true; S.profMsg = ''; render(); return; }
  if (id === 'profClose') { sfx()?.btn(); S.profModal = false; render(); return; }
  if (t.dataset.ptab) { sfx()?.btn(); S.profTab = t.dataset.ptab; S.profMsg = ''; render(); return; }
  if (t.dataset.equip && econ()) {
    if (econ().equip(t.dataset.equip)) { sfx()?.tick(); if (O) pushPresence(); render(); }
    return;
  }
  if (t.dataset.returnBadge && econ()) {
    const r = econ().returnBadge(econ().me());
    S.profMsg = r.msg;
    if (r.ok) { sfx()?.correct(); if (O) pushPresence(); } else sfx()?.wrong();
    render(); return;
  }
  if (t.dataset.borrowBank && econ()) {
    const r = econ().borrowBank(econ().me(), +t.dataset.borrowBank);
    S.profMsg = r.msg;
    if (r.ok && r.recv) toast(`🏦 대출 실행 ${wonStr(r.recv)} (선이자 ${wonStr(-r.fee)})`, 'plus');
    if (r.bankrupt) sfx()?.loseSound(); else sfx()?.chip();
    if (O) pushPresence();
    render(); return;
  }
  if (t.dataset.repayBank && econ()) {
    const r = econ().repayBank(econ().me(), econ().me().bankDebt);
    S.profMsg = r.msg;
    if (r.ok) toast(`🏦 대출 상환 ${wonStr(-r.paid)}`, 'minus');
    if (r.ok) { sfx()?.chip(); if (O) pushPresence(); } else sfx()?.wrong();
    render(); return;
  }
  if (t.dataset.borrowPeer && econ()) {
    const who = document.getElementById('peerLoanWho')?.value || '상대 유저';
    const r = econ().borrowPeer(econ().me(), who, +t.dataset.borrowPeer);
    S.profMsg = r.msg;
    if (r.ok && r.recv) toast(`🤝 대출 실행 ${wonStr(r.recv)} (선이자 ${wonStr(-r.fee)})`, 'plus');
    if (r.bankrupt) sfx()?.loseSound(); else sfx()?.chip();
    if (O) pushPresence();
    render(); return;
  }
  if (t.dataset.repayPeer && econ()) {
    const who = t.dataset.repayPeer;
    const r = econ().repayPeer(econ().me(), who, (econ().me().peerDebts && econ().me().peerDebts[who]) || 0);
    S.profMsg = r.msg;
    if (r.ok) toast(`🤝 대출 상환 ${wonStr(-r.paid)}`, 'minus');
    if (r.ok) { sfx()?.chip(); if (O) pushPresence(); } else sfx()?.wrong();
    render(); return;
  }
  if (t.dataset.cpuAdd != null && O && O.host) {
    sfx()?.btn();
    const G = MG.games[O.kind], ps = players().length;
    const minC = ps < 2 ? 1 : 0, maxC = Math.max(0, G.max - ps);
    S.cpuAdd = Math.max(minC, Math.min(maxC, (S.cpuAdd || 0) + (+t.dataset.cpuAdd)));
    pushPresence(); render(); return;
  }
  if (t.dataset.stake != null && O && O.host && econ()) {
    sfx()?.btn();
    const sr = econ().stakeRule(O.kind);
    const cur = stakeOf(O.kind);
    S.stakes = S.stakes || {};
    S.stakes[O.kind] = Math.max(sr.min, Math.min(sr.max, sr.next ? sr.next(cur, +t.dataset.stake) : cur + (+t.dataset.stake) * sr.step));
    store.set('stakes', S.stakes);
    pushPresence(); render(); return;
  }
  if (id === 'exitKeep') { sfx()?.btn(); S.exitModal = false; render(); return; }
  if (id === 'exitLobby') { sfx()?.btn(); exitToLobby(); return; }
  if (id === 'exitEnd') { sfx()?.btn(); exitToHome(); return; }
  if (t.dataset.confirm != null && O && O.mg) {
    if (t.dataset.confirm === '1' && O.mg.pending >= 0) commitMiniMove(O.mg.pending);
    else { sfx()?.unplace(); O.mg.pending = -1; O.mg.lifted = false; render(); }
    return;
  }
  if (t.dataset.cell != null && S.game && S.screen === 'play') { tapCell(+t.dataset.b, t.dataset.cell); return; }
  if (t.dataset.zoom != null && S.game && S.screen === 'play') {
    sfx()?.btn();
    const d = +t.dataset.zoom;
    const old = S.zoom || 1;
    S.zoom = d === 0 ? 1 : Math.max(0.7, Math.min(2.8, Math.round((old + d * 0.2) * 10) / 10));
    store.set('zoom2', S.zoom); render();
    const r = S.zoom / old;
    document.querySelectorAll('.gridwrap').forEach(g => { g.scrollLeft *= r; g.scrollTop *= r; });
    return;
  }
  if (t.dataset.count) { sfx()?.btn(); saveNames(); S.count = +t.dataset.count; render(); }
  else if (t.dataset.mode) { sfx()?.btn(); saveNames(); S.mode = t.dataset.mode; if (O && O.host) pushPresence(); render(); }
  else if (t.dataset.topic) { sfx()?.btn(); S.topic = TOPIC_WORDS[t.dataset.topic] ? t.dataset.topic : '랜덤'; store.set('topic', S.topic); render(); }
  else if (t.dataset.tier) { sfx()?.btn(); saveNames(); S.level = +t.dataset.tier; store.set('tier', S.level); if (O && O.host) pushPresence(); render(); }
  else if (id === 'go') { sfx()?.btn(); saveNames(); startGame(); }
  else if (id === 'goOnline') { sfx()?.btn(); saveNames(); S.err = ''; S.screen = 'online'; render(); }
  else if (id === 'toMenu') { sfx()?.btn(); S.screen = 'menu'; render(); }
  else if (t.dataset.char != null) { saveNick(); S.char = +t.dataset.char; S.needChar = false; store.set('char', S.char); econ()?.setMyChar(S.char); sfx()?.tick(); voice()?.say('greet', S.char); render(); }
  else if (id === 'mkRoom') { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.screen = 'create'; render(); }
  else if (id === 'toHome') { sfx()?.btn(); S.err = ''; S.screen = 'home'; render(); }
  else if (t.dataset.game === 'mole') { sfx()?.wrong(); }
  else if (t.dataset.game) { sfx()?.btn(); const el = document.getElementById('rname'); S.rname = el ? el.value.trim().slice(0, 20) : ''; enterRoom(newCode(), true, t.dataset.game, S.rname || (S.nick || '플레이어') + '의 방'); }
  else if (t.dataset.room) { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.joinCode = S.joinCode === t.dataset.room ? '' : t.dataset.room; S.code = ''; render(); document.getElementById('code')?.focus(); }
  else if (id === 'byCode') { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.joinCode = S.joinCode === '*' ? '' : '*'; render(); document.getElementById('code')?.focus(); }
  else if (t.dataset.lines) { sfx()?.btn(); S.lines = +t.dataset.lines === 5 ? 5 : 3; if (O && O.host) pushPresence(); render(); }
  else if (id === 'swGame') { sfx()?.btn(); S.pickGame = !S.pickGame; render(); }
  else if (t.dataset.switch && O && O.host && MG.games[t.dataset.switch] && t.dataset.switch !== 'mole') { S.qsheet = ''; sfx()?.btn(); O.kind = t.dataset.switch; S.pickGame = false; pushPresence(); render(); }
  else if (id === 'seeBoard' && O && O.tile) { sfx()?.btn(); O.tile.dismissed = true; render(); }
  else if (id === 'seeBoard' && O && O.mg) { sfx()?.btn(); O.mg.dismissed = true; render(); }
  else if (id === 'joinRoom') { sfx()?.btn(); enterRoom(document.getElementById('code').value, false); }
  else if (id === 'leave') { sfx()?.btn(); leaveRoom(); }
  else if (id === 'chatOpen2' && O) { sfx()?.btn(); O.open = true; O.typing = false; O.unread = 0; renderChat(); }
  else if (id === 'copyLink') { sfx()?.btn(); const url = location.origin + location.pathname + '#' + O.code; navigator.clipboard?.writeText(url).then(() => { t.textContent = '복사했어요!'; }, () => { t.textContent = url; }); }
  else if (id === 'copy') { sfx()?.btn(); navigator.clipboard?.writeText(O.code.toUpperCase()).then(() => { t.textContent = '복사됨'; }, () => {}); }
  else if (id === 'dailyGo') { sfx()?.btn(); const di = dailyInfo(); hostStart(di.level, di.num, ''); }
  else if (id === 'hostGo') { if (O && O.kind === 'mole') return; sfx()?.btn(); hostStart(S.level, 0, pickTopic()); }
  else if (id === 'home') {
    sfx()?.btn();
    if (isGameActive()) { S.exitModal = true; render(); return; }
    exitToLobby();
  }
  else if (t.dataset.turn != null && S.game) { sfx()?.btn(); S.game.turn = +t.dataset.turn; render(); }
  else if (id === 'again') { sfx()?.btn(); if (S.game.online) hostStart(S.game.level, S.game.num, S.game.topic || ''); else { S.nextNum = S.game.num; S.level = S.game.level; startGame(); } }
  else if (id === 'fresh') { sfx()?.btn(); if (S.game.online) hostStart(S.game.level, 0, S.game.topic ? pickTopic() : '');  else { S.level = S.game.level; startGame(); } }
  else if (id === 'next') { sfx()?.btn(); const lv = Math.min(6, S.game.level + 1); store.set('tier', lv); if (S.game.online) hostStart(lv); else { S.level = lv; startGame(); } }
});
// 브라우저/스마트폰 뒤로가기 버튼 → 게임 중이면 나가기 확인 팝업
window.addEventListener('popstate', () => {
  try { history.pushState({ np: 1 }, ''); } catch {} // 페이지를 벗어나지 않도록 기록을 다시 쌓고
  goBack();                                         // 직전 화면으로 이동한다
});
// 입력 칸을 누르면 키보드가 올라온 뒤 그 칸이 보이게 스크롤한다
app.addEventListener('focusin', e => {
  if (e.target.tagName !== 'INPUT') return;
  setTimeout(() => { try { e.target.scrollIntoView({ block: 'center' }); } catch {} }, 350);
});
addEventListener('resize', () => {
  const el = document.activeElement;
  if (el && el.tagName === 'INPUT' && app.contains(el)) setTimeout(() => { try { el.scrollIntoView({ block: 'center' }); } catch {} }, 100);
});
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'code') enterRoom(e.target.value, false);
});
app.addEventListener('change', e => {
  if (e.target.id === 'auto' || e.target.id === 'auto2') S.auto = e.target.checked;
  if (e.target.id === 'flip') { saveNames(); S.flip = e.target.checked; }
  if (e.target.id === 'nick') { S.nick = e.target.value.trim().slice(0, 8); store.set('nick', S.nick); econ()?.setMyName(S.nick); }
});
function saveNick() {
  const el = document.getElementById('nick');
  if (el) { S.nick = el.value.trim().slice(0, 8); store.set('nick', S.nick); econ()?.setMyName(S.nick); }
}
function saveNames() {
  if (S.screen !== 'menu') return;
  for (let i = 0; i < 4; i++) { const el = document.getElementById('name' + i); if (el) S.names[i] = el.value.trim() || DEFAULT_NAMES[i]; }
  store.set('names2', S.names);
}
addEventListener('resize', () => { if (S.screen === 'play' || S.screen === 'result' || S.screen === 'mg' || S.screen === 'tile' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') render(); });
setInterval(() => {
  const tt = document.getElementById('tgTime');
  if (tt && O && O.tile && !O.tile.over) tt.textContent = fmt(Date.now() - O.tile.start);
  const el = document.getElementById('time');
  if (el && S.game && !S.game.end) el.textContent = fmt(Date.now() - S.game.start);
  const moleTime = document.getElementById('moleTime');
  if (moleTime && O && O.mole) moleTime.textContent = Math.max(0, Math.ceil((O.mole.endsAt - Date.now()) / 1000)) + '초';
}, 250);
// 노출 시간이 끝난 캐릭터를 제때 숨김(방장·참가자 공통)
setInterval(() => {
  if (!O || !O.mole || O.mole.over || S.screen !== 'mole') return;
  const now = Date.now(), spawns = O.mole.spawns || [];
  const expired = spawns.some(sp => !moleSpawnAlive(sp, now) && document.querySelector('[data-mole-hit="' + sp.id + '"]'));
  if (O.moleLocalExp) { const ids = spawns.map(x => x.id); for (const id of Object.keys(O.moleLocalExp)) if (!ids.includes(id) && now - O.moleLocalExp[id] > 3000) delete O.moleLocalExp[id]; }
  if (expired) render();
}, 100);

// 낱말 퀴즈(quiz-ui.js), 타일 여행(trip-ui.js), 오셀로·오목·빙고(club-ui.js)가 쓰는 도구
[window.QuizUI, window.TripUI, window.ClubUI].forEach(ui => ui?.init({
  app, esc, store, fmt, toast, buzz, sfx, voice, econ, render, pushPresence, players, nameOf, colorOf, charOfSlot, sndBtn, banner, playResultFX, myChar, stakeOf, wonStr,
  S: () => S, O: () => O, clearGames: () => { dropTile(); S.game = null; O.mg = null; S.pickGame = false; }
}));

function boot(data) {
  S = Object.assign(freshState(), data && data.screen ? data : {});
  S.level = 6;
  if (S.game && !S.game.num) S.game = null;
  // 온라인 방은 새로 고치면 끊기므로 입장 화면으로 돌아간다
  if (S.game && S.game.online) S.game = null;
  S.screen = 'home'; S.game = null; S.err = ''; S.joinCode = ''; S.rooms = null; S.roomsErr = '';
  const hm = STANDALONE && /^#([a-z0-9]{4})$/i.exec(location.hash);
  if (hm) { S.code = hm[1].toLowerCase(); S.joinCode = '*'; }
  // 방 목록 보기. 읽기가 거부되면(규칙을 아직 안 바꿨을 때 등) 5초마다 다시 시도한다
  const watchList = () => window.NP_LOBBY.watch(list => { S.rooms = list; S.roomsErr = ''; if (S.screen === 'home') render(); }, () => {
    S.rooms = null; S.roomsErr = '방 목록을 읽을 수 없어요 (Firebase 규칙 확인 필요). 다시 시도하는 중… 코드로는 들어갈 수 있어요.';
    if (S.screen === 'home') render();
    setTimeout(watchList, 5000);
  });
  if (window.NP_LOBBY) watchList();
  else S.roomsErr = '방 목록은 볼 수 없어요. 코드로 들어가 주세요.';
  render();
  // 지난번 접속 뒤 붙은 은행 이자 알림
  try { const it = econ() && econ().takeInterest ? econ().takeInterest() : 0; if (it > 0) setTimeout(() => toast(`🏦 은행 이자 발생 ${wonStr(-it)} (빚에 더해짐)`, 'minus'), 600); } catch {}
  window.claude?.hot?.snapshot?.(() => { if (S.screen === 'menu') saveNames(); return S; });
  const use = window.claude?.use;
  if (!use) { roomState = 'none'; render(); return; }
  use('room').then(r => { roomNS = r; roomState = r ? 'ok' : 'none'; if (S.screen === 'home' || S.screen === 'create') render(); }, () => { roomState = 'none'; render(); });
}
window.__puzzle = () => P;
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
