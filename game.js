{
const COLORS = ['var(--p0)', 'var(--p1)', 'var(--p2)', 'var(--p3)'];
const DEFAULT_NAMES = ['파랑', '주황', '보라', '분홍'];
const TURN_SEC = 30; // 턴 타이머 게이지 길이(초). 지금은 표시만 하고 자동으로 두지는 않는다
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
let roomNS, roomState = 'wait'; // 온라인 기능: wait | ok | none
let O = null; // 온라인 방 상태 (저장하지 않음)

// 지운 옛 게임으로 만들어진 방이 남아 있으면 새 게임으로 바꿔 연다
const OLD_KIND = { word: 'quiz', tile: 'trip', omok: 'omok2', othello: 'oth2', bingo: 'bingo2' };
const kindOf = k => MG.games[k] ? k : OLD_KIND[k] || 'quiz';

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
    screen: 'home', rooms: null, roomsErr: '', joinCode: '', rname: '',
    nick: store.get('nick', ''), char: (c => Number.isInteger(c) && c >= 0 && c < 4 ? c : null)(store.get('char', null)), needChar: false, code: '', err: '',
    exitModal: false, installModal: false, profModal: false, profMsg: '',
    cpuAdd: 0, stakes: store.get('stakes', {}),
    homeMenu: false, bankModal: false, bankPw: false, bankMsg: '', speedModal: false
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
// 자리마다의 캐릭터 모습 (avatar.js). 옛 버전으로 들어온 사람은 기본 캐릭터로 보인다
function avOf(slot) {
  if (slot == null || slot === (O ? O.slot : -1)) return LookUI.mine();
  if (isCpu(slot) && econ()) { const c = econ().getProfile(slot); return AV.cpu(c.name, econ().cpuIdx(slot), c.maxMoney || 0); }
  const p = O && players().find(x => x.presence.s === slot);
  return p && AV.dec(p.presence.av) || AV.preset(charOfSlot(slot));
}
const faceOf = (slot, ex) => AV.svg(avOf(slot), ex == null ? { view: 'face' } : { view: 'face', ex });
const lookOfSlot = slot => Object.assign({}, moneyLookOfSlot(slot), { av: avOf(slot) });
function moneyLookOfSlot(slot) {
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
  if (S.screen === 'mg' && O && O.mg && !O.mg.st.over) return true;
  if (S.screen === 'mole' && O && O.mole && !O.mole.over) return true;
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
  if (S.profModal || S.installModal || S.bankModal || S.speedModal) {
    S.profModal = S.installModal = S.bankModal = S.speedModal = false; S.bankPw = false; render(); return;
  }
  if (S.exitModal) { S.exitModal = false; render(); return; }
  if (S.screen === 'mg' || S.screen === 'mole' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') {
    if (isGameActive()) { S.exitModal = 'end'; render(); return; }
    exitToLobby(); return;
  }
  if (S.screen === 'lobby') { leaveRoom(); return; }
  if (S.screen === 'create') { S.err = ''; S.screen = 'home'; render(); return; }
  if (S.screen === 'look') { saveNick(); closeLook(O ? 'lobby' : 'home'); return; }
  // 첫 화면에서는 페이지를 벗어나지 않고 그대로 둔다
}
function exitToLobby() {
  S.exitModal = false;
  if (O && (O.mg || O.mole || O.quiz || O.trip || O.club)) {
    O.skip = O.quiz ? O.quiz.gid : O.trip ? O.trip.gid : O.club ? O.club.gid : O.mg.spec.gid;
    if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
    if (O.moleTimer) clearInterval(O.moleTimer);
    O.mg = null; O.mole = null; dropGames(); O.moleTimer = null; S.screen = 'lobby'; pushPresence(); render();
  } else if (O) { S.screen = 'lobby'; render(); }
  else { S.screen = 'home'; render(); }
}
function exitToHome() {
  S.exitModal = false;
  if (O) {
    if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
    if (O.moleTimer) clearInterval(O.moleTimer);
    leaveRoom();
  } else {
    S.screen = 'home'; render();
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

// ---------- 온라인 ----------
function players() { // 자리(색)가 있는 사람 모두, 나 포함
  if (!O) return [];
  return O.peers.filter(p => p.presence.s >= 0 && p.presence.s < 4).sort((a, z) => a.presence.s - z.presence.s);
}
const colorOf = s => isCpu(s) ? ['#37b24d', '#f76707', '#ae3ec9', '#1098ad', '#e64980'][(econ() ? econ().cpuIdx(s) : 0) % 5] : COLORS[s] || 'var(--muted)';
const nameOf = slot => { if (isCpu(slot)) return econ() ? econ().cpuName(slot) : '컴퓨터'; const p = players().find(p => p.presence.s === slot); return p ? String(p.presence.n || DEFAULT_NAMES[slot]).slice(0, 8) : DEFAULT_NAMES[slot]; };





function pushPresence() {
  if (!O || !O.room) return;
  const pres = { n: O.name, s: O.slot, st: O.st, h: O.host, ch: O.mine, ci: myChar(), av: LookUI.code(), lk: econ() ? econ().myLook() : null, k: O.kind, rn: O.rname, c: O.host ? { stake: stakeOf(O.kind), cpuAdd: S.cpuAdd, q: O.kind === 'quiz' ? QuizUI.hostOpt() : O.kind === 'trip' ? TripUI.hostOpt() : ClubUI.isClub(O.kind) ? ClubUI.hostOpt() : null } : null, mv: null };
  pres.qz = null; pres.qm = O.kind === 'quiz' ? QuizUI.meta() : null;
  pres.tq = null; pres.tm = O.kind === 'trip' ? TripUI.meta() : null;
  pres.cq = null; pres.cm = ClubUI.isClub(O.kind) ? ClubUI.meta() : null;
  if (O.club) {
    Object.assign(pres, { gid: O.club.gid, g: O.host ? O.club.spec : null, cq: ClubUI.presence() });
  } else if (O.quiz) {
    Object.assign(pres, { gid: O.quiz.gid, g: O.host ? O.quiz.spec : null, qz: QuizUI.presence() });
  } else if (O.trip) {
    Object.assign(pres, { gid: O.trip.gid, g: O.host ? O.trip.spec : null, tq: TripUI.presence() });
  } else if (O.mg) {
    Object.assign(pres, { gid: O.mg.spec.gid, g: O.host ? O.mg.spec : null, mv: O.mg.mine });
  } else Object.assign(pres, { gid: null, g: null });
  pres.ms = O.host && O.mole ? O.mole : null;
  pres.mh = O.moleHit || null;
  O.room.presence(pres).catch(() => {});
  // 방 목록에 보일 정보 (바뀌었을 때만 보낸다)
  if (O.room.meta) {
    const meta = { k: O.kind, nm: O.rname || '', h: O.host ? 1 : 0, p: (O.mg && !O.mg.st.over) || (O.quiz && !O.quiz.over) || (O.trip && !O.trip.over) || (O.club && !O.club.over) ? 1 : 0, s: O.slot >= 0 ? 1 : 0 };
    const ms = JSON.stringify(meta);
    if (ms !== O.metaStr) { O.metaStr = ms; O.room.meta(meta); }
  }
}

function needChar() { // 캐릭터를 아직 안 골랐으면 안내하고 true
  if (S.char != null) return false;
  openLook(true);
  return true;
}
// 꾸미기 화면 열기·닫기. 방 안에서 열었으면 대기실로 돌아온다
function openLook(first) { S.homeMenu = false; LookUI.open(O ? 'lobby' : 'home', first); S.screen = 'look'; render(); }
function closeLook(back) { S.screen = back === 'lobby' && O ? 'lobby' : 'home'; S.err = ''; lookChanged(); render(); }
// 모습이 바뀔 때마다: 목소리·이모티콘에 쓰는 기본 캐릭터 번호도 맞추고 방에 알린다
function lookChanged() {
  const m = LookUI.mine(), c = m.base < 4 ? m.base : m.sex ? 1 : 0;
  if (S.char !== c) { S.char = c; store.set('char', c); econ()?.setMyChar(c); voice()?.say('greet', c); }
  S.needChar = false;
  if (O) pushPresence();
  if (S.screen === 'home' || S.screen === 'lobby') render();
}
const CODE_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
async function enterRoom(code, create, kind, rname) {
  const nick = (document.getElementById('nick')?.value || S.nick || '').trim().slice(0, 8);
  S.nick = nick; store.set('nick', nick);
  if (!roomNS) return;
  if (S.char == null) { openLook(true); return; }
  code = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (code.length < 4) { S.err = '방 코드 4자리를 넣어 주세요.'; render(); return; }
  if (!create && S.joinCode && S.joinCode !== '*' && code !== S.joinCode) { S.err = '방 코드가 맞지 않아요.'; render(); return; }
  if (!create && !kind && S.rooms) { const r = S.rooms.find(r => r.code === code); if (r) { kind = r.k; rname = r.nm; } }
  S.err = '방에 들어가는 중…'; render();
  let room;
  try { room = await roomNS.join('np-' + code); } catch (e) { S.err = '방에 들어가지 못했어요. 잠시 뒤 다시 해 주세요.'; render(); return; }
  if (STANDALONE) try { history.replaceState(null, '', '#' + code); } catch {}
  O = { room, code, st: 0, slot: -1, host: create, name: nick || '플레이어', peers: [], ready: false, chat: [], mine: [], seen: {}, open: false, unread: 0,
    kind: kindOf(kind), joinAt: Date.now(), typing: false, rname: String(rname || '').slice(0, 20), mg: null, quiz: null, trip: null, club: null, mole: null, moleHit: null, moleSeen: {}, moleAnimSeen: {}, moleTimer: null, moleUnsub: null, moleEventMode: typeof room.emit === 'function' && typeof room.on === 'function', round: 0, skip: '', metaStr: '' };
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
  S.err = ''; S.code = code; S.screen = 'lobby'; S.joinCode = '';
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
  dropGames();
  if (O && O.room) O.room.leave().catch(() => {});
  if (STANDALONE) try { history.replaceState(null, '', location.pathname); } catch {}
  O = null; S.screen = 'home'; render(); renderChat();
}
// 방장(또는 먼저 온 사람)의 상태에서 방의 게임 종류와 이름을 배운다
function learnKind() {
  if (O.host) return;
  const src = O.peers.filter(p => !p.sameTab && (MG.games[p.presence.k] || OLD_KIND[p.presence.k])).sort((a, z) => (z.presence.h ? 1 : 0) - (a.presence.h ? 1 : 0))[0];
  if (src) { O.kind = kindOf(src.presence.k); if (src.presence.rn) O.rname = String(src.presence.rn).slice(0, 20); }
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
    if (h && !spec && ((O.mg && O.mg.st.over) || (O.quiz && O.quiz.over) || (O.trip && O.trip.over) || (O.club && O.club.over && !O.club.alone))) {
      if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
      O.mg = null; dropGames(); S.screen = 'lobby'; pushPresence(); render(); return;
    }
    if (spec && spec.kind === 'quiz') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && QuizUI.follow(spec)) return;
    } else if (spec && spec.kind === 'trip') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && TripUI.follow(spec)) return;
    } else if (spec && ClubUI.isClub(spec.kind)) {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && ClubUI.follow(spec)) return;
    } else if (spec && typeof spec.gid === 'string' && spec.gid !== O.skip && spec.kind && MG.games[spec.kind] && Array.isArray(spec.pl) && (!O.mg || O.mg.spec.gid !== spec.gid)) {
      const bank = {};
      if (spec.opt && spec.opt.bank && typeof spec.opt.bank === 'object') for (const k in spec.opt.bank) if (/^\d{1,2}$/.test(k) && isFinite(+spec.opt.bank[k])) bank[k] = Math.round(+spec.opt.bank[k]);
      const stake = spec.opt && isFinite(+spec.opt.stake) ? Math.round(+spec.opt.stake) : stakeOf(spec.kind);
      startMini({ gid: spec.gid, kind: spec.kind, pl: spec.pl.slice(0, 6).map(x => +x), opt: { stake, bank }, seed: +spec.seed | 0 });
      return;
    }
  }
  if (O.mg) mergeMoves();
  if (O.quiz) QuizUI.merge();
  if (O.kind === 'quiz') QuizUI.learn();
  if (O.trip) TripUI.merge();
  if (O.kind === 'trip') TripUI.learn();
  if (O.club) ClubUI.merge();
  ClubUI.learn();
  if (dirty) pushPresence();
  if (S.screen === 'lobby' || S.screen === 'mg' || S.screen === 'mole' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') render();
}
function myPeer() { const me = O.peers.find(p => p.sameTab); return me ? me.peer : ''; }


// ---------- 카드 게임 (온라인 방) ----------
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
  O.moleSeen = {}; O.moleAnimSeen = {}; O.moleHit = null; S.screen = 'mole';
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
  O.mole = state; S.screen = 'mole';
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
  startMini({ gid: Math.random().toString(36).slice(2, 10), kind: O.kind, pl, opt: { stake, bank }, seed: Math.floor(Math.random() * 1e9) });
}
function startMini(spec) {
  dropGames();
  const G = MG.games[spec.kind];
  const st0 = G.replay(spec, []);
  O.mg = {
    spec, mine: [], moves: [], st: st0, shown: false,
    prevLen: 0, prevRound: st0.round || 0, prevBoard: spec.kind === 'holdem' ? 0 : 0,
    newBoardFrom: null, newHandFrom: null, deckPulse: false, dealtGid: ''
  };
  S.screen = 'mg';
  mergeMoves(); pushPresence(); render();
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
  const prevLen = m.prevLen || 0;
  m.moves = all.slice(0, n);
  m.st = G.replay(m.spec, m.moves);
  m.newBoardFrom = null;
  m.newHandFrom = null;
  // 새 수(이벤트) 감지 → 게임별 효과음 · 캐릭터 음성 · 카드/빙고 모션 트리거
  if (m.moves.length > prevLen && m.prevInit) {
    const kind = m.spec.kind;
    if (kind === 'poker' || kind === 'holdem') {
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
  }
  m.prevInit = true;
  m.prevLen = m.moves.length;
  m.prevRound = m.st.round || 0;
  if (m.st.over) {
    if (!O.lastEnd || O.lastEnd.gid !== m.spec.gid) {
      const stake = (m.spec.opt && m.spec.opt.stake) || stakeOf(m.spec.kind);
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
  if (m.st.over || m.spec.pl[m.st.turn] !== O.slot || !G.legal(m.st, v)) return;
  m.choose = null;
  buzz(m.spec.kind === 'gostop' ? 25 : 18); // 착수 · 화투 치기 · 카드 행동 진동
  m.mine.push([m.moves.length, v]);
  mergeMoves(); pushPresence(); render();
}
function miniMove(v) {
  const m = O && O.mg;
  if (!m) return;
  const kind = m.spec.kind, G = MG.games[kind];
  if (m.st.over || m.spec.pl[m.st.turn] !== O.slot) return;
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

function dropGames() { // 열려 있던 새 게임 판을 닫는다
  window.QuizUI?.drop(); window.TripUI?.drop(); window.ClubUI?.drop();
}

// ---------- 화면 그리기 ----------
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function render() {
  const ae = document.activeElement, keep = ae && ae.id && ae.tagName === 'INPUT' ? [ae.id, ae.value, ae.selectionStart] : null;
  if (S.screen !== 'home' && S.screen !== 'create' && S.screen !== 'look' && !O) S.screen = 'home';
  if (S.screen === 'home') renderHome();
  else if (S.screen === 'create') renderCreate();
  else if (S.screen === 'look') LookUI.render();
  else if (S.screen === 'lobby') renderLobby();
  else if (S.screen === 'mg') { if (O && O.mg) renderMini(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'mole') { if (O && O.mole) renderMole(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'club') { if (O && O.club) ClubUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'trip') { if (O && O.trip) TripUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'quiz') { if (O && O.quiz) QuizUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else { S.screen = 'lobby'; renderLobby(); }
  if (keep) { const el = document.getElementById(keep[0]); if (el) { el.value = keep[1]; el.focus(); try { el.setSelectionRange(keep[2], keep[2]); } catch {} } }
  renderExitModal();
  renderInstallModal();
  renderProfileModal();
  renderBankModal();
  renderSpeedModal();
  syncBackGuard();
  document.body.classList.toggle('looking', S.screen === 'look');
  document.body.classList.toggle('playing', S.screen === 'mg' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club');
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
  return `<button class="top-prof" id="openProfile" type="button" aria-label="내 지갑">💰 ${econ().shortWon(me.money)}${me.bankrupt ? `<em class="br-mini">파산${me.bankrupt}</em>` : ''}${debt > 0 ? `<small class="debt-mini">빚${econ().shortWon(debt)}</small>` : ''}</button>`;
}

function renderProfileModal() {
  if (!S.profModal || !econ()) return;
  const E = econ(), me = E.me();
  const debt = E.totalDebt(me);
  const cb = E.canBorrow(me); // 빚이 남아 있으면 다시 빌릴 수 없다
  const peers = O ? players().filter(p => p.presence.s !== O.slot).map(p => nameOf(p.presence.s)) : [];
  const debtEntries = Object.entries(me.peerDebts || {});
  const body = `<div class="wallet-box">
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
  app.insertAdjacentHTML('beforeend', `<div class="modal prof-modal" role="dialog" aria-label="내 지갑"><div class="res">
    <div style="display:flex;justify-content:center">${E.renderAvatar(myChar(), lookOfSlot(null), 'idle', S.nick || me.name, E.fmtWon(me.money) + (debt ? ` · 빚 ${E.shortWon(debt)}` : ''))}</div>
    <button class="nx-pill hi" id="openLook" style="margin:4px auto 10px;display:block">🎨 옷·소품 꾸미기</button>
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




const TITLE = '어서와 우리의 게임 이야';
const gameIcon = k => `<span class="gico g-${k}">${MG.games[k].icon}</span>`;
const newCode = () => { let c = ''; for (let i = 0; i < 4; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return c; };

// 첫 화면: 내 캐릭터, 게임 바로 고르기, 열린 방 목록
function renderHome() {
  const off = roomState !== 'ok';
  const rooms = S.rooms || [];
  const codeRow = `<div class="row join"><input id="code" class="codein" maxlength="4" placeholder="방 코드" value="${esc(S.code.toUpperCase())}" autocomplete="off" autocapitalize="characters"><button class="btn small" id="joinRoom" ${off ? 'disabled' : ''}>입장</button></div>${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}`;
  const list = rooms.map(r => {
    const G = MG.games[kindOf(r.k)];
    const open = S.joinCode === r.code;
    return `<div class="room${open ? ' open' : ''}"><button class="rhead" data-room="${esc(r.code)}">${gameIcon(kindOf(r.k))}<span class="rt"><b>${esc(r.nm || '이름 없는 방')}</b><small>${esc(G.name)} · ${r.n}/${G.max}명 입장${r.playing ? ' · 게임 중' : ''}</small></span><em>${open ? '닫기' : '입장'}</em></button>${open ? codeRow : ''}</div>`;
  }).join('');
  const empty = S.roomsErr ? `<p class="sub">${esc(S.roomsErr)}</p>` : S.rooms ? '<p class="sub">아직 열린 방이 없어요. 게임을 골라 방을 만들어 보세요!</p>' : '<p class="sub">방 목록을 불러오는 중…</p>';
  const av = LookUI.mine();
  app.innerHTML = `<div class="menu fit nx home"><div class="menu-in">
    <header class="nx-top"><h1 class="nx-logo">어서와 <b>우리의 게임</b> 이야</h1>${SHARE}<button class="nx-ib" id="openBank" type="button" aria-label="은행">🏦</button><button class="nx-ib" id="homeMenu" type="button" aria-label="설정" aria-expanded="${!!S.homeMenu}">⚙️</button>
      ${S.homeMenu ? `<div class="nx-menu"><button id="installBtn">📲 바탕화면 아이콘 만들기</button><button id="fsBtn">⛶ 전체화면</button><button id="speedBtn">⏱ 연출 속도</button><button id="sndToggle">${sfx() && sfx().isMuted() ? '🔇 소리 켜기' : '🔊 소리 끄기'}</button></div>` : ''}</header>
    <section class="nx-stage" style="background:${AV.BGS[av.bg][1]}">
      <button class="nx-me" data-next="expr" aria-label="표정 바꾸기">${LookUI.stage(av, econ() && econ().myLook())}</button>
      <div class="nx-side l">${walletBadgeHTML()}</div>
      <div class="nx-side"><button class="nx-pill hi" id="openLook">🎨 꾸미기</button><button class="nx-pill" data-next="expr">😆 표정</button><button class="nx-pill" data-next="pose">🕺 자세</button></div>
      <label class="nx-name"><input id="nick" maxlength="8" placeholder="이름 적기" value="${esc(S.nick)}" autocomplete="off"><i>✏️</i></label>
    </section>
    <section class="card nx-games"><h2>게임 고르고 바로 방 만들기</h2><div>${Object.keys(MG.games).filter(k => k !== 'mole').map(k => `<button data-game="${k}" ${off ? 'disabled' : ''}>${gameIcon(k)}<small>${MG.games[k].name}</small></button>`).join('')}</div></section>
    <section class="card rooms"><h2>열린 방 <small>${rooms.length ? rooms.length + '개' : ''}</small></h2>
      <div class="rlist">${S.joinCode === '*' ? `<div class="room open"><div class="rhead plain"><span class="rt"><b>코드로 들어가기</b><small>친구에게 받은 방 코드 4자리</small></span></div>${codeRow}</div>` : S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
        ${list || (S.joinCode === '*' ? '' : empty)}
      </div>
    </section>
    <div class="homebtns"><button class="btn ghost" id="byCode" ${off ? 'disabled' : ''}>${S.joinCode === '*' ? '닫기' : '코드로 들어가기'}</button><button class="btn" id="mkRoom" ${off ? 'disabled' : ''}>${roomState === 'wait' ? '연결 확인 중…' : roomState === 'none' ? '연결 안 됨' : '방 만들기'}</button></div>
  </div></div>`;
}

// 방 만들기: 게임 고르기
function renderCreate() {
  const def = (S.nick || '플레이어') + '의 방';
  app.innerHTML = `<div class="menu fit nx create"><div class="menu-in">
    <div class="sharebar"><button class="back" id="toHome">← 처음으로</button>${SHARE}</div>
    <h1 class="title small">게임 고르기</h1>
    <label class="namebar"><span>방 이름</span><input id="rname" maxlength="20" placeholder="${esc(def)}" value="${esc(S.rname)}"></label>
    <div class="games">${Object.keys(MG.games).filter(k => k !== 'mole').map(k => { const G = MG.games[k]; return `<button class="gcard" data-game="${k}">${gameIcon(k)}<b>${G.name}</b><small>${G.desc}</small><em>${G.min === 1 ? '1~' + G.max : G.max === 2 ? '2' : '2~' + G.max}명</em></button>`; }).join('')}</div>
    ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
  </div></div>`;
}

function optionCard() {
  if (O.kind === 'quiz') return QuizUI.optionCard(true);
  if (O.kind === 'trip') return TripUI.optionCard(true);
  if (ClubUI.isClub(O.kind)) return ClubUI.optionCard(true);
  if (O.kind === 'mole') return `<section class="card rulecard"><h2>게임 규칙</h2><p class="sub" style="text-align:left;margin:0">60초 동안 구멍에서 튀어나오는 캐릭터를 눌러 잡으세요. 일반 +1점 · 보너스 +3점 · 방해 -2점(최저 0점). 먼저 잡은 사람에게 점수가 들어가요.</p></section>`;
  if (O.kind === 'poker') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">최대 6인 · 체크 · 콜 · 하프 · 풀 · 다이!</p></section>`;
  if (O.kind === 'holdem') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">최대 6인 · 내 2장 + 공용 5장 · 체크 · 콜 · 하프 · 풀 · 다이!</p></section>`;
  if (O.kind === 'gostop') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">점 100원. 2인 맞고(7점·피박7장↓), 3인 고스톱(3점·피박5장↓), 4인은 광팔이 포함. 고박·멍따·광박·흔들기·총통 정식 룰!</p></section>`;
  return '';
}

function renderLobby() {
  const G = MG.games[O.kind], max = G.max;
  const ps = players(), watchers = O ? O.peers.filter(p => !(p.presence.s >= 0)).length : 0;
  const mode = O.kind === 'quiz' || O.kind === 'trip' || ClubUI.isClub(O.kind); // 놀이 방법을 고르는 게임 (컴퓨터 수는 거기서 정한다)
  const hostP = ps.find(p => p.presence.h), hc = hostP && hostP.presence.c, cpuN = O.host ? S.cpuAdd || 0 : hc && hc.cpuAdd || 0;
  const maxCpu = Math.max(0, max - ps.length), curCpu = mode || O.kind === 'mole' ? 0 : Math.max(ps.length < 2 ? 1 : 0, Math.min(maxCpu, cpuN));
  const seats = [0, 1, 2, 3].map(s => ps.find(p => p.presence.s === s)).filter(Boolean).map(p => {
    const s = p.presence.s;
    return `<button class="nx-p${p.sameTab ? ' mine' : ''}" style="--pc:${COLORS[s]}" ${p.sameTab ? 'id="openLook"' : 'disabled'}>${AV.svg(avOf(s), { view: 'stand' })}<b>${p.presence.h ? '👑 ' : ''}${esc(nameOf(s))}</b></button>`;
  });
  for (let i = 0; i < curCpu; i++) seats.push(`<div class="nx-p cpu">${AV.svg(avOf(90 + i), { view: 'stand' })}<b>${esc(nameOf(90 + i))}</b></div>`);
  const free = Math.max(0, Math.min(4, max) - seats.length), fig = seats.length;
  for (let i = 0; i < free; i++) seats.push(`<button class="nx-p empty" data-invite="1"><i></i><b>초대하기</b></button>`);
  const av = avOf(hostP ? hostP.presence.s : O.slot);
  app.innerHTML = `<div class="menu fit nx lobby lob-${O.kind}${mode ? ' lob-quiz' : ''}${S.pickGame ? ' picking' : ''}"><div class="menu-in">
    <div class="nx-bar"><button class="back" id="leave">← 방 나가기</button>${SHARE}</div>
    <div class="rtitle">${gameIcon(O.kind)}<span><b>${esc(O.rname || G.name)}</b><small>${esc(G.name)}${ps.length > max ? ` · 이 게임은 ${max}명까지, 나머지는 구경` : ''}</small></span>${O.host ? `<button class="swbtn" id="swGame">${S.pickGame ? '닫기' : '게임 바꾸기'}</button>` : ''}</div>
    ${O.host && S.pickGame ? `<div class="gamerow">${Object.keys(MG.games).map(k => k === 'mole' ? `<button class="gsw locked" type="button" disabled>${gameIcon(k)}<small>준비 중</small></button>` : `<button class="gsw${k === O.kind ? ' on' : ''}" data-switch="${k}">${gameIcon(k)}<small>${MG.games[k].name}</small></button>`).join('')}</div>` : ''}
    <div class="nx-code"><small>방 코드</small><div class="codebox">${O.code.toUpperCase().split('').map(ch => `<span>${esc(ch)}</span>`).join('')}</div><button class="hint" id="copy">복사</button>${STANDALONE ? '<button class="btn small" id="copyLink">초대 링크</button>' : ''}</div>
    <section class="nx-scene n${fig + free}" style="background:${AV.BGS[av.bg][1]}"><span class="nx-cnt">참가자 ${ps.length}명 · 최대 ${max}명${watchers ? ` · 구경 ${watchers}명` : ''}</span>${seats.join('')}</section>
    <div class="nx-tools">${walletBadgeHTML()}<button class="nx-pill" data-next="expr">😆 표정</button><button class="nx-pill" data-next="pose">🕺 자세</button><button class="nx-pill hi" id="openLook2">🎨 꾸미기</button></div>
    ${!O.ready ? '<p class="sub light">자리를 정하는 중…</p>' : O.slot < 0 ? '<p class="sub light">자리가 다 찼어요. 구경만 할 수 있어요.</p>' : ''}
    ${O.kind === 'mole' ? '<section class="card"><p class="sub">두더지 잡기는 업데이트 준비 중이에요. 방장이 [게임 바꾸기]로 다른 게임을 골라 주세요.</p></section>' : ''}
    ${O.host && O.kind !== 'mole' && (O.kind === 'quiz' ? ps.length > 1 && QuizUI.staked() : O.kind === 'trip' ? ps.length > 1 && TripUI.staked() : ClubUI.isClub(O.kind) ? ps.length > 1 && ClubUI.staked() : true) ? (() => {
        const sr = econ() ? econ().stakeRule(O.kind) : { def: 1000, min: 1000, max: 10000, step: 1000, label: '판돈' };
        return `<section class="card">${mode ? '' : `<div class="cpu-row"><span>컴퓨터 추가 (최대 ${max}인)</span><div class="cpu-ctrl"><button data-cpu-add="-1" ${curCpu <= (ps.length < 2 ? 1 : 0) ? 'disabled' : ''}>－</button><output>${curCpu}명</output><button data-cpu-add="1" ${curCpu >= maxCpu ? 'disabled' : ''}>＋</button></div></div>`}
          <div class="stake-row"><span>${sr.label}</span><div class="stake-ctrl"><button data-stake="-1">－</button><output>${stakeOf(O.kind).toLocaleString('ko-KR')}원</output><button data-stake="1">＋</button></div></div></section>`;
      })() : ''}
    ${O.host ? optionCard() + `<button class="btn" id="hostGo" ${O.kind === 'mole' ? 'disabled style="background:#9aa0a6;color:#fff;cursor:not-allowed;opacity:.75"' : ''}>${O.kind === 'mole' ? '업데이트 준비 중' : ps.length > 1 ? '다함께 시작' : '시작하기'}</button>`
      : O.kind === 'quiz' ? QuizUI.optionCard(false) : O.kind === 'trip' ? TripUI.optionCard(false) : ClubUI.isClub(O.kind) ? ClubUI.optionCard(false) : `<section class="card"><h2>방장을 기다리는 중</h2><p class="sub" style="text-align:left;margin:0">방장이 시작하면 바로 게임이 열려요.</p></section>`}
  </div></div>`;
  if (O.kind === 'quiz') QuizUI.sheets();
  if (O.kind === 'trip') TripUI.sheets();
  if (ClubUI.isClub(O.kind)) ClubUI.sheets();
}

// 카드 게임 화면
function renderMini() {
  const m = O.mg, G = MG.games[m.spec.kind], st = m.st, pl = m.spec.pl;
  const mySide = pl.indexOf(O.slot);
  const turnSlot = st.over ? -1 : pl[st.turn];
  // 턴 타이머(표시 전용): 차례가 바뀐 시각을 이 기기에서 기록해 남은 시간 게이지와 "고민 중..."을 보여 준다
  const tKey = st.over ? '' : st.turn + ':' + m.moves.length;
  if (m.turnKey !== tKey) { m.turnKey = tKey; m.turnAt = Date.now(); }
  // 게이지는 차례인 사람의 프로필(.tgauge)에 그려지고, 다시 그려도 이어지도록 경과 시간을 음수 지연으로 넘긴다
  const tStyle = `--tsec:${TURN_SEC}s;--tdelay:-${Math.min(TURN_SEC, (Date.now() - m.turnAt) / 1000).toFixed(2)}s`;
  const gone = pl.filter(s => !isCpu(s) && !players().some(p => p.presence.s === s));
  let msg;
  if (st.over) msg = st.winners.length ? st.winners.map(nameOf).join(', ') + ' 승리!' : '무승부!';
  else if (gone.length) msg = `${gone.map(nameOf).join(', ')}님이 나갔어요.`;
  else if (turnSlot === O.slot) msg = '내 차례예요!';
  else msg = mySide < 0 ? '구경하는 중이에요.' : `${nameOf(turnSlot)} 차례예요…`;
  if (!st.over && !gone.length && G.msg) msg = G.msg(st, m.spec, mySide, nameOf) || msg;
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
    const sub = G.resultSub ? G.resultSub(st, m.spec, nameOf) : '';
    const resKind = pl.includes(O.slot) ? (st.winners.includes(O.slot) ? 'win' : st.winners.length ? 'lose' : 'draw') : null;
    if (resKind && !m.resultSfx) { m.resultSfx = true; playResultFX(resKind, myChar()); }
    const myDelta = O.lastEnd && O.lastEnd.gid === m.spec.gid && mySide >= 0 ? O.lastEnd.deltas[mySide] : (st.delta && mySide >= 0 ? st.delta[mySide] : 0);
    const castHTML = resKind && econ() ? renderResultCast(pl, O.slot, resKind, st.winners) : '';
    const gwin = resKind === 'win' && typeof G.winHead === 'function' && window.HwFX; // 고스톱 승리: 나무 간판 + 금화
    app.insertAdjacentHTML('beforeend', `<div class="modal${gwin ? ' gwin' : m.spec.kind === 'gostop' ? ' glose' : ''}">${gwin ? HwFX.stacks() : ''}<div class="res">${gwin ? G.winHead(st, mySide) : resKind ? banner(resKind) : ''}${stageHTML ? `<div class="res-stage">${stageHTML}</div>` : ''}${castHTML}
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
function banner(kind, slot) { // slot 을 안 주면 내 캐릭터
  const pic = (ex, pose) => AV.svg(avOf(slot), { view: 'bust', ex, pose });
  if (kind === 'win') {
    const sp = [
      ['-64px', '-36px', '22px', '0s', '✨'], ['62px', '-34px', '24px', '.2s', '⭐'],
      ['-76px', '10px', '18px', '.35s', '✨'], ['74px', '12px', '20px', '.1s', '🌟'],
      ['-32px', '-64px', '20px', '.45s', '⭐'], ['34px', '-62px', '22px', '.28s', '✨']
    ].map(([tx, ty, sz, d, ch]) => `<span class="sp" style="--tx:${tx};--ty:${ty};--sz:${sz};--d:${d}">${ch}</span>`).join('');
    return `<div class="ban win" aria-label="승리"><div class="rays"></div>${Array.from({ length: 14 }, (_, i) => `<i class="cf" style="--a:${i * 26}deg;--d:${(i % 4) * 0.08}s;--c:${['#ffd23f', '#ff6b6b', '#4dabf7', '#69db7c', '#e599f7'][i % 5]}"></i>`).join('')}
      <div class="ban-emo dance">${sp}${pic(5, 2)}</div>
      <b>승리!</b><em>VICTORY</em></div>`;
  }
  if (kind === 'lose') {
    return `<div class="ban lose" aria-label="패배">${Array.from({ length: 10 }, (_, i) => `<i class="rd" style="--x:${8 + i * 9}%;--d:${(i % 5) * 0.25}s"></i>`).join('')}
      <div class="ban-emo kneel"><div class="puddle"></div>${pic(2, 0)}</div>
      <b>패배…</b><em>DEFEAT</em></div>`;
  }
  return `<div class="ban draw"><div class="ban-emo">${pic(4, 3)}</div><b>무승부</b><em>DRAW</em></div>`;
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
  if (e >= 0) { el.className = 'fxemo'; { const av = avOf(m.me ? null : m.slot); el.innerHTML = (av.base === 4 ? AV.svg(av, { view: 'face', ex: EMO[e].k }) : emoImg(e)) + `<span style="background:${col}">${esc(m.me ? '나' : m.name)}</span>`; } document.body.appendChild(el); }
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
    <div class="emogrid">${EMO.map((e, i) => e.c === myChar() ? `<button data-emo="${i}" aria-label="${e.l}">${LookUI.mine().base === 4 ? AV.svg(LookUI.mine(), { view: 'face', ex: e.k }) : emoImg(i)}<small>${e.l}</small></button>` : '').join('')}</div>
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
  const mh = e.target.closest('[data-mole-hit]');
  // 두더지: 화면이 자주 다시 그려져 click이 끊기므로 누르는 즉시(pointerdown) 처리
  if (mh && S.screen === 'mole') { e.preventDefault(); sfx()?.tick(); moleHit(mh.dataset.moleHit); return; }
  const mv = e.target.closest('[data-mv]');
  if (mv && S.screen === 'mg') { e.preventDefault(); miniMove(+mv.dataset.mv); return; }
});
app.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  const id = t.id;
  if (S.homeMenu && !['homeMenu', 'sndToggle'].includes(id)) S.homeMenu = false;
  if (id === 'sndToggle') { sfx()?.toggleMute(); render(); return; }
  if (t.dataset.moleHit && S.screen === 'mole') { if (e.detail === 0) { sfx()?.tick(); moleHit(t.dataset.moleHit); } return; } // 키보드 조작만 click으로
  if (id === 'endGame') { sfx()?.btn(); if (isGameActive()) { S.exitModal = 'end'; render(); } else exitToLobby(); return; }
  if (id === 'speedBtn') { sfx()?.btn(); S.speedModal = true; render(); return; }
  if (id === 'speedClose') { sfx()?.btn(); S.speedModal = false; render(); return; }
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
  if (id === 'openProfile') { sfx()?.btn(); S.profModal = true; S.profMsg = ''; render(); return; }
  if (id === 'profClose') { sfx()?.btn(); S.profModal = false; render(); return; }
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
  if (id === 'homeMenu') { sfx()?.btn(); saveNick(); S.homeMenu = !S.homeMenu; render(); }
  else if (id === 'openLook' || id === 'openLook2') { sfx()?.btn(); if (!O) saveNick(); S.profModal = false; openLook(); }
  else if (t.dataset.next) { sfx()?.tick(); if (!O) saveNick(); const nm = LookUI.next(t.dataset.next); if (S.screen === 'home') document.querySelector('.nx-me')?.classList.add('pop'); if (nm && O) buzz(10); }
  else if (t.dataset.invite) { document.getElementById(STANDALONE ? 'copyLink' : 'copy')?.click(); toast('초대 링크를 복사했어요. 친구에게 보내 주세요!', 'info'); }
  else if (id === 'mkRoom') { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.screen = 'create'; render(); }
  else if (id === 'toHome') { sfx()?.btn(); S.err = ''; S.screen = 'home'; render(); }
  else if (t.dataset.game === 'mole') { sfx()?.wrong(); }
  else if (t.dataset.game) { sfx()?.btn(); if (S.screen === 'home') { saveNick(); S.rname = ''; } if (needChar()) return; const el = document.getElementById('rname'); S.rname = el ? el.value.trim().slice(0, 20) : ''; enterRoom(newCode(), true, t.dataset.game, S.rname || (S.nick || '플레이어') + '의 방'); }
  else if (t.dataset.room) { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.joinCode = S.joinCode === t.dataset.room ? '' : t.dataset.room; S.code = ''; render(); document.getElementById('code')?.focus(); }
  else if (id === 'byCode') { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.joinCode = S.joinCode === '*' ? '' : '*'; render(); document.getElementById('code')?.focus(); }
  else if (id === 'swGame') { sfx()?.btn(); S.pickGame = !S.pickGame; render(); }
  else if (t.dataset.switch && O && O.host && MG.games[t.dataset.switch] && t.dataset.switch !== 'mole') { S.qsheet = ''; sfx()?.btn(); O.kind = t.dataset.switch; S.pickGame = false; pushPresence(); render(); }
  else if (id === 'seeBoard' && O && O.mg) { sfx()?.btn(); O.mg.dismissed = true; render(); }
  else if (id === 'joinRoom') { sfx()?.btn(); enterRoom(document.getElementById('code').value, false); }
  else if (id === 'leave') { sfx()?.btn(); leaveRoom(); }
  else if (id === 'chatOpen2' && O) { sfx()?.btn(); O.open = true; O.typing = false; O.unread = 0; renderChat(); }
  else if (id === 'copyLink') { sfx()?.btn(); const url = location.origin + location.pathname + '#' + O.code; navigator.clipboard?.writeText(url).then(() => { t.textContent = '복사했어요!'; }, () => { t.textContent = url; }); }
  else if (id === 'copy') { sfx()?.btn(); navigator.clipboard?.writeText(O.code.toUpperCase()).then(() => { t.textContent = '복사됨'; }, () => {}); }
  else if (id === 'hostGo') { if (O && O.kind === 'mole') return; sfx()?.btn(); hostStartMini(); }
  else if (id === 'home') {
    sfx()?.btn();
    if (isGameActive()) { S.exitModal = true; render(); return; }
    exitToLobby();
  }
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
  if (e.target.id === 'nick') { S.nick = e.target.value.trim().slice(0, 8); store.set('nick', S.nick); econ()?.setMyName(S.nick); }
});
function saveNick() {
  const el = document.getElementById('nick');
  if (el) { S.nick = el.value.trim().slice(0, 8); store.set('nick', S.nick); econ()?.setMyName(S.nick); }
}
addEventListener('resize', () => { if (S.screen === 'mg' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') render(); });
setInterval(() => {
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

// 낱말 퍼즐·퀴즈(quiz-ui.js), 타일 여행(trip-ui.js), 오셀로·오목·빙고(club-ui.js)가 쓰는 도구
[window.QuizUI, window.TripUI, window.ClubUI].forEach(ui => ui?.init({
  app, esc, store, fmt, toast, buzz, sfx, voice, econ, render, pushPresence, players, nameOf, colorOf, charOfSlot, faceOf, sndBtn, banner, playResultFX, myChar, stakeOf, wonStr,
  S: () => S, O: () => O, clearGames: () => { dropGames(); O.mg = null; S.pickGame = false; }
}));

LookUI.init({ app, esc, store, toast, sfx, econ, myChar, saveNick, S: () => S, changed: lookChanged, close: closeLook });

// 새 버전으로 바꿔도 되는 때인지 index.html 이 물어본다
window.NP_BUSY = () => !S || !!O || S.screen !== 'home' || document.activeElement?.tagName === 'INPUT';

function boot(data) {
  S = Object.assign(freshState(), data && data.screen ? data : {});
  S.screen = 'home'; S.err = ''; S.joinCode = ''; S.rooms = null; S.roomsErr = '';
  const hm = STANDALONE && /^#([a-z0-9]{4})$/i.exec(location.hash);
  if (hm) { S.code = hm[1].toLowerCase(); S.joinCode = '*'; }
  if (!LookUI.has()) { LookUI.open('home', true); S.screen = 'look'; } // 처음 온 사람은 캐릭터부터 만든다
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
  window.claude?.hot?.snapshot?.(() => S);
  const use = window.claude?.use;
  if (!use) { roomState = 'none'; render(); return; }
  use('room').then(r => { roomNS = r; roomState = r ? 'ok' : 'none'; if (S.screen === 'home' || S.screen === 'create') render(); }, () => { roomState = 'none'; render(); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
