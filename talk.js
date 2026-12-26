// 친구 메시지와 알림: 대화 창, 알림 창(메시지·소식), 위에서 내려오는 알림 띠, 관리자 소식. 자세한 설명은 README '메시지와 알림'
//   받는 편지함 rooms/np-1<사람 번호 2~4번째 글자>/p/<편지 번호> { j 내용, t 시각 }. 받은 사람의 브라우저가 저장한 뒤 지운다.
//     1로 시작하는 방 코드는 만들어지지 않는다. 편지함을 같이 쓰는 사람이 있을 수 있어서 to 로 내 것만 고른다.
//   관리자 소식 orders/notice { m: 0, j }. orders 는 관리자만 쓸 수 있는 자리라서 규칙을 바꾸지 않아도 된다.
//   한 사람이 기기를 여러 개 쓰면(이름이 같으면) 모든 기기로 보낸다.
//   나눈 대화는 이 브라우저(nmpz:msgs)에만 남는다 { 사람 번호: { u 그 사람의 기기들, n 이름, av 모습, l: [{ id, me, k, x, e, av, t, r 읽음, s 상태 }] } }
(function () {
  'use strict';
  const KEEP = 100, MAX_LEN = 200, MAX_NOTICE = 20;
  const PET_SAY = [['안녕!', '👋'], ['사랑해', '💕'], ['ㅋㅋㅋ', '🤣'], ['고마워', '🙏'], ['축하해!', '🎉'], ['힝…', '💧'], ['흥!', '💢'], ['잘 자', '💤']];
  const okUid = u => /^u[a-z0-9]{10}$/.test(u);
  const box = id => 'rooms/np-1' + id.slice(1, 4) + '/p';
  const layer = document.createElement('div'), bar = document.createElement('div');
  layer.id = 'tkLayer'; bar.id = 'tkBar';

  let A, db = null, uid = '', mem = null, notices = [], ready = false, noticeReady = false, greet = false;
  let view = null; // 열려 있는 창 { w: 'list'|'talk'|'write', tab, id, pick, pet, fresh, from }
  let barT = 0, missed = null; // missed 화면을 내려 둔 사이에 온 마지막 알림

  // ---------- 저장 ----------
  const load = () => { const v = A.store.get('msgs', null); return v && typeof v === 'object' ? v : mem || {}; };
  function save(m) { mem = m; A.store.set('msgs', m); return JSON.stringify(A.store.get('msgs', null)) === JSON.stringify(m); }
  const unreadOf = c => c ? c.l.filter(x => !x.me && !x.r).length : 0;
  const unread = id => { const m = load(); return id ? unreadOf(m[keyOf(m, id)]) : Object.values(m).reduce((n, c) => n + unreadOf(c), 0); };
  // 사람 번호로 대화를 찾는다. 같은 사람의 다른 기기(같은 이름)에서 온 것도 한 대화로 모은다
  function keyOf(all, id, n) {
    if (all[id]) return id;
    const ids = Object.keys(all), p = FriendsUI.get(id), name = n || p && p.n;
    return ids.find(k => (all[k].u || []).includes(id)) || ids.find(k => name && all[k].n === name) || id;
  }
  function open(all, id, n) { const k = keyOf(all, id, n), c = all[k] || (all[k] = { u: [], l: [] }); c.u = [...new Set((c.u || []).concat(k, id))].slice(-8); return c; }
  const person = k => { const c = load()[k]; return FriendsUI.get(k) || (c && c.u || []).map(FriendsUI.get).find(Boolean) || null; };
  const isOn = () => A.store.get('alarm', 1) !== 0;
  const news = () => (window.NP_NEWS || []).filter(n => n.need !== 'push' || PushUI.state() !== 'off').map(n => ({ id: n.id, t: Date.parse(n.d + 'T00:00:00+09:00'), day: true, k: n.k, h: n.t, b: n.b })).concat(notices.map(n => Object.assign({ k: 'boss' }, n)))
    .sort((a, z) => z.t - a.t).slice(0, 30);
  const seen = () => { const s = A.store.get('newsSeen', []); return Array.isArray(s) ? s : []; };
  const newNews = () => { const s = seen(); return news().filter(n => !s.includes(n.id)); };
  const count = () => unread() + newNews().length;

  // ---------- 메시지 내용 ----------
  const face = av => `<i class="tk-face">${AV.svg(AV.dec(av) || AV.preset(0), { view: 'face' })}</i>`;
  const petOk = p => p > 0 && p < AV.PETS.length;
  function sticker(m) {
    if (m.k === 'p') return `<span class="tk-st tk-pet s${m.e}">${AV.svg({ pet: m.x }, { view: 'pet' })}<em>${PET_SAY[m.e][1]}</em><b>${PET_SAY[m.e][0]}</b></span>`;
    const av = m.k === 'c' && AV.dec(m.av);
    return `<span class="tk-st">${av ? AV.svg(av, { view: 'face', ex: m.e }) : A.emoImg(m.x * 10 + m.e)}</span>`;
  }
  const brief = m => m.k === 't' ? m.x : m.k === 'p' ? `${AV.PETS[m.x]}: ${PET_SAY[m.e][0]}` : `(${A.EMO_L[m.e]})`;
  const whole = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
  // 다른 사람이 보낸 내용은 모양을 확인하고 쓴다
  function clean(j) {
    let p; try { p = JSON.parse(j); } catch { return null; }
    if (!p || p.to !== uid || !okUid(p.f) || p.f === uid) return null;
    const m = { k: p.k };
    if (p.k === 't') { m.x = String(p.x || '').slice(0, MAX_LEN); if (!m.x.trim()) return null; }
    else if (p.k === 'c') { if (!whole(p.e, 10) || !AV.dec(p.av)) return null; m.e = p.e; m.av = p.av; }
    else if (p.k === 'e') { if (!whole(p.e, 10) || !whole(p.x, 4)) return null; m.e = p.e; m.x = p.x; }
    else if (p.k === 'p') { if (!whole(p.e, PET_SAY.length) || !Number.isInteger(p.x) || !petOk(p.x)) return null; m.e = p.e; m.x = p.x; }
    else return null;
    return { f: p.f, n: String(p.n || '친구').slice(0, 8), av: AV.dec(p.av) ? p.av : null, m };
  }

  // ---------- 주고받기 ----------
  function receive(s) {
    const v = s.val(), p = v && clean(v.j);
    if (!p) return;
    const all = load(), key = keyOf(all, p.f, p.n), c = open(all, p.f, p.n), had = c.l.some(x => x.id === s.key), here = view && view.w === 'talk' && view.id === key && !document.hidden;
    if (!had) {
      c.n = p.n; if (p.av) c.av = p.av;
      c.l.push(Object.assign(p.m, { id: s.key, t: +v.t || Date.now(), r: here ? 1 : 0 }));
      c.l.sort((a, z) => a.t - z.t); c.l = c.l.slice(-KEEP);
    }
    if (had || save(all)) s.ref.remove().catch(() => {}); // 이 브라우저에 남긴 뒤에만 지운다
    if (had) return;
    refresh();
    if (here) { A.sfx()?.tick(); return; }
    if (ready && isOn()) alarm({ icon: face(c.av), h: `${c.n}님의 메시지`, b: brief(p.m), go: key, msg: 1, pic: p.m.k === 't' ? '' : sticker(p.m) });
  }
  function send(m, id = view.id) {
    const all = load(), who = person(id), c = open(all, id);
    if (who) { c.n = who.n; c.av = AV.enc(who.av); c.u = [...new Set(c.u.concat(who.ids))].slice(-8); }
    const msg = Object.assign({}, m, { id: (Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 12).padEnd(12, '0'), me: 1, t: Date.now(), s: 1 });
    c.l.push(msg); c.l = c.l.slice(-KEEP); save(all);
    A.sfx()?.tick(); post(id, msg); refresh();
  }
  const sending = new Set(); // 이번에 열고 나서 보내는 중인 것. 여기 없는데 아직 안 간 것은 '안 갔어요'로 보인다
  function post(id, msg) {
    sending.add(msg.id);
    const me = { f: uid, n: String(A.S().nick || '친구').slice(0, 8), av: LookUI.code(), k: msg.k, x: msg.x, e: msg.e };
    const done = ok => {
      sending.delete(msg.id);
      const all = load(), x = all[id] && all[id].l.find(y => y.id === msg.id);
      if (x) { x.s = ok ? 0 : 2; save(all); }
      refresh();
    };
    // 한 기기에라도 가면 보낸 것이다. 편지 번호는 기기마다 다르게(끝 글자) 해서 편지함이 같아도 겹치지 않는다
    const now = person(id), to = (now ? now.ids : load()[id].u).filter(u => okUid(u) && u !== uid);
    const idOf = i => msg.id.slice(0, 11) + i;
    Promise.any(to.map((u, i) => db.ref(box(u)).child(idOf(i)).set({ j: JSON.stringify(Object.assign({ to: u }, me)), t: firebase.database.ServerValue.TIMESTAMP }))).then(() => { done(true); PushUI.send(to.map((u, i) => [u, idOf(i)])); }, () => done(false));
  }
  function readNotices(v) {
    let l; try { l = JSON.parse(v.j); } catch { l = []; }
    const was = new Set(notices.map(n => n.id)), s = seen();
    notices = (Array.isArray(l) ? l : []).filter(n => n && typeof n.id === 'string' && typeof n.h === 'string').map(n => ({ id: n.id, t: +n.t || 0, h: n.h.slice(0, 30), b: String(n.b || '').slice(0, 300) }));
    const add = noticeReady && notices.find(n => !was.has(n.id) && !s.includes(n.id));
    noticeReady = true;
    refresh();
    if (add && isOn() && !(view && view.w === 'write')) alarm({ icon: '<i class="tk-face">📢</i>', h: add.h, b: add.b || '관리자가 소식을 보냈어요', go: 'news' });
  }

  // ---------- 알림 띠 ----------
  function alarm(o, ms = document.body.classList.contains('playing') ? 6000 : 10000) {
    A.sfx()?.msg(); A.buzz([60, 50, 60]);
    showBar(o, ms);
    if (document.hidden) missed = o;
    // 열려 있든 내려 두었든 휴대폰 알림도 함께 띄운다. 소식은 알림 서버가 모두에게 보내므로 서버를 쓰는 기기에서는 두 번 울리지 않게 뺀다
    if (o.go !== 'news' || PushUI.state() !== 'ok') phone(o);
  }
  function showBar(o, ms) {
    clearTimeout(barT);
    bar.innerHTML = `<div class="tk-bar${o.msg ? ' msg' : ''}" role="status"><button data-tk="bar" data-k="${o.go}">${o.icon}<span><b>${A.esc(o.h)}</b><small>${A.esc(o.b)}</small></span>${o.pic || ''}</button><button class="tk-x" data-tk="barX" aria-label="알림 닫기">✕</button></div>`;
    barT = setTimeout(() => { bar.innerHTML = ''; }, ms);
  }
  // 휴대폰·컴퓨터 알림 (허락했고 브라우저가 할 수 있을 때만). 앱이 완전히 닫혀 있을 때는 sw.js 의 push 가 맡는다
  const canPhone = () => 'Notification' in window && 'serviceWorker' in navigator;
  function phone(o) {
    if (!canPhone() || Notification.permission !== 'granted') return;
    navigator.serviceWorker.ready.then(r => r.showNotification(o.h, { body: o.b, icon: 'img/icon-192.png', tag: 'np-' + o.go, renotify: true, vibrate: [80, 60, 80], data: { go: o.go } })).catch(() => {});
  }
  // 들어왔을 때 한 번: 기다리던 메시지와 새 소식을 알린다 (메시지는 알림을 꺼 두어도 알린다)
  function hello() {
    if (greet || !ready || !noticeReady || view || A.S().screen !== 'home') return;
    greet = true;
    const all = load(), from = Object.keys(all).filter(id => unreadOf(all[id])), n = unread(), nn = newNews();
    if (n) showBar({ icon: '<i class="tk-face">💌</i>', h: '메시지가 왔어요!', b: from.length === 1 ? `${all[from[0]].n}님이 ${n}개를 보냈어요` : `친구 ${from.length}명이 ${n}개를 보냈어요`, go: from.length === 1 ? from[0] : 'msg' }, 12000);
    // 앱을 닫아도 알림을 받을지 하루에 한 번만 물어본다
    else if (isOn() && PushUI.state() === 'ask' && Date.now() - A.store.get('pushAsk2', 0) > 86400e3) { A.store.set('pushAsk2', Date.now()); showBar({ icon: '<i class="tk-face">📱</i>', h: '앱을 닫아도 알림 받기', b: '여기를 누르고 [허용]하세요', go: 'phone' }, 15000); }
    else if (nn.length && isOn()) showBar({ icon: '<i class="tk-face">📢</i>', h: `새 소식이 ${nn.length}개 있어요`, b: nn[0].h, go: 'news' }, 8000);
  }

  // ---------- 화면 ----------
  const badge = n => n ? `<b class="tk-n">${n > 99 ? '99+' : n}</b>` : '';
  const bell = () => { const n = count(); return `<button class="nx-pill tk-bell${n ? ' new' : ''}" id="tkBell" data-talk="bell" aria-label="알림${n ? ` ${n}개` : ''}"><i>🔔</i> 알림${badge(n)}</button>`; };
  const clock = t => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
  const when = t => Date.now() - t < 60000 ? '방금 전' : new Date(t).toDateString() === new Date().toDateString() ? clock(t) : day(t);

  function refresh() {
    const b = document.getElementById('tkBell'); if (b) b.outerHTML = bell();
    document.querySelectorAll('[data-unread]').forEach(e => { e.innerHTML = badge(unread(e.dataset.unread)); });
    if (view && view.w === 'list') drawList();
    else if (view && view.w === 'talk') drawLog();
    if (A.S()) hello();
  }
  function close() {
    if (!view) return false;
    const v = view; view = null; layer.innerHTML = '';
    if (v.from) openList(v.from); // 알림 창에서 들어온 대화·글쓰기는 알림 창으로 돌아간다
    else refresh();
    return true;
  }
  const head = (t, x = '') => `<div class="tk-head"><button data-tk="close" aria-label="닫기">←</button><b>${t}</b>${x}</div>`;

  function openList(tab) {
    bar.innerHTML = '';
    view = { w: 'list', tab: tab || (unread() || !newNews().length ? 'msg' : 'news'), fresh: newNews().map(n => n.id) };
    layer.innerHTML = `<div class="tk-back"><div class="tk-win" role="dialog" aria-label="알림">${head('알림', `<button class="tk-sw" data-tk="onoff"></button>`)}<div class="tk-tabs"></div><div class="tk-list"></div></div></div>`;
    refresh();
  }
  // 이 기기가 앱을 닫아도 알림을 받는지. 알림 창 맨 위에 늘 보인다
  function phoneBox() {
    const st = PushUI.state();
    if (!isOn()) return '';
    const more = '<button class="tk-more" data-tk="phone">📱 앱을 닫아도 알림 받기</button>';
    if (st === 'denied' || st === 'ask' && PushUI.stuck()) return `<div class="tk-help tk-guide"><b>${st === 'denied' ? '알림이 막혀 있어요. 이렇게 켜 주세요' : '허용 창이 안 보이면 이렇게 켜 주세요'}</b>${PushUI.guide()}</div>${st === 'ask' ? more : ''}`;
    if (st === 'ask') return more;
    if (st === 'fail') return `<p class="tk-help">📱 알림을 허용했는데 켜지 못했어요. (${A.esc(PushUI.trouble())})</p><button class="tk-more" data-tk="phoneTest">다시 해 보기</button>`;
    if (st === 'off') return canPhone() && Notification.permission === 'default' ? '<button class="tk-more" data-tk="phone">📱 화면을 내려 두어도 알림 받기</button>' : '';
    return PHONE_SAY[st] ? `<p class="tk-help">${PHONE_SAY[st]}${st === 'ok' ? ' <button data-tk="phoneTest">시험 알림</button>' : ''}</p>` : '';
  }
  function drawList() {
    const all = load(), v = view;
    if (v.tab === 'news') { const n = newNews(); if (n.length) { v.fresh = v.fresh.concat(n.map(x => x.id)); A.store.set('newsSeen', news().map(x => x.id)); const b = document.getElementById('tkBell'); if (b) b.outerHTML = bell(); } }
    const sw = layer.querySelector('.tk-sw'); sw.textContent = isOn() ? '🔔 켜짐' : '🔕 꺼짐'; sw.classList.toggle('off', !isOn()); sw.setAttribute('aria-label', isOn() ? '알림 끄기' : '알림 켜기');
    layer.querySelector('.tk-tabs').innerHTML = [['msg', '💬 메시지', unread()], ['news', '📢 소식', newNews().length]].map(([k, n, c]) => `<button class="${v.tab === k ? 'on' : ''}" data-tk="tab" data-k="${k}">${n}${badge(c)}</button>`).join('');
    let h;
    if (v.tab === 'msg') {
      const ids = Object.keys(all).filter(id => all[id].l.length).sort((a, z) => all[z].l.at(-1).t - all[a].l.at(-1).t);
      h = ids.map(id => { const c = all[id], m = c.l.at(-1); return `<button class="tk-row" data-tk="talk" data-k="${id}">${face(c.av)}<span><b>${A.esc(c.n || '친구')}</b><small>${m.me ? '나: ' : ''}${A.esc(brief(m))}</small></span><em>${when(m.t)}${badge(unreadOf(c))}</em></button>`; }).join('')
        || '<p class="tk-none">아직 주고받은 메시지가 없어요.<br>첫 화면에서 친구를 눌러 메시지를 보내 보세요!</p>';
    } else {
      const boss = window.ACCT?.isAdmin();
      h = (boss ? '<button class="tk-more" data-tk="write">✏️ 모두에게 소식 보내기</button>' : '') + news().map(n => `<article class="tk-news"><p><u class="${n.k}">${n.k === 'boss' ? '관리자' : n.k === 'tip' ? '팁' : '업데이트'}</u>${v.fresh.includes(n.id) ? '<u class="fresh">NEW</u>' : ''}<small>${n.day ? day(n.t) : when(n.t)}</small>${boss && n.k === 'boss' ? `<button data-tk="del" data-k="${A.esc(n.id)}">${v.del === n.id ? '정말 지우기' : '지우기'}</button>` : ''}</p><b>${A.esc(n.h)}</b><div>${A.esc(n.b)}</div></article>`).join('');
    }
    h = phoneBox() + h;
    const l = layer.querySelector('.tk-list'); if (l.dataset.h !== h) { l.innerHTML = h; l.dataset.h = h; }
  }

  function openTalk(id, from) {
    if (!db || !okUid(id) || id === uid) return;
    id = keyOf(load(), id);
    const p = person(id), c = load()[id] || {}, my = LookUI.mine(), usable = i => i && !(AV.NEED.pet[i] > (A.econ()?.me().maxMoney || 0));
    view = { w: 'talk', id, from, pick: '', pet: usable(my.pet) ? my.pet : 1 };
    layer.innerHTML = `<div class="tk-back"><div class="tk-win" role="dialog" aria-label="메시지">${head(`${face(p ? AV.enc(p.av) : c.av)}<span>${A.esc(p ? p.n : c.n || '친구')}<small></small></span>`)}
      <div class="tk-log" aria-live="polite"></div><div class="tk-pick"></div>
      <form class="tk-form"><button type="button" data-tk="pick" aria-label="이모티콘">😊</button><input maxlength="${MAX_LEN}" placeholder="메시지 쓰기" autocomplete="off" enterkeyhint="send" aria-label="메시지"><button class="tk-go">보내기</button></form></div></div>`;
    view.pets = AV.PETS.map((_, i) => i).filter(usable).sort((a, z) => (z === my.pet) - (a === my.pet) || (z === my.pet2) - (a === my.pet2) || a - z);
    bar.innerHTML = '';
    refresh();
    const v = view; // 받는 친구가 휴대폰 알림을 아직 안 켰으면 알려 준다
    PushUI.has(p ? p.ids : c.u || [id]).then(on => { if (view === v && on === false) { v.quiet = true; drawLog(); } });
  }
  function drawLog() {
    const all = load(), c = all[view.id] || { l: [] }, log = layer.querySelector('.tk-log'), p = person(view.id);
    if (!document.hidden && unreadOf(c)) { c.l.forEach(m => { m.r = 1; }); save(all); const b = document.getElementById('tkBell'); if (b) b.outerHTML = bell(); document.querySelectorAll('[data-unread]').forEach(e => { e.innerHTML = badge(unread(e.dataset.unread)); }); }
    layer.querySelector('.tk-head small').textContent = !p ? '' : p.on ? '접속 중' : `${FriendsUI.ago(p.t)} 접속${view.quiet ? ' · 휴대폰 알림 안 켬' : ''}`;
    let last = '';
    const h = c.l.map(m => {
      const d = day(m.t), sep = d !== last ? `<p class="tk-day">${d}</p>` : ''; last = d;
      const st = !m.me || !m.s ? clock(m.t) : sending.has(m.id) ? '보내는 중…' : `<button data-tk="again" data-k="${m.id}">안 갔어요 · 다시 보내기</button>`;
      return `${sep}<div class="tk-m${m.me ? ' me' : ''}">${m.k === 't' ? `<span class="tk-b">${A.esc(m.x)}</span>` : sticker(m)}<small>${st}</small></div>`;
    }).join('') || '<p class="tk-none">첫 메시지를 보내 보세요!<br>지금 없는 친구는 다음에 들어올 때 볼 수 있어요.</p>';
    if (log.dataset.h === h) return;
    log.innerHTML = h; log.dataset.h = h; log.scrollTop = log.scrollHeight;
  }
  function drawPick() {
    const el = layer.querySelector('.tk-pick'), k = view.pick, me = LookUI.mine(), btn = (m, label) => `<button data-tk="st" data-k="${m.k}:${m.x || 0}:${m.e}" aria-label="${label}">${sticker(m)}</button>`;
    if (!k) { el.innerHTML = ''; return; }
    const tabs = [['me', '내 캐릭터'], ['pet', '반려동물'], ['pals', '친구들']].map(([w, n]) => `<button class="${w === k ? 'on' : ''}" data-tk="ptab" data-k="${w}">${n}</button>`).join('');
    let g = '';
    if (k === 'me') g = A.EMO_L.map((l, e) => `<div>${btn(me.base >= 4 ? { k: 'c', e, av: LookUI.code() } : { k: 'e', x: me.base, e }, l)}<small>${l}</small></div>`).join('');
    else if (k === 'pals') g = [0, 1, 2, 3].map(x => A.EMO_L.map((l, e) => btn({ k: 'e', x, e }, l)).join('')).join('');
    else g = PET_SAY.map((s, e) => btn({ k: 'p', x: view.pet, e }, s[0])).join('');
    const sx = el.querySelector('.tk-pets')?.scrollLeft || 0;
    el.innerHTML = `<div class="tk-ptabs">${tabs}</div>${k === 'pet' ? `<div class="tk-pets">${view.pets.map(i => `<button class="${i === view.pet ? 'on' : ''}" data-tk="petSel" data-k="${i}" aria-label="${AV.PETS[i]}">${AV.svg({ pet: i }, { view: 'pet' })}</button>`).join('')}</div>` : ''}<div class="tk-grid${k === 'pet' ? ' four' : ''}">${g}</div>`;
    if (sx) el.querySelector('.tk-pets').scrollLeft = sx;
    const log = layer.querySelector('.tk-log'); log.scrollTop = log.scrollHeight;
  }
  function openWrite() {
    view = { w: 'write', from: 'news' };
    layer.innerHTML = `<div class="tk-back"><div class="tk-win" role="dialog" aria-label="소식 보내기">${head('모두에게 소식 보내기')}<form class="tk-write"><label>제목<input name="h" maxlength="30" placeholder="예: 오늘 밤 9시에 고스톱!" autocomplete="off"></label><label>내용<textarea name="b" maxlength="300" rows="5" placeholder="안 적어도 돼요"></textarea></label><p class="tk-msg" role="alert"></p><button class="btn">보내기</button></form></div></div>`;
  }
  // 관리자 소식은 다시 읽고 나서 바꾼다
  async function putNotice(fn) {
    const s = await db.ref('orders/notice/j').get(); let l; try { l = JSON.parse(s.val()) || []; } catch { l = []; }
    await window.ACCT.putNotice(JSON.stringify(fn(l).slice(0, MAX_NOTICE)));
  }

  // ---------- 누르기 ----------
  function setOn(on) {
    A.store.set('alarm', on ? 1 : 0);
    A.toast(on ? '알림을 켰어요' : '알림을 껐어요. 메시지는 다음에 들어올 때 알려 드려요', 'info');
    if (on) askPhone();
    PushUI.sync();
    refresh();
  }
  function askPhone() { if (canPhone() && Notification.permission === 'default') PushUI.ask().catch(() => {}); }
  function go(k) { bar.innerHTML = ''; if (k === 'phone') { askPhone(); return; } view = null; if (okUid(k)) openTalk(k, ''); else openList(k === 'news' ? 'news' : 'msg'); }
  function click(e) {
    const b = e.target.closest('[data-tk]');
    if (!b) { if (e.target.classList.contains('tk-back')) close(); return; }
    const w = b.dataset.tk, k = b.dataset.k;
    if (w !== 'st') A.sfx()?.btn();
    if (w === 'close') close();
    else if (w === 'bar') go(k);
    else if (w === 'barX') bar.innerHTML = '';
    else if (w === 'onoff') setOn(!isOn());
    else if (w === 'phone') askPhone();
    else if (w === 'phoneTest') { b.disabled = true; PushUI.test().then(bad => { A.toast(bad || '보냈어요! 몇 초 안에 알림이 떠요', 'info'); b.disabled = false; refresh(); }); }
    else if (w === 'tab') { view.tab = k; drawList(); refresh(); layer.querySelector('.tk-list').scrollTop = 0; }
    else if (w === 'talk') openTalk(k, 'msg');
    else if (w === 'write') openWrite();
    else if (w === 'del') { if (view.del !== k) { view.del = k; drawList(); } else { b.disabled = true; putNotice(l => l.filter(n => n.id !== k)).catch(() => A.toast('지우지 못했어요. 잠시 뒤 다시 해 주세요', 'info')); } }
    else if (w === 'pick') { view.pick = view.pick ? '' : 'me'; if (view.pick) layer.querySelector('.tk-form input').blur(); drawPick(); }
    else if (w === 'ptab') { view.pick = k; drawPick(); }
    else if (w === 'petSel') { view.pet = +k; drawPick(); }
    else if (w === 'st') { const [t, x, n] = k.split(':'); if (t !== 'p') A.emoSound(+n); send(t === 'c' ? { k: t, e: +n, av: LookUI.code() } : { k: t, x: +x, e: +n }); }
    else if (w === 'again') { const m = (load()[view.id] || { l: [] }).l.find(y => y.id === k); if (m) { post(view.id, m); drawLog(); } }
  }
  async function submit(e) {
    e.preventDefault();
    const f = e.target;
    if (view.w === 'talk') {
      const i = f.querySelector('input'), x = i.value.replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
      if (x) { i.value = ''; send({ k: 't', x }); } i.focus(); return;
    }
    const h = f.elements.h.value.trim(), b = f.elements.b.value.trim(), msg = f.querySelector('.tk-msg'), btn = f.querySelector('.btn');
    if (!h) { msg.textContent = '제목을 적어 주세요.'; return; }
    btn.disabled = true; msg.textContent = '';
    try {
      const id = 'b' + Date.now().toString(36);
      A.store.set('newsSeen', seen().concat(id)); // 내가 보낸 소식은 새 소식으로 치지 않는다
      await putNotice(l => [{ id, t: Date.now(), h: h.slice(0, 30), b: b.slice(0, 300) }].concat(l));
      PushUI.news(); A.toast('모두에게 소식을 보냈어요', 'plus'); if (view && view.w === 'write') close();
    } catch (err) { console.warn('notice', err); btn.disabled = false; msg.textContent = '보내지 못했어요. 관리자로 다시 들어온 뒤 해 보세요.'; }
  }

  // 앱이 닫혀 있을 때 휴대폰 알림을 눌러 들어왔으면 그 메시지를 바로 연다 (sw.js 가 ?open= 을 붙인다)
  function fromPush() {
    const k = new URLSearchParams(location.search).get('open'); if (!k) return;
    A.home(); if (A.S().screen === 'home') { greet = true; go(k); }
  }
  const PHONE_SAY = {
    kakao: '📱 카카오톡 안에서는 앱을 닫으면 알림이 오지 않아요. 크롬이나 바탕화면 아이콘으로 열어 알림을 허용해 주세요. 돈과 캐릭터는 따로 시작돼요.',
    ios: '📱 아이폰은 사파리에서 [홈 화면에 추가]를 한 뒤, 그 아이콘으로 열면 앱을 닫아도 알림을 받을 수 있어요.',
    none: '📱 이 브라우저는 알림을 받을 수 없어요. 크롬으로 열어 주세요. 돈과 캐릭터는 따로 시작돼요.',
    ok: '📱 이 기기는 앱이 열려 있든 닫혀 있든 알림이 와요.'
  };

  function init(tools) {
    A = tools;
    document.body.append(layer, bar);
    layer.addEventListener('click', click); bar.addEventListener('click', click); layer.addEventListener('submit', submit);
    layer.addEventListener('focusin', e => { if (view && view.pick && e.target.closest('.tk-form input')) { view.pick = ''; drawPick(); } });
    // 자판이 올라와도 쓰는 칸이 보이게 창 높이를 맞춘다
    const vv = window.visualViewport, fit = () => { layer.style.setProperty('--tkh', vv.height + 'px'); layer.style.setProperty('--tkt', vv.offsetTop + 'px'); const l = layer.querySelector('.tk-log'); if (l) l.scrollTop = l.scrollHeight; };
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
    addEventListener('storage', e => { if (e.key === 'nmpz:msgs' || e.key === 'nmpz:newsSeen') refresh(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; const o = missed; missed = null; refresh(); PushUI.sync(); if (o && !view && (o.go === 'news' || unread(o.go))) showBar(o, 8000); });
    navigator.serviceWorker?.addEventListener('message', e => { if (e.data && e.data.np === 'open') go(String(e.data.go)); });
    if (!window.NP_FIREBASE || !window.firebase) { ready = noticeReady = true; return; } // 예비 서버(MQTT)에서는 소식만 본다
    uid = A.store.get('uid', ''); if (!okUid(uid)) { ready = noticeReady = true; return; }
    db = firebase.database();
    const mine = db.ref(box(uid));
    mine.on('child_added', receive, () => {});
    mine.once('value', () => { ready = true; refresh(); fromPush(); }, () => { ready = true; });
    db.ref('orders/notice').on('value', s => readNotices(s.val() || {}), () => { noticeReady = true; });
  }
  window.TalkUI = {
    init, bell, unread, badge, isOn, refresh, hello,
    hideBar: () => { bar.innerHTML = ''; }, can: () => !!db, phoneHelp: () => { if (view && view.w === 'list') refresh(); else openList('msg'); layer.querySelector('.tk-list').scrollTop = 0; }, isOpen: () => !!view, closeSheet: close,
    act(k, id) { if (k === 'bell') openList(); else if (k === 'to') openTalk(id, ''); else if (k === 'onoff') setOn(!isOn()); else if (k === 'phone') askPhone(); }
  };
})();
