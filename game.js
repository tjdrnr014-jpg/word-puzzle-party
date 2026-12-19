{
const COLORS = ['var(--p0)', 'var(--p1)', 'var(--p2)', 'var(--p3)'];
const DEFAULT_NAMES = ['파랑', '주황', '보라', '분홍'];
const HINTS = 3;
const STANDALONE = !!window.NP_STANDALONE; // 로그인 없이 쓰는 따로 올린 버전
const SHARE = STANDALONE ? '' : '<claude-share></claude-share>';
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('nmpz:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nmpz:' + k, JSON.stringify(v)); } catch {} }
};

let S; // 화면과 판 상태 (JSON으로 저장 가능)
let P = null; // 현재 퍼즐 (단계 번호로 다시 만든다)
let roomNS, roomState = 'wait'; // 온라인 기능: wait | ok | none
let O = null; // 온라인 방 상태 (저장하지 않음)
const key = (r, c) => r + ',' + c;

function freshState() {
  return {
    screen: 'home', count: 2, mode: 'coop', level: 6, lines: 3, kind: 'word', rooms: null, roomsErr: '', joinCode: '', rname: '',
    names: store.get('names2', DEFAULT_NAMES.slice()), flip: false, auto: true,
    nick: store.get('nick', ''), code: '', err: '', game: null, clears: store.get('clears', {})
  };
}

function newBoard(owner) {
  // cells: 칸 → { ti: 글자 블록 번호(-1은 비움), p: 넣은 사람(0~3, 'h'는 힌트), t: 시각 }
  return { owner, cells: {}, sel: null, mistakes: 0, hints: HINTS, doneAt: 0, right: [] };
}

function startGame(spec) {
  const online = !!spec;
  const level = online ? spec.level : S.level, mode = online ? spec.mode : S.mode;
  const num = online ? spec.num : (spec === undefined && S.nextNum) || newNum();
  S.nextNum = 0;
  P = makePuzzle(level, num);
  const n = online ? 4 : S.count;
  S.game = {
    level, num, mode, online, gid: online ? spec.gid : '', start: Date.now(), end: 0, turn: online ? Math.max(0, O.slot) : 0,
    boards: mode === 'coop' || online ? [newBoard(online ? O.slot : -1)] : Array.from({ length: n }, (_, i) => newBoard(i)),
    score: Array(n).fill(0), miss: Array(n).fill(0), finishOrder: []
  };
  S.game.boards.forEach(b => { b.sel = nextEmpty(b, null); });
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
const boardDone = b => P.words.every((_, wi) => wordRight(b, wi));
const openCount = b => P.cells.filter(c => isOpen(b, c)).length;
const leftCount = b => P.cells.filter(c => !c.given && letter(b, c) !== c.ch).length;
const blankTotal = () => P.cells.filter(c => !c.given).length;
const coopOnline = () => S.game && S.game.online && S.game.mode === 'coop';
// 맞힌 낱말 안의 칸을 넣은 사람별로 센다
function scoreOf(b, who) {
  const ks = new Set();
  P.words.forEach((_, wi) => { if (wordRight(b, wi)) wordCells(wi).forEach(c => ks.add(key(c.r, c.c))); });
  return [...ks].filter(k => { const e = entry(b, k); return e && e.p === who; }).length;
}

// ---------- 행동 ----------
function actor(bi) { const g = S.game; return g.online ? O.slot : g.mode === 'coop' ? g.turn : g.boards[bi].owner; }

function place(bi, ti) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || g.end || usedTiles(b).has(ti)) return;
  if (g.online && O.slot < 0) return;
  if (!b.sel || !isOpen(b, cellAt(b.sel))) b.sel = nextEmpty(b, null);
  if (!b.sel) return;
  const k = b.sel, cell = cellAt(k), who = actor(bi), fx = { bi, pop: [], bad: [] };
  b.cells[k] = { ti, p: who, t: Date.now() };
  // 낱말이 다 채워지면 그때 맞았는지 틀렸는지 보여 준다
  cell.words.forEach(wi => {
    if (!wordFull(b, wi)) return;
    const ks = wordCells(wi).map(c => key(c.r, c.c));
    if (wordRight(b, wi)) fx.pop.push(...ks);
    else { fx.bad.push(...ks); b.mistakes++; if (who >= 0) g.miss[who]++; returnLater(bi, wi); }
  });
  b.sel = nextEmpty(b, k);
  if (!g.online && g.mode === 'coop' && S.auto) g.turn = (g.turn + 1) % S.count;
  checkFinish(bi);
  if (g.online) pushPresence();
  render(fx);
}

// 틀린 낱말은 빨갛게 잠깐 보여 준 뒤 넣은 글자를 블록 자리로 돌려 보낸다
function returnLater(bi, wi) {
  const g0 = S.game;
  setTimeout(() => {
    const g = S.game;
    if (g !== g0 || g.end) return;
    const b = g.boards[bi];
    if (!wordFull(b, wi) || wordRight(b, wi)) return;
    let first = null;
    wordCells(wi).forEach(c => {
      const k = key(c.r, c.c), e = entry(b, k);
      if (e && !isLocked(b, c)) { b.cells[k] = { ti: -1, p: e.p, t: Date.now() }; first = first || k; }
    });
    if (first) b.sel = first;
    if (g.online) pushPresence();
    render();
  }, 700);
}

// 넣은 글자를 다시 누르면 빼서 블록 자리로 돌려 보낸다
function tapCell(bi, k) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || g.end) return;
  const c = cellAt(k);
  if (!c || c.given) return;
  if (entry(b, k)) {
    if (isLocked(b, c) || (g.online && O.slot < 0)) return;
    b.cells[k] = { ti: -1, p: actor(bi), t: Date.now() };
    if (g.online) pushPresence();
  }
  b.sel = k;
  render();
}

function hintsLeft(b) {
  if (!coopOnline()) return b.hints;
  return Math.max(0, HINTS - gamePeers().reduce((a, p) => a + (+p.presence.u || 0), 0) - (HINTS - b.hints));
}

function hint(bi) {
  const g = S.game, b = g.boards[bi];
  if (b.doneAt || hintsLeft(b) <= 0 || g.end) return;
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
  const fx = { bi, pop: [] };
  cell.words.forEach(wi => { if (wordFull(b, wi) && wordRight(b, wi)) fx.pop.push(...wordCells(wi).map(c => key(c.r, c.c))); });
  b.sel = nextEmpty(b, k);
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
  if (g.finishOrder.length === g.boards.length) { g.end = b.doneAt; finishLevel(); }
}

function finishLevel() {
  const lv = S.game.level;
  S.clears = S.clears || {};
  S.clears[lv] = (S.clears[lv] || 0) + 1;
  S.game.clearNo = S.clears[lv];
  store.set('clears', S.clears);
  setTimeout(() => { if (S.game && S.game.end) { S.screen = 'result'; render(); } }, 900);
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
const colorOf = s => s === 9 ? 'var(--muted)' : COLORS[s] || 'var(--muted)';
const nameOf = slot => { if (slot === 9) return '컴퓨터'; const p = players().find(p => p.presence.s === slot); return p ? String(p.presence.n || DEFAULT_NAMES[slot]).slice(0, 8) : DEFAULT_NAMES[slot]; };

// 칸마다 "블록번호.사람.시각" 을 | 로 이어 보낸다. 빈칸은 비워 둔다.
function boardString(b) {
  return P.cells.map(c => { const e = b.cells[key(c.r, c.c)]; return e ? e.ti + '.' + e.p + '.' + e.t.toString(36) : ''; }).join('|');
}

function mergePeers() {
  const g = S.game;
  if (!g || !g.online) return;
  const b = g.boards[0];
  if (g.mode !== 'coop') { raceCheck(); return; }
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
  if (!b.sel || !isOpen(b, cellAt(b.sel))) b.sel = nextEmpty(b, b.sel && cellAt(b.sel) ? b.sel : null);
  checkFinish(0);
}

function raceCheck() {
  const g = S.game;
  if (!g || g.mode !== 'race' || g.end) return;
  const me = g.boards[0];
  const all = players().filter(p => p.presence.gid === g.gid);
  if (!me.doneAt || !all.length) return;
  if (all.every(p => p.sameTab ? me.doneAt : p.presence.d > 0)) { g.end = Date.now(); finishLevel(); }
}

function raceRows() { // 순위표: [{slot, name, ms, left, miss, me}]
  const g = S.game, me = g.boards[0];
  return players().filter(p => p.presence.gid === g.gid || p.sameTab).map(p => p.sameTab
    ? { slot: O.slot, name: nameOf(O.slot), ms: me.doneAt ? me.doneAt - g.start : 0, left: leftCount(me), miss: me.mistakes, hints: HINTS - me.hints, me: true }
    : { slot: p.presence.s, name: nameOf(p.presence.s), ms: +p.presence.d || 0, left: +p.presence.l || 0, miss: +p.presence.m || 0, hints: +p.presence.u || 0 })
    .sort((a, z) => (a.ms ? a.ms : 1e12 + a.left) - (z.ms ? z.ms : 1e12 + z.left));
}

function pushPresence() {
  if (!O || !O.room) return;
  const g = S.game, pres = { n: O.name, s: O.slot, st: O.st, h: O.host, ch: O.mine, k: O.kind, rn: O.rname, c: O.host ? { mode: S.mode, lines: S.lines } : null, mv: null };
  if (O.mg) {
    Object.assign(pres, { gid: O.mg.spec.gid, g: O.host ? O.mg.spec : null, mv: O.mg.mine, b: null, m: 0, u: 0, l: 0, d: 0 });
  } else if (g && g.online) {
    const b = g.boards[0];
    Object.assign(pres, { gid: g.gid, g: O.host ? { gid: g.gid, level: g.level, num: g.num, mode: g.mode } : null, b: boardString(b), m: b.mistakes, u: HINTS - b.hints, l: leftCount(b), d: b.doneAt ? b.doneAt - g.start : 0 });
  } else Object.assign(pres, { gid: null, g: null, b: null, m: 0, u: 0, l: 0, d: 0 });
  O.room.presence(pres).catch(() => {});
  // 방 목록에 보일 정보 (바뀌었을 때만 보낸다)
  if (O.room.meta) {
    const meta = { k: O.kind, nm: O.rname || '', h: O.host ? 1 : 0, p: (O.mg && !O.mg.st.over) || (g && g.online && !g.end) ? 1 : 0, s: O.slot >= 0 ? 1 : 0 };
    const ms = JSON.stringify(meta);
    if (ms !== O.metaStr) { O.metaStr = ms; O.room.meta(meta); }
  }
}

const CODE_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
async function enterRoom(code, create, kind, rname) {
  const nick = (document.getElementById('nick')?.value || S.nick || '').trim().slice(0, 8);
  S.nick = nick; store.set('nick', nick);
  if (!roomNS) return;
  code = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (code.length < 4) { S.err = '방 코드 4자리를 넣어 주세요.'; render(); return; }
  if (!create && S.joinCode && S.joinCode !== '*' && code !== S.joinCode) { S.err = '방 코드가 맞지 않아요.'; render(); return; }
  if (!create && !kind && S.rooms) { const r = S.rooms.find(r => r.code === code); if (r) { kind = r.k; rname = r.nm; } }
  S.err = '방에 들어가는 중…'; render();
  let room;
  try { room = await roomNS.join('np-' + code); } catch (e) { S.err = '방에 들어가지 못했어요. 잠시 뒤 다시 해 주세요.'; render(); return; }
  if (STANDALONE) try { history.replaceState(null, '', '#' + code); } catch {}
  O = { room, code, st: 0, slot: -1, host: create, name: nick || '플레이어', peers: [], ready: false, chat: [], mine: [], seen: {}, open: false, unread: 0,
    kind: MG.games[kind] ? kind : 'word', joinAt: Date.now(), typing: false, rname: String(rname || '').slice(0, 20), mg: null, round: 0, skip: '', metaStr: '' };
  S.err = ''; S.code = code; S.screen = 'lobby'; S.game = null; S.joinCode = '';
  room.onPeers(ch => { if (O && O.room === room) { O.peers = ch.peers.filter(p => p.kind === 'viewer'); onPeersUpdate(); } }, () => { if (O && O.room === room) { S.err = '연결이 끊겼어요.'; leaveRoom(); } });
  pushPresence();
  render(); renderChat();
  setTimeout(() => { if (!O || O.room !== room) return; pickSlot(); O.ready = true; pushPresence(); onPeersUpdate(); }, 1500);
}

function pickSlot() {
  learnKind();
  const taken = O.peers.filter(p => !p.sameTab).map(p => p.presence.s);
  O.slot = [0, 1, 2, 3].find(s => !taken.includes(s)) ?? -1; // 게임을 바꿔도 자리가 남도록 늘 4자리
  O.st = Date.now();
}

function leaveRoom() {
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
  readChat();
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
  // 방장이 시작한 판 따라가기
  if (!O.host) {
    const h = others.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
    const spec = h && h.presence.g;
    // 판이 끝난 뒤 방장이 대기실로 가면 같이 대기실로
    if (h && !spec && ((O.mg && O.mg.st.over) || (S.game && S.game.end))) {
      if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
      O.mg = null; S.game = null; S.screen = 'lobby'; pushPresence(); render(); return;
    }
    if (spec && typeof spec.gid === 'string' && spec.gid !== O.skip && spec.kind && spec.kind !== 'word' && MG.games[spec.kind] && Array.isArray(spec.pl) && (!O.mg || O.mg.spec.gid !== spec.gid)) {
      const bank = {};
      if (spec.opt && spec.opt.bank && typeof spec.opt.bank === 'object') for (const k in spec.opt.bank) if (/^\d$/.test(k) && isFinite(+spec.opt.bank[k])) bank[k] = Math.round(+spec.opt.bank[k]);
      startMini({ gid: spec.gid, kind: spec.kind, pl: spec.pl.slice(0, 4).map(x => +x), opt: { lines: spec.opt && +spec.opt.lines === 5 ? 5 : 3, bank }, seed: +spec.seed | 0 });
      return;
    }
    if (spec && typeof spec.gid === 'string' && spec.gid !== O.skip && !spec.kind && (!S.game || S.game.gid !== spec.gid) && (spec.mode === 'coop' || spec.mode === 'race')) {
      startGame({ gid: spec.gid, level: Math.max(1, Math.min(6, +spec.level || 1)), num: Math.max(1, Math.floor(+spec.num || 1)), mode: spec.mode });
      return;
    }
  }
  mergePeers();
  if (O.mg) mergeMoves();
  if (dirty) pushPresence();
  if (S.screen === 'lobby' || S.screen === 'play' || S.screen === 'result' || S.screen === 'mg') render();
}
function myPeer() { const me = O.peers.find(p => p.sameTab); return me ? me.peer : ''; }

function hostStart(level, num) {
  S.level = level;
  if (O && O.kind !== 'word') { hostStartMini(); return; }
  if (O) O.mg = null;
  startGame({ gid: Math.random().toString(36).slice(2, 10), level, num: num || newNum(), mode: S.mode });
}

// ---------- 오목 · 오셀로 · 빙고 (온라인 방) ----------
// 각자 자기가 둔 수를 [순번, 수] 로 상태에 싣고, 모두의 수를 순번대로 모아 판을 다시 만든다.
function hostStartMini() {
  const G = MG.games[O.kind];
  let pl = players().map(p => p.presence.s).filter(s => s >= 0 && s < 4).slice(0, G.max);
  if (pl.length < 2) pl = [O.slot, 9]; // 혼자면 컴퓨터와 둔다
  // 칩·돈은 같은 게임의 지난 판에서 이어진다
  const prev = O.lastEnd && O.lastEnd.kind === O.kind ? O.lastEnd : null;
  let bank = {};
  if (G.bank !== undefined) {
    pl.forEach(s => { bank[s] = prev && prev.bank[s] !== undefined ? prev.bank[s] : G.bank; });
    if (G.minBank) {
      const ok = pl.filter(s => bank[s] >= G.minBank);
      if (ok.length >= 2) pl = ok; else pl.forEach(s => { bank[s] = G.bank; }); // 칩이 모자라면 모두 다시 1만 칩
    }
  }
  let r = O.round % pl.length; // 판마다 먼저 두는 사람이 바뀐다
  if (O.kind === 'gostop' && prev && pl.includes(prev.winner)) r = pl.indexOf(prev.winner); // 고스톱: 이긴 사람이 선
  O.round++;
  pl = pl.slice(r).concat(pl.slice(0, r));
  startMini({ gid: Math.random().toString(36).slice(2, 10), kind: O.kind, pl, opt: { lines: S.lines, bank }, seed: Math.floor(Math.random() * 1e9) });
}
function startMini(spec) {
  S.game = null;
  O.mg = { spec, mine: [], moves: [], st: MG.games[spec.kind].replay(spec, []), shown: false };
  S.screen = 'mg';
  mergeMoves(); pushPresence(); render();
}
function mergeMoves() {
  const m = O.mg, G = MG.games[m.spec.kind], all = [];
  const add = list => { if (Array.isArray(list)) for (const x of list) if (Array.isArray(x) && x[0] >= 0 && x[0] < 700 && all[x[0]] === undefined) all[x[0]] = +x[1]; };
  add(m.mine);
  O.peers.forEach(p => { if (!p.sameTab && p.presence.gid === m.spec.gid) add(p.presence.mv); });
  let n = 0; while (all[n] !== undefined) n++;
  m.moves = all.slice(0, n);
  m.st = G.replay(m.spec, m.moves);
  if (m.st.over) {
    if (m.st.delta && (!O.lastEnd || O.lastEnd.gid !== m.spec.gid)) {
      const bank = {};
      m.spec.pl.forEach((s, i) => { bank[s] = (m.spec.opt.bank && m.spec.opt.bank[s] !== undefined ? m.spec.opt.bank[s] : G.bank) + m.st.delta[i]; });
      const prevWin = O.lastEnd && O.lastEnd.kind === m.spec.kind ? O.lastEnd.winner : undefined;
      O.lastEnd = { kind: m.spec.kind, gid: m.spec.gid, bank, winner: m.st.winners.length ? m.st.winners[0] : prevWin };
    }
    return;
  }
  // 컴퓨터 차례면 방장이 대신 둔다
  if (m.spec.pl[m.st.turn] === 9 && O.host && !m.cpuT) {
    m.cpuT = setTimeout(() => {
      if (!O || O.mg !== m) return;
      m.cpuT = 0;
      if (m.st.over || m.spec.pl[m.st.turn] !== 9) return;
      m.mine.push([m.moves.length, G.cpu(m.st)]);
      mergeMoves(); pushPresence(); render();
    }, 650);
  }
}
function miniMove(v) {
  const m = O && O.mg;
  if (!m) return;
  const G = MG.games[m.spec.kind];
  if (m.st.over || m.spec.pl[m.st.turn] !== O.slot || !G.legal(m.st, v)) return;
  m.mine.push([m.moves.length, v]);
  mergeMoves(); pushPresence(); render();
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
  else if (!S.game) { S.screen = 'lobby'; renderLobby(); }
  else { renderGame(); if (S.screen === 'result') renderResult(); }
  if (keep) { const el = document.getElementById(keep[0]); if (el) { el.value = keep[1]; el.focus(); try { el.setSelectionRange(keep[2], keep[2]); } catch {} } }
  if (fx) applyFx(fx);
  document.body.classList.toggle('playing', S.screen === 'play' || S.screen === 'result' || S.screen === 'mg');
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
        <button class="mode" data-mode="coop" aria-pressed="${S.mode === 'coop'}"><b>함께 풀기</b><small>하나의 판을 같이 채워요. 내가 넣은 글자는 내 색으로 보여요.</small></button>
        <button class="mode" data-mode="race" aria-pressed="${S.mode === 'race'}"><b>${n === 1 ? '시간 재기' : '먼저 풀기'}</b><small>${n === 1 ? '얼마나 빨리 푸는지 기록에 도전해요.' : '같은 문제를 각자 판에서 풀어요. 먼저 다 채우면 1등!'}</small></button>
      </div>
      ${!online && S.mode === 'coop' && n > 1 ? `<label class="opt"><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}>한 글자씩 차례대로 돌아가며 넣기</label>` : ''}
      ${!online && S.mode === 'race' && n > 1 ? `<label class="opt"><input type="checkbox" id="flip" ${S.flip ? 'checked' : ''}>마주 앉기 (위쪽 판을 뒤집어 보여 주기)</label>` : ''}
    </section>`;
}
const TIER_INFO = ['아주 쉬움', '쉬움', '보통', '조금 어려움', '어려움', '아주 어려움'];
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
  app.innerHTML = `<div class="menu fit"><div class="menu-in">
    <div class="sharebar">${SHARE}</div>
    <h1 class="title">${TITLE.split(' ').map(w => `<span>${esc(w)}</span>`).join(' ')}</h1>
    <label class="namebar"><span>내 이름</span><input id="nick" maxlength="8" placeholder="이름 (8자까지)" value="${esc(S.nick)}"></label>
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
    <div class="games">${Object.keys(MG.games).map(k => { const G = MG.games[k]; return `<button class="gcard" data-game="${k}">${gameIcon(k)}<b>${G.name}</b><small>${G.desc}</small><em>${G.min === 1 ? '1~' + G.max : G.max === 2 ? '2' : '2~' + G.max}명${k !== 'word' ? ' · 혼자면 컴퓨터와' : ''}</em></button>`; }).join('')}</div>
    ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
  </div></div>`;
}

function optionCard() {
  if (O.kind === 'word') return modeCard(Math.max(2, players().length), true);
  if (O.kind === 'bingo') return `<section class="card"><h2>어떻게 할까요?</h2><div class="modes">
      ${[3, 5].map(n => `<button class="mode" data-lines="${n}" aria-pressed="${S.lines === n}"><b>${n}줄 빙고</b><small>${n === 3 ? '빠르게 한 판' : '길게 즐기기'}</small></button>`).join('')}</div></section>`;
  if (O.kind === 'poker') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">1만 칩으로 시작, 판마다 100칩. 체크/콜·하프·다이 중에 골라요.</p></section>`;
  if (O.kind === 'holdem') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">1만 칩으로 시작, 블라인드 100/200. 내 카드 2장과 공용 카드 5장으로 겨뤄요.</p></section>`;
  if (O.kind === 'gostop') return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">점 100원. 2명은 7점, 3~4명은 3점부터 고/스톱. 4명이면 마지막 사람이 광팔이.</p></section>`;
  return `<section class="card rulecard"><h2>규칙</h2><p class="sub" style="text-align:left;margin:0">${O.kind === 'omok' ? '흑이 먼저 둬요. 가로, 세로, 대각선으로 다섯 알을 먼저 이으면 이겨요.' : '흑이 먼저 둬요. 상대 돌을 내 돌 사이에 끼우면 뒤집혀요. 끝났을 때 돌이 많은 쪽이 이겨요.'} 판마다 먼저 두는 사람이 바뀌어요.</p></section>`;
}

function renderLobby() {
  const G = MG.games[O.kind], max = G.max;
  const ps = players(), watchers = O ? O.peers.filter(p => !(p.presence.s >= 0)).length : 0;
  const host = O.peers.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
  const hc = host && !host.sameTab && host.presence.c;
  const hostText = !hc ? '방장이 시작하면 바로 게임이 열려요.' : O.kind === 'word' ? `방장이 고른 것: ${hc.mode === 'race' ? '먼저 풀기' : '함께 풀기'}` : O.kind === 'bingo' ? `방장이 고른 것: ${+hc.lines === 5 ? 5 : 3}줄 빙고` : '방장이 시작하면 바로 게임이 열려요.';
  app.innerHTML = `<div class="menu fit${S.pickGame ? ' picking' : ''}"><div class="menu-in">
    <div class="sharebar"><button class="back" id="leave">← 방 나가기</button>${SHARE}</div>
    <div class="rtitle">${gameIcon(O.kind)}<span><b>${esc(O.rname || G.name)}</b><small>${esc(G.name)}${ps.length > max ? ` · 이 게임은 ${max}명까지, 나머지는 구경` : ''}</small></span>${O.host ? `<button class="swbtn" id="swGame">${S.pickGame ? '닫기' : '게임 바꾸기'}</button>` : ''}</div>
    ${O.host && S.pickGame ? `<div class="gamerow">${Object.keys(MG.games).map(k => `<button class="gsw${k === O.kind ? ' on' : ''}" data-switch="${k}">${gameIcon(k)}<small>${MG.games[k].name}</small></button>`).join('')}</div>` : ''}
    <section class="card"><h2>방 코드 <small>(비밀번호)</small></h2>
      <div class="codebox">${O.code.toUpperCase().split('').map(ch => `<span>${esc(ch)}</span>`).join('')}<button class="hint" id="copy">복사</button></div>
      ${STANDALONE ? '<button class="btn small" id="copyLink" style="width:100%;margin-top:10px">초대 링크 복사</button>' : ''}
    </section>
    <section class="card"><h2>참가자 ${ps.length}명 <small>(최대 ${max}명)</small></h2>
      <div class="plist">${[0, 1, 2, 3].map(s => { const p = ps.find(p => p.presence.s === s); return `<div class="pl${p ? '' : ' empty'}" style="--pc:${COLORS[s]}"><i></i><span>${p ? esc(nameOf(s)) : '빈자리'}</span>${p && p.sameTab ? '<em>나</em>' : ''}${p && p.presence.h ? '<em>방장</em>' : ''}</div>`; }).join('')}</div>
      ${!O.ready ? '<p class="sub">자리를 정하는 중…</p>' : O.slot < 0 ? '<p class="sub">자리가 다 찼어요. 구경만 할 수 있어요.</p>' : ''}
      ${watchers ? `<p class="sub">구경하는 사람 ${watchers}명</p>` : ''}
    </section>
    ${O.host ? optionCard() + `<button class="btn" id="hostGo">다함께 시작</button>${G.min > 1 && ps.length < 2 ? '<p class="sub light">혼자 시작하면 컴퓨터와 둬요.</p>' : ''}`
      : `<section class="card"><h2>방장을 기다리는 중</h2><p class="sub" style="text-align:left;margin:0">${hostText}</p></section>`}
  </div></div>`;
}

// 오목 · 오셀로 · 빙고 화면
function renderMini() {
  const m = O.mg, G = MG.games[m.spec.kind], st = m.st, pl = m.spec.pl;
  const mySide = pl.indexOf(O.slot);
  const turnSlot = st.over ? -1 : pl[st.turn];
  const rows = pl.map((s, i) => {
    let v = '';
    if (m.spec.kind === 'othello') v = st.count[i] + '개';
    else if (m.spec.kind === 'bingo') v = st.lines[i] + '/' + st.goal + '줄';
    else if (G.rowVal) v = G.rowVal(st, i);
    return `<div class="pr${s === turnSlot ? ' turn' : ''}" style="--pc:${colorOf(s)}">${m.spec.kind === 'omok' || m.spec.kind === 'othello' ? `<i class="st${i}"></i>` : '<i class="dot"></i>'}<span>${esc(nameOf(s))}${s === O.slot ? '(나)' : ''}${G.side(i) ? ' · ' + G.side(i) : ''}</span>${v ? `<b>${v}</b>` : ''}${s === turnSlot ? '<em>차례</em>' : ''}</div>`;
  }).join('');
  const gone = pl.filter(s => s !== 9 && !players().some(p => p.presence.s === s));
  let msg;
  if (st.over) msg = st.winners.length ? st.winners.map(nameOf).join(', ') + ' 승리!' : '무승부!';
  else if (gone.length) msg = `${gone.map(nameOf).join(', ')}님이 나갔어요.`;
  else if (turnSlot === O.slot) msg = m.spec.kind === 'bingo' ? '내 차례예요. 부를 숫자를 누르세요!' : st.passed ? '상대가 둘 곳이 없어서 한 번 더 둬요!' : '내 차례예요!';
  else msg = mySide < 0 ? '구경하는 중이에요.' : `${nameOf(turnSlot)} 차례예요…`;
  if (!st.over && !gone.length && G.msg) msg = G.msg(st, m.spec, mySide, nameOf) || msg;
  const last = O.chat.slice(-2);
  if (typeof G.table === 'function') {
    // 카드 게임: 테이블 화면을 통째로 그린다
    const lc = O.chat[O.chat.length - 1];
    app.innerHTML = `<div class="top slim"><button class="home" id="home" aria-label="대기실로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
      <h1>${G.name}</h1><button class="chatmini" id="chatOpen2">${lc ? `<b style="color:${lc.slot >= 0 ? COLORS[lc.slot] : 'inherit'}">${esc(lc.me ? '나' : lc.name)}</b> ${esc(chatText(lc.text))}` : '채팅'}</button></div>
      <div class="tbl tbl-${m.spec.kind}">${G.table(st, m.spec, mySide, { nameOf, colorOf, msg })}</div>`;
  } else app.innerHTML = `<div class="top"><button class="home" id="home" aria-label="대기실로"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
    <h1>${G.name}${m.spec.kind === 'bingo' ? ' · ' + st.goal + '줄' : ''}</h1>${m.spec.kind === 'bingo' && st.last ? `<span class="time">${st.last}</span>` : ''}</div>
    <div class="mgwrap"><div class="mgpanel">
      <div class="prs${G.rowVal ? ' col' : ''}">${rows}</div>
      <p class="mgmsg${turnSlot === O.slot ? ' mine' : ''}">${esc(msg)}</p>
      <div class="mgbox" id="mgbox">${G.view(st, m.spec, mySide, nameOf, colorOf)}</div>
      ${m.spec.kind === 'bingo' && st.called.size ? `<p class="called">부른 숫자: ${[...st.called].join(', ')}</p>` : ''}
      <button class="chatline" id="chatOpen2">${last.length ? last.map(x => `<div style="--pc:${x.slot >= 0 ? COLORS[x.slot] : 'var(--muted)'}"><b>${esc(x.me ? '나' : x.name)}</b> ${esc(chatText(x.text))}</div>`).join('') : '<div class="dim">채팅을 누르면 메시지를 보낼 수 있어요</div>'}</button>
    </div></div>`;
  const box = document.getElementById('mgbox');
  if (box) {
  const side = Math.floor(Math.min(box.clientWidth, Math.max(200, innerHeight - box.getBoundingClientRect().top - 90)));
  box.style.setProperty('--bs', side + 'px');
  }
  if (st.over && !m.shown) {
    m.shownT = m.shownT || setTimeout(() => { if (O && O.mg === m) { m.shown = true; render(); } }, 900);
  }
  if (m.shown && !m.dismissed) {
    const isHost = O.host;
    const sub = G.resultSub ? G.resultSub(st, m.spec, nameOf) : m.spec.kind === 'othello' ? `흑 ${st.count[0]} : 백 ${st.count[1]}` : m.spec.kind === 'bingo' ? `${st.called.size}개 불렀어요` : `${st.n}수`;
    app.insertAdjacentHTML('beforeend', `<div class="modal"><div class="res">${pl.includes(O.slot) ? banner(st.winners.includes(O.slot) ? 'win' : st.winners.length ? 'lose' : 'draw') : ''}
      ${typeof G.table === 'function' && mySide >= 0 && st.delta ? (d => `<p class="amt ${d >= 0 ? 'plus' : 'minus'}">${d >= 0 ? '+' : '-'}${Math.abs(d).toLocaleString('ko-KR')}${m.spec.kind === 'gostop' ? '원' : '칩'}</p>`)(st.delta[mySide]) : ''}<h2>${esc(msg)}</h2><p class="sub">${sub}</p>

      ${isHost ? '' : '<p class="sub">방장이 한 판 더를 누르면 바로 시작해요.</p>'}
      <div class="btns" style="margin-top:14px"><button class="btn ghost" id="home">대기실</button>${isHost ? '<button class="btn" id="hostGo">한 판 더</button>' : '<button class="btn ghost" id="seeBoard">판 보기</button>'}</div></div></div>`);
  }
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
  if (!P || P.level !== g.level || P.num !== g.num) P = makePuzzle(g.level, g.num);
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
  app.innerHTML = `<div class="top"><button class="home" id="home" aria-label="${g.online ? '대기실로' : '처음 화면'}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg></button>
    <h1>${label} · ${g.end ? (g.clearNo || 1) : ((S.clears && S.clears[g.level]) || 0) + 1}판째</h1><span class="time" id="time">${fmt((g.end || Date.now()) - g.start)}</span></div>
    ${strip}
    <div class="stage" id="stage" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">
      ${g.boards.map((b, bi) => panelHTML(b, bi, S.flip && !single && rows > 1 && bi < cols)).join('')}
    </div>
    ${bottom}`;
  layout();
}

function panelHTML(b, bi, flip) {
  const g = S.game, coop = g.mode === 'coop';
  const mine = g.online ? O.slot : coop ? g.turn : b.owner;
  const pc = mine >= 0 ? COLORS[mine] : 'var(--ink)';
  let name;
  if (g.online) name = O.slot < 0 ? '구경 중' : esc(nameOf(O.slot)) + ' (나)';
  else name = coop ? (S.count > 1 ? esc(S.names[g.turn]) + ' 차례' : esc(S.names[0])) : esc(S.names[b.owner]);
  const good = new Set(), bad = new Set();
  P.words.forEach((_, wi) => {
    if (!wordFull(b, wi)) return;
    wordCells(wi).forEach(c => (wordRight(b, wi) ? good : bad).add(key(c.r, c.c)));
  });
  const used = usedTiles(b);
  const map = {}; P.cells.forEach(c => { map[key(c.r, c.c)] = c; });
  let cells = '';
  for (let r = 0; r < P.rows; r++) for (let c = 0; c < P.cols; c++) {
    const k = key(r, c), x = map[k];
    if (!x) { cells += '<div></div>'; continue; }
    const e = entry(b, k);
    const st = good.has(k) ? ' good' : bad.has(k) && !x.given ? ' bad' : '';
    if (x.given) cells += `<div class="cell tl${st}" data-k="${k}">${esc(x.ch)}</div>`;
    else if (e) {
      const pc = e.p === 'h' ? 'var(--hint)' : COLORS[e.p];
      cells += `<button class="cell tl put${st}${e.p === 'h' ? ' hinted' : ''}${b.sel === k ? ' sel' : ''}" data-cell="${k}" data-b="${bi}" data-k="${k}" style="--lc:${pc}" aria-label="${esc(P.tray[e.ti])}">${esc(P.tray[e.ti])}</button>`;
    } else cells += `<button class="cell slot${b.sel === k ? ' sel' : ''}" data-cell="${k}" data-b="${bi}" data-k="${k}" aria-label="빈칸"></button>`;
  }
  let finish = '';
  if (!coop && b.doneAt) {
    if (g.online) { const rank = raceRows().findIndex(r => r.me); finish = `<div class="finish"><b>${rank + 1}등!</b><span>${fmt(b.doneAt - g.start)} · 다른 사람을 기다리는 중</span></div>`; }
    else { const rank = g.finishOrder.indexOf(bi); finish = `<div class="finish"><b>${rank + 1}등!</b><span>${fmt(b.doneAt - g.start)}</span></div>`; }
  }
  const hl = hintsLeft(b);
  return `<section class="panel${flip ? ' flip' : ''}" data-panel="${bi}" style="--pc:${pc};--sc:${pc}">
    <div class="ph">${g.online ? `<span class="who ppl">${players().map(p => `<span class="pp1${p.sameTab ? ' me' : ''}" style="--pc:${COLORS[p.presence.s]}"><i></i>${esc(nameOf(p.presence.s))}</span>`).join('')}${O.slot < 0 ? '<span class="pp1">구경 중</span>' : ''}</span>` : `<span class="who">${name}</span>`}<button class="hint" data-hint="${bi}" ${hl && !b.doneAt ? '' : 'disabled'}>힌트 ${hl}</button></div>
    <div class="gridwrap"><div class="grid" style="grid-template-columns:repeat(${P.cols},var(--cell))">${cells}</div></div>
    <div class="tray">${P.tray.map((ch, i) => `<button class="tile${used.has(i) ? ' used' : ''}" data-tile="${i}" data-b="${bi}">${esc(ch)}</button>`).join('')}</div>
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
    let t = Math.min(60, Math.max(30, Math.floor(W / 7) - 6));
    const trayH = t => Math.ceil(n / Math.max(1, Math.floor((W - 16) / (t + 6)))) * (t + 6) + 22;
    while (t > 28 && trayH(t) > H * 0.36) t -= 2;
    const gh = H - 44 - trayH(t) - 12;
    const gw = W - 12;
    const cell = Math.max(18, Math.min(80, Math.floor(Math.min(gw / (P.cols * 1.07), gh / (P.rows * 1.07)))));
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
    const stars = miss + used === 0 ? 3 : miss + used <= 3 ? 2 : 1;
    const max = Math.max(1, ...names.map(([s]) => score(s)));
    body = `<h2>클리어!</h2><p class="sub">${fmt(g.end - g.start)} · 실수 ${miss} · 힌트 ${used}</p>
      <div class="stars">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</div>
      ${names.length > 1 ? `<div class="bars">${names.map(([s, nm]) => `<div class="bar" style="--pc:${COLORS[s]}"><span class="nm">${esc(nm)}</span><span class="tr"><div style="width:${score(s) / max * 100}%"></div></span><span class="v">${score(s)}자</span></div>`).join('')}</div>` : ''}`;
  } else if (g.online) {
    const rows = raceRows();
    body = `<h2>${esc(rows[0] ? rows[0].name : '')} 승리!</h2><p class="sub">빈칸 ${total}개</p>
      ${rows.map((r, i) => `<div class="rank" style="--pc:${COLORS[r.slot]}"><b>${r.ms ? i + 1 : '-'}</b><span>${esc(r.name)}${r.me ? ' (나)' : ''}</span><small>${r.ms ? fmt(r.ms) : '남은 칸 ' + r.left}<br>실수 ${r.miss} · 힌트 ${r.hints}</small></div>`).join('')}`;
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
  const prog = `<p class="sub">${no}번째 클리어!</p>`;
  const isHost = !g.online || (O && O.host);
  const home = `<button class="btn ghost" id="home">${g.online ? '대기실' : '처음으로'}</button>`;
  const btns = !isHost ? home : home + '<button class="btn" id="fresh">다음 문제</button>';
  const wait = isHost ? '' : '<p class="sub">방장이 다음 판을 고르면 바로 시작해요.</p>';
  body += prog;
  if (g.online && O.slot >= 0) {
    let k = 'win';
    if (g.mode !== 'coop') { const rows = raceRows(); k = rows[0] && rows[0].me ? 'win' : 'lose'; }
    body = banner(k) + body;
  }
  app.insertAdjacentHTML('beforeend', `<div class="modal"><div class="res">${body}${wait}<div class="btns" style="margin-top:14px">${btns}</div></div></div>`);
}


// ---------- 승리 / 패배 문구 ----------
function banner(kind) {
  if (kind === 'win') return `<div class="ban win" aria-label="승리"><div class="rays"></div>${Array.from({ length: 14 }, (_, i) => `<i class="cf" style="--a:${i * 26}deg;--d:${(i % 4) * 0.08}s;--c:${['#ffd23f', '#ff6b6b', '#4dabf7', '#69db7c', '#e599f7'][i % 5]}"></i>`).join('')}<b>승리!</b><em>VICTORY</em></div>`;
  if (kind === 'lose') return `<div class="ban lose" aria-label="패배">${Array.from({ length: 10 }, (_, i) => `<i class="rd" style="--x:${8 + i * 9}%;--d:${(i % 5) * 0.25}s"></i>`).join('')}<b>패배…</b><em>DEFEAT</em></div>`;
  return `<div class="ban draw"><b>무승부</b><em>DRAW</em></div>`;
}

// ---------- 채팅 (온라인 방) ----------
// 각자 최근 메시지 5개를 자기 상태에 실어 보내고, 받은 쪽에서 모아 보여 준다.
const chatBox = document.createElement('div');
chatBox.id = 'chat';
document.body.appendChild(chatBox);
const QUICK = ['좋아요!', '잠깐만요', '한 판 더!', '어려워요 ㅠㅠ'];
// 이모티콘 (직접 그린 동물 캐릭터 7종, 18가지 표정). 메시지로는 "::e번호" 를 보낸다
const EMO = [
  { c: 'bear', e: 'arc', m: 'smile', l: '좋아' }, { c: 'bear', e: 'heart', m: 'cat', x: 'hearts', l: '사랑해' }, { c: 'bear', e: 'closed', m: 'o', x: 'zz', l: '졸려' },
  { c: 'cat', e: 'x', m: 'open', l: '웃겨' }, { c: 'cat', e: 'dot', m: 'flat', brow: 1, x: 'anger', l: '흥!' }, { c: 'cat', e: 'dot', m: 'cat', x: '?', l: '뭐지?' },
  { c: 'chick', e: 'star', m: 'open', x: '!', l: '우와' }, { c: 'chick', e: 'dot', m: 'o', x: 'sweat', l: '헉' }, { c: 'chick', e: 'arc', m: 'open', x: 'notes', l: '신나' },
  { c: 'bunny', e: 'wink', m: 'cat', x: 'heart', l: '찡긋' }, { c: 'bunny', e: 'closed', m: 'wave', x: 'tears', l: '엉엉' }, { c: 'bunny', e: 'arc', m: 'cat', x: 'blush', l: '부끄' },
  { c: 'dog', e: 'arc', m: 'open', x: 'spark', l: '최고' }, { c: 'dog', e: 'closed', m: 'wave', x: 'sweat', l: '미안' },
  { c: 'peng', e: 'arc', m: 'smile', x: 'hi', l: '안녕' }, { c: 'peng', e: 'dot', m: 'flat', brow: 1, x: 'anger', l: '화나' },
  { c: 'frog', e: 'wink', m: 'tongue', l: '메롱' }, { c: 'frog', e: 'dot', m: 'flat', x: 'sweat', l: '헐' }];
const CHAR = {
  bear: { ey: 50, my: 72, ck: 62, svg: '<circle cx="24" cy="26" r="13" fill="#b5835a" stroke="#5a3b22" stroke-width="2.5"/><circle cx="24" cy="26" r="6.5" fill="#e8bf95"/><circle cx="76" cy="26" r="13" fill="#b5835a" stroke="#5a3b22" stroke-width="2.5"/><circle cx="76" cy="26" r="6.5" fill="#e8bf95"/><circle cx="50" cy="56" r="40" fill="#c99366" stroke="#5a3b22" stroke-width="2.5"/><ellipse cx="50" cy="70" rx="17" ry="13" fill="#f3d9bd"/><ellipse cx="50" cy="63" rx="5" ry="3.6" fill="#3b2a1c"/>' },
  cat: { ey: 52, my: 70, ck: 63, svg: '<path d="M14 44 L20 8 L46 28Z" fill="#f4a24f" stroke="#7a4a1c" stroke-width="2.5" stroke-linejoin="round"/><path d="M21 20 L24 33 L34 27Z" fill="#ffc9b0"/><path d="M86 44 L80 8 L54 28Z" fill="#f4a24f" stroke="#7a4a1c" stroke-width="2.5" stroke-linejoin="round"/><path d="M79 20 L76 33 L66 27Z" fill="#ffc9b0"/><ellipse cx="50" cy="58" rx="41" ry="36" fill="#f7b267" stroke="#7a4a1c" stroke-width="2.5"/><path d="M44 26 L46 36 M50 24 L50 35 M56 26 L54 36" stroke="#d9822b" stroke-width="3" stroke-linecap="round"/><path d="M8 62 L24 64 M8 70 L24 68 M92 62 L76 64 M92 70 L76 68" stroke="#7a4a1c" stroke-width="1.8" stroke-linecap="round"/><path d="M47 62 L53 62 L50 65Z" fill="#e8657a"/>' },
  chick: { ey: 48, my: 70, ck: 60, svg: '<path d="M46 14 Q50 2 54 14 Q60 6 58 18" fill="none" stroke="#e0a800" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="56" r="40" fill="#ffe066" stroke="#c99a00" stroke-width="2.5"/><path d="M43 59 L57 59 L50 66Z" fill="#ff922b" stroke="#c2570c" stroke-width="1.5" stroke-linejoin="round"/><path d="M14 66 q-8 -6 -2 -14 M86 66 q8 -6 2 -14" fill="none" stroke="#c99a00" stroke-width="2.5" stroke-linecap="round"/>' },
  bunny: { ey: 60, my: 74, ck: 71, svg: '<ellipse cx="37" cy="24" rx="9" ry="22" fill="#fff" stroke="#6b5a5a" stroke-width="2.5"/><ellipse cx="37" cy="27" rx="4" ry="14" fill="#ffc9d6"/><ellipse cx="63" cy="24" rx="9" ry="22" fill="#fff" stroke="#6b5a5a" stroke-width="2.5"/><ellipse cx="63" cy="27" rx="4" ry="14" fill="#ffc9d6"/><path d="M62 40 l10 -6 l0 12z M62 40 l-10 -6 l0 12z" fill="#ff8fab" stroke="#d6336c" stroke-width="1.5" stroke-linejoin="round"/><circle cx="62" cy="40" r="3" fill="#d6336c"/><ellipse cx="50" cy="64" rx="35" ry="30" fill="#fff" stroke="#6b5a5a" stroke-width="2.5"/><ellipse cx="50" cy="67" rx="3" ry="2.2" fill="#e8657a"/>' },
  dog: { ey: 52, my: 74, ck: 64, svg: '<ellipse cx="50" cy="56" rx="38" ry="38" fill="#fffaf0" stroke="#6b4a2b" stroke-width="2.5"/><path d="M16 30 Q4 52 14 70 Q24 64 26 40Z" fill="#a9754b" stroke="#6b4a2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M84 30 Q96 52 86 70 Q76 64 74 40Z" fill="#a9754b" stroke="#6b4a2b" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="64" cy="50" rx="11" ry="10" fill="#f0d2ad"/><ellipse cx="50" cy="66" rx="6" ry="4.5" fill="#2b2b2b"/>' },
  peng: { ey: 50, my: 74, ck: 64, svg: '<circle cx="50" cy="54" r="42" fill="#33416b" stroke="#1d2645" stroke-width="2.5"/><path d="M50 30 C30 24 16 44 22 66 C28 86 72 86 78 66 C84 44 70 24 50 30Z" fill="#fff"/><path d="M44 62 L56 62 L50 69Z" fill="#ffa94d" stroke="#d9480f" stroke-width="1.5" stroke-linejoin="round"/>' },
  frog: { ey: 32, my: 68, ck: 60, L: 30, R: 70, svg: '<circle cx="30" cy="32" r="15" fill="#8ce99a" stroke="#2b8a3e" stroke-width="2.5"/><circle cx="70" cy="32" r="15" fill="#8ce99a" stroke="#2b8a3e" stroke-width="2.5"/><ellipse cx="50" cy="62" rx="44" ry="32" fill="#8ce99a" stroke="#2b8a3e" stroke-width="2.5"/><circle cx="30" cy="32" r="9" fill="#fff"/><circle cx="70" cy="32" r="9" fill="#fff"/><circle cx="44" cy="56" r="1.6" fill="#2b8a3e"/><circle cx="56" cy="56" r="1.6" fill="#2b8a3e"/>' }
};
function emoSVG(i) {
  const d = EMO[i], C = CHAR[d.c], ey = C.ey, my = C.my, L = C.L || 37, R = C.R || 63;
  const ink = '#2b2b2b', k = `stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  let s = C.svg;
  const cx = d.c === 'frog' ? [24, 76] : [L - 12, R + 12];
  s += `<ellipse cx="${cx[0]}" cy="${C.ck}" rx="7.5" ry="5.5" fill="#ff8fab" opacity=".55"/><ellipse cx="${cx[1]}" cy="${C.ck}" rx="7.5" ry="5.5" fill="#ff8fab" opacity=".55"/>`;
  const eye = (x, side) => {
    switch (d.e) {
      case 'dot': return `<circle cx="${x}" cy="${ey}" r="4.4" fill="${ink}"/><circle cx="${x + 1.5}" cy="${ey - 1.6}" r="1.4" fill="#fff"/>`;
      case 'arc': return `<path d="M${x - 7} ${ey + 2} Q${x} ${ey - 7} ${x + 7} ${ey + 2}" ${k}/>`;
      case 'closed': return `<path d="M${x - 7} ${ey - 1} Q${x} ${ey + 6} ${x + 7} ${ey - 1}" ${k}/>`;
      case 'x': return side < 0 ? `<path d="M${x - 6} ${ey - 6} L${x + 5} ${ey} L${x - 6} ${ey + 6}" ${k}/>` : `<path d="M${x + 6} ${ey - 6} L${x - 5} ${ey} L${x + 6} ${ey + 6}" ${k}/>`;
      case 'heart': return `<path d="M${x} ${ey + 7} C${x - 12} ${ey - 1} ${x - 6} ${ey - 11} ${x} ${ey - 3} C${x + 6} ${ey - 11} ${x + 12} ${ey - 1} ${x} ${ey + 7}Z" fill="#ff4d6d"/>`;
      case 'star': return `<path d="M${x} ${ey - 9} L${x + 2.8} ${ey - 2.8} L${x + 9} ${ey} L${x + 2.8} ${ey + 2.8} L${x} ${ey + 9} L${x - 2.8} ${ey + 2.8} L${x - 9} ${ey} L${x - 2.8} ${ey - 2.8}Z" fill="#fcc419" stroke="#e67700" stroke-width="1.2"/>`;
      case 'wink': return side < 0 ? `<circle cx="${x}" cy="${ey}" r="5" fill="${ink}"/><circle cx="${x + 1.6}" cy="${ey - 1.8}" r="1.7" fill="#fff"/>` : `<path d="M${x - 7} ${ey} Q${x} ${ey - 7} ${x + 7} ${ey}" ${k}/>`;
    }
    return '';
  };
  s += eye(L, -1) + eye(R, 1);
  if (d.brow) s += `<path d="M${L - 9} ${ey - 12} L${L + 5} ${ey - 6}" ${k}/><path d="M${R + 9} ${ey - 12} L${R - 5} ${ey - 6}" ${k}/>`;
  const m = d.m;
  if (m === 'smile') s += `<path d="M40 ${my - 3} Q50 ${my + 7} 60 ${my - 3}" ${k}/>`;
  if (m === 'open') s += `<path d="M41 ${my - 4} L59 ${my - 4} Q58 ${my + 10} 50 ${my + 10} Q42 ${my + 10} 41 ${my - 4}Z" fill="#ff6b81" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/><path d="M45 ${my + 6} Q50 ${my + 2} 55 ${my + 6}" fill="#ffb3c1"/>`;
  if (m === 'flat') s += `<path d="M43 ${my} L57 ${my}" ${k}/>`;
  if (m === 'o') s += `<ellipse cx="50" cy="${my + 1}" rx="4.5" ry="6" fill="#ff6b81" stroke="${ink}" stroke-width="2.6"/>`;
  if (m === 'wave') s += `<path d="M40 ${my + 2} q5 -5 10 0 q5 5 10 0" ${k}/>`;
  if (m === 'cat') s += `<path d="M43 ${my - 2} q3.5 5 7 0 q3.5 5 7 0" ${k}/>`;
  if (m === 'tongue') s += `<path d="M38 ${my - 3} Q50 ${my + 6} 62 ${my - 3}" ${k}/><path d="M52 ${my + 1} q4 10 9 2 l-1 -5z" fill="#ff6b81" stroke="${ink}" stroke-width="2"/>`;
  const x = d.x;
  if (x === 'tears') s += `<path d="M${L - 2} ${ey + 5} q-4 10 0 15 q4 -5 0 -15Z" fill="#4dabf7"/><path d="M${R + 2} ${ey + 5} q-4 10 0 15 q4 -5 0 -15Z" fill="#4dabf7"/>`;
  if (x === 'zz') s += `<text x="70" y="20" font-size="17" font-family="Jua,sans-serif" fill="#748ffc">z</text><text x="82" y="12" font-size="13" font-family="Jua,sans-serif" fill="#91a7ff">z</text>`;
  if (x === 'heart') s += `<path d="M88 42 C78 35 82 26 88 32 C94 26 98 35 88 42Z" fill="#ff4d6d"/>`;
  if (x === 'hearts') s += `<path d="M86 30 C78 24 81 17 86 22 C91 17 94 24 86 30Z" fill="#ff4d6d"/><path d="M14 22 C8 18 10 13 14 16 C18 13 20 18 14 22Z" fill="#ff8fab"/>`;
  if (x === '!') s += `<text x="84" y="34" font-size="28" font-family="Jua,sans-serif" fill="#ff6b6b">!</text>`;
  if (x === '?') s += `<text x="82" y="30" font-size="26" font-family="Jua,sans-serif" fill="#5c7cfa">?</text>`;
  if (x === 'sweat') s += `<path d="M82 30 q-6 10 0 14 q6 -4 0 -14Z" fill="#74c0fc" stroke="#339af0" stroke-width="1.2"/>`;
  if (x === 'anger') s += `<path d="M78 16 l4 6 M88 16 l-4 6 M78 30 l4 -6 M88 30 l-4 -6" stroke="#fa5252" stroke-width="3" stroke-linecap="round"/>`;
  if (x === 'notes') s += `<text x="80" y="26" font-size="20" font-family="sans-serif" fill="#7950f2">♪</text><text x="6" y="34" font-size="16" font-family="sans-serif" fill="#f06595">♫</text>`;
  if (x === 'blush') s += `<path d="M${cx[0] - 5} ${C.ck - 2} l3 4 M${cx[0]} ${C.ck - 2} l3 4 M${cx[1] - 3} ${C.ck - 2} l3 4 M${cx[1] + 2} ${C.ck - 2} l3 4" stroke="#e64980" stroke-width="1.6" stroke-linecap="round"/>`;
  if (x === 'spark') s += `<path d="M86 14 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2z" fill="#fcc419"/><path d="M12 30 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5z" fill="#ffd43b"/>`;
  if (x === 'hi') s += `<path d="M84 52 q10 -14 6 -26" fill="none" stroke="#33416b" stroke-width="7" stroke-linecap="round"/><path d="M80 18 l4 -4 M92 20 l5 -2" stroke="#fab005" stroke-width="2.4" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;
}
const emoOf = text => { const m = /^::e(\d{1,2})$/.exec(text); return m && EMO[+m[1]] ? +m[1] : -1; };
const chatText = text => { const e = emoOf(text); return e >= 0 ? `(${EMO[e].l})` : text; };
// 받은 채팅을 게임 위에 잠깐 반투명하게 띄운다 (이모티콘은 크게 가운데, 글은 위쪽 말풍선)
const fxBox = document.createElement('div');
fxBox.id = 'fxbox';
document.body.appendChild(fxBox);
function showFx(m) {
  const e = emoOf(m.text), el = document.createElement('div'), col = m.slot >= 0 ? COLORS[m.slot] : 'var(--muted)';
  if (e >= 0) { el.className = 'fxemo'; el.innerHTML = emoSVG(e) + `<span style="background:${col}">${esc(m.me ? '나' : m.name)}</span>`; document.body.appendChild(el); }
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
    <div class="emogrid">${EMO.map((e, i) => `<button data-emo="${i}" aria-label="${e.l}">${emoSVG(i)}<small>${e.l}</small></button>`).join('')}</div>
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
  const t = e.target.closest('[data-tile],[data-cell],[data-hint]');
  const mv = e.target.closest('[data-mv]');
  if (mv && S.screen === 'mg') { e.preventDefault(); miniMove(+mv.dataset.mv); return; }
  if (!t || !S.game || S.screen !== 'play') return;
  e.preventDefault();
  if (t.dataset.tile != null) place(+t.dataset.b, +t.dataset.tile);
  else if (t.dataset.hint != null) hint(+t.dataset.hint);
  else tapCell(+t.dataset.b, t.dataset.cell);
});
app.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  const id = t.id;
  if (t.dataset.count) { saveNames(); S.count = +t.dataset.count; render(); }
  else if (t.dataset.mode) { saveNames(); S.mode = t.dataset.mode; if (O && O.host) pushPresence(); render(); }
  else if (t.dataset.tier) { saveNames(); S.level = +t.dataset.tier; store.set('tier', S.level); if (O && O.host) pushPresence(); render(); }
  else if (id === 'go') { saveNames(); startGame(); }
  else if (id === 'goOnline') { saveNames(); S.err = ''; S.screen = 'online'; render(); }
  else if (id === 'toMenu') { S.screen = 'menu'; render(); }
  else if (id === 'mkRoom') { saveNick(); S.err = ''; S.screen = 'create'; render(); }
  else if (id === 'toHome') { S.err = ''; S.screen = 'home'; render(); }
  else if (t.dataset.game) { const el = document.getElementById('rname'); S.rname = el ? el.value.trim().slice(0, 20) : ''; enterRoom(newCode(), true, t.dataset.game, S.rname || (S.nick || '플레이어') + '의 방'); }
  else if (t.dataset.room) { saveNick(); S.err = ''; S.joinCode = S.joinCode === t.dataset.room ? '' : t.dataset.room; S.code = ''; render(); document.getElementById('code')?.focus(); }
  else if (id === 'byCode') { saveNick(); S.err = ''; S.joinCode = S.joinCode === '*' ? '' : '*'; render(); document.getElementById('code')?.focus(); }
  else if (t.dataset.lines) { S.lines = +t.dataset.lines === 5 ? 5 : 3; if (O && O.host) pushPresence(); render(); }
  else if (id === 'swGame') { S.pickGame = !S.pickGame; render(); }
  else if (t.dataset.switch && O && O.host && MG.games[t.dataset.switch]) { O.kind = t.dataset.switch; S.pickGame = false; pushPresence(); render(); }
  else if (id === 'seeBoard' && O && O.mg) { O.mg.dismissed = true; render(); }
  else if (id === 'joinRoom') enterRoom(document.getElementById('code').value, false);
  else if (id === 'leave') leaveRoom();
  else if (id === 'chatOpen2' && O) { O.open = true; O.typing = false; O.unread = 0; renderChat(); }
  else if (id === 'copyLink') { const url = location.origin + location.pathname + '#' + O.code; navigator.clipboard?.writeText(url).then(() => { t.textContent = '복사했어요!'; }, () => { t.textContent = url; }); }
  else if (id === 'copy') { navigator.clipboard?.writeText(O.code.toUpperCase()).then(() => { t.textContent = '복사됨'; }, () => {}); }
  else if (id === 'hostGo') hostStart(S.level);
  else if (id === 'home') {
    if (O && (S.game || O.mg)) {
      // 대기실로: 방장이 아니면 지금 판을 다시 따라 들어가지 않게 표시해 둔다
      O.skip = S.game ? S.game.gid : O.mg.spec.gid;
      if (O.mg && O.mg.cpuT) clearTimeout(O.mg.cpuT);
      S.game = null; O.mg = null; S.screen = 'lobby'; pushPresence(); render();
    }
    else if (O) { S.screen = 'lobby'; render(); }
    else { S.screen = 'menu'; S.game = null; render(); }
  }
  else if (t.dataset.turn != null && S.game) { S.game.turn = +t.dataset.turn; render(); }
  else if (id === 'again') { if (S.game.online) hostStart(S.game.level, S.game.num); else { S.nextNum = S.game.num; S.level = S.game.level; startGame(); } }
  else if (id === 'fresh') { if (S.game.online) hostStart(S.game.level); else { S.level = S.game.level; startGame(); } }
  else if (id === 'next') { const lv = Math.min(6, S.game.level + 1); store.set('tier', lv); if (S.game.online) hostStart(lv); else { S.level = lv; startGame(); } }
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
  if (e.target.id === 'nick') { S.nick = e.target.value.trim().slice(0, 8); store.set('nick', S.nick); }
});
function saveNick() {
  const el = document.getElementById('nick');
  if (el) { S.nick = el.value.trim().slice(0, 8); store.set('nick', S.nick); }
}
function saveNames() {
  if (S.screen !== 'menu') return;
  for (let i = 0; i < 4; i++) { const el = document.getElementById('name' + i); if (el) S.names[i] = el.value.trim() || DEFAULT_NAMES[i]; }
  store.set('names2', S.names);
}
addEventListener('resize', () => { if (S.screen === 'play' || S.screen === 'result' || S.screen === 'mg') render(); });
setInterval(() => {
  const el = document.getElementById('time');
  if (el && S.game && !S.game.end) el.textContent = fmt(Date.now() - S.game.start);
}, 250);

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
  window.claude?.hot?.snapshot?.(() => { if (S.screen === 'menu') saveNames(); return S; });
  const use = window.claude?.use;
  if (!use) { roomState = 'none'; render(); return; }
  use('room').then(r => { roomNS = r; roomState = r ? 'ok' : 'none'; if (S.screen === 'home' || S.screen === 'create') render(); }, () => { roomState = 'none'; render(); });
}
window.__puzzle = () => P;
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
