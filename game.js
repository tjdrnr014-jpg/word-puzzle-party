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
    screen: 'menu', count: 2, mode: 'coop', level: Math.min(6, Math.max(1, +store.get('tier', 1) || 1)),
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
const nameOf = slot => { const p = players().find(p => p.presence.s === slot); return p ? String(p.presence.n || DEFAULT_NAMES[slot]).slice(0, 8) : DEFAULT_NAMES[slot]; };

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
  const g = S.game, pres = { n: O.name, s: O.slot, st: O.st, h: O.host, ch: O.mine, c: O.host ? { mode: S.mode, level: S.level } : null };
  if (g && g.online) {
    const b = g.boards[0];
    Object.assign(pres, { gid: g.gid, g: O.host ? { gid: g.gid, level: g.level, num: g.num, mode: g.mode } : null, b: boardString(b), m: b.mistakes, u: HINTS - b.hints, l: leftCount(b), d: b.doneAt ? b.doneAt - g.start : 0 });
  } else Object.assign(pres, { gid: null, g: null, b: null, m: 0, u: 0, l: 0, d: 0 });
  O.room.presence(pres).catch(() => {});
}

const CODE_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
async function enterRoom(code, create) {
  const nick = (document.getElementById('nick')?.value || S.nick || '').trim().slice(0, 8);
  S.nick = nick; store.set('nick', nick);
  if (!roomNS) return;
  code = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (code.length < 4) { S.err = '방 코드 4자리를 넣어 주세요.'; render(); return; }
  S.err = '방에 들어가는 중…'; render();
  let room;
  try { room = await roomNS.join('np-' + code); } catch (e) { S.err = '방에 들어가지 못했어요. 잠시 뒤 다시 해 주세요.'; render(); return; }
  if (STANDALONE) try { history.replaceState(null, '', '#' + code); } catch {}
  O = { room, code, st: 0, slot: -1, host: create, name: nick || '플레이어', peers: [], ready: false, chat: [], mine: [], seen: {}, open: false, unread: 0 };
  S.err = ''; S.code = code; S.screen = 'lobby'; S.game = null;
  room.onPeers(ch => { if (O && O.room === room) { O.peers = ch.peers.filter(p => p.kind === 'viewer'); onPeersUpdate(); } }, () => { if (O && O.room === room) { S.err = '연결이 끊겼어요.'; leaveRoom(); } });
  pushPresence();
  render(); renderChat();
  setTimeout(() => { if (!O || O.room !== room) return; pickSlot(); O.ready = true; pushPresence(); onPeersUpdate(); }, 1500);
}

function pickSlot() {
  const taken = O.peers.filter(p => !p.sameTab).map(p => p.presence.s);
  O.slot = [0, 1, 2, 3].find(s => !taken.includes(s)) ?? -1;
  O.st = Date.now();
}

function leaveRoom() {
  if (O && O.room) O.room.leave().catch(() => {});
  if (STANDALONE) try { history.replaceState(null, '', location.pathname); } catch {}
  O = null; S.game = null; S.screen = 'online'; render(); renderChat();
}

function onPeersUpdate() {
  if (!O) return;
  readChat();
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
    if (spec && typeof spec.gid === 'string' && (!S.game || S.game.gid !== spec.gid) && (spec.mode === 'coop' || spec.mode === 'race')) {
      startGame({ gid: spec.gid, level: Math.max(1, Math.min(6, +spec.level || 1)), num: Math.max(1, Math.floor(+spec.num || 1)), mode: spec.mode });
      return;
    }
  }
  mergePeers();
  if (dirty) pushPresence();
  if (S.screen === 'lobby' || S.screen === 'play' || S.screen === 'result') render();
}
function myPeer() { const me = O.peers.find(p => p.sameTab); return me ? me.peer : ''; }

function hostStart(level, num) {
  S.level = level;
  startGame({ gid: Math.random().toString(36).slice(2, 10), level, num: num || newNum(), mode: S.mode });
}

// ---------- 화면 그리기 ----------
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function render(fx) {
  const ae = document.activeElement, keep = ae && ae.id && ae.tagName === 'INPUT' ? [ae.id, ae.value, ae.selectionStart] : null;
  if (S.screen === 'menu') renderMenu();
  else if (S.screen === 'online') renderOnline();
  else if (S.screen === 'lobby') renderLobby();
  else if (!S.game) { S.screen = 'menu'; renderMenu(); }
  else { renderGame(); if (S.screen === 'result') renderResult(); }
  if (keep) { const el = document.getElementById(keep[0]); if (el) { el.value = keep[1]; el.focus(); try { el.setSelectionRange(keep[2], keep[2]); } catch {} } }
  if (fx) applyFx(fx);
  document.body.classList.toggle('playing', S.screen === 'play' || S.screen === 'result');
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
    ${levelCard()}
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

function renderOnline() {
  app.innerHTML = `<div class="menu"><div class="menu-in">
    <div class="sharebar"><button class="back" id="toMenu">← 처음으로</button>${SHARE}</div>
    ${logo()}
    <section class="card"><h2>온라인으로 하기</h2>
      <label class="field"><span>내 이름</span><input id="nick" maxlength="8" placeholder="이름 (8자까지)" value="${esc(S.nick)}"></label>
      <button class="btn" id="mkRoom" style="margin-top:14px" ${roomState !== 'ok' ? 'disabled' : ''}>${roomState === 'wait' ? '연결 확인 중…' : '방 만들기'}</button>
      <div class="or">또는 친구 방에 들어가기</div>
      <div class="row"><input id="code" class="codein" maxlength="4" placeholder="방 코드" value="${esc(S.code.toUpperCase())}" autocomplete="off" autocapitalize="characters"><button class="btn small" id="joinRoom" ${roomState !== 'ok' ? 'disabled' : ''}>들어가기</button></div>
      ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
    </section>
    ${STANDALONE ? `<section class="card note"><h2>친구 부르는 법</h2>
      <p>1. 방을 만들면 대기실에 "초대 링크 복사" 버튼이 나와요.</p>
      <p>2. 그 링크를 카톡 등으로 보내면 친구는 로그인 없이 링크만 눌러서 같은 방에 들어와요. 방 코드 4자리를 직접 넣어도 돼요.</p>
      <p>3. 최대 4명까지 색이 정해지고, 그 뒤로 들어온 사람은 구경만 해요.</p>
    </section>` : `<section class="card note"><h2>친구 부르는 법</h2>
      <p>1. 오른쪽 위 공유 버튼으로 친구를 이 게임에 초대해요. 친구도 Claude에 로그인해야 들어올 수 있어요.</p>
      <p>2. 방을 만들고 방 코드 4자리를 친구에게 알려 줘요.</p>
      <p>3. 친구가 같은 게임을 열고 코드를 넣으면 같은 방에서 만나요. 최대 4명까지 색이 정해지고, 그 뒤로 들어온 사람은 구경만 해요.</p>
    </section>`}
  </div></div>`;
}

function renderLobby() {
  const ps = players(), watchers = O ? O.peers.filter(p => !(p.presence.s >= 0)).length : 0;
  const host = O.peers.filter(p => p.presence.h).sort((a, z) => a.presence.s - z.presence.s)[0];
  const hc = host && !host.sameTab && host.presence.c;
  app.innerHTML = `<div class="menu"><div class="menu-in">
    <div class="sharebar"><button class="back" id="leave">← 방 나가기</button>${SHARE}</div>
    <section class="card"><h2>방 코드</h2>
      <div class="codebox">${O.code.toUpperCase().split('').map(ch => `<span>${esc(ch)}</span>`).join('')}<button class="hint" id="copy">복사</button></div>
      ${STANDALONE ? '<button class="btn small" id="copyLink" style="width:100%;margin-top:14px">초대 링크 복사</button><p class="sub">링크를 받은 친구는 로그인 없이 바로 들어와요.</p>' : '<p class="sub">친구에게 이 코드를 알려 주세요.</p>'}
    </section>
    <section class="card"><h2>참가자 ${ps.length}/4</h2>
      <div class="plist">${[0, 1, 2, 3].map(s => { const p = ps.find(p => p.presence.s === s); return `<div class="pl${p ? '' : ' empty'}" style="--pc:${COLORS[s]}"><i></i><span>${p ? esc(nameOf(s)) : '빈자리'}</span>${p && p.sameTab ? '<em>나</em>' : ''}${p && p.presence.h ? '<em>방장</em>' : ''}</div>`; }).join('')}</div>
      ${!O.ready ? '<p class="sub">자리를 정하는 중…</p>' : O.slot < 0 ? '<p class="sub">자리가 다 찼어요. 구경만 할 수 있어요.</p>' : ''}
      ${watchers ? `<p class="sub">구경하는 사람 ${watchers}명</p>` : ''}
    </section>
    ${O.host ? modeCard(Math.max(2, ps.length), true) + levelCard() + '<button class="btn" id="hostGo">다 같이 시작하기</button>'
      : `<section class="card"><h2>방장을 기다리는 중</h2><p class="sub" style="text-align:left">${hc ? `방장이 고른 것: ${hc.mode === 'race' ? '먼저 풀기' : '함께 풀기'} · 난이도 ${esc(Math.min(6, +hc.level || 1))}단계` : '방장이 시작하면 바로 게임이 열려요.'}</p></section>`}
  </div></div>`;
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
    <h1>${g.level}단계<span class="lbl"> · ${label}</span> · ${g.end ? ((g.clearNo || 1) - 1) % 10 + 1 : ((S.clears && S.clears[g.level]) || 0) % 10 + 1}/10판</h1><span class="time" id="time">${fmt((g.end || Date.now()) - g.start)}</span></div>
    ${strip}
    <div class="stage${g.online ? ' compact' : ''}" id="stage" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">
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
    <div class="ph"><span class="who">${name}</span><span class="prog">남은 칸 ${leftCount(b)} · 실수 ${coopOnline() ? b.mistakes + gamePeers().reduce((a, p) => a + (+p.presence.m || 0), 0) : b.mistakes}</span><button class="hint" data-hint="${bi}" ${hl && !b.doneAt ? '' : 'disabled'}>힌트 ${hl}</button></div>
    ${g.online ? infoHTML(b) : ''}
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
    const online = S.game && S.game.online;
    const W = p.clientWidth, H = online ? p.parentElement.clientHeight : p.clientHeight, n = P.tray.length;
    let t = Math.min(60, Math.max(30, Math.floor(W / 7) - 6));
    const trayH = t => Math.ceil(n / Math.max(1, Math.floor((W - 16) / (t + 6)))) * (t + 6) + 22;
    while (t > 28 && trayH(t) > H * 0.36) t -= 2;
    const info = p.querySelector('.info');
    let gh = H - 44 - (info ? info.offsetHeight : 0) - trayH(t) - 12;
    if (S.game && S.game.online) gh = Math.min(gh, innerHeight * 0.5);
    const gw = W - 12;
    const cell = Math.max(18, Math.min(80, Math.floor(Math.min(gw / (P.cols * 1.07), gh / (P.rows * 1.07)))));
    p.style.setProperty('--cell', cell + 'px');
    if (online) p.querySelector('.gridwrap').style.height = Math.ceil(cell * P.rows * 1.07 + 12) + 'px';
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
    body = `<h2>클리어!</h2><p class="sub">${g.level}단계 · ${fmt(g.end - g.start)} · 실수 ${miss} · 힌트 ${used}</p>
      <div class="stars">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</div>
      ${names.length > 1 ? `<div class="bars">${names.map(([s, nm]) => `<div class="bar" style="--pc:${COLORS[s]}"><span class="nm">${esc(nm)}</span><span class="tr"><div style="width:${score(s) / max * 100}%"></div></span><span class="v">${score(s)}자</span></div>`).join('')}</div>` : ''}`;
  } else if (g.online) {
    const rows = raceRows();
    body = `<h2>${esc(rows[0] ? rows[0].name : '')} 승리!</h2><p class="sub">${g.level}단계 · 빈칸 ${total}개</p>
      ${rows.map((r, i) => `<div class="rank" style="--pc:${COLORS[r.slot]}"><b>${r.ms ? i + 1 : '-'}</b><span>${esc(r.name)}${r.me ? ' (나)' : ''}</span><small>${r.ms ? fmt(r.ms) : '남은 칸 ' + r.left}<br>실수 ${r.miss} · 힌트 ${r.hints}</small></div>`).join('')}`;
  } else {
    const order = g.finishOrder.concat(g.boards.map((_, i) => i).filter(i => !g.finishOrder.includes(i)));
    if (S.count === 1) {
      const t = g.end - g.start, k = 'tbest' + g.level, best = store.get(k, 0);
      if (!best || t < best) store.set(k, t);
      body = `<h2>클리어!</h2><p class="sub">${g.level}단계 기록</p><div class="stars" style="letter-spacing:0">${fmt(t)}</div>
        <p class="sub">${!best || t < best ? '새 최고 기록이에요!' : '최고 기록 ' + fmt(best)} · 실수 ${g.boards[0].mistakes}</p>`;
    } else {
      body = `<h2>${esc(S.names[g.boards[order[0]].owner])} 승리!</h2><p class="sub">${g.level}단계 · 빈칸 ${total}개</p>
        ${order.map((bi, r) => { const b = g.boards[bi]; return `<div class="rank" style="--pc:${COLORS[b.owner]}"><b>${b.doneAt ? r + 1 : '-'}</b><span>${esc(S.names[b.owner])}</span><small>${b.doneAt ? fmt(b.doneAt - g.start) : '남은 칸 ' + leftCount(b)}<br>실수 ${b.mistakes} · 힌트 ${HINTS - b.hints}</small></div>`; }).join('')}`;
    }
  }
  const no = g.clearNo || 1, milestone = no % 10 === 0;
  const prog = `<div class="prog10"><div class="dots10">${Array.from({ length: 10 }, (_, i) => `<i class="${i < (milestone ? 10 : no % 10) ? 'on' : ''}"></i>`).join('')}</div><p class="sub">${g.level}단계 ${no}번째 클리어${milestone ? '' : ` · ${10 - no % 10}번 더 깨면 다음 단계를 고를 수 있어요`}</p></div>`;
  const isHost = !g.online || (O && O.host);
  const ask = milestone ? `<p class="ask">${no}번 클리어! ${g.level < 6 ? '이 단계를 계속할까요, 다음 단계로 갈까요?' : '가장 어려운 단계예요. 계속 도전해 볼까요?'}</p>` : '';
  const home = `<button class="btn ghost" id="home">${g.online ? '대기실' : '처음으로'}</button>`;
  const btns = !isHost ? home
    : milestone ? home + `<button class="btn ghost" id="fresh">이 단계 계속</button>${g.level < 6 ? '<button class="btn" id="next">다음 단계</button>' : ''}`
    : home + '<button class="btn" id="fresh">다음 문제</button>';
  const wait = isHost ? '' : '<p class="sub">방장이 다음 판을 고르면 바로 시작해요.</p>';
  body += prog + (isHost ? ask : '');
  app.insertAdjacentHTML('beforeend', `<div class="modal"><div class="res">${body}${wait}<div class="btns" style="margin-top:14px">${btns}</div></div></div>`);
}


// ---------- 채팅 (온라인 방) ----------
// 각자 최근 메시지 5개를 자기 상태에 실어 보내고, 받은 쪽에서 모아 보여 준다.
const chatBox = document.createElement('div');
chatBox.id = 'chat';
document.body.appendChild(chatBox);
const QUICK = ['좋아요!', '잠깐만요', '한 판 더!', '어려워요 ㅠㅠ'];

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
      O.chat.push({ slot: s >= 0 && s < 4 ? s : -1, name: String(p.presence.n || '플레이어').slice(0, 8), text: m[1].slice(0, 80), t: +m[0] || 0 });
      added = true;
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
  O.chat.push({ slot: O.slot, name: O.name, text, t, me: true });
  O.chat = O.chat.slice(-60);
  pushPresence();
  renderChat(true);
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
  const last = O.chat[O.chat.length - 1];
  chatBox.innerHTML = `<div class="chatpanel" role="dialog" aria-label="채팅">
    <div class="chathead"><span>채팅</span><button id="chatClose" aria-label="채팅 닫기">✕</button></div>
    <div class="chatlog" id="chatLog">${O.chat.length ? O.chat.map(m => `<div class="msg${m.me ? ' me' : ''}" style="--pc:${m.slot >= 0 ? COLORS[m.slot] : 'var(--muted)'}"><span class="nm">${esc(m.me ? '나' : m.name)}</span><span class="tx">${esc(m.text)}</span></div>`).join('') : '<p class="sub">아직 메시지가 없어요. 인사해 보세요!</p>'}</div>
    <div class="quick">${QUICK.map(q => `<button data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form class="chatform" id="chatForm"><input id="chatIn" maxlength="80" placeholder="메시지 보내기" autocomplete="off" value="${esc(focus === true ? '' : draft)}"><button class="btn small">보내기</button></form>
  </div>`;
  const log = document.getElementById('chatLog');
  log.scrollTop = log.scrollHeight;
  if (focus === true || hadFocus) document.getElementById('chatIn').focus();
}

chatBox.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || !O) return;
  if (t.id === 'chatOpen') { O.open = true; O.unread = 0; renderChat(true); }
  else if (t.id === 'chatClose') { O.open = false; renderChat(); }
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
  else if (id === 'mkRoom') { let c = ''; for (let i = 0; i < 4; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; enterRoom(c, true); }
  else if (id === 'joinRoom') enterRoom(document.getElementById('code').value, false);
  else if (id === 'leave') leaveRoom();
  else if (id === 'chatOpen2' && O) { O.open = true; O.unread = 0; renderChat(true); }
  else if (id === 'copyLink') { const url = location.origin + location.pathname + '#' + O.code; navigator.clipboard?.writeText(url).then(() => { t.textContent = '복사했어요!'; }, () => { t.textContent = url; }); }
  else if (id === 'copy') { navigator.clipboard?.writeText(O.code.toUpperCase()).then(() => { t.textContent = '복사됨'; }, () => {}); }
  else if (id === 'hostGo') hostStart(S.level);
  else if (id === 'home') {
    if (S.game && S.game.online && O) { S.game = null; S.screen = 'lobby'; pushPresence(); render(); }
    else { S.screen = 'menu'; S.game = null; render(); }
  }
  else if (t.dataset.turn != null && S.game) { S.game.turn = +t.dataset.turn; render(); }
  else if (id === 'again') { if (S.game.online) hostStart(S.game.level, S.game.num); else { S.nextNum = S.game.num; S.level = S.game.level; startGame(); } }
  else if (id === 'fresh') { if (S.game.online) hostStart(S.game.level); else { S.level = S.game.level; startGame(); } }
  else if (id === 'next') { const lv = Math.min(6, S.game.level + 1); store.set('tier', lv); if (S.game.online) hostStart(lv); else { S.level = lv; startGame(); } }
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
function saveNames() {
  if (S.screen !== 'menu') return;
  for (let i = 0; i < 4; i++) { const el = document.getElementById('name' + i); if (el) S.names[i] = el.value.trim() || DEFAULT_NAMES[i]; }
  store.set('names2', S.names);
}
addEventListener('resize', () => { if (S.screen === 'play' || S.screen === 'result') render(); });
setInterval(() => {
  const el = document.getElementById('time');
  if (el && S.game && !S.game.end) el.textContent = fmt(Date.now() - S.game.start);
}, 250);

function boot(data) {
  S = Object.assign(freshState(), data && data.screen ? data : {});
  S.level = Math.min(6, Math.max(1, +S.level || 1));
  if (S.game && !S.game.num) S.game = null;
  // 온라인 방은 새로 고치면 끊기므로 입장 화면으로 돌아간다
  if (S.game && S.game.online) S.game = null;
  if (S.screen === 'lobby' || (!S.game && (S.screen === 'play' || S.screen === 'result'))) S.screen = S.code ? 'online' : 'menu';
  const hm = STANDALONE && /^#([a-z0-9]{4})$/i.exec(location.hash);
  if (hm) { S.code = hm[1].toLowerCase(); S.screen = 'online'; S.game = null; }
  render();
  window.claude?.hot?.snapshot?.(() => { if (S.screen === 'menu') saveNames(); return S; });
  const use = window.claude?.use;
  if (!use) { roomState = 'none'; render(); return; }
  use('room').then(r => { roomNS = r; roomState = r ? 'ok' : 'none'; if (S.screen === 'menu' || S.screen === 'online') render(); }, () => { roomState = 'none'; render(); });
}
window.__puzzle = () => P;
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
