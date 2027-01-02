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
const OLD_KIND = { word: 'quiz', tile: 'trip', omok: 'omok2', othello: 'oth2', bingo: 'bingo2', poker: 'poker2', holdem: 'holdem2', mole: 'whack' };
const kindOf = k => MG.games[k] ? k : OLD_KIND[k] || 'quiz';

const econ = () => window.ECON;
const isCpu = s => econ() ? econ().isCpuSlot(s) : s === 9;
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstallPrompt = e; if (S && S.screen === 'home') render(); });
function stakeOf(kind) {
  if (econ() && !econ().isBet(kind)) return 0; // 내기는 카드 게임에서만 한다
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
    homeMenu: false, potModal: false, resignModal: false, raceLv: store.get('raceLv', 1), friend: '', bankModal: false, bankPw: false, bankMsg: '', speedModal: false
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
  if (!econ()) return { eq: {}, money: 1000000 };
  if (isCpu(slot)) return econ().cpuLook(slot);
  if (O && slot === O.slot) return econ().myLook();
  if (O) {
    const p = players().find(x => x.presence.s === slot);
    if (p && p.presence.lk && typeof p.presence.lk === 'object') return p.presence.lk;
  }
  return econ().myLook();
}
function isGameActive() {
  if (S.screen === 'mg' && O && O.mg && !O.mg.st.over) return true;
  if (S.screen === 'whack' && O && O.whack && !O.whack.over) return true;
  if (S.screen === 'bishi' && O && O.bishi && !O.bishi.over) return true;
  if (S.screen === 'land' && O && O.land && !O.land.over) return true;
  if (S.screen === 'spot' && O && O.spot && !O.spot.over) return true;
  if (S.screen === 'quiz' && O && O.quiz && !O.quiz.over) return true;
  if (S.screen === 'trip' && O && O.trip && !O.trip.over) return true;
  if (S.screen === 'club' && O && O.club && !O.club.over) return true;
  return false;
}
// 뒤로가기: 화면을 누를 때 방문 기록을 BACK_MAX 칸까지 미리 쌓아 두고, 뒤로가기 한 번에 한 칸씩 쓰면서 직전 화면으로 간다.
// 사람이 누르지 않았는데 쌓은 기록은 브라우저가 뒤로가기 때 건너뛸 수 있어서(페이지를 벗어남) 꼭 누른 순간에 쌓는다
const BACK_MAX = 12;
let backPos = history.state && history.state.np > 0 ? history.state.np : 0, backUrl = location.pathname + location.search + location.hash, backSkip = false;
function setUrl(url) { // 지금 주소를 바꾼다 (기록의 칸 번호는 그대로)
  backUrl = url;
  try { history.replaceState({ np: backPos }, '', url); } catch {}
}
function fillBack(e) {
  if (backSkip || e && (e.altKey || e.button > 2 || /^(Alt|Escape|BrowserBack|GoBack)$/.test(e.key))) return; // 뒤로가기 자체로 쓰는 키·단추는 빼고
  try { while (backPos < BACK_MAX) { history.pushState({ np: backPos + 1 }, '', backUrl); backPos++; } } catch {}
}
['pointerup', 'click', 'keydown'].forEach(ev => addEventListener(ev, fillBack, true));
window.addEventListener('popstate', e => {
  const np = e.state && Number.isInteger(e.state.np) ? e.state.np : null;
  if (np == null && location.hash && backPos > 0) { backPos++; setUrl(location.href); return; } // 주소를 직접 고친 때
  const fwd = np > backPos;
  backPos = np || 0;
  setUrl(backUrl);
  if (backSkip) { backSkip = false; return; }
  if (fwd) return;
  if (goBack()) { if (!backPos) fillBack(); return; } // 누르지 않고 뒤로가기만 계속해서 기록을 다 썼을 때
  // 첫 화면에서는 남은 기록을 비워 두어, 한 번 더 누르면 정말 나가게 한다
  toast('한 번 더 누르면 게임에서 나가요');
  if (backPos) { backSkip = true; history.go(-backPos); }
});
// 지금 보이는 창(설명서, 놀이 방법 고르기 등)을 닫는다. 다른 게임에 남은 창 표시는 세지 않는다
function closeGameSheet() {
  if (!O || (S.screen === 'home' || S.screen === 'create' || S.screen === 'look')) return false;
  const ui = O.kind === 'quiz' ? QuizUI : O.kind === 'trip' ? TripUI : O.kind === 'whack' ? WhackUI : O.kind === 'bishi' ? BishiUI : O.kind === 'land' ? LandUI : O.kind === 'spot' ? SpotUI : ClubUI.isClub(O.kind) ? ClubUI : null;
  return !!ui && ui.closeSheet();
}
// 직전 화면으로. 맨 위에 떠 있는 창부터 하나씩 닫고, 첫 화면이라 더 갈 곳이 없으면 false
function goBack() {
  if (window.ACCT?.closeSheet()) return true; // 관리자 창
  if (window.TalkUI?.closeSheet()) return true; // 메시지·알림 창
  if (VoiceChat.closeSheet()) return true; // 수다방 창
  if (window.HOUSE?.back()) return true; // 집 고치기
  if (!S) return false; // 첫 화면이 나오기 전
  if (O && O.open) { O.open = O.typing = false; renderChat(); return true; }
  if (S.potModal) { S.potModal = false; render(); return true; }
  if (S.profModal || S.installModal || S.bankModal || S.speedModal) {
    S.profModal = S.installModal = S.bankModal = S.speedModal = false; S.bankPw = false; render(); return true;
  }
  if (S.resignModal) { S.resignModal = false; render(); return true; }
  if (S.exitModal) { S.exitModal = false; render(); return true; }
  if (S.friend) { S.friend = ''; render(); return true; }
  if (closeGameSheet()) { render(); return true; }
  if (S.screen === 'mg' || S.screen === 'whack' || S.screen === 'bishi' || S.screen === 'land' || S.screen === 'spot' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') {
    if (isGameActive()) { S.exitModal = 'end'; render(); return true; }
    exitToLobby(); return true;
  }
  if (S.screen === 'lobby') {
    if (S.pickGame) { S.pickGame = false; render(); return true; }
    leaveRoom(); return true;
  }
  if (S.screen === 'create') { S.err = ''; S.screen = 'home'; render(); return true; }
  if (S.screen === 'look' && LookUI.closeStudio()) return true; // 디자인 앱
  if (S.screen === 'look') { saveNick(); closeLook(O ? 'lobby' : 'home'); return true; }
  if (S.homeMenu) { S.homeMenu = false; render(); return true; }
  if (S.joinCode) { S.joinCode = ''; S.err = ''; render(); return true; }
  return false;
}
function exitToLobby() {
  S.exitModal = false;
  if (O && (O.mg || O.whack || O.bishi || O.land || O.spot || O.quiz || O.trip || O.club)) {
    O.skip = O.quiz ? O.quiz.gid : O.trip ? O.trip.gid : O.club ? O.club.gid : O.whack ? O.whack.gid : O.bishi ? O.bishi.gid : O.land ? O.land.gid : O.spot ? O.spot.gid : O.mg.spec.gid;
    if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
    dropGames(); O.mg = null; S.screen = 'lobby'; pushPresence(); render();
  } else if (O) { S.screen = 'lobby'; render(); }
  else { S.screen = 'home'; render(); }
}
function exitToHome() {
  S.exitModal = false;
  if (O) {
    if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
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
  const pres = { n: O.name, s: O.slot, st: O.st, h: O.host, ch: O.mine, ci: myChar(), av: LookUI.code(), lk: econ() ? econ().myLook() : null, k: O.kind, rn: O.rname, pw: POT.me(), vc: VoiceChat.presence(), c: O.host ? { pot: POT.host(), stake: stakeOf(O.kind), cpuAdd: S.cpuAdd, q: O.kind === 'quiz' ? QuizUI.hostOpt() : O.kind === 'trip' ? TripUI.hostOpt() : ClubUI.isClub(O.kind) ? ClubUI.hostOpt() : O.kind === 'whack' ? WhackUI.hostOpt() : O.kind === 'bishi' ? BishiUI.hostOpt() : O.kind === 'land' ? LandUI.hostOpt() : O.kind === 'spot' ? SpotUI.hostOpt() : null } : null, mv: null };
  pres.qz = null; pres.qm = O.kind === 'quiz' ? QuizUI.meta() : null;
  pres.tq = null; pres.tm = O.kind === 'trip' ? TripUI.meta() : null;
  pres.cq = null; pres.cm = ClubUI.isClub(O.kind) ? ClubUI.meta() : null;
  pres.wq = null; pres.wm = O.kind === 'whack' ? WhackUI.meta() : null;
  pres.bq = null; pres.bm = O.kind === 'bishi' ? BishiUI.meta() : null;
  pres.lq = null; pres.lm = O.kind === 'land' ? LandUI.meta() : null;
  pres.sq = null;
  if (O.spot) {
    Object.assign(pres, { gid: O.spot.gid, g: O.host ? O.spot.spec : null, sq: SpotUI.presence() });
  } else if (O.land) {
    Object.assign(pres, { gid: O.land.gid, g: O.host ? O.land.spec : null, lq: LandUI.presence() });
  } else if (O.bishi) {
    Object.assign(pres, { gid: O.bishi.gid, g: O.host ? O.bishi.spec : null, bq: BishiUI.presence() });
  } else if (O.whack) {
    Object.assign(pres, { gid: O.whack.gid, g: O.host ? O.whack.spec : null, wq: WhackUI.presence() });
  } else if (O.club) {
    Object.assign(pres, { gid: O.club.gid, g: O.host ? O.club.spec : null, cq: ClubUI.presence() });
  } else if (O.quiz) {
    Object.assign(pres, { gid: O.quiz.gid, g: O.host ? O.quiz.spec : null, qz: QuizUI.presence() });
  } else if (O.trip) {
    Object.assign(pres, { gid: O.trip.gid, g: O.host ? O.trip.spec : null, tq: TripUI.presence() });
  } else if (O.mg) {
    Object.assign(pres, { gid: O.mg.spec.gid, g: O.host ? O.mg.spec : null, mv: O.mg.race ? [O.mg.race.R.p, O.mg.race.d] : O.mg.mine });
  } else Object.assign(pres, { gid: null, g: null });
  O.room.presence(pres).catch(() => {});
  // 방 목록에 보일 정보 (바뀌었을 때만 보낸다)
  if (O.room.meta) {
    const meta = { k: O.kind, nm: O.rname || '', h: O.host ? 1 : 0, p: (O.mg && !O.mg.st.over) || (O.quiz && !O.quiz.over) || (O.trip && !O.trip.over) || (O.club && !O.club.over) || (O.whack && !O.whack.over) || (O.bishi && !O.bishi.over) || (O.land && !O.land.over) || (O.spot && !O.spot.over) ? 1 : 0, s: O.slot >= 0 ? 1 : 0 };
    const ms = JSON.stringify(meta);
    FriendsUI.where(O, meta.p);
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
  if (/^[01]/.test(code)) { S.err = '방 코드가 맞지 않아요.'; render(); return; } // 접속자 현황(friends.js)과 메시지(talk.js)를 담는 자리
  if (!create && S.joinCode && S.joinCode !== '*' && code !== S.joinCode) { S.err = '방 코드가 맞지 않아요.'; render(); return; }
  if (!create && !kind && S.rooms) { const r = S.rooms.find(r => r.code === code); if (r) { kind = r.k; rname = r.nm; } }
  S.err = '방에 들어가는 중…'; render();
  let room;
  try { room = await roomNS.join('np-' + code); } catch (e) { S.err = '방에 들어가지 못했어요. 잠시 뒤 다시 해 주세요.'; render(); return; }
  if (STANDALONE) setUrl('#' + code);
  O = { room, code, st: 0, slot: -1, host: create, name: nick || '플레이어', peers: [], ready: false, chat: [], mine: [], seen: {}, open: false, unread: 0,
    kind: kindOf(kind), joinAt: Date.now(), typing: false, rname: String(rname || '').slice(0, 20), mg: null, quiz: null, trip: null, club: null, whack: null, bishi: null, land: null, spot: null, pot: null, round: 0, skip: '', metaStr: '' };
  EMO.forEach((e, i) => { if (e.c === myChar()) new Image().src = `img/emo/${e.c}-${e.k}.webp`; }); // 내 이모티콘 미리 받아 두기
  S.err = ''; S.code = code; S.screen = 'lobby'; S.joinCode = '';
  room.onPeers(ch => { if (O && O.room === room) { O.peers = ch.peers.filter(p => p.kind === 'viewer'); onPeersUpdate(); } }, () => { if (O && O.room === room) { S.err = '연결이 끊겼어요.'; leaveRoom(); } });
  FriendsUI.where(O);
  pushPresence();
  render(); renderChat();
  setTimeout(() => { if (!O || O.room !== room) return; pickSlot(); O.ready = true; pushPresence(); onPeersUpdate(); }, 1500);
}

function pickSlot() {
  learnKind();
  const taken = O.peers.filter(p => !p.sameTab).map(p => p.presence.s);
  O.slot = [0, 1, 2, 3].find(s => !taken.includes(s)) ?? -1;
  O.st = Date.now();
}

function leaveRoom() {
  dropGames();
  VoiceChat.leave();
  if (O && O.room) O.room.leave().catch(() => {});
  FriendsUI.where(null);
  if (STANDALONE) setUrl(location.pathname);
  O = null; S.potModal = false; S.screen = 'home'; render(); renderChat();
}
// 방장(또는 먼저 온 사람)의 상태에서 방의 게임 종류와 이름을 배운다
function learnKind() {
  if (O.host) return;
  const src = O.peers.filter(p => !p.sameTab && (MG.games[p.presence.k] || OLD_KIND[p.presence.k])).sort((a, z) => (z.presence.h ? 1 : 0) - (a.presence.h ? 1 : 0))[0];
  if (src) { O.kind = kindOf(src.presence.k); if (src.presence.rn) O.rname = String(src.presence.rn).slice(0, 20); }
}

function onPeersUpdate() {
  if (!O) return;
  readChat();
  VoiceChat.sync();
  learnKind();
  let dirty = false;
  const others = O.peers.filter(p => !p.sameTab);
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
  POT.learn();
  // 방장이 시작한 판 따라가기
  if (!O.host) {
    const h = others.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
    const spec = h && h.presence.g;
    // 판이 끝난 뒤 방장이 대기실로 가면 같이 대기실로
    if (h && !spec && ((O.mg && O.mg.st.over) || (O.quiz && O.quiz.over) || (O.trip && O.trip.over) || (O.club && O.club.over && !O.club.alone) || (O.whack && O.whack.over) || (O.bishi && O.bishi.over) || (O.land && O.land.over) || (O.spot && O.spot.over))) {
      if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
      dropGames(); O.mg = null; S.screen = 'lobby'; pushPresence(); render(); return;
    }
    if (spec && spec.kind === 'quiz') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && QuizUI.follow(spec)) return;
    } else if (spec && spec.kind === 'trip') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && TripUI.follow(spec)) return;
    } else if (spec && spec.kind === 'whack') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && WhackUI.follow(spec)) return;
    } else if (spec && spec.kind === 'bishi') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && BishiUI.follow(spec)) return;
    } else if (spec && spec.kind === 'land') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && LandUI.follow(spec)) return;
    } else if (spec && spec.kind === 'spot') {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && SpotUI.follow(spec)) return;
    } else if (spec && ClubUI.isClub(spec.kind)) {
      if (typeof spec.gid === 'string' && spec.gid !== O.skip && O.ready && ClubUI.follow(spec)) return;
    } else if (spec && typeof spec.gid === 'string' && spec.gid !== O.skip && spec.kind && MG.games[spec.kind] && Array.isArray(spec.pl) && (!O.mg || O.mg.spec.gid !== spec.gid)) {
      const bank = {};
      if (spec.opt && spec.opt.bank && typeof spec.opt.bank === 'object') for (const k in spec.opt.bank) if (/^\d{1,2}$/.test(k) && isFinite(+spec.opt.bank[k])) bank[k] = Math.round(+spec.opt.bank[k]);
      const stake = spec.opt && isFinite(+spec.opt.stake) ? Math.round(+spec.opt.stake) : stakeOf(spec.kind);
      const pl = spec.pl.slice(0, 6).map(x => +x);
      startMini({ gid: spec.gid, kind: spec.kind, pl, opt: { stake, bank, lv: Math.max(1, Math.min(3, Math.round(spec.opt && +spec.opt.lv) || 1)), pot: POT.clean(spec.opt && spec.opt.pot, pl) }, seed: +spec.seed | 0 });
      return;
    }
  }
  if (O.mg) mergeMoves();
  if (O.quiz) QuizUI.merge();
  if (O.kind === 'quiz') QuizUI.learn();
  if (O.trip) TripUI.merge();
  if (O.kind === 'trip') TripUI.learn();
  if (O.club) ClubUI.merge();
  if (O.whack) WhackUI.merge();
  if (O.kind === 'whack') WhackUI.learn();
  if (O.bishi) BishiUI.merge();
  if (O.kind === 'bishi') BishiUI.learn();
  if (O.land) LandUI.merge();
  if (O.spot) SpotUI.merge();
  if (O.kind === 'land') LandUI.learn();
  ClubUI.learn();
  if (dirty) pushPresence();
  if (S.screen === 'lobby' || S.screen === 'mg' || S.screen === 'whack' || S.screen === 'bishi' || S.screen === 'land' || S.screen === 'spot' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club') render();
}
function myPeer() { const me = O.peers.find(p => p.sameTab); return me ? me.peer : ''; }


// ---------- 카드 게임 (온라인 방) ----------
// 각자 자기가 둔 수를 [순번, 수] 로 상태에 싣고, 모두의 수를 순번대로 모아 판을 다시 만든다.

// 카드 게임은 빚이 없으므로, 판돈의 10배는 가지고 있어야 시작한다 (방장이 나눠 준 돈으로 할 때는 상관없다)
function poorForBet() {
  if (!econ() || !isStaked() || S.potModal) return false;
  const ps = players(); if (O.pot && ps.length > 1) return false;
  const need = stakeOf(O.kind) * 10, poor = ps.map(p => p.presence.s).filter(s => { const m = s === O.slot ? econ().me().money : +moneyLookOfSlot(s).money; return Number.isFinite(m) && m < need; });
  if (!poor.length) return false;
  toast(`${poor.map(s => s === O.slot ? '나' : nameOf(s)).join(', ')}: 돈이 모자라요. ${econ().shortWon(need)}원이 있어야 해요`, 'warn');
  if (poor.includes(O.slot)) toast(econ().canFree() ? '💰 내 지갑에서 무료로 채울 수 있어요' : '다른 게임을 이겨서 돈을 모아 보세요', 'info');
  if (O.mg || O.club) exitToLobby();
  return true;
}
function hostStartMini() {
  if (poorForBet()) return;
  if (O.kind === 'whack') { WhackUI.hostStart(); return; }
  if (O.kind === 'bishi') { BishiUI.hostStart(); return; }
  if (O.kind === 'land') { LandUI.hostStart(); return; }
  if (O.kind === 'spot') { SpotUI.hostStart(); return; }
  if (O.kind === 'quiz') { QuizUI.hostStart(); return; }
  if (O.kind === 'trip') { TripUI.hostStart(); return; }
  if (ClubUI.isClub(O.kind)) { ClubUI.hostStart(); return; }
  const G = MG.games[O.kind];
  const sit = POT.seats(isStaked());
  if (!sit) return;
  const humans = sit.filter(s => s >= 0).slice(0, G.max);
  let pl = humans.slice();
  const maxCpu = Math.max(0, G.max - pl.length);
  const wantCpu = Math.max(humans.length < 2 ? 1 : 0, Math.min(maxCpu, S.cpuAdd || 0));
  if (!G.race) { // 겨루기 퍼즐은 컴퓨터 없이 혼자서도 한다
    for (let i = 0; i < wantCpu; i++) pl.push(90 + i);
    if (pl.length < 2) pl.push(90);
  }
  const stake = stakeOf(O.kind);
  // 지속 자금(경제 시스템)에서 각 플레이어 현재 잔고 주입
  const prev = O.lastEnd && O.lastEnd.kind === O.kind ? O.lastEnd : null;
  const bank = {}, pot = POT.spec(isStaked(), pl);
  pl.forEach(s => {
    if (pot) bank[s] = pot.b[s];
    else if (isCpu(s) && econ()) bank[s] = econ().getProfile(s).money;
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
  startMini({ gid: Math.random().toString(36).slice(2, 10), kind: O.kind, pl, opt: { stake, bank, pot, lv: S.raceLv }, seed: Math.floor(Math.random() * 1e9) });
}
function startMini(spec) {
  dropGames();
  const G = MG.games[spec.kind];
  const st0 = G.replay(spec, []);
  O.mg = {
    spec, mine: [], moves: [], st: st0, shown: false,
    pending: -1, vis: 0, fx: null, seen: st0,
    prevLen: 0, deckPulse: false
  };
  if (G.race) { // 겨루기 퍼즐: 내 판은 race.js가 맡고, 여기서는 푼 정도와 승부만 본다
    const m = O.mg, mine = () => O && O.mg === m;
    m.race = RACE.open(spec, {
      canGive: spec.pl.includes(O.slot),
      change() { if (!mine()) return; clearTimeout(m.pushT); m.pushT = setTimeout(() => { if (mine()) pushPresence(); }, 400); mergeMoves(); paintRace(m); },
      done(d) { if (!mine() || m.race.d) return; m.race.d = d; sfx()?.correct(); pushPresence(); mergeMoves(); render(); }
    });
    m.race.d = 0;
  }
  S.screen = 'mg';
  mergeMoves(); pushPresence(); render(); CPU.tell(toast, spec.gid, spec.pl, nameOf);
}
function mergeRace(m) {
  const pl = m.spec.pl, prog = {};
  pl.forEach(s => { prog[s] = s === O.slot ? { p: m.race.R.p, d: m.race.d } : { p: 0, d: 0 }; });
  let hostW;
  O.peers.forEach(p => {
    const q = p.presence; if (p.sameTab || q.gid !== m.spec.gid) return;
    if (prog[q.s] && Array.isArray(q.mv)) prog[q.s] = { p: Math.max(0, Math.min(100, Math.round(+q.mv[0]) || 0)), d: Math.round(+q.mv[1]) || 0 };
    if (q.h && q.g && q.g.w !== undefined) hostW = +q.g.w;
  });
  m.st = { ...m.st, prog };
  if (m.st.over) return;
  const end = w => { if (m.st.over) return; m.spec.w = w; m.st = { ...m.st, over: true, winners: w >= 0 ? [w] : [] }; settleMini(m); };
  const decide = () => {
    const pr = m.st.prog, fin = pl.filter(s => pr[s].d > 0).sort((a, b) => pr[a].d - pr[b].d || a - b), left = pl.filter(s => pr[s].d >= 0);
    if (fin.length) return fin[0];
    if (!left.length) return -1;
    return pl.length > 1 && left.length === 1 ? left[0] : null; // 나머지가 모두 포기했다
  };
  if (!O.host && hostW !== undefined) return end(hostW);
  if (decide() === null || m.raceT) return;
  // 방장은 잠깐 기다렸다 정하고, 방장이 없어졌으면 다른 사람이 뒤늦게 스스로 정한다
  m.raceT = setTimeout(() => { m.raceT = 0; if (!O || O.mg !== m || m.st.over) return; const w = decide(); if (w === null) return; end(w); pushPresence(); render(); }, pl.length < 2 ? 0 : O.host ? 700 : 5000);
}
function paintRace(m) {
  const R = m.race, st = m.st;
  if (!R.el.isConnected) return;
  R.update(m.spec.pl.map(s => ({ name: nameOf(s), color: colorOf(s), face: faceOf(s, st.over && st.winners.includes(s) ? 5 : 0), me: s === O.slot, win: st.over && st.winners.includes(s), ...(st.prog[s] || { p: 0, d: 0 }) })), st.over);
}



function mergeMoves() {
  const m = O.mg, G = MG.games[m.spec.kind], all = [];
  if (G.race) return mergeRace(m);
  const add = list => { if (Array.isArray(list)) for (const x of list) if (Array.isArray(x) && x[0] >= 0 && x[0] < 700 && all[x[0]] === undefined) all[x[0]] = +x[1]; };
  add(m.mine);
  O.peers.forEach(p => { if (!p.sameTab && p.presence.gid === m.spec.gid) add(p.presence.mv); });
  let n = 0; while (all[n] !== undefined) n++;
  const prevLen = m.prevLen || 0;
  m.moves = all.slice(0, n);
  m.st = G.replay(m.spec, m.moves);
  // 새 수(이벤트) 감지 → 게임별 효과음 · 캐릭터 음성 · 카드/빙고 모션 트리거
  if (m.moves.length > prevLen && m.prevInit) {
    const kind = m.spec.kind;
    if (kind === 'gostop') {
      m.deckPulse = true;
      setTimeout(() => { if (O && O.mg === m) m.deckPulse = false; }, 320);
      // 치는 소리·외침은 패가 바닥에 닿는 순간에 맞춰 HwMotion.play 가 낸다
      const ev = m.st.lastEv, who = ev ? ev.who : m.st.lastMv ? m.st.lastMv.p : 0;
      m.hwCue = { card: G.isCard(m.moves[m.moves.length - 1]), ev, combo: m.st.combo, char: charOfSlot(m.spec.pl[who]) };
    }
  }
  m.prevInit = true;
  m.prevLen = m.moves.length;
  if (m.st.over) return settleMini(m);
  // 컴퓨터 차례면 방장이 대신 둔다 (1.5초 딜레이)
  if (isCpu(m.spec.pl[m.st.turn]) && O.host && !m.cpuT && !fxBusy(m)) {
    m.cpuT = setTimeout(() => {
      if (!O || O.mg !== m) return;
      m.cpuT = 0;
      if (m.st.over || !isCpu(m.spec.pl[m.st.turn])) return;
      m.mine.push([m.moves.length, G.cpu(m.st, CPU.top(m.spec.gid, m.spec.pl[m.st.turn]))]);
      mergeMoves(); pushPresence(); render();
    }, fxms(fxKind(m) ? 800 : m.spec.kind === 'gostop' && !m.st.ask ? 2200 : 1500)); // 고스톱은 패가 다 움직인 뒤에 둔다
  }
}
// 끝난 판의 돈을 한 번만 정산한다
function settleMini(m) {
    if (!O.lastEnd || O.lastEnd.gid !== m.spec.gid) {
      const stake = (m.spec.opt && m.spec.opt.stake) || stakeOf(m.spec.kind), bet = !econ() || econ().isBet(m.spec.kind);
      const deltas = m.spec.pl.map((s, i) => {
        if (m.st.delta) return Math.round(m.st.delta[i] || 0);
        if (!m.st.winners || !m.st.winners.length) return 0;
        if (!bet) return m.st.winners.includes(s) ? econ().winReward(m.spec.kind, m.spec.opt && m.spec.opt.lv) : 0; // 내기가 없는 게임은 이긴 사람만 상금을 받는다
        if (m.st.winners.includes(s)) return Math.round((stake * (m.spec.pl.length - m.st.winners.length)) / m.st.winners.length);
        return -stake;
      });
      const pot = m.spec.opt && m.spec.opt.pot;
      if (pot) {
        m.spec.pl.forEach((s, i) => { if (isCpu(s)) POT.payCpu(pot, s, deltas[i]); else if (s === O.slot) POT.pay(pot, deltas[i]); });
      } else if (econ()) {
        m.spec.pl.forEach((s, i) => {
          if (isCpu(s)) econ().applyDelta(econ().getProfile(s), deltas[i]);
          else if (s === O.slot) econ().applyDelta(econ().me(), deltas[i]);
        });
        pushPresence();
      }
      const star = !bet && O.slot >= 0 && (m.st.winners || []).includes(O.slot) && window.HOUSE ? HOUSE.earn(1) : 0;
      const bank = {};
      m.spec.pl.forEach((s, i) => {
        const base = (m.spec.opt && m.spec.opt.bank && m.spec.opt.bank[s] !== undefined) ? m.spec.opt.bank[s] : (econ() ? econ().START_MONEY : 1000000);
        bank[s] = base + deltas[i];
      });
      const prevWin = O.lastEnd && O.lastEnd.kind === m.spec.kind ? O.lastEnd.winner : undefined;
      O.lastEnd = { kind: m.spec.kind, gid: m.spec.gid, bank, deltas, star, winner: m.st.winners.length ? m.st.winners[0] : prevWin };
      const mi = m.spec.pl.indexOf(O.slot);
      if (mi >= 0 && deltas[mi]) setTimeout(() => toast(`${deltas[mi] > 0 ? '🏆 정산' : '정산'} ${wonStr(deltas[mi])}`, deltas[mi] > 0 ? 'plus' : 'minus'), m.spec.kind === 'gostop' ? fxms(gsEndMs(m)) : 0); // 고스톱은 승부 연출 뒤에
    }
}
// ---------- 새 보드게임 연출 (boardfx.js) ----------
// 화면은 m.vis번째 수까지만 보여 주고(m.seen), 다음 수를 연출한 뒤 한 수씩 따라간다.
// 그래서 상대가 빨리 두어도 빠짐없이 차례대로 보이고, 결과가 먼저 드러나지 않는다.
const fxKind = m => !!window.BFX && BFX.has(m.spec.kind);
const fxBusy = m => fxKind(m) && (!!m.fx || m.vis < m.moves.length);
function pumpFX(m) {
  if (!fxKind(m) || m.fx || m.vis >= m.moves.length) return;
  const G = MG.games[m.spec.kind], gone = () => !O || O.mg !== m;
  if (m.moves.length - m.vis > 8) { m.vis = m.moves.length - 1; m.seen = G.replay(m.spec, m.moves.slice(0, m.vis)); } // 오래 자리를 비웠으면 따라잡는다
  const mv = m.moves[m.vis], after = G.replay(m.spec, m.moves.slice(0, m.vis + 1));
  m.fx = { mv, last: after.last, t: Date.now() };
  setTimeout(() => { // 판이 먼저 그려진 다음에 시작한다
    if (gone()) return;
    m.fx.t = Date.now();
    const d = S.screen === 'mg' ? BFX.play(m.spec.kind, { before: m.seen, after, mv, spec: m.spec, mySide: m.spec.pl.indexOf(O.slot), colorOf, charOf: i => charOfSlot(m.spec.pl[i]), redraw: () => { if (!gone() && S.screen === 'mg') render(); } }) : 0;
    render();
    setTimeout(() => {
      if (gone()) { BFX.stop(); return; }
      BFX.stop(); m.fx = null; m.vis++; m.seen = after;
      mergeMoves(); render();
    }, d);
  }, 0);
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
  if (m.race) { // 포기
    if (v >= 900 && !m.race.d && !m.st.over) { m.race.d = -1; m.race.R.watch = true; pushPresence(); mergeMoves(); render(); }
    return;
  }
  const resign = G.canResign && m.spec.pl.length === 2 && (v === 900 || v === 901);
  if (fxBusy(m) && !resign) return;
  if (m.st.over || !resign && m.spec.pl[m.st.turn] !== O.slot || !G.legal(m.st, v, m.spec)) return;
  m.choose = null; m.pending = -1; m.tool = ''; m.pick = 0;
  buzz(m.spec.kind === 'gostop' ? 25 : 18); // 착수 · 화투 치기 · 카드 행동 진동
  m.mine.push([m.moves.length, v]);
  mergeMoves(); pushPresence(); render();
}
function miniMove(v) {
  const m = O && O.mg;
  if (!m) return;
  const kind = m.spec.kind, G = MG.games[kind];
  if (m.race || m.st.over || fxBusy(m) || m.spec.pl[m.st.turn] !== O.slot) return;
  if (G.tap && !G.tap(m, v)) { sfx()?.lift(); render(); return; } // 미리보기만 바꾼다 (돌담 놓을 자리 고르기)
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
  if (O && O.mg && O.mg.race) O.mg.race.close();
  window.BFX?.stop(); S.resignModal = false;
  window.QuizUI?.drop(); window.TripUI?.drop(); window.ClubUI?.drop(); window.WhackUI?.drop(); window.BishiUI?.drop(); window.LandUI?.drop(); window.SpotUI?.drop();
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
  else if (S.screen === 'whack') { if (O && O.whack) WhackUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'bishi') { if (O && O.bishi) BishiUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'land') { if (O && O.land) LandUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'spot') { if (O && O.spot) SpotUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'club') { if (O && O.club) ClubUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'trip') { if (O && O.trip) TripUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else if (S.screen === 'quiz') { if (O && O.quiz) QuizUI.render(); else { S.screen = 'lobby'; renderLobby(); } }
  else { S.screen = 'lobby'; renderLobby(); }
  if (keep) { const el = document.getElementById(keep[0]); if (el) { el.value = keep[1]; el.focus(); try { el.setSelectionRange(keep[2], keep[2]); } catch {} } }
  tallyPlay();
  setPlace(); renderExitModal(); renderResignModal();
  renderInstallModal();
  renderProfileModal();
  renderBankModal();
  renderSpeedModal();
  POT.modal(); POT.watch(isGameActive() && (O.mg || O.club || O.quiz || O.trip || O.whack || O.bishi || O.land || O.spot));
  FriendsUI.sheet(); TalkUI.hello(); VoiceChat.paint();
  document.body.classList.toggle('looking', S.screen === 'look');
  // 설치한 앱에서는 세계 땅부자만 가로로 돌릴 수 있게 하고, 다른 화면은 세로로 잡아 둔다 (브라우저에서는 조용히 넘어간다)
  const turnable = S.screen === 'land'; if (S.turnable !== turnable) { S.turnable = turnable; try { const o = window.screen.orientation; if (turnable) o.unlock(); else o.lock('portrait')?.catch?.(() => {}); } catch { } }
  document.body.classList.toggle('playing', S.screen === 'mg' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club' || S.screen === 'whack' || S.screen === 'bishi' || S.screen === 'land' || S.screen === 'spot');
}


function renderResignModal() {
  if (!S.resignModal) return;
  app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="기권 확인"><div class="res">
    <h2>정말 기권할까요?</h2>
    <p class="sub">기권하면 이번 판은 패배 처리돼요.</p>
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
  return `<button class="top-prof" id="openProfile" type="button" aria-label="내 지갑">💰 ${econ().shortWon(me.money)}</button>`;
}

function renderProfileModal() {
  if (!S.profModal || !econ()) return;
  const E = econ(), me = E.me();
  const busy = isGameActive(), low = me.money < E.FREE_MONEY, free = E.canFree();
  const body = `<div class="wallet-box wl2"><div><span>💰 내 돈</span><b>${E.fmtWon(me.money)}</b></div><div><span>⭐ 내 별</span><b>${me.stars || 0}개</b></div></div>
  ${busy ? '<p class="sub">별 가게와 집 고치기는 게임이 끝난 뒤에 열 수 있어요.</p>' : `<div class="btns" style="margin:0 0 10px"><button class="btn" id="openStarShop">별 가게</button><button class="btn ghost" id="openHouse">집 고치기</button></div>`}
  <div class="wallet-box"><b style="font:17px Jua">🎁 하루 한 번 무료 충전</b>
    <p class="sub" style="margin:3px 0 8px;text-align:left">돈이 ${E.shortWon(E.FREE_MONEY)}원보다 적으면 ${E.shortWon(E.FREE_MONEY)}원까지 채워 드려요.</p>
    <button class="btn" id="takeFree" style="height:46px;font-size:18px" ${free && !busy ? '' : 'disabled'}>${free ? '무료로 채우기' : low ? '오늘은 받았어요. 내일 또 오세요' : '지금은 돈이 넉넉해요'}</button></div>
  <div class="wallet-box how"><b style="font:17px Jua">돈과 별 모으기</b>
    <p>게임을 이기거나 깨면 별 1개와 1만~3만원</p><p>돈으로 별을 사고, 별로 집을 고쳐요</p><p>카드 게임은 가진 돈까지만 잃어요 (별 없음)</p></div>
  ${S.profMsg ? `<p class="loan-msg">${esc(S.profMsg)}</p>` : ''}
  <button class="resetlink" id="openReset" type="button" ${busy ? 'disabled' : ''}>초기화 메뉴</button>`;
  app.insertAdjacentHTML('beforeend', `<div class="modal prof-modal" role="dialog" aria-label="내 지갑"><div class="res">
    <div style="display:flex;justify-content:center">${E.renderAvatar(myChar(), lookOfSlot(null), 'idle', S.nick || me.name, E.fmtWon(me.money))}</div>
    <button class="nx-pill hi" id="openLook" style="margin:4px auto 10px;display:block">🎨 옷·소품 꾸미기</button>
    ${body}
    <div class="btns" style="margin-top:10px"><button class="btn ghost" id="profClose">닫기</button></div>
  </div></div>`);
}


function renderBankModal() {
  if (!S.bankModal || !econ()) return;
  const E = econ();
  const rows = [['me', -1, E.me()], ...E.cpus().map((c, i) => ['cpu', i, c])];
  const row = ([kind, i, p]) => `<div class="bank-row"><div class="bank-who"><b>${esc(kind === 'me' ? (S.nick || p.name) + '(나)' : p.name)}</b><small>${E.shortWon(p.money)}원${kind === 'me' ? ` · 별 ${p.stars || 0}개` : ''}</small></div>
    <button class="hint" data-reset-one="${kind}:${i}">초기화</button></div>`;
  app.insertAdjacentHTML('beforeend', `<div class="modal prof-modal" role="dialog" aria-label="초기화 메뉴"><div class="res">
    <h2>초기화 메뉴</h2><p class="sub">한 명씩 또는 모두 처음으로 되돌려요. 내 것을 되돌리면 별과 고친 집도 사라져요.</p>
    <div class="bank-list">${rows.map(row).join('')}</div>
    ${S.bankPw ? `<div class="wallet-box" style="margin-top:10px"><b style="font:15px Jua">전체 초기화</b>
        <p class="sub" style="margin:4px 0 8px">나와 컴퓨터의 돈, 별, 고친 집이 모두 지워져요. 비밀번호를 입력하세요.</p>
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

// 첫 화면: 내 캐릭터의 인사, 접속한 친구(같은 방 들어가기), 방 만들기
const HELLO = {
  time: h => h < 5 ? '늦은 밤이에요' : h < 11 ? '좋은 아침이에요' : h < 14 ? '점심은 드셨어요?' : h < 18 ? '좋은 오후예요' : '좋은 저녁이에요',
  more: ['오늘도 신나게 놀아요!', '보고 싶었어요!', '오늘은 어떤 게임 할까요?', '좋은 일이 생길 것 같아요!', '같이 놀 준비 됐어요!']
};
let helloN = 0;
function helloText() {
  const nm = S.nick ? esc(S.nick) + '님, ' : '', wait = S.err ? '' : FriendsUI.inRooms();
  return helloN ? `${nm}${HELLO.more[(helloN - 1) % HELLO.more.length]}` : `${nm}${HELLO.time(new Date().getHours())} ${wait ? `<b>${wait}명이 방에서 놀고 있어요!</b>` : '반가워요!'}`;
}
function renderHome() {
  const off = roomState !== 'ok', av = LookUI.mine();
  // 초대 링크(#방코드)로 온 사람에게만 나온다
  const invite = `<div class="hm-code"><b>초대받은 방이 있어요</b><button class="btn small" id="joinRoom" ${off ? 'disabled' : ''}>들어가기</button></div>`;
  app.innerHTML = `<div class="menu fit nx home"><div class="menu-in">
    <header class="nx-top"><h1 class="nx-logo">어서와 <b>우리의 게임</b> 이야</h1>${SHARE}<button class="nx-ib" id="homeMenu" type="button" aria-label="설정" aria-expanded="${!!S.homeMenu}">⚙️</button>
      ${S.homeMenu ? `<div class="nx-menu">${ACCT.isAdmin() ? '<button data-acct="admin">🛠️ 관리자 화면</button><button data-acct="leaveAdmin">🚪 관리자로 나오기</button>' : '<button data-acct="enterAdmin">🛠️ 관리자로 들어가기</button>'}<button id="installBtn">📲 바탕화면 아이콘 만들기</button><button id="fsBtn">⛶ 전체화면</button><button id="speedBtn">⏱ 연출 속도</button>${TalkUI.isOn() && PushUI.state() === 'ask' ? '<button data-talk="phone">📱 앱을 닫아도 알림 받기</button>' : ''}<button data-talk="onoff">${TalkUI.isOn() ? '🔕 알림 끄기' : '🔔 알림 켜기'}</button><button id="sndToggle">${sfx() && sfx().isMuted() ? '🔇 소리 켜기' : '🔊 소리 끄기'}</button></div>` : ''}</header>
    <section class="nx-stage hm-stage" style="background:${AV.BGS[av.bg][1]}">
      <p class="hm-say" id="hello">${helloText()}</p>
      <button class="nx-me" id="helloMe" aria-label="내 캐릭터">${LookUI.stage(av, econ() && econ().myLook(), { view: 'stand', pose: 4 })}</button>
      <div class="nx-side l">${walletBadgeHTML()}</div>
      <div class="nx-side"><button class="nx-pill hi" id="openLook">🎨 꾸미기</button>${TalkUI.bell()}${ACCT.isAdmin() ? '<button class="nx-pill" data-acct="admin">🛠️ 관리자</button>' : ''}</div>
    </section>
    ${FriendsUI.strip()}
    ${window.HOUSE ? HOUSE.badge() : ''}
    <div id="vcLounge"></div>
    ${S.joinCode ? invite : ''}${S.err || S.roomsErr && roomState === 'none' ? `<p class="hm-err" role="alert">${esc(S.err || S.roomsErr)}</p>` : ''}
    <button class="btn hm-make" id="mkRoom" ${off ? 'disabled' : ''}>${roomState === 'wait' ? '연결 확인 중…' : roomState === 'none' ? '연결 안 됨' : '방 만들기'}</button>
  </div></div>`;
}

// 게임 목록에 쓰는 짧은 이름
const shortName = k => MG.games[k].s || MG.games[k].name.replace(' 마스터', '').replace('퍼즐·', '');

// 방 만들기: 게임 고르기. 친구 모두가 많이 한 1·2·3위를 크게, 나머지는 접어 둔다
const NEWEST = ['garden', 'mouse', 'golf', 'trail', 'rescue', 'paper', 'yut', 'wall', 'cars', 'blocks', 'balls', 'slide', 'spot', 'numt', 'onec', 'dice2', 'bell', 'code', 'land', 'bishi', 'whack']; // 나중에 만든 게임부터. 새 게임은 맨 앞에 더한다
const TOP_DEF = ['land', 'gostop', 'quiz']; // 횟수가 같으면 이 순서, 그다음은 게임 목록 순서
// 내가 자리에 앉아 시작한 판을 한 번씩 센다. plays 는 게임마다 내가 한 횟수, playGid 는 새로고침해도 같은 판을 또 세지 않으려고 둔다
function tallyPlay() {
  const q = O && (O.mg || O.quiz || O.trip || O.club || O.whack || O.bishi || O.land || O.spot), sp = q && q.spec;
  if (!sp || sp.gid === S.tallied) return;
  S.tallied = sp.gid;
  const k = O.quiz === q ? 'quiz' : O.trip === q ? 'trip' : O.whack === q ? 'whack' : O.bishi === q ? 'bishi' : O.land === q ? 'land' : O.spot === q ? 'spot' : sp.kind;
  if (!MG.games[k] || !(O.slot >= 0) || !sp.pl.includes(O.slot) || store.get('playGid', '') === sp.gid) return;
  const c = store.get('plays', null) || {}; c[k] = (+c[k] || 0) + 1;
  store.set('plays', c); store.set('playGid', sp.gid);
}
// 화면을 보는 동안 순서가 바뀌지 않게 게임 고르기를 열 때 한 번만 정한다
function pickGames() {
  const all = Object.keys(MG.games), sum = FriendsUI.plays(), mine = store.get('plays', null) || {};
  const def = k => TOP_DEF.includes(k) ? TOP_DEF.indexOf(k) : TOP_DEF.length + all.indexOf(k);
  const top = all.slice().sort((a, z) => (sum[z] || 0) - (sum[a] || 0) || def(a) - def(z)).slice(0, 3);
  const fresh = NEWEST.find(k => MG.games[k] && !top.includes(k));
  // 추천: 내가 가장 적게 한(보통 안 해 본) 게임 중에서 날마다 하나
  const left = all.filter(k => !top.includes(k) && k !== fresh), low = Math.min(...left.map(k => +mine[k] || 0)), pool = left.filter(k => (+mine[k] || 0) === low);
  const d = new Date(), day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400e3);
  return { top, fresh, rec: pool[day % pool.length], rest: all.filter(k => !top.includes(k)) };
}
function renderCreate() {
  const def = (S.nick || '플레이어') + '의 방', P = S.picks = S.picks || pickGames(), open = !!S.moreGames;
  const ppl = G => `<em>${G.min === 1 ? '1~' + G.max : G.max === 2 ? '2' : '2~' + G.max}명</em>`;
  const card = (k, cls, tag) => `<button class="gtop ${cls}" data-game="${k}"><u>${tag}</u>${gameIcon(k)}<b>${shortName(k)}</b>${cls === 'first' ? `<small>${MG.games[k].desc}</small>` : ''}${cls.startsWith('mini') ? '' : ppl(MG.games[k])}</button>`;
  app.innerHTML = `<div class="menu fit nx create"><div class="menu-in">
    <div class="sharebar"><button class="back" id="toHome">← 처음으로</button>${SHARE}</div>
    <h1 class="title small">게임 고르기</h1>
    <label class="namebar"><span>방 이름</span><input id="rname" maxlength="20" placeholder="${esc(def)}" value="${esc(S.rname)}"></label>
    <div class="gt-1">${card(P.top[0], 'first', '🥇 1위')}<div>${card(P.fresh, 'mini', '✨ 새로운 게임')}${card(P.rec, 'mini rec', '👍 추천 게임')}</div></div>
    <div class="gt-2">${card(P.top[1], '', '🥈 2위')}${card(P.top[2], '', '🥉 3위')}</div>
    <button class="gt-more" id="moreGames" aria-expanded="${open}">${open ? '접기 ▲' : `다른 게임 ${P.rest.length}개 더 보기 ▼`}</button>
    ${open ? `<div class="games">${P.rest.map(k => `<button class="gcard" data-game="${k}">${gameIcon(k)}<b>${shortName(k)}</b></button>`).join('')}</div>` : ''}
    ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
  </div></div>`;
}

function optionCard() {
  if (O.kind === 'quiz') return QuizUI.optionCard(true);
  if (O.kind === 'trip') return TripUI.optionCard(true);
  if (ClubUI.isClub(O.kind)) return ClubUI.optionCard(true);
  if (O.kind === 'whack') return WhackUI.optionCard(true);
  if (O.kind === 'bishi') return BishiUI.optionCard(true);
  if (O.kind === 'land') return LandUI.optionCard(true);
  if (O.kind === 'spot') return SpotUI.optionCard(true);
  if (O.kind === 'gostop') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">점 100원. 2인 맞고(7점·피박7장↓), 3인 고스톱(3점·피박5장↓), 4인은 광팔이 포함. 고박·멍따·광박·흔들기·총통 정식 룰!</p></section>`;
  const G = MG.games[O.kind], E = econ();
  if (G.race) return `<section class="card"><h2>단계</h2><div class="modes three">${RACE.LEVELS.map((n, i) => `<button class="mode" data-racelv="${i + 1}" aria-pressed="${S.raceLv === i + 1}"><b>${n}</b></button>`).join('')}</div></section>
    <section class="card rulecard"><h2>놀이 방법</h2><p class="sub" style="text-align:left;margin:0">${G.rule}</p></section><p class="sub light">${players().length < 2 ? '혼자 다 풀면' : '먼저 풀면'} 상금 ${E.winReward(O.kind, S.raceLv).toLocaleString('ko-KR')}원과 별 1개</p>`;
  if (G.rule) {
    const n = players().length, min = n < 2 ? 1 : 0, max = Math.max(0, G.max - n), c = Math.max(min, Math.min(max, S.cpuAdd || 0));
    return `<section class="card stake-card"><div class="cpu-row"><span>컴퓨터 추가 (최대 ${G.max}인)</span><div class="cpu-ctrl"><button data-cpu-add="-1" ${c <= min ? 'disabled' : ''}>－</button><output>${c}명</output><button data-cpu-add="1" ${c >= max ? 'disabled' : ''}>＋</button></div></div></section>
      <section class="card rulecard"><h2>놀이 방법</h2><p class="sub" style="text-align:left;margin:0">${G.rule}</p></section><p class="sub light">이기면 상금 ${E.winReward(O.kind).toLocaleString('ko-KR')}원과 별 1개, 져도 잃지 않아요</p>`;
  }
  return '';
}

// 지금 고른 놀이가 판돈을 거는 겨루기인가. 방장이 아니면 방장이 고른 놀이로 본다
function isStaked() {
  if (econ() && !econ().isBet(O.kind)) return false; // 내기는 카드 게임에서만 한다
  if (O.kind === 'gostop') return true;
  const ui = O.kind === 'quiz' ? QuizUI : O.kind === 'trip' ? TripUI : O.kind === 'whack' ? WhackUI : O.kind === 'bishi' ? BishiUI : O.kind === 'land' ? LandUI : O.kind === 'spot' ? SpotUI : ClubUI;
  if (O.host) return ui.staked();
  const h = players().find(p => p.presence.h), q = h && h.presence.c && h.presence.c.q;
  return !!(q && Object.hasOwn(MODES_OF(ui), q.m) && ui.staked(q.m));
}
const MODES_OF = ui => ui === ClubUI ? ClubUI.MODES[O.kind] : ui.MODES;

function renderLobby() {
  const G = MG.games[O.kind], max = G.max;
  const ps = players(), watchers = O ? O.peers.filter(p => !(p.presence.s >= 0)).length : 0;
  const mode = O.kind === 'quiz' || O.kind === 'trip' || O.kind === 'whack' || O.kind === 'bishi' || O.kind === 'land' || O.kind === 'spot' || ClubUI.isClub(O.kind); // 놀이 방법을 고르는 게임 (컴퓨터 수는 거기서 정한다)
  const hostP = ps.find(p => p.presence.h), hc = hostP && hostP.presence.c, cpuN = O.host ? S.cpuAdd || 0 : hc && hc.cpuAdd || 0;
  const maxCpu = Math.max(0, max - ps.length), curCpu = mode || G.race ? 0 : Math.max(ps.length < 2 ? 1 : 0, Math.min(maxCpu, cpuN));
  const staked = isStaked();
  const seats = [0, 1, 2, 3].map(s => ps.find(p => p.presence.s === s)).filter(Boolean).map(p => {
    const s = p.presence.s;
    return `<button class="nx-p${p.sameTab ? ' mine' : ''}" style="--pc:${COLORS[s]}" ${p.sameTab ? 'id="openLook"' : 'disabled'}>${AV.svg(avOf(s), { view: 'stand', one: 1 })}<b>${p.presence.h ? '👑 ' : ''}${esc(nameOf(s))}</b>${POT.tag(s, staked)}</button>`;
  });
  for (let i = 0; i < curCpu; i++) seats.push(`<div class="nx-p cpu">${AV.svg(avOf(90 + i), { view: 'stand', one: 1 })}<b>${esc(nameOf(90 + i))}</b></div>`);
  const free = Math.max(0, Math.min(4, max) - seats.length), fig = seats.length;
  for (let i = 0; i < free; i++) seats.push(`<button class="nx-p empty" data-invite="1"><i></i><b>초대하기</b></button>`);
  const av = avOf(hostP ? hostP.presence.s : O.slot);
  app.innerHTML = `<div class="menu fit nx lobby lob-${O.kind}${mode ? ' lob-quiz' : ''}${S.pickGame ? ' picking' : ''}"><div class="menu-in">
    <div class="nx-bar"><button class="back" id="leave">← 방 나가기</button>${VoiceChat.isOn() ? '<button class="vc-lob" id="chatOpen2">🎤 음성 채팅</button>' : ''}${SHARE}</div>
    <div class="rtitle">${gameIcon(O.kind)}<span><b>${esc(O.rname || G.name)}</b><small>${esc(G.name)}${ps.length > max ? ` · 이 게임은 ${max}명까지, 나머지는 구경` : ''}</small></span>${O.host ? `<button class="swbtn" id="swGame">${S.pickGame ? '닫기' : '게임 바꾸기'}</button>` : ''}</div>
    ${O.host && S.pickGame ? `<div class="gamerow">${Object.keys(MG.games).map(k => `<button class="gsw${k === O.kind ? ' on' : ''}" data-switch="${k}">${gameIcon(k)}<small>${shortName(k)}</small></button>`).join('')}</div>` : ''}
    <div class="nx-code"><small>방 코드</small><div class="codebox">${O.code.toUpperCase().split('').map(ch => `<span>${esc(ch)}</span>`).join('')}</div><button class="hint" id="copy">복사</button>${STANDALONE ? '<button class="btn small" id="copyLink">초대 링크</button>' : ''}</div>
    <section class="nx-scene n${fig + free}" style="background:${AV.BGS[av.bg][1]}"><span class="nx-cnt">참가자 ${ps.length}명 · 최대 ${max}명${watchers ? ` · 구경 ${watchers}명` : ''}</span>${seats.join('')}</section>
    <div class="nx-tools">${walletBadgeHTML()}<button class="nx-pill" data-next="expr">😆 표정</button><button class="nx-pill" data-next="pose">🕺 자세</button><button class="nx-pill hi" id="openLook2">🎨 꾸미기</button></div>
    ${!O.ready ? '<p class="sub light">자리를 정하는 중…</p>' : O.slot < 0 ? '<p class="sub light">자리가 다 찼어요. 구경만 할 수 있어요.</p>' : ''}
    ${O.host && (!econ() || econ().isBet(O.kind)) && (ClubUI.isClub(O.kind) ? ClubUI.stakeCard(ps.length) : O.kind === 'gostop' || ps.length > 1 && staked) ? (() => {
        const sr = econ() ? econ().stakeRule(O.kind) : { def: 1000, min: 1000, max: 10000, step: 1000, label: '판돈' };
        return `<section class="card stake-card">${mode ? '' : `<div class="cpu-row"><span>컴퓨터 추가 (최대 ${max}인)</span><div class="cpu-ctrl"><button data-cpu-add="-1" ${curCpu <= (ps.length < 2 ? 1 : 0) ? 'disabled' : ''}>－</button><output>${curCpu}명</output><button data-cpu-add="1" ${curCpu >= maxCpu ? 'disabled' : ''}>＋</button></div></div>`}
          <div class="stake-row"><span>${sr.label}</span><div class="stake-ctrl"><button data-stake="-1">－</button><output>${stakeOf(O.kind).toLocaleString('ko-KR')}원</output><button data-stake="1">＋</button></div></div>${ps.length > 1 ? POT.row() : ''}</section>`;
      })() : ''}
    ${O.host ? '' : POT.note(staked)}
    ${O.host ? optionCard() + `<button class="btn" id="hostGo">${ps.length > 1 ? '다함께 시작' : '시작하기'}</button>`
      : O.kind === 'quiz' ? QuizUI.optionCard(false) : O.kind === 'trip' ? TripUI.optionCard(false) : ClubUI.isClub(O.kind) ? ClubUI.optionCard(false) : O.kind === 'whack' ? WhackUI.optionCard(false) : O.kind === 'bishi' ? BishiUI.optionCard(false) : O.kind === 'land' ? LandUI.optionCard(false) : O.kind === 'spot' ? SpotUI.optionCard(false) : `<section class="card"><h2>방장을 기다리는 중</h2><p class="sub" style="text-align:left;margin:0">방장이 시작하면 바로 게임이 열려요.</p></section>`}
  </div></div>`;
  if (O.kind === 'quiz') QuizUI.sheets();
  if (O.kind === 'trip') TripUI.sheets();
  if (ClubUI.isClub(O.kind)) ClubUI.sheets();
  if (O.kind === 'whack') WhackUI.sheets();
  if (O.kind === 'bishi') BishiUI.sheets();
  if (O.kind === 'land') LandUI.sheets();
  if (O.kind === 'spot') SpotUI.sheets();
}

const PLACES = ['wall']; // 배경 그림이 놀이 장소인 게임 (img/place)
function setPlace() {
  const k = S.screen === 'mg' && O && O.mg ? O.mg.spec.kind : '';
  if (PLACES.includes(k)) document.body.dataset.place = k; else delete document.body.dataset.place;
}
const HOME_BTN = '<button class="home" id="home" aria-label="대기실로"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>';
// 윷놀이 · 돌담길 · 겨루기 퍼즐의 판 (boardgames.js, race.js). 결과 창에 쓸 글을 돌려준다
function renderBoard(m, G, st, pl, mySide, turnSlot, msg) {
  if (m.race) { // 판은 그대로 두고 둘레만 고친다 (끌던 조각이 끊기지 않게)
    const top = `${HOME_BTN}<h1>${G.name}</h1>${sndBtn()}`;
    if (m.race.el.parentNode !== app) { app.innerHTML = '<div class="top"></div>'; app.appendChild(m.race.el); m.raceTop = ''; if (m.race.view.size) m.race.view.size(); }
    [...app.children].slice(2).forEach(e => e.remove());
    if (m.raceTop !== top) { m.raceTop = top; app.firstChild.innerHTML = top; }
    paintRace(m);
    return !st.over ? '' : !st.winners.length ? '아무도 끝내지 못했어요' : pl.length < 2 ? '다 풀었어요!' : st.winners.map(nameOf).join(', ') + ' 승리!';
  }
  const last = O.chat.slice(-2), chat = `<button class="chatline" id="chatOpen2">${last.length ? last.map(x => `<div style="--pc:${x.slot >= 0 ? COLORS[x.slot] : 'var(--muted)'}"><b>${esc(x.me ? '나' : x.name)}</b> ${esc(chatText(x.text))}</div>`).join('') : '<div class="dim">채팅을 누르면 메시지를 보낼 수 있어요</div>'}</button>`;
  const resignBtn = !st.over && mySide >= 0 && pl.length === 2 ? '<button class="btn resign" id="resignBtn">기권</button>' : '';
  const ui = { pending: m.pending, tool: m.tool, pick: m.pick, el: Date.now() - (m.fx ? m.fx.t : 0), fx: m.fx, busy: fxBusy(m), ch: charOfSlot, face: s => faceOf(s, s === turnSlot ? 5 : 0) };
  const name = s => s === O.slot ? `<button class="namebtn" id="openProfile" type="button">${esc(nameOf(s))}(나)</button>` : esc(nameOf(s));
  const head = `<div class="top">${HOME_BTN}<h1>${G.name}</h1>${sndBtn()}</div>`;
  if (G.scene) { // 그림 한 장이 화면 전체인 게임은 scene이 판, 액자, 단추를 모두 그린다
    app.innerHTML = `${head}<div class="scene" id="mgbox">${G.scene(st, m.spec, mySide, { ui, turnSlot, colorOf, resignBtn, msg: esc(msg), name })}${chat}</div>`;
    const box = document.getElementById('mgbox'), u = Math.min(box.clientWidth / 704, box.clientHeight / 1262); // 액자 위(44)부터 단추 아래(1306)까지 꼭 보이게
    box.style.setProperty('--u', u + 'px'); box.classList.toggle('tall', box.clientHeight - 1300 * u >= 32);
  } else {
    const rows = pl.map((s, i) => `<div class="pf${s === turnSlot || st.over && st.winners.includes(s) ? ' turn' : ''}" style="--pc:${colorOf(s)}"><span class="fr">${ui.face(s)}</span><span class="tg">${name(s)}<small>${G.rowVal(st, i)}</small></span></div>`).join('');
    app.innerHTML = `${head}<div class="place"><div class="pfs n${pl.length}">${rows}</div><div class="mgbox" id="mgbox">${G.view(st, m.spec, mySide, nameOf, colorOf, ui)}</div>
      <p class="plate${turnSlot === O.slot ? ' mine' : ''}">${esc(msg)}</p>${G.controls(st, m.spec, mySide, ui, resignBtn)}${chat}</div>`;
    const box = document.getElementById('mgbox'), el = box.parentNode, H = el.clientHeight, W = el.clientWidth, fa = Math.max(96, Math.min(300, H * .225)); // 얼굴은 풍경 앞, 판은 바닥
    el.style.setProperty('--fa', fa + 'px'); el.style.setProperty('--f', Math.floor(Math.min(fa - 26, (W - 20) / Math.max(2.6, pl.length + .3))) + 'px');
    box.style.setProperty('--bs', Math.floor(Math.min(W - 12, 700, H - fa - 178)) + 'px');
  }
  pumpFX(m);
  return msg;
}

// 카드 게임 화면
function renderMini() {
  const m = O.mg, G = MG.games[m.spec.kind], st = fxKind(m) ? m.seen : m.st, pl = m.spec.pl;
  const mySide = pl.indexOf(O.slot);
  const turnSlot = st.over ? -1 : pl[st.turn];
  // 턴 타이머(표시 전용): 차례가 바뀐 시각을 이 기기에서 기록해 남은 시간 게이지와 "고민 중..."을 보여 준다
  const tKey = st.over ? '' : st.turn + ':' + m.moves.length;
  if (m.turnKey !== tKey) { m.turnKey = tKey; m.turnAt = Date.now(); }
  // 게이지는 차례인 사람의 프로필(.tgauge)에 그려지고, 다시 그려도 이어지도록 경과 시간을 음수 지연으로 넘긴다
  const tStyle = `--tsec:${TURN_SEC}s;--tdelay:-${Math.min(TURN_SEC, (Date.now() - m.turnAt) / 1000).toFixed(2)}s`;
  const gone = pl.filter(s => !isCpu(s) && !players().some(p => p.presence.s === s));
  let msg;
  if (st.over) msg = st.resigned >= 0 ? `${nameOf(pl[st.resigned])} 기권! ${st.winners.map(nameOf).join(', ')} 승리!` : st.winners.length ? st.winners.map(nameOf).join(', ') + ' 승리!' : '무승부!';
  else if (gone.length) msg = `${gone.map(nameOf).join(', ')}님이 나갔어요.`;
  else if (turnSlot === O.slot) msg = '내 차례예요!';
  else msg = mySide < 0 ? '구경하는 중이에요.' : `${nameOf(turnSlot)} 차례예요…`;
  if (!st.over && !gone.length && G.msg) msg = G.msg(st, m.spec, mySide, nameOf) || msg;
  if (!st.over && fxBusy(m)) msg = m.fx && G.fxMsg && G.fxMsg(m.fx.mv) || (turnSlot === O.slot ? '…' : `${nameOf(turnSlot)} 차례예요…`);
  // 카드 게임: 테이블 화면을 통째로 그린다
  const lc = O.chat[O.chat.length - 1];
  const hwFx = m.spec.kind === 'gostop' && window.HwMotion;
  if (hwFx) HwMotion.snap(m.spec.gid);
  if (!G.table) msg = renderBoard(m, G, st, pl, mySide, turnSlot, msg);
  else app.innerHTML = `<div class="top slim"><button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
    <h1>${G.name}</h1><button class="chatmini" id="chatOpen2">${lc ? `<b style="color:${lc.slot >= 0 ? COLORS[lc.slot] : 'inherit'}">${esc(lc.me ? '나' : lc.name)}</b> ${esc(chatText(lc.text))}` : '채팅'}</button>${sndBtn()}</div>
    <div class="tbl tbl-${m.spec.kind}" style="${tStyle}">${G.table(st, m.spec, mySide, { nameOf, colorOf, msg, deckPulse: m.deckPulse, choose: m.choose })}</div>`;
  if (hwFx) {
    const cue = m.hwCue; m.hwCue = null;
    const ch = cue ? cue.char : st.lastEv ? charOfSlot(pl[st.lastEv.who]) : 0;
    HwMotion.play(st, cue, { gid: m.spec.gid, sfx: sfx(), say: (k, x) => voice()?.say(k, ch, x), speak: t => voice()?.speak(t, ch) });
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
    const sub = m.race ? pl.slice().sort((a, b) => (st.prog[a].d > 0 ? st.prog[a].d : 1e12) - (st.prog[b].d > 0 ? st.prog[b].d : 1e12)).map(s => (pl.length > 1 ? esc(nameOf(s)) + ' ' : '') + (st.prog[s].d > 0 ? fmt(st.prog[s].d) : st.prog[s].d < 0 ? '포기' : st.prog[s].p + '%')).join(' · ') : G.resultSub ? G.resultSub(st, m.spec, nameOf) : '';
    const resKind = pl.includes(O.slot) ? (st.winners.includes(O.slot) ? 'win' : st.winners.length ? 'lose' : 'draw') : null;
    if (resKind && !m.resultSfx) { m.resultSfx = true; playResultFX(resKind, myChar()); }
    const myDelta = O.lastEnd && O.lastEnd.gid === m.spec.gid && mySide >= 0 ? O.lastEnd.deltas[mySide] : (st.delta && mySide >= 0 ? st.delta[mySide] : 0);
    const castHTML = resKind && econ() ? renderResultCast(pl, O.slot, resKind, st.winners) : '';
    const gwin = resKind === 'win' && typeof G.winHead === 'function' && window.HwFX; // 고스톱 승리: 나무 간판 + 금화
    app.insertAdjacentHTML('beforeend', `<div class="modal${gwin ? ' gwin' : m.spec.kind === 'gostop' ? ' glose' : ''}">${gwin ? HwFX.stacks() : ''}<div class="res">${gwin ? G.winHead(st, mySide) : resKind ? banner(resKind) : ''}${stageHTML ? `<div class="res-stage">${stageHTML}</div>` : ''}${castHTML}
      ${mySide >= 0 && !gwin && (myDelta || econ().isBet(m.spec.kind)) ? `<p class="amt ${myDelta >= 0 ? 'plus' : 'minus'}">${myDelta >= 0 ? '+' : '-'}${Math.abs(myDelta).toLocaleString('ko-KR')}원</p>` : ''}<h2>${esc(msg)}</h2><p class="sub">${sub}</p>
      ${window.HOUSE && O.lastEnd && O.lastEnd.gid === m.spec.gid ? HOUSE.won(O.lastEnd.star) : ''}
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
  const pot = O.mg && O.mg.spec.opt.pot, cash = s => E.shortWon(pot && O.lastEnd ? O.lastEnd.bank[s] : lookOfSlot(s).money) + '원';
  const myHTML = `<div class="me-cast">${E.renderAvatar(charOfSlot(mySlot), lookOfSlot(mySlot), meMood, nameOf(mySlot) + '(나)', cash(mySlot))}</div>`;
  const opps = pl.filter(s => s !== mySlot).slice(0, 5);
  const oppHTML = opps.map(s => {
    let mood = 'idle';
    if (resKind === 'win') mood = 'clapCry';        // 내가 이기면 상대는 울면서 박수!
    else if (resKind === 'lose') mood = winners && winners.includes(s) ? 'mockHappy' : 'clapCry'; // 내가 지면 승자 상대는 깔보며 신나함!
    return `<div class="op-cast">${E.renderAvatar(charOfSlot(s), lookOfSlot(s), mood, nameOf(s), cash(s))}</div>`;
  }).join('');
  return `<div class="res-cast">${myHTML}${oppHTML}</div>`;
}
// 이기거나 깬 판마다 별 1개. 사람끼리 겨뤄 이겼는데 받은 돈이 없으면 상금도 준다 (윷놀이처럼 O.mg 로 하는 게임은 settleMini 가 준다)
function rewardWin() {
  const q = O && !O.mg && (O.quiz || O.trip || O.club || O.whack || O.bishi || O.land || O.spot), E = econ();
  if (!q || !E || !(O.slot >= 0) || store.get('wonGid', '') === q.gid) return;
  const ui = O.quiz ? QuizUI : O.trip ? TripUI : O.club ? ClubUI : O.whack ? WhackUI : O.bishi ? BishiUI : O.land ? LandUI : SpotUI, staked = ui.staked(q.spec.opt.m);
  if (E.isBet(O.kind) && staked) return; // 내기를 하는 카드 게임에는 별이 없다
  store.set('wonGid', q.gid);
  if (staked && !(q.delta > 0)) { const n = E.winReward(O.kind); q.delta = (q.delta || 0) + n; E.applyDelta(E.me(), n); q.bonus.push(`🏆 이긴 상금 +${E.fmtWon(n)}`); }
  if (window.HOUSE) { HOUSE.earn(1); q.bonus.push(`⭐ 집 고치는 별 1개 (모은 별 ${E.me().stars}개)`); }
  pushPresence();
}
function playResultFX(kind, charIdx) {
  if (kind === 'win') rewardWin();
  if (kind === 'win') { sfx()?.winFanfare(); voice()?.say('win', charIdx); }
  else if (kind === 'lose') { sfx()?.loseSound(); voice()?.say('lose', charIdx); }
  else { sfx()?.drawSound(); voice()?.say('draw', charIdx); }
}
function banner(kind, slot) { // slot 을 안 주면 내 캐릭터
  if (kind === 'watch') return '<h2>게임 끝!</h2>'; // 구경한 사람
  const pic = (ex, pose) => AV.svg(avOf(slot), { view: 'bust', ex, pose, pal: 1 });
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
  if (e >= 0) { el.className = 'fxemo'; { const av = avOf(m.me ? null : m.slot); el.innerHTML = (av.base >= 4 ? AV.svg(av, { view: 'face', ex: EMO[e].k }) : emoImg(e)) + `<span style="background:${col}">${esc(m.me ? '나' : m.name)}</span>`; } document.body.appendChild(el); }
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
    VoiceChat.paint();
    return;
  }
  chatBox.innerHTML = `<div class="chatpanel" role="dialog" aria-label="채팅">
    <div class="chathead"><span>채팅 · 이모티콘</span><button id="chatClose" aria-label="채팅 닫기">✕</button></div>
    <div id="vcBox"></div>
    <div class="emogrid">${EMO.map((e, i) => e.c === myChar() ? `<button data-emo="${i}" aria-label="${e.l}">${LookUI.mine().base >= 4 ? AV.svg(LookUI.mine(), { view: 'face', ex: e.k }) : emoImg(i)}<small>${e.l}</small></button>` : '').join('')}</div>
    <div class="quick">${QUICK.map(q => `<button data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    ${O.typing ? `<form class="chatform" id="chatForm"><input id="chatIn" maxlength="80" placeholder="메시지 보내기" autocomplete="off" value="${esc(draft)}"><button class="btn small">보내기</button></form>`
      : '<div class="chatform"><button class="btn small typebtn" id="typeBtn">✏️ 글 쓰기</button></div>'}
  </div>`;
  VoiceChat.paint();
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
  const mv = e.target.closest('[data-mv]');
  if (mv && S.screen === 'mg') { e.preventDefault(); miniMove(+mv.dataset.mv); return; }
});
app.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || t.disabled || !S) return;
  const id = t.id;
  if (S.homeMenu && !['homeMenu', 'sndToggle'].includes(id)) S.homeMenu = false;
  if (id === 'sndToggle') { sfx()?.toggleMute(); render(); return; }
  if (id === 'endGame') { sfx()?.btn(); if (isGameActive()) { S.exitModal = 'end'; render(); } else exitToLobby(); return; }
  if (id === 'speedBtn') { sfx()?.btn(); S.speedModal = true; render(); return; }
  if (id === 'speedClose') { sfx()?.btn(); S.speedModal = false; render(); return; }
  if (t.dataset.speed != null && window.MG && MG.fx) { MG.fx.set(+t.dataset.speed); sfx()?.tick(); render(); return; }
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
    if (!confirm(`${nm} 돈, 별, 고친 집을 모두 처음으로 되돌릴까요?`)) return;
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
  if (t.dataset.friend) { sfx()?.btn(); saveNick(); S.friend = t.dataset.friend; render(); return; }
  if (t.dataset.talk) { sfx()?.btn(); if (S.screen === 'home') { saveNick(); render(); } TalkUI.act(t.dataset.talk, t.dataset.to); return; }
  if (t.dataset.self) { // 다른 기기에서 쓰던 내 이름: 이 기기의 이름을 맞추면 한 사람으로 보인다
    const p = FriendsUI.get(S.friend); sfx()?.btn();
    if (p && confirm(`이 기기의 이름을 '${p.n}'(으)로 바꿀까요?\n친구들에게 한 사람으로 보여요. 돈과 캐릭터는 기기마다 따로예요.`)) { S.nick = p.n; store.set('nick', p.n); econ()?.setMyName(p.n); S.friend = ''; toast(`이제 ${p.n}님으로 보여요`, 'plus'); }
    render(); return;
  }
  if (id === 'friendClose') { sfx()?.btn(); S.friend = ''; render(); return; }
  if (id === 'openProfile') { sfx()?.btn(); S.profModal = true; S.profMsg = ''; render(); return; }
  if (id === 'profClose') { sfx()?.btn(); S.profModal = false; render(); return; }
  if (id === 'openHouse' || id === 'openStarShop') { sfx()?.btn(); if (!O) saveNick(); if (isGameActive()) return; S.profModal = false; render(); HOUSE.open(() => { if (O) pushPresence(); render(); }, id === 'openStarShop'); return; }
  if (id === 'openReset') { sfx()?.btn(); S.profModal = false; S.bankModal = true; S.bankPw = false; S.bankMsg = ''; render(); return; }
  if (id === 'takeFree' && econ()) {
    const n = econ().takeFree(); S.profMsg = n ? `${econ().fmtWon(n)}을 채웠어요!` : '오늘은 이미 채웠어요.';
    if (n) { sfx()?.chip(); if (O) pushPresence(); } render(); return;
  }
  if (id === 'resignBtn') { sfx()?.btn(); S.resignModal = true; render(); return; }
  if (id === 'resignCancel') { sfx()?.btn(); S.resignModal = false; render(); return; }
  if (id === 'resignOk') {
    sfx()?.btn(); S.resignModal = false;
    const side = O && O.mg ? O.mg.spec.pl.indexOf(O.slot) : -1;
    if (side >= 0) commitMiniMove(900 + side); render(); return;
  }
  if (t.dataset.racelv) { sfx()?.btn(); S.raceLv = +t.dataset.racelv; store.set('raceLv', S.raceLv); pushPresence(); render(); return; }
  if (t.dataset.mgui != null && O && O.mg) { const G = MG.games[O.mg.spec.kind]; if (G.ui) { sfx()?.tick(); G.ui(O.mg, t.dataset.mgui); render(); } return; }
  if (t.dataset.confirm != null && O && O.mg) { if (O.mg.pending >= 0) commitMiniMove(O.mg.pending); return; }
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
  if (id === 'homeMenu') { sfx()?.btn(); TalkUI.hideBar(); saveNick(); S.homeMenu = !S.homeMenu; render(); }
  else if (id === 'openLook' || id === 'openLook2') { sfx()?.btn(); if (!O) saveNick(); S.profModal = false; openLook(); }
  else if (t.dataset.next) { sfx()?.tick(); if (!O) saveNick(); const nm = LookUI.next(t.dataset.next); if (S.screen === 'home') document.querySelector('.nx-me')?.classList.add('pop'); if (nm && O) buzz(10); }
  else if (t.dataset.invite) { document.getElementById(STANDALONE ? 'copyLink' : 'copy')?.click(); toast('초대 링크를 복사했어요. 친구에게 보내 주세요!', 'info'); }
  else if (id === 'mkRoom') { sfx()?.btn(); saveNick(); if (needChar()) return; S.err = ''; S.picks = null; S.moreGames = false; S.screen = 'create'; render(); }
  else if (id === 'moreGames') { sfx()?.btn(); S.rname = document.getElementById('rname').value; S.moreGames = !S.moreGames; render(); if (S.moreGames) document.getElementById('moreGames').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  else if (id === 'toHome') { sfx()?.btn(); S.err = ''; S.screen = 'home'; render(); }
  else if (t.dataset.game) { sfx()?.btn(); if (S.screen === 'home') { saveNick(); S.rname = ''; } if (needChar()) return; const el = document.getElementById('rname'); S.rname = el ? el.value.trim().slice(0, 20) : ''; enterRoom(newCode(), true, t.dataset.game, S.rname || (S.nick || '플레이어') + '의 방'); }
  else if (t.dataset.acct) { sfx()?.btn(); render(); window.ACCT[t.dataset.acct](); }
  else if (id === 'helloMe') { sfx()?.tick(); helloN++; document.getElementById('hello').innerHTML = helloText(); t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); voice()?.say('greet', myChar()); }
  else if (t.dataset.join) { sfx()?.btn(); if (needChar()) return; const r = FriendsUI.room(t.dataset.join); S.joinCode = ''; S.friend = ''; if (r) enterRoom(r.r, false, r.k, r.nm); else { S.err = '방금 방이 닫혔어요.'; render(); } }
  else if (id === 'swGame') { sfx()?.btn(); S.pickGame = !S.pickGame; render(); }
  else if (t.dataset.switch && O && O.host && MG.games[t.dataset.switch]) { S.qsheet = ''; sfx()?.btn(); O.kind = t.dataset.switch; S.pickGame = false; pushPresence(); render(); }
  else if (id === 'seeBoard' && O && O.mg) { sfx()?.btn(); O.mg.dismissed = true; render(); }
  else if (id === 'joinRoom') { sfx()?.btn(); if (needChar()) return; enterRoom(S.code, false); }
  else if (id === 'leave') { sfx()?.btn(); leaveRoom(); }
  else if (id === 'chatOpen2' && O) { sfx()?.btn(); O.open = true; O.typing = false; O.unread = 0; renderChat(); }
  else if (id === 'copyLink') { sfx()?.btn(); const url = location.origin + location.pathname + '#' + O.code; navigator.clipboard?.writeText(url).then(() => { t.textContent = '복사했어요!'; }, () => { t.textContent = url; }); }
  else if (id === 'copy') { sfx()?.btn(); navigator.clipboard?.writeText(O.code.toUpperCase()).then(() => { t.textContent = '복사됨'; }, () => {}); }
  else if (id === 'hostGo') { sfx()?.btn(); hostStartMini(); }
  else if (id === 'home') {
    sfx()?.btn();
    if (isGameActive()) { S.exitModal = true; render(); return; }
    exitToLobby();
  }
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
app.addEventListener('change', e => {
  if (e.target.id === 'nick') { S.nick = e.target.value.trim().slice(0, 8); store.set('nick', S.nick); econ()?.setMyName(S.nick); }
});
function saveNick() {
  const el = document.getElementById('nick');
  if (el) { S.nick = el.value.trim().slice(0, 8); store.set('nick', S.nick); econ()?.setMyName(S.nick); }
}
addEventListener('resize', () => { if (!S) return; if (S.screen === 'mg' || S.screen === 'quiz' || S.screen === 'trip' || S.screen === 'club' || S.screen === 'whack' || S.screen === 'bishi' || S.screen === 'land' || S.screen === 'spot') render(); });
// 낱말 퍼즐·퀴즈(quiz-ui.js), 타일 여행(trip-ui.js), 오셀로·오목·빙고(club-ui.js), 두더지 팡팡(whack-ui.js), 비시바시게임(bishi-ui.js), 세계 땅부자(land-ui.js), 틀린그림찾기(spot-ui.js)가 쓰는 도구
POT.init({ app, esc, store, toast, sfx, render, pushPresence, players, nameOf, S: () => S, O: () => O });
[window.QuizUI, window.TripUI, window.ClubUI, window.WhackUI, window.BishiUI, window.LandUI, window.SpotUI].forEach(ui => ui?.init({
  app, esc, store, fmt, toast, buzz, sfx, voice, econ, render, pushPresence, players, nameOf, colorOf, charOfSlot, avOf, faceOf, sndBtn, banner, playResultFX, myChar, stakeOf, wonStr,
  S: () => S, O: () => O, clearGames: () => { dropGames(); O.mg = null; S.pickGame = false; }
}));

window.ACCT?.use({
  toast, busy: () => isGameActive(),
  changed: () => { if (O) pushPresence(); if (S && ['home', 'lobby'].includes(S.screen)) render(); }
});
LookUI.init({ app, esc, store, toast, sfx, econ, myChar, saveNick, S: () => S, changed: lookChanged, close: closeLook });

// 새 버전으로 바꿔도 되는 때인지 index.html 이 물어본다
window.NP_BUSY = () => !S ? document.activeElement?.tagName === 'INPUT' : !!O || S.screen !== 'home' || VoiceChat.inCall() || TalkUI.isOpen() || document.activeElement?.tagName === 'INPUT';

function boot(data) {
  S = Object.assign(freshState(), data && data.screen ? data : {});
  S.screen = 'home'; S.err = ''; S.joinCode = ''; S.friend = ''; S.rooms = null; S.roomsErr = '';
  const hm = STANDALONE && /^#([a-z0-9]{4})$/i.exec(location.hash);
  if (hm) { S.code = hm[1].toLowerCase(); S.joinCode = '*'; }
  if (!LookUI.has()) { LookUI.open('home', true); S.screen = 'look'; } // 처음 온 사람은 캐릭터부터 만든다
  // 방 목록 보기. 읽기가 거부되면(규칙을 아직 안 바꿨을 때 등) 5초마다 다시 시도한다
  const watchList = () => window.NP_LOBBY.watch(list => { const was = JSON.stringify(S.rooms); S.rooms = list; S.roomsErr = ''; if (S.screen === 'home' && was !== JSON.stringify(list)) render(); }, () => {
    S.rooms = null; S.roomsErr = '방 목록을 읽을 수 없어요 (Firebase 규칙 확인 필요). 다시 시도하는 중…';
    if (S.screen === 'home') render();
    setTimeout(watchList, 5000);
  });
  FriendsUI.init({ app, esc, store, econ, render, hello: helloText, S: () => S });
  PushUI.init({ esc, store, toast, isOn: TalkUI.isOn, changed: () => TalkUI.refresh(), help: () => TalkUI.phoneHelp() });
  TalkUI.init({ home: () => setUrl(location.pathname + location.hash), esc, store, econ, sfx, toast, buzz, emoImg, emoSound, EMO_L, S: () => S });
  VoiceChat.init({ esc, store, toast, sfx, O: () => O, ns: () => roomNS, name: () => (S.nick || '친구').slice(0, 8), saveNick, push: pushPresence, changed: () => { if (S.screen === 'lobby') render(); } });
  if (window.NP_LOBBY) watchList();
  else S.roomsErr = '접속한 친구를 볼 수 없어요. 친구의 초대 링크로 들어가 주세요.';
  render();
  window.claude?.hot?.snapshot?.(() => S);
  const use = window.claude?.use;
  if (!use) { roomState = 'none'; render(); return; }
  use('room').then(r => { roomNS = r; roomState = r ? 'ok' : 'none'; if (S.screen === 'home' || S.screen === 'create') render(); }, () => { roomState = 'none'; render(); });
}
// 들어올 수 있는 사람인지 확인한 뒤에 첫 화면을 그린다 (account.js)
const open = data => ACCT.start(app).then(() => { LookUI.syncAdmin?.(); boot(data); });
window.claude?.hot?.ready ? window.claude.hot.ready(open) : open(window.claude?.hot?.data ?? {});
}
