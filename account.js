// 로그인: 아이디·비밀번호, 아이디마다 따로 담는 돈·캐릭터·기록, 관리자 화면. 자세한 설명은 README '로그인과 관리자'
//   비밀번호는 Firebase Authentication 이 맡는다. 이 코드와 데이터베이스에는 비밀번호가 남지 않는다.
//   accts/<키> { g 세대, s 자리, n 아이디 }  slots/<자리> = 키  conf/limit 만들 수 있는 아이디 수
//   saves/<키> { sid 지금 쓰는 화면, d { j 저장한 내용, r 판 번호, s, t }, o { m 관리자가 바꾼 금액 } }
// economy.js 처럼 저장된 값을 바로 읽는 파일보다 먼저 불러야 한다 (받아 둔 저장을 맨 처음에 풀어 놓는다).
(function () {
  'use strict';
  const PRE = 'nmpz:', LOCAL_ONLY = ['nmpz:mute', 'nmpz:fxspeed']; // 소리와 연출 속도는 기기마다 따로
  const META = 'npacct', PULL = 'nppull', OLD = 'npold', BOSS = 'npboss';
  const ADMIN_ID = 'plo014', DEF_LIMIT = 5, MAX_LIMIT = 30, MIN_PW = 6;
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }, del(k) { try { localStorage.removeItem(k); } catch {} } };
  const myKeys = () => { const l = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE) && !LOCAL_ONLY.includes(k)) l.push(k); } return l.sort(); };
  const snapshot = () => { try { const o = {}; myKeys().forEach(k => { o[k.slice(PRE.length)] = localStorage.getItem(k); }); return JSON.stringify(o); } catch { return '{}'; } };

  // ---------- 새로 열릴 때 가장 먼저: 받아 둔 저장을 풀어 놓거나(로그인) 비운다(로그아웃) ----------
  const pull = ls.get(PULL);
  if (pull) {
    try {
      if (pull.keep) localStorage.setItem(OLD, snapshot()); // 로그인하기 전에 이 기기에 있던 것은 한 벌 남겨 둔다
      myKeys().forEach(k => localStorage.removeItem(k));
      const o = JSON.parse(pull.j || '{}');
      for (const k in o) if (typeof o[k] === 'string') localStorage.setItem(PRE + k, o[k]);
      ls.set(META, pull.meta || {});
    } catch (e) { console.error(e); }
    ls.del(PULL);
  }

  const cfg = window.NP_FIREBASE, able = !!(cfg && window.firebase && firebase.auth);
  const domain = '@' + (able ? cfg.projectId : 'x') + '.firebaseapp.com';
  const norm = s => String(s || '').normalize('NFC').trim().toLowerCase();
  const keyOf = id => 'u' + [...new TextEncoder().encode(norm(id))].map(b => b.toString(16).padStart(2, '0')).join('');
  const ADMIN = keyOf(ADMIN_ID);
  const okId = id => /^[a-z0-9가-힣_]{1,10}$/.test(norm(id));
  const pad = n => String(n).padStart(2, '0');
  const rnd = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isPC = () => !/Android|iPhone|iPad|iPod|Mobile|KAKAOTALK/i.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const limitTime = (p, ms) => Promise.race([p, wait(ms).then(() => { throw Object.assign(new Error('timeout'), { code: 'timeout' }); })]);
  const denied = e => /permission.denied/i.test(String(e && (e.code || '') + e.message));

  let auth, db, me = null, state = 'off', tools = null, app = null; // me { key, id, g }  state: off | on(서버에 저장 중) | wait(연결 기다림) | gone
  const sid = rnd();
  let last = '', busy = false, order = null;
  const NOW = () => firebase.database.ServerValue.TIMESTAMP;
  const read = (path, from) => limitTime((from || db).ref(path).get(), 8000).then(s => s.val());
  // 로그인 직후에는 데이터베이스가 로그인을 알아차리기까지 잠깐 걸린다
  async function again(fn) { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (!denied(e) || i > 2) throw e; await wait(400 + i * 500); } } }

  // ---------- 저장 맞추기 ----------
  // 화면을 새로 열지 않고는 이미 읽은 값을 바꿀 수 없어서, 받은 저장은 적어 두고 다시 연다
  function reopen(j, meta, keep) { state = 'gone'; ls.set(PULL, { j, meta, keep }); location.reload(); return new Promise(() => {}); }
  async function sync() {
    const box = db.ref('saves/' + me.key), meta = ls.get(META) || {};
    await again(() => limitTime(box.child('sid').set(sid), 8000)); // 먼저 자리를 잡아 다른 화면이 더 저장하지 못하게 한다
    const d = await read(`saves/${me.key}/d`);
    if (d && typeof d.j === 'string') {
      if (!(meta.key === me.key && (meta.revs || []).includes(d.r))) return reopen(d.j, { key: me.key, revs: [d.r] }, !meta.key);
      last = d.j;
    } else if (meta.key && meta.key !== me.key) return reopen('{}', { key: me.key, revs: [] }, true); // 다른 아이디가 쓰던 기기
    else { ls.set(META, { key: me.key, revs: [] }); last = ''; }
    state = 'on';
    box.child('sid').on('value', s => { if (state === 'on' && s.exists() && s.val() !== sid) kicked(); });
    box.child('o').on('value', s => { order = s.val(); });
    db.ref('accts/' + me.key).on('value', s => { const v = s.val(); if (state === 'on' && !(v && v.s && v.g === me.g)) removed(); });
    await push();
  }
  async function push() {
    if (state !== 'on' || busy) return false;
    const j = snapshot();
    if (j === last) return true;
    busy = true;
    const r = rnd(), meta = ls.get(META) || {};
    try {
      ls.set(META, { key: me.key, revs: (meta.key === me.key && meta.revs || []).concat(r).slice(-8) });
      await limitTime(db.ref(`saves/${me.key}/d`).set({ j, r, s: sid, t: NOW() }), 8000);
      last = j; return true;
    } catch (e) { if (!denied(e)) console.warn('save', e); return false; } finally { busy = false; }
  }
  async function loop() {
    if (state === 'wait' && tools && !tools.busy()) { state = 'off'; try { await sync(); } catch { state = 'wait'; } }
    if (state !== 'on') return;
    // 관리자가 바꾼 금액. 게임을 하는 중이면 끝난 뒤에 바꾼다
    if (order && tools && !tools.busy() && Number.isFinite(+order.m)) {
      const m = Math.max(0, Math.round(+order.m)), p = ECON.me(); order = null;
      p.money = m; p.maxMoney = Math.max(p.maxMoney || 0, m); ECON.save();
      if (await push()) db.ref(`saves/${me.key}/o`).remove().catch(() => {});
      tools.toast(`관리자가 보유 금액을 ${ECON.fmtWon(m)}으로 바꿨어요`, 'info'); tools.changed();
    }
    push();
  }

  // ---------- 로그인 ----------
  const mail = (key, g) => `${key}.${g}${domain}`;
  function parse(u) { const m = /^(u(?:[0-9a-f]{2})+)\.(\d+)@/.exec(u && u.email || ''); if (!m) return null; try { return { key: m[1], g: m[2], id: new TextDecoder().decode(new Uint8Array(m[1].slice(1).match(/../g).map(x => parseInt(x, 16)))) }; } catch { return null; } }
  const fail = msg => Object.assign(new Error(msg), { say: msg });
  const SAY = {
    'auth/too-many-requests': '여러 번 틀려서 잠시 막혔어요. 몇 분 뒤에 다시 해 주세요.', 'auth/network-request-failed': '인터넷 연결을 확인해 주세요.', timeout: '연결이 늦어지고 있어요. 다시 눌러 주세요.',
    'auth/weak-password': `비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`
  };
  const BADPW = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/internal-error'];
  const say = e => e.say || SAY[e.code] || '들어가지 못했어요. 잠시 뒤 다시 해 주세요.';
  const notReady = e => e.code === 'auth/operation-not-allowed' || e.code === 'auth/configuration-not-found';

  // to: 로그인할 곳 { auth, db }. 보통은 이 화면의 로그인이고, '관리자로 들어가기'는 따로 연 로그인(boss)에 한다
  async function signIn(id, pw, to = { auth, db }) {
    const key = keyOf(id), a = await read('accts/' + key);
    if (!a || !a.s) throw fail("아직 없는 아이디예요. 처음이면 위의 '처음이에요'를 눌러 주세요.");
    try { await to.auth.signInWithEmailAndPassword(mail(key, a.g), pw); } catch (e) { throw BADPW.includes(e.code) ? fail('비밀번호가 맞지 않아요.') : e; }
    return { key, g: a.g, id: norm(id) };
  }
  async function signUp(id, pw, to = { auth, db }) {
    const key = keyOf(id), a = await read('accts/' + key), g = a && a.g || '1';
    let made = null;
    try { made = await to.auth.createUserWithEmailAndPassword(mail(key, g), pw); } catch (e) {
      if (e.code !== 'auth/email-already-in-use') throw e;
      // 이미 만든 아이디를 다른 기기에서 적은 때: 비밀번호가 맞으면 그대로 들어간다
      try { await to.auth.signInWithEmailAndPassword(mail(key, g), pw); } catch (x) { throw BADPW.includes(x.code) ? fail('이미 있는 아이디예요. 내 아이디라면 비밀번호를 다시 확인해 주세요.') : x; }
    }
    const who = { key, g, id: norm(id) };
    if (a && a.s) return who;
    try {
      for (let i = 0; ; i++) {
        const [lim, slots] = await again(() => Promise.all([read('conf/limit', to.db), read('slots', to.db)])), max = +lim || DEF_LIMIT;
        let s = '';
        if (key === ADMIN) s = '01'; else for (let n = 2; n <= max && !s; n++) if (!(slots || {})[pad(n)]) s = pad(n);
        if (!s) throw fail(`아이디는 모두 ${max}개까지 만들 수 있어서 자리가 없어요. 관리자에게 인원을 늘려 달라고 해 주세요.`);
        try { await limitTime(to.db.ref().update({ ['accts/' + key]: { g, s, n: norm(id), t: NOW() }, ['slots/' + s]: key }), 8000); return who; } catch (e) { if (i > 2 || !denied(e)) throw e; await wait(400); } // 같은 자리를 동시에 잡았으면 다음 자리로
      }
    } catch (e) { if (made) await made.user.delete().catch(() => {}); else await to.auth.signOut().catch(() => {}); throw e; }
  }

  // 이 기기에 로그인 전부터 있던 돈과 캐릭터
  function carried() { if ((ls.get(META) || {}).key) return ''; const e = ls.get('nmpz:econ:v1'), look = ls.get('nmpz:look'); return e && e.me && look && Number.isFinite(e.me.money) ? ECON.shortWon(e.me.money) + '원' : ''; }

  let L = null; // 로그인 화면 { mode, id, err, busy, done }
  function draw() {
    const nw = L.mode === 'new', pet = ls.get('nmpz:look'), av = pet && AV.dec(pet.a) || AV.preset(1), c = carried();
    app.innerHTML = `<div class="menu fit nx ac-login"><div class="menu-in">
      <h1 class="nx-logo">어서와 <b>우리의 게임</b> 이야</h1>
      <section class="nx-stage ac-stage" style="background:${AV.BGS[av.bg][1]}"><p class="ac-say">${nw ? '반가워요! 처음 한 번만 만들면 돼요' : '다시 만나서 반가워요!'}</p><div class="nx-me">${AV.svg(Object.assign({}, av, { pose: 4, expr: 3 }), { view: 'stand' })}</div></section>
      <form class="card ac-form" id="acForm">
        <div class="ac-tabs"><button type="button" data-ac="new" aria-pressed="${nw}">처음이에요</button><button type="button" data-ac="in" aria-pressed="${!nw}">아이디가 있어요</button></div>
        <label>아이디<input id="acId" name="username" maxlength="10" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="한글, 영어, 숫자 1~10자" value="${esc(L.id)}"></label>
        <label>비밀번호<input id="acPw" name="password" type="password" maxlength="40" autocomplete="${nw ? 'new-password' : 'current-password'}" placeholder="${nw ? `${MIN_PW}자 이상` : ''}"></label>
        ${nw ? '<label>비밀번호 한 번 더<input id="acPw2" type="password" maxlength="40" autocomplete="new-password"></label>' : ''}
        ${nw && c ? `<p class="ac-note">지금 이 기기에 있는 ${c}과 캐릭터를 이 아이디로 옮겨요.</p>` : ''}
        <p class="err" id="acErr" role="alert">${esc(L.err)}</p>
        <button class="btn" id="acGo">${nw ? '아이디 만들고 시작하기' : '들어가기'}</button>
        <p class="ac-note">다음부터는 로그아웃할 때까지 바로 들어와요.</p>
      </form></div></div>`;
  }
  const err = t => { const e = document.getElementById('acErr'); L.err = t; if (e) e.textContent = t; };
  async function submit() {
    if (L.busy) return;
    const v = i => document.getElementById(i)?.value || '', id = v('acId'), pw = v('acPw'), go = document.getElementById('acGo'), txt = go.textContent;
    L.id = id;
    if (!okId(id)) return err('아이디는 한글, 영어, 숫자로 1~10자까지 적어 주세요.');
    if (pw.length < MIN_PW) return err(`비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`);
    if (L.mode === 'new' && pw !== v('acPw2')) return err('두 비밀번호가 서로 달라요.');
    L.busy = true; err(''); go.disabled = true; go.textContent = '들어가는 중…';
    try { me = await (L.mode === 'new' ? signUp : signIn)(id, pw); await sync(); L.done(); } catch (e) {
      if (notReady(e)) { me = null; return L.done(); } // 로그인 기능을 아직 안 켰다: 예전처럼 들어간다
      console.warn('login', e.code || e.message);
      if (me && !e.say && !String(e.code).startsWith('auth/')) { state = 'wait'; return L.done(); } // 로그인은 됐고 저장만 늦다
      me = null; err(say(e)); go.disabled = false; go.textContent = txt;
    } finally { if (L) L.busy = false; }
  }
  const showLogin = () => new Promise(done => {
    L = { mode: (ls.get(META) || {}).last ? 'in' : 'new', id: (ls.get(META) || {}).last || '', err: '', busy: false, done };
    const click = e => { const b = e.target.closest('[data-ac]'); if (b && !L.busy) { L.id = document.getElementById('acId').value; L.mode = b.dataset.ac; L.err = ''; draw(); } };
    const sub = e => { if (e.target.id === 'acForm') { e.preventDefault(); submit(); } };
    app.addEventListener('click', click); app.addEventListener('submit', sub);
    L.done = () => { app.removeEventListener('click', click); app.removeEventListener('submit', sub); L = null; done(); };
    draw();
  });

  // Firebase 콘솔에서 로그인 기능과 규칙을 켜기 전이면 예전처럼 로그인 없이 쓴다
  async function ready() {
    const ask = window.NP_AUTH_EMULATOR ? Promise.resolve({}) : fetch('https://identitytoolkit.googleapis.com/v1/projects?key=' + cfg.apiKey).then(r => r.json()).catch(() => ({}));
    const [c, rule] = await Promise.all([limitTime(ask, 6000).catch(() => ({})), read('conf/limit').then(() => true, e => !denied(e))]);
    return !(c.error && /CONFIGURATION_NOT_FOUND/.test(c.error.message)) && rule;
  }
  // 게임 화면을 그리기 전에 부른다. 끝나면 로그인이 되어 있거나(me), 로그인 없이 쓰는 상태다
  async function start(el) {
    app = el;
    if (!able) return;
    try {
      auth = firebase.auth(); db = firebase.database(); auth.languageCode = 'ko';
      if (window.NP_AUTH_EMULATOR) auth.useEmulator(window.NP_AUTH_EMULATOR, { disableWarnings: true });
      const u = await limitTime(new Promise(r => { const off = auth.onAuthStateChanged(x => { off(); r(x); }); }), 10000).catch(() => auth.currentUser);
      me = parse(u);
      if (me) {
        try {
          const a = await read('accts/' + me.key);
          if (a && a.s && a.g === me.g) await sync();
          else { me = null; await auth.signOut(); return reopen('{}', { last: '' }, true); } // 지워졌거나 비밀번호가 초기화된 아이디
        } catch (e) { if (denied(e)) me = null; else state = 'wait'; } // 인터넷이 느리면 이 기기에 있는 것으로 먼저 시작한다
      } else if (await ready()) await showLogin();
      if (me && ls.get(BOSS)) await bossBack();
      if (me && !ls.get('nmpz:nick')) ls.set('nmpz:nick', me.id.slice(0, 8));
    } catch (e) { console.error(e); }
    setInterval(loop, 3000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
    addEventListener('pagehide', () => { push(); });
  }

  // ---------- 창 (게임 화면이 다시 그려져도 남도록 따로 띄운다) ----------
  const layer = document.createElement('div'); layer.id = 'acLayer';
  let act = null, locked = false;
  function sheet(html, on, lock) { if (!layer.isConnected) document.body.appendChild(layer); locked = !!lock; act = on; layer.innerHTML = `<div class="modal" role="dialog"><div class="res ac-res">${html}</div></div>`; }
  function close() { if (!layer.firstChild) return false; if (!locked) { layer.innerHTML = ''; act = null; } return true; }
  layer.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b || b.disabled) return; window.SFX?.btn(); if (b.dataset.x === 'close') close(); else act && act(b.dataset.x, b.dataset.k); });
  layer.addEventListener('submit', e => { e.preventDefault(); act && act('submit'); });
  const val = id => (document.getElementById(id) || {}).value || '';
  const msg = (t, good) => { const e = layer.querySelector('.ac-msg'); if (e) { e.textContent = t; e.classList.toggle('good', !!good); } };

  const stopped = (h, p, btn, fn) => { state = 'gone'; tools && tools.leave(); sheet(`<h2>${h}</h2><p class="sub">${p}</p><div class="btns"><button class="btn" data-x="go">${btn}</button></div>`, fn, true); };
  const kicked = () => stopped('다른 곳에서 접속했어요', '같은 아이디로 다른 기기나 창에서 들어왔어요. 여기서 계속하면 그쪽이 멈춰요.', '여기서 계속하기', () => location.reload());
  function removed() { stopped('다시 로그인해 주세요', '관리자가 비밀번호를 초기화했거나 아이디를 지웠어요.', '로그인하기', () => bye('', true)); }
  async function bye(lastId, keep) { await bossOut(); await auth.signOut().catch(() => {}); try { history.replaceState(null, '', location.pathname); } catch {} reopen('{}', { last: lastId }, keep); }

  function askLogout() {
    sheet(`<h2>로그아웃할까요?</h2><p class="sub">다음에 들어올 때 아이디와 비밀번호를 다시 적어야 해요. 돈과 캐릭터는 아이디에 그대로 남아요.</p><p class="ac-msg" role="alert"></p><div class="btns"><button class="btn ghost" data-x="close">취소</button><button class="btn" data-x="out">로그아웃</button></div>`, async () => {
      msg('저장하는 중…', true);
      for (let i = 0; busy && i < 40; i++) await wait(100);
      if (await push()) bye(me.id); else msg('아직 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    });
  }
  function askPw(ofBoss) {
    const au = ofBoss === true && boss ? boss.auth : auth;
    if ((ofBoss === true || me.key === ADMIN) && !isPC()) return sheet('<h2>비밀번호 바꾸기</h2><p class="sub">관리자 비밀번호는 PC에서만 바꿀 수 있어요.</p><div class="btns"><button class="btn" data-x="close">확인</button></div>');
    const f = (id, l, ac) => `<label>${l}<input id="${id}" type="password" maxlength="40" autocomplete="${ac}"></label>`;
    sheet(`<h2>비밀번호 바꾸기</h2><form class="ac-form">${f('pwA', '지금 비밀번호', 'current-password')}${f('pwB', `새 비밀번호 (${MIN_PW}자 이상)`, 'new-password')}${f('pwC', '새 비밀번호 한 번 더', 'new-password')}<p class="ac-msg" role="alert"></p><div class="btns"><button type="button" class="btn ghost" data-x="close">취소</button><button class="btn">바꾸기</button></div></form>`, async w => {
      if (w !== 'submit') return;
      if (val('pwB').length < MIN_PW) return msg(`새 비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`);
      if (val('pwB') !== val('pwC')) return msg('새 비밀번호 두 개가 서로 달라요.');
      const next = val('pwB'); msg('바꾸는 중…', true);
      try {
        await au.currentUser.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(au.currentUser.email, val('pwA')));
        await au.currentUser.updatePassword(next); close(); tools.toast('비밀번호를 바꿨어요', 'plus');
      } catch (e) { msg(BADPW.includes(e.code) ? '지금 비밀번호가 맞지 않아요.' : say(e)); }
    });
  }

  // ---------- 관리자 ----------
  // 관리자 아이디로 바로 로그인했거나, 내 아이디로 쓰다가 설정의 '관리자로 들어가기'를 한 때.
  // 뒤쪽은 관리자 로그인을 따로 하나 더 열어 두는 방식이라 내 돈과 기록은 그대로 쓴다
  let boss = null; // 따로 연 관리자 로그인 { auth, db, on }
  const isAdmin = () => !!me && (me.key === ADMIN || !!(boss && boss.on));
  const adb = () => boss && boss.on ? boss.db : db;
  function openBoss() {
    if (boss) return boss;
    const a = firebase.initializeApp(cfg, 'boss'), au = a.auth();
    if (window.NP_AUTH_EMULATOR) au.useEmulator(window.NP_AUTH_EMULATOR, { disableWarnings: true });
    return boss = { auth: au, db: a.database(), on: false };
  }
  async function bossBack() { // 관리자로 들어가 둔 채로 다시 열었을 때
    try {
      const b = openBoss(), u = await limitTime(new Promise(r => { const off = b.auth.onAuthStateChanged(x => { off(); r(x); }); }), 8000), w = parse(u), a = w && w.key === ADMIN && await read('accts/' + ADMIN);
      if (a && a.s && a.g === w.g) b.on = true; else ls.del(BOSS);
    } catch (e) { console.warn('admin', e.code || e.message); } // 연결이 늦으면 이번에는 관리자가 아닌 것으로 연다
  }
  async function bossOut() { ls.del(BOSS); if (!boss) return; boss.on = false; await boss.auth.signOut().catch(() => {}); }
  const dressed = () => { window.LookUI?.syncAdmin?.(); tools.changed(); };
  async function leaveAdmin() {
    if (me && me.key === ADMIN) return askLogout(); // 관리자 아이디로 바로 로그인한 때는 로그아웃이 곧 나오기다
    await bossOut(); dressed(); tools.toast('관리자에서 나왔어요', 'info');
  }
  async function enterAdmin() {
    const wrap = (p, b) => `<h2>관리자로 들어가기</h2>${p}<div class="btns">${b}</div>`, shut = '<button type="button" class="btn ghost" data-x="close">닫기</button>';
    sheet(wrap('<p class="sub">확인하는 중…</p>', shut));
    const on = able && await ready().catch(() => false), a = on && me ? await read('accts/' + ADMIN).catch(() => undefined) : null;
    if (!layer.firstChild) return;
    if (!on) return sheet(wrap('<p class="sub">아직 로그인 기능이 꺼져 있어요. Firebase 콘솔에서 <b>이메일/비밀번호 로그인</b>과 <b>규칙</b>을 켜야 관리자 비밀번호를 만들 수 있어요.</p>', shut));
    if (!me) return sheet(wrap('<p class="sub">로그인 기능이 켜졌어요! 화면을 새로 열고 내 아이디를 먼저 만들어 주세요.</p>', '<button class="btn" data-x="go">새로 열기</button>'), () => location.reload());
    if (a === undefined) return sheet(wrap('<p class="sub">연결이 늦어지고 있어요. 잠시 뒤 다시 해 주세요.</p>', shut));
    const first = !(a && a.s), f = (id, l, ac) => `<label>${l}<input id="${id}" type="password" maxlength="40" autocomplete="${ac}"></label>`;
    sheet(`<h2>관리자로 들어가기</h2>${first ? '<p class="sub">관리자 비밀번호를 처음 한 번 만들어요. 그다음부터는 PC에서만 바꿀 수 있어요.</p>' : ''}<form class="ac-form">${f('bpA', first ? `새 관리자 비밀번호 (${MIN_PW}자 이상)` : '관리자 비밀번호', first ? 'new-password' : 'off')}${first ? f('bpB', '한 번 더', 'new-password') : ''}<p class="ac-msg" role="alert"></p><div class="btns"><button type="button" class="btn ghost" data-x="close">취소</button><button class="btn" id="bpGo">${first ? '만들고 들어가기' : '들어가기'}</button></div></form>`, async w => {
      const go = document.getElementById('bpGo'), pw = val('bpA');
      if (w !== 'submit' || go.disabled) return;
      if (pw.length < MIN_PW) return msg(`비밀번호는 ${MIN_PW}자 이상으로 적어 주세요.`);
      if (first && pw !== val('bpB')) return msg('두 비밀번호가 서로 달라요.');
      go.disabled = true; msg('들어가는 중…', true);
      try {
        const b = openBoss();
        await (first ? signUp : signIn)(ADMIN_ID, pw, b);
        b.on = true; ls.set(BOSS, 1); close(); dressed(); tools.toast('관리자로 들어왔어요', 'plus');
      } catch (e) {
        console.warn('admin', e.code || e.message); go.disabled = false;
        msg(notReady(e) ? '콘솔에서 이메일/비밀번호 로그인을 켜 주세요.' : say(e));
      }
    });
    document.getElementById('bpA').focus();
  }
  let list = [], limit = DEF_LIMIT;
  async function loadAll() {
    const [a, l, slots] = await Promise.all([read('accts', adb()), read('conf/limit'), read('slots')]);
    limit = +l || DEF_LIMIT;
    list = await Promise.all(Object.keys(a || {}).filter(k => a[k].s).map(async k => {
      const s = await read('saves/' + k, adb()) || {}, x = { key: k, g: a[k].g, s: a[k].s, id: a[k].n, nick: '', money: null, uid: '', next: s.o ? +s.o.m : null, t: s.d && s.d.t || 0 };
      try { const o = JSON.parse(s.d.j), m = JSON.parse(o['econ:v1'] || '{}').me; x.nick = JSON.parse(o.nick || '""'); x.uid = JSON.parse(o.uid || '""'); if (m) x.money = Math.round(m.money); } catch {}
      return x;
    }));
    list.sort((x, y) => x.s < y.s ? -1 : 1);
    return slots;
  }
  async function admin(note) {
    if (!isAdmin()) return;
    sheet('<h2>관리자</h2><p class="sub">불러오는 중…</p><div class="btns"><button class="btn ghost" data-x="close">닫기</button></div>');
    await push();
    try { await loadAll(); } catch (e) { return sheet(`<h2>관리자</h2><p class="sub">${esc(say(e))}</p><div class="btns"><button class="btn" data-x="close">닫기</button></div>`); }
    if (!layer.firstChild) return;
    const pc = isPC();
    sheet(`<h2>관리자</h2>
      <div class="wallet-box ac-lim"><span>만들 수 있는 아이디<small>관리자까지 ${list.length}개 사용 중</small></span><div><button data-x="less" ${!pc || limit <= Math.max(1, list.length) ? 'disabled' : ''} aria-label="줄이기">－</button><b>${limit}명</b><button data-x="more" ${!pc || limit >= MAX_LIMIT ? 'disabled' : ''} aria-label="늘리기">＋</button></div></div>
      <div class="ac-list">${list.map(p => `<div class="ac-row"><div><b>${esc(p.id)}</b>${p.key === ADMIN ? '<em>관리자</em>' : ''}<small>${p.nick && p.nick !== p.id ? esc(p.nick) + ' · ' : ''}${p.money == null ? '저장된 금액 없음' : ECON.fmtWon(p.money)}${p.next != null ? `<br>→ ${ECON.fmtWon(p.next)}으로 바뀔 예정` : ''}</small></div>
        ${pc ? `<span><button data-x="money" data-k="${p.key}">금액</button>${p.key === ADMIN ? '<button data-x="pw">비밀번호</button>' : `<button data-x="reset" data-k="${p.key}">비밀번호</button><button class="red" data-x="del" data-k="${p.key}">삭제</button>`}</span>` : ''}</div>`).join('')}</div>
      ${pc ? '' : '<p class="sub">휴대폰에서는 보기만 할 수 있어요. 바꾸는 일은 PC에서 해 주세요.</p>'}
      <p class="ac-msg good" role="alert">${esc(note || '')}</p><div class="btns"><button class="btn ghost" data-x="close">닫기</button></div>`, (w, k) => {
      if (!pc) return;
      const p = list.find(x => x.key === k);
      if (w === 'less' || w === 'more') setLimit(limit + (w === 'more' ? 1 : -1));
      else if (w === 'pw') askPw(me.key !== ADMIN);
      else if (p && w === 'money') askMoney(p);
      else if (p && w === 'reset') askReset(p);
      else if (p && w === 'del') askDel(p);
    });
  }
  const BACK = '<button type="button" class="btn ghost" data-x="back">취소</button>';
  const job = async (fn, note) => { msg('바꾸는 중…', true); try { const n = await fn(); admin(n || note); } catch (e) { console.warn(e); msg(e.say || '바꾸지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.'); } };
  // 줄일 때 뒤쪽 자리에 있는 사람을 앞으로 옮겨, 빈자리가 정한 수보다 많이 남지 않게 한다
  const setLimit = n => job(async () => {
    const slots = await loadAll() || {}, up = {}; n = Math.max(1, list.length, Math.min(MAX_LIMIT, n));
    let at = 2;
    list.filter(p => p.key !== ADMIN).forEach(p => { while (at < +p.s && slots[pad(at)]) at++; if (+p.s > n) { const to = pad(at); up['slots/' + p.s] = null; up['slots/' + to] = p.key; up[`accts/${p.key}/s`] = to; slots[to] = p.key; } });
    up['conf/limit'] = pad(n);
    await limitTime(adb().ref().update(up), 8000);
  }, '인원을 바꿨어요.');
  function askMoney(p) {
    sheet(`<h2>금액 바꾸기</h2><p class="sub">${esc(p.id)} · 지금 ${p.money == null ? '저장된 금액 없음' : ECON.fmtWon(p.money)}</p><form class="ac-form"><label>새 금액 (원)<input id="acMoney" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="예: 5000000"></label><p class="ac-msg" role="alert"></p><div class="btns">${BACK}<button class="btn">바꾸기</button></div></form>`, w => {
      if (w === 'back') return admin();
      const t = val('acMoney').replace(/[,\s원]/g, '');
      if (!/^\d{1,11}$/.test(t)) return msg('0원부터 999억원까지 숫자로 적어 주세요.');
      job(() => limitTime(adb().ref(`saves/${p.key}/o`).set({ m: +t, t: NOW() }), 8000), `${p.id}의 금액을 ${ECON.fmtWon(+t)}으로 바꿔요. 접속해 있으면 몇 초 안에, 아니면 다음에 들어올 때 바뀌어요.`);
    });
  }
  // 남의 비밀번호는 서버 없이 바꿀 수 없다. 같은 아이디에 새 세대(g)의 로그인을 만들고 옛 로그인은 못 쓰게 한다. 돈과 기록은 아이디에 묶여 있어 그대로다
  function askReset(p) {
    sheet(`<h2>비밀번호 초기화</h2><p class="sub">${esc(p.id)}의 임시 비밀번호를 정해서 알려 주세요. 옛 비밀번호로는 못 들어오고 돈과 기록은 그대로예요.</p><form class="ac-form"><label>임시 비밀번호 (${MIN_PW}자 이상)<input id="acTmp" maxlength="40" autocomplete="off" autocapitalize="none"></label><p class="ac-msg" role="alert"></p><div class="btns">${BACK}<button class="btn">초기화</button></div></form>`, w => {
      if (w === 'back') return admin();
      const pw = val('acTmp');
      if (pw.length < MIN_PW) return msg(`${MIN_PW}자 이상으로 적어 주세요.`);
      job(async () => {
        const sub = firebase.apps.find(a => a.name === 'adm') || firebase.initializeApp(cfg, 'adm'), au = sub.auth(); // 내 로그인은 그대로 두려고 따로 연다
        if (window.NP_AUTH_EMULATOR && !sub.emu) { sub.emu = 1; au.useEmulator(window.NP_AUTH_EMULATOR, { disableWarnings: true }); }
        await au.setPersistence(firebase.auth.Auth.Persistence.NONE);
        let g = +p.g;
        for (let i = 0; ; i++) { g++; try { await au.createUserWithEmailAndPassword(mail(p.key, g), pw); break; } catch (e) { if (e.code !== 'auth/email-already-in-use' || i > 20) throw SAY[e.code] ? fail(SAY[e.code]) : e; } }
        await au.signOut().catch(() => {});
        await limitTime(adb().ref(`accts/${p.key}/g`).set(String(g)), 8000);
      }, `${p.id}의 비밀번호를 초기화했어요. 임시 비밀번호를 알려 주세요.`);
    });
  }
  function askDel(p) {
    sheet(`<h2>아이디 삭제</h2><p class="sub">${esc(p.id)}의 돈, 캐릭터, 기록이 모두 지워지고 되돌릴 수 없어요.</p><p class="ac-msg" role="alert"></p><div class="btns">${BACK}<button class="btn danger" data-x="ok">삭제하기</button></div>`, w => {
      if (w === 'back') return admin();
      job(async () => {
        const up = { ['slots/' + p.s]: null, ['accts/' + p.key]: { g: String(+p.g + 1) }, ['saves/' + p.key]: null };
        if (/^u[a-z0-9]{10}$/.test(p.uid)) up[`rooms/${window.NP_FRIENDS_ROOM || 'np-0000'}/p/${p.uid}`] = null; // 접속자 목록에서도 뺀다
        await limitTime(adb().ref().update(up), 8000);
      }, `${p.id} 아이디를 지웠어요.`);
    });
  }

  window.NP_isAdmin = isAdmin; // 꾸미기(look.js)가 관리자 모습을 정할 때 본다
  window.ACCT = {
    start, isAdmin, enterAdmin, leaveAdmin, askLogout, askPw, admin, closeSheet: close,
    use: t => { tools = t; }, // game.js 의 도구 { toast, busy(게임 중인가), leave(방 나가기), changed(다시 그리기) }
    me: () => me, typing: () => !!L && document.activeElement?.tagName === 'INPUT'
  };
})();
