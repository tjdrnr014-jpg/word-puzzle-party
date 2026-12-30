// 관리자와 들어올 수 있는 사람. 친구들은 로그인하지 않는다. 자세한 설명은 README '관리자와 사람 관리'
//   관리자 비밀번호는 Firebase Authentication 이 맡는다. 이 코드와 데이터베이스에는 비밀번호가 남지 않는다.
//   conf/limit 자리 수(없으면 아직 관리자가 없어서 누구나 들어온다)   slots/<자리> = 사람 번호
//   people/<사람 번호> { s 자리 } 또는 { x: true 내보낸 사람, n 이름 }   orders/<사람 번호> { m 관리자가 바꾼 금액 }
// 사람 번호는 브라우저마다 하나씩 있는 nmpz:uid 이고 접속자 현황(friends.js)과 같이 쓴다.
(function () {
  'use strict';
  const BOSS = 'npboss', ADMIN_ID = 'plo014', DEF_LIMIT = 5, MAX_LIMIT = 30, MIN_PW = 6;
  const cfg = window.NP_FIREBASE, able = !!(cfg && window.firebase && firebase.auth);
  const MAIL = `${ADMIN_ID}@${able ? cfg.projectId : 'x'}.firebaseapp.com`; // 가짜 메일 주소. 메일은 보내지 않는다
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isPC = () => !/Android|iPhone|iPad|iPod|Mobile|KAKAOTALK/i.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const inTime = (p, ms = 8000) => Promise.race([p, wait(ms).then(() => { throw Object.assign(new Error('timeout'), { code: 'timeout' }); })]);
  const denied = e => /permission.denied/i.test(String(e && (e.code || '') + e.message));
  const okUid = u => /^u[a-z0-9]{10}$/.test(u);
  const ROOM = 'rooms/' + (window.NP_FRIENDS_ROOM || 'np-0000') + '/p/';

  let db, uid = '', tools = null, app = null, order = null, boss = null; // boss 관리자 로그인 { auth, db, on }
  const isAdmin = () => !!(boss && boss.on);
  const read = (path, ms) => inTime(db.ref(path).get(), ms).then(s => s.val());
  const write = up => inTime(boss.db.ref().update(up));

  // ---------- 들어오기 ----------
  function myUid() {
    let u = ls.get('nmpz:uid');
    if (!okUid(u)) { u = 'u' + Math.random().toString(36).slice(2, 12).padEnd(10, '0'); ls.set('nmpz:uid', u); }
    return u;
  }
  // 빈자리가 있으면 앉는다. 같은 자리를 동시에 잡으면 다음 자리로
  async function sit(limit) {
    for (let i = 0; i < 4; i++) {
      const slots = await read('slots') || {}; let s = '';
      for (let n = 1; n <= limit && !s; n++) if (!slots[pad(n)]) s = pad(n);
      if (!s) return false;
      try { await inTime(db.ref().update({ ['people/' + uid]: { s }, ['slots/' + s]: uid })); return true; } catch (e) { if (!denied(e)) throw e; }
    }
    return false;
  }
  // 'in' 들어와도 된다 | 'full' 자리가 없다 | 'out' 관리자가 내보냈다. 규칙을 게시하기 전이거나 연결이 늦으면 막지 않는다
  async function check() {
    try {
      const [limit, me] = await Promise.all([read('conf/limit', 6000), read('people/' + uid, 6000)]);
      if (!limit || me && me.s) return 'in';
      if (me && me.x) return 'out';
      return await sit(+limit) ? 'in' : 'full';
    } catch { return 'in'; }
  }
  function blocked(why) {
    const av = AV.preset(1);
    app.innerHTML = `<div class="menu fit nx ac-gate"><div class="menu-in"><h1 class="nx-logo">어서와 <b>우리의 게임</b> 이야</h1>
      <section class="nx-stage ac-stage" style="background:${AV.BGS[av.bg][1]}"><div class="nx-me">${AV.svg(Object.assign({}, av, { expr: 2 }), { view: 'stand' })}</div></section>
      <section class="card"><h2>${why === 'out' ? '지금은 들어올 수 없어요' : '자리가 다 찼어요'}</h2><p>${why === 'out' ? '관리자가 이 기기를 내보냈어요. 다시 들어오려면 관리자에게 말해 주세요.' : '관리자에게 자리를 하나 더 만들어 달라고 해 주세요. 자리가 생기면 바로 들어가져요.'}</p></section>
      <button class="ac-link" data-gate="1">관리자로 들어가기</button></div></div>`;
    // 관리자가 자리를 만들거나 다시 추가하면 저절로 들어간다
    return new Promise(done => {
      let busy = false;
      const again = async () => { if (busy) return; busy = true; const r = await check(); busy = false; if (r === 'in') end(); };
      const click = e => { if (e.target.closest('[data-gate]')) enterAdmin(end); };
      const refs = [db.ref('conf/limit'), db.ref('people/' + uid)];
      const end = () => { refs.forEach(r => r.off('value', again)); app.removeEventListener('click', click); done(); };
      refs.forEach(r => r.on('value', again, () => {})); app.addEventListener('click', click);
    });
  }
  // 첫 화면을 그리기 전에 부른다
  async function start(el) {
    app = el;
    if (!able) return;
    try {
      db = firebase.database(); uid = myUid();
      if (ls.get(BOSS)) await bossBack();
      let r = await check();
      if (r !== 'in' && isAdmin()) { await seatMe(); r = 'in'; }
      if (r !== 'in') await blocked(r);
      db.ref('people/' + uid).on('value', s => { if (s.child('x').val() && !isAdmin()) location.reload(); }, () => {});
      db.ref('orders/' + uid).on('value', s => { order = s.val(); }, () => {});
    } catch (e) { console.error(e); }
    setInterval(takeOrder, 2000);
  }
  // 관리자가 바꾼 금액. 게임을 하는 중이면 끝난 뒤에 바꾼다
  function takeOrder() {
    if (!order || !tools || tools.busy() || !Number.isFinite(+order.m)) return;
    const m = Math.max(0, Math.round(+order.m)), p = ECON.me(); order = null;
    p.money = m; p.maxMoney = Math.max(p.maxMoney || 0, m); ECON.save();
    db.ref('orders/' + uid).remove().catch(() => {});
    tools.toast(`관리자가 보유 금액을 ${ECON.fmtWon(m)}으로 바꿨어요`, 'info'); tools.changed();
  }

  // ---------- 창 (게임 화면이 다시 그려져도 남도록 따로 띄운다) ----------
  const layer = document.createElement('div'); layer.id = 'acLayer';
  let act = null;
  function sheet(html, on) { if (!layer.isConnected) document.body.appendChild(layer); act = on; layer.innerHTML = `<div class="modal" role="dialog"><div class="res ac-res">${html}</div></div>`; }
  function close() { if (!layer.firstChild) return false; layer.innerHTML = ''; act = null; return true; }
  layer.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b || b.disabled) return; window.SFX?.btn(); if (b.dataset.x === 'close') close(); else act && act(b.dataset.x, b.dataset.k); });
  layer.addEventListener('submit', e => { e.preventDefault(); act && act('submit'); });
  const val = id => (document.getElementById(id) || {}).value || '';
  const msg = (t, good) => { const e = layer.querySelector('.ac-msg'); if (e) { e.textContent = t; e.classList.toggle('good', !!good); } };
  const SHUT = '<button type="button" class="btn ghost" data-x="close">닫기</button>';
  const field = (id, l, ac) => `<label>${l}<input id="${id}" type="password" maxlength="40" autocomplete="${ac}"></label>`;

  // ---------- 관리자로 들어가기 · 나오기 ----------
  const SAY = {
    'auth/too-many-requests': '여러 번 틀려서 잠시 막혔어요. 몇 분 뒤에 다시 해 주세요.', 'auth/network-request-failed': '인터넷 연결을 확인해 주세요.', timeout: '연결이 늦어지고 있어요. 다시 눌러 주세요.',
    'auth/weak-password': `비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`, 'auth/email-already-in-use': '비밀번호가 맞지 않아요.', 'auth/operation-not-allowed': 'Firebase 콘솔에서 이메일/비밀번호 로그인을 켜 주세요.'
  };
  const BADPW = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/internal-error'];
  const say = e => SAY[e.code] || '하지 못했어요. 잠시 뒤 다시 해 주세요.';
  // 관리자 로그인은 따로 열어서, 게임에 쓰는 연결은 지금처럼 로그인 없이 둔다
  function openBoss() {
    if (boss) return boss;
    const a = firebase.initializeApp(cfg, 'boss'), au = a.auth(); au.languageCode = 'ko';
    if (window.NP_AUTH_EMULATOR) au.useEmulator(window.NP_AUTH_EMULATOR, { disableWarnings: true });
    return boss = { auth: au, db: a.database(), on: false };
  }
  async function bossBack() { // 관리자로 들어가 둔 채로 다시 열었을 때
    try {
      const b = openBoss(), u = await inTime(new Promise(r => { const off = b.auth.onAuthStateChanged(x => { off(); r(x); }); }));
      if (u && u.email === MAIL) b.on = true; else ls.del(BOSS);
    } catch (e) { console.warn('admin', e.code || e.message); }
  }
  // 로그인 직후에는 데이터베이스가 로그인을 알아차리기까지 잠깐 걸린다
  async function again(fn) { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (!denied(e) || i > 2) throw e; await wait(400 + i * 500); } } }
  async function signIn(pw, first) {
    const au = openBoss().auth, make = () => au.createUserWithEmailAndPassword(MAIL, pw), go = () => au.signInWithEmailAndPassword(MAIL, pw);
    if (first) { try { return await make(); } catch (e) { if (e.code !== 'auth/email-already-in-use') throw e; } }
    try { await go(); } catch (e) { if (!BADPW.includes(e.code) || first) throw BADPW.includes(e.code) ? { code: 'auth/email-already-in-use' } : e; await make(); } // 콘솔에서 관리자를 지웠으면 새로 만들어진다. 있으면 비밀번호가 틀린 것
  }
  const dressed = () => { window.LookUI?.syncAdmin?.(); tools.changed(); };
  async function leaveAdmin() { ls.del(BOSS); boss.on = false; await boss.auth.signOut().catch(() => {}); dressed(); tools.toast('관리자에서 나왔어요', 'info'); }
  async function ready() { // 콘솔에서 로그인과 규칙을 켰는가
    const ask = window.NP_AUTH_EMULATOR ? Promise.resolve({}) : fetch('https://identitytoolkit.googleapis.com/v1/projects?key=' + cfg.apiKey).then(r => r.json());
    const [c, limit] = await Promise.all([inTime(ask), read('conf/limit').catch(e => { if (denied(e)) return false; throw e; })]);
    return { on: !(c.error && /CONFIGURATION_NOT_FOUND/.test(c.error.message)) && limit !== false, limit };
  }
  async function enterAdmin(then) {
    const box = (p, b) => sheet(`<h2>관리자로 들어가기</h2>${p}<div class="btns">${b}</div>`);
    box('<p class="sub">확인하는 중…</p>', SHUT);
    let r; try { r = able ? await ready() : { on: false }; } catch { r = null; }
    if (!layer.firstChild) return;
    if (!r) return box('<p class="sub">연결이 늦어지고 있어요. 잠시 뒤 다시 해 주세요.</p>', SHUT);
    if (!r.on) return box('<p class="sub">아직 준비가 안 됐어요. Firebase 콘솔에서 <b>이메일/비밀번호 로그인</b>과 <b>규칙</b>을 켜야 관리자 비밀번호를 만들 수 있어요.</p>', SHUT);
    const first = !r.limit;
    sheet(`<h2>관리자로 들어가기</h2>${first ? '<p class="sub">관리자 비밀번호를 처음 한 번 만들어요. 그다음부터는 PC에서만 바꿀 수 있어요.</p>' : ''}<form class="ac-form">${field('bpA', first ? `새 관리자 비밀번호 (${MIN_PW}자 이상)` : '관리자 비밀번호', first ? 'new-password' : 'off')}${first ? field('bpB', '한 번 더', 'new-password') : ''}<p class="ac-msg" role="alert"></p><div class="btns"><button type="button" class="btn ghost" data-x="close">취소</button><button class="btn" id="bpGo">${first ? '만들고 들어가기' : '들어가기'}</button></div></form>`, async w => {
      const go = document.getElementById('bpGo'), pw = val('bpA');
      if (w !== 'submit' || go.disabled) return;
      if (pw.length < MIN_PW) return msg(`비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`);
      if (first && pw !== val('bpB')) return msg('두 비밀번호가 서로 달라요.');
      go.disabled = true; msg('들어가는 중…', true);
      try {
        await signIn(pw, first);
        await again(seatMe);
        boss.on = true; ls.set(BOSS, 1); close();
        if (then === undefined || typeof then !== 'function') { dressed(); tools.toast('관리자로 들어왔어요', 'plus'); } else then();
      } catch (e) { console.warn('admin', e.code || e.message); go.disabled = false; msg(say(e)); }
    });
    document.getElementById('bpA').focus();
  }

  // ---------- 관리자 화면 ----------
  let ppl = [], out = [], limit = DEF_LIMIT;
  async function load() {
    const [lim, people, seen] = await Promise.all([read('conf/limit'), read('people'), read(ROOM)]), now = {}, on = new Set();
    for (const id in seen || {}) { let p; try { p = JSON.parse(seen[id].j); } catch { continue; } if (id[0] === 's') on.add(p.u); else if (p) now[id] = { n: String(p.n || ''), money: p.lk && Number.isFinite(p.lk.money) ? p.lk.money : null, av: p.av, t: +seen[id].t || 0 }; }
    const one = id => Object.assign({ id, n: '', money: null, t: 0 }, now[id], { on: on.has(id) || id === uid, me: id === uid });
    const all = people || {};
    limit = +lim || 0;
    ppl = Object.keys(all).filter(id => all[id].s).sort((a, z) => all[a].s < all[z].s ? -1 : 1).map(one);
    out = Object.keys(all).filter(id => all[id].x).map(id => Object.assign(one(id), { n: all[id].n || (now[id] || {}).n || '' }));
    // 관리자를 처음 만든 때: 지금 쓰고 있는 사람은 모두 그대로 들어올 수 있게 한다
    if (!lim) { ppl = Object.keys(now).filter(id => okUid(id) && Date.now() - now[id].t < 30 * 86400e3).slice(0, MAX_LIMIT).map(one); limit = Math.max(DEF_LIMIT, ppl.length); }
    return { lim };
  }
  // 자리를 앞에서부터 다시 매겨 한꺼번에 저장한다
  async function save(list, n, more = {}) {
    const slots = await read('slots') || {}, up = Object.assign({ 'conf/limit': pad(n) }, more);
    Object.keys(slots).forEach(s => { up['slots/' + s] = null; });
    list.forEach((id, i) => { up['slots/' + pad(i + 1)] = id; up['people/' + id] = { s: pad(i + 1) }; });
    await write(up);
  }
  // 관리자가 쓰는 이 기기는 늘 들어올 수 있게 한다
  async function seatMe() {
    const { lim } = await load(), ids = ppl.map(p => p.id);
    if (lim && ids.includes(uid)) return;
    if (!ids.includes(uid)) ids.push(uid);
    await save(ids, Math.max(limit, ids.length));
  }
  const nameOf = p => esc(p.n || '이름 없는 사람');
  async function admin(note) {
    if (!isAdmin()) return;
    if (!layer.firstChild) sheet(`<h2>관리자</h2><p class="sub">불러오는 중…</p><div class="btns">${SHUT}</div>`);
    try { await load(); } catch (e) { return sheet(`<h2>관리자</h2><p class="sub">${esc(say(e))}</p><div class="btns">${SHUT}</div>`); }
    if (!layer.firstChild) return;
    const free = Math.max(0, limit - ppl.length), row = (p, btns) => `<div class="ac-row"><i>${AV.svg(AV.dec(p.av) || AV.preset(0), { view: 'face' })}</i><div><b>${nameOf(p)}</b>${p.me ? '<em>나</em>' : ''}<small>${p.on ? '접속 중' : '비접속'}${p.money == null ? '' : ` · ${ECON.fmtWon(p.money)}`}</small></div><span>${btns}</span></div>`;
    sheet(`<h2>관리자</h2>
      <div class="wallet-box ac-lim"><span>모두 ${limit}자리<small>${ppl.length}명 · 빈자리 ${free}</small></span><div><button data-x="less" ${free ? '' : 'disabled'}>－ 빼기</button><button data-x="more" ${limit >= MAX_LIMIT ? 'disabled' : ''}>＋ 추가</button></div></div>
      <p class="ac-note">빈자리가 있으면 새 친구가 바로 들어올 수 있어요.</p>
      <div class="wallet-box ac-lim"><span>🎤 음성 채팅<small>${VoiceChat.isOn() ? '켜져 있어요' : '꺼져 있어요'}</small></span><div><button data-x="relay">중계</button><button data-x="voice">${VoiceChat.isOn() ? '끄기' : '켜기'}</button></div></div>
      <div class="ac-list">${ppl.map(p => row(p, `<button data-x="money" data-k="${p.id}">금액</button>${p.me ? '' : `<button class="red" data-x="kick" data-k="${p.id}">내보내기</button>`}`)).join('')}</div>
      ${out.length ? `<h3>내보낸 사람</h3><div class="ac-list">${out.map(p => row(p, `<button data-x="back" data-k="${p.id}">다시 추가</button>`)).join('')}</div>` : ''}
      <p class="ac-msg good" role="alert">${esc(note || '')}</p>
      <div class="btns"><button class="btn ghost" data-x="push">📲 휴대폰 알림</button></div>
      <div class="btns"><button class="btn ghost" data-x="pw">비밀번호</button><button class="btn" data-x="close">닫기</button></div>`, (w, k) => {
      const p = ppl.concat(out).find(x => x.id === k), ids = () => ppl.map(x => x.id);
      if (w === 'more') job(() => save(ids(), Math.min(MAX_LIMIT, limit + 1)), '자리를 하나 추가했어요.');
      else if (w === 'less') job(() => save(ids(), Math.max(ppl.length, limit - 1)), '빈자리를 하나 뺐어요.');
      else if (w === 'pw') askPw();
      else if (w === 'push') PushUI.admin({ sheet, msg, val, back: () => admin(), put: j => again(() => write({ 'orders/push': { m: 0, j } })) }); // push.js
      else if (w === 'relay') VoiceChat.admin({ sheet, msg, back: () => admin() }); // voice-chat.js
      else if (w === 'voice') { const go = !VoiceChat.isOn(); job(() => again(() => write({ 'orders/voice': { m: go ? 1 : 0 } })), go ? '음성 채팅을 켰어요. 이제 방에서 쓸 수 있어요.' : '음성 채팅을 껐어요. 하고 있던 사람도 바로 끊겼어요.'); }
      else if (p && w === 'money') askMoney(p);
      else if (p && w === 'kick') askKick(p);
      else if (p && w === 'back') job(() => save(ids().concat(p.id), Math.min(MAX_LIMIT, Math.max(limit, ppl.length + 1))), `${p.n || '그 사람'}님을 다시 추가했어요.`);
    });
  }
  const BACK = '<button type="button" class="btn ghost" data-x="home">취소</button>';
  // 그사이 새로 들어온 사람이 빠지지 않게 다시 읽고 나서 바꾼다
  const job = async (fn, note) => { msg('바꾸는 중…', true); try { await load(); await fn(); admin(note); } catch (e) { console.warn(e); msg(say(e)); } };
  function askKick(p) {
    sheet(`<h2>내보낼까요?</h2><p class="sub">${nameOf(p)}님은 이 사이트에 들어올 수 없게 되고, 쓰던 자리도 없어져요. 나중에 다시 추가할 수 있어요.</p><p class="ac-msg" role="alert"></p><div class="btns">${BACK}<button class="btn danger" data-x="ok">내보내기</button></div>`, w => {
      if (w === 'home') return admin();
      job(() => save(ppl.map(x => x.id).filter(x => x !== p.id), Math.max(1, limit - 1), { ['people/' + p.id]: { x: true, n: p.n.slice(0, 8) }, [ROOM + p.id]: null }), `${p.n || '그 사람'}님을 내보냈어요.`);
    });
  }
  function askMoney(p) {
    sheet(`<h2>금액 바꾸기</h2><p class="sub">${nameOf(p)}${p.money == null ? '' : ` · 지금 ${ECON.fmtWon(p.money)}`}</p><form class="ac-form"><label>새 금액 (원)<input id="acMoney" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="예: 5000000"></label><p class="ac-msg" role="alert"></p><div class="btns">${BACK}<button class="btn">바꾸기</button></div></form>`, w => {
      if (w === 'home') return admin();
      const t = val('acMoney').replace(/[,\s원]/g, '');
      if (!/^\d{1,11}$/.test(t)) return msg('0원부터 999억원까지 숫자로 적어 주세요.');
      job(() => write({ ['orders/' + p.id]: { m: +t } }), `${p.n || '그 사람'}님의 금액을 ${ECON.fmtWon(+t)}으로 바꿔요. 접속해 있으면 몇 초 안에, 아니면 다음에 들어올 때 바뀌어요.`);
    });
  }
  function askPw() {
    if (!isPC()) return sheet(`<h2>비밀번호 바꾸기</h2><p class="sub">관리자 비밀번호는 PC에서만 바꿀 수 있어요.</p><div class="btns">${BACK.replace('취소', '돌아가기')}</div>`, () => admin());
    sheet(`<h2>비밀번호 바꾸기</h2><form class="ac-form">${field('pwA', '지금 비밀번호', 'current-password')}${field('pwB', `새 비밀번호 (${MIN_PW}자 이상)`, 'new-password')}${field('pwC', '새 비밀번호 한 번 더', 'new-password')}<p class="ac-msg" role="alert"></p><div class="btns">${BACK}<button class="btn">바꾸기</button></div></form>`, async w => {
      if (w === 'home') return admin();
      const next = val('pwB');
      if (next.length < MIN_PW) return msg(`새 비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`);
      if (next !== val('pwC')) return msg('새 비밀번호 두 개가 서로 달라요.');
      msg('바꾸는 중…', true);
      try {
        const u = boss.auth.currentUser;
        await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(MAIL, val('pwA')));
        await u.updatePassword(next); admin('비밀번호를 바꿨어요.');
      } catch (e) { msg(BADPW.includes(e.code) ? '지금 비밀번호가 맞지 않아요.' : say(e)); }
    });
  }

  window.NP_isAdmin = isAdmin; // 꾸미기(look.js)가 관리자 모습을 정할 때 본다
  window.ACCT = {
    start, isAdmin, enterAdmin: () => enterAdmin(), leaveAdmin,
    putNotice: j => isAdmin() ? again(() => write({ 'orders/notice': { m: 0, j } })) : Promise.reject(new Error('not admin')), // 모두에게 보내는 소식 (talk.js)
    admin: () => admin(), closeSheet: close,
    use: t => { tools = t; } // game.js 의 도구 { toast, busy(게임 중인가), changed(다시 그리기) }
  };
})();
