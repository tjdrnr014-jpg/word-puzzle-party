// 접속자 현황: 이 사이트를 쓰는 사람들의 이름, 접속/비접속, 캐릭터, 보유 금액.
// 방 코드로는 만들어지지 않는 np-0000 자리에 저장해서 Firebase 규칙을 바꾸지 않아도 된다.
//   u + 기기번호 : 그 사람의 마지막 모습 { n 이름, av 캐릭터, lk 재산, gp 게임마다 한 횟수 } (나가도 남는다, t 는 마지막 접속)
//   s + 접속번호 : 지금 열려 있는 화면 { u 기기번호, r 들어가 있는 방 코드, k 게임, nm 방 이름, p 게임 중 } (연결이 끊기면 서버가 지운다)
(function () {
  'use strict';
  const ROOM = window.NP_FRIENDS_ROOM || 'np-0000', KEEP_MS = 30 * 86400e3; // 30일 넘게 안 온 사람은 목록에서 뺀다
  const rnd = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
  let A, uid = '', list = null, sent = '', ref = null, meRef = null, up = false, here = null, spot = null, spotSent = '';

  const mine = () => ({ n: String(A.S().nick || '').trim().slice(0, 8), av: LookUI.code(), lk: A.econ() ? A.econ().myLook() : {}, gp: A.store.get('plays', null) || {} });
  let gp = {}; // 나를 뺀 모두의 횟수. 오래 안 온 사람과 이름이 같은 다른 브라우저도 더한다
  const addUp = (to, from) => { if (from && typeof from === 'object') for (const k in from) if (Object.hasOwn(MG.games, k)) to[k] = (to[k] || 0) + Math.min(99999, Math.max(0, Math.floor(+from[k]) || 0)); return to; };
  // 이름·모습·금액이 바뀌었을 때만 보낸다
  function publish() {
    if (!up) return;
    const m = mine(), j = JSON.stringify(m);
    if (!m.n || !LookUI.has() || j === sent) return;
    sent = j;
    const t = firebase.database.ServerValue.TIMESTAMP;
    meRef.set({ j, t }).then(() => { if (up) meRef.child('t').onDisconnect().set(t); }).catch(() => { if (sent === j) sent = ''; });
  }
  // 내가 들어가 있는 방을 알린다. 친구가 '같은 방 들어가기'로 바로 올 수 있다
  function where(o, playing) { spot = o && o.code ? { r: o.code, k: o.kind, nm: o.rname || '', p: playing ? 1 : 0 } : null; tellSpot(); }
  function tellSpot() {
    const j = JSON.stringify(Object.assign({ u: uid }, spot));
    if (!up || !here || j === spotSent) return;
    spotSent = j;
    here.set({ j, t: firebase.database.ServerValue.TIMESTAMP }).catch(() => { if (spotSent === j) spotSent = ''; });
  }
  function read(v) {
    const on = new Map(), all = []; gp = {};
    for (const id in v) {
      let p; try { p = JSON.parse(v[id].j); } catch { continue; }
      if (!p || typeof p !== 'object') continue;
      if (id[0] === 's') { const r = /^[a-z0-9]{4}$/.test(p.r) ? { r: p.r, k: String(p.k || ''), nm: String(p.nm || '').slice(0, 20), p: !!p.p } : null; if (r || !on.has(String(p.u))) on.set(String(p.u), r); }
      else if (id[0] === 'u' && typeof p.n === 'string' && p.n.trim()) {
        if (id !== uid) addUp(gp, p.gp);
        const lk = p.lk && typeof p.lk === 'object' ? p.lk : {}, won = k => Math.max(0, Math.round(+lk[k] || 0));
        all.push({ id, me: id === uid, n: p.n.trim().slice(0, 8), av: AV.dec(p.av) || AV.preset(0), eq: lk.eq && typeof lk.eq === 'object' ? lk.eq : {}, money: won('money'), debt: won('bankDebt') + won('peerDebt'), br: won('bankrupt'), t: +v[id].t || 0 });
      }
    }
    all.forEach(p => { p.on = p.me || on.has(p.id); p.at = !p.me && on.get(p.id) || null; });
    all.sort((a, z) => z.me - a.me || z.on - a.on || z.t - a.t);
    // 같은 사람이 PC와 휴대폰처럼 다른 브라우저로 들어오면 같은 이름이 또 생긴다. 이름이 같으면 한 사람으로 합치고, 하나라도 켜져 있으면 접속 중이다
    const one = new Map();
    for (const p of all) {
      const was = one.get(p.n);
      if (was) { if (p.on || Date.now() - p.t < KEEP_MS) was.ids.push(p.id); if (!was.me) was.at = was.at || p.at; } else one.set(p.n, Object.assign(p, { ids: [p.id] }));
    }
    list = [...one.values()].filter(p => p.on || Date.now() - p.t < KEEP_MS);
    show();
  }
  function show() {
    const box = document.getElementById('friends');
    if (box) box.outerHTML = strip();
    const hi = document.getElementById('hello'); if (hi && A.hello) hi.innerHTML = A.hello();
    if (A.S().friend && A.S().screen === 'home') A.render();
  }

  const ago = t => { const m = Math.max(0, Date.now() - t) / 60000; return m < 1 ? '방금 전' : m < 60 ? `${m | 0}분 전` : m < 1440 ? `${m / 60 | 0}시간 전` : `${m / 1440 | 0}일 전`; };
  const joinBtn = p => `<button class="btn fr-join" data-join="${A.esc(p.id)}">같은 방 들어가기</button>`;
  const spotText = p => { const G = MG.games[p.at.k]; return `${p.at.nm || '방'}${G ? ` · ${G.name}` : ''}${p.at.p ? ' · 게임 중' : ''}`; };
  // 첫 화면의 접속자 칸. 접속한 친구는 한 줄씩, 안 온 친구는 아래에 작게
  function strip() {
    if (!ref) return '';
    const me = (list || []).find(p => p.me), l = (list || []).filter(p => !p.me), on = l.filter(p => p.on), off = l.filter(p => !p.on), face = p => `<i>${AV.svg(p.av, { view: 'face' })}</i>`;
    on.sort((a, z) => !!z.at - !!a.at);
    const dot = p => `<span class="tk-dot" data-unread="${A.esc(p.id)}">${TalkUI.badge(TalkUI.unread(p.id))}</span>`; // 안 읽은 메시지 수
    return `<section class="card hm-fr" id="friends" aria-label="접속자"><h2>지금 접속 중 <small>${on.length + (me ? 1 : 0)}명</small></h2><div class="hm-list">
      ${me ? `<div class="hm-p tk-mine"><button class="fr-p on" data-friend="${A.esc(me.id)}">${face(me)}<span><b>${A.esc(me.n)} (나)</b><small>접속 중</small></span></button></div>` : ''}
      ${on.map(p => `<div class="hm-p"><button class="fr-p on" data-friend="${A.esc(p.id)}">${face(p)}<span><b>${A.esc(p.n)}</b><small>${p.at ? A.esc(spotText(p)) : '첫 화면에 있어요'}</small></span>${dot(p)}</button>${p.at ? joinBtn(p) : ''}</div>`).join('')
      || `<p class="hm-none">${!list ? '불러오는 중…' : '아직 접속한 친구가 없어요'}</p>`}
      ${off.length ? `<div class="hm-off">${off.map(p => `<button class="fr-p" data-friend="${A.esc(p.id)}">${face(p)}<span><b>${A.esc(p.n)}</b><small>${ago(p.t)}</small></span>${dot(p)}</button>`).join('')}</div>` : ''}</div></section>`;
  }
  // 누른 사람의 캐릭터와 보유 금액
  function sheet() {
    const p = A.S().friend && A.S().screen === 'home' && (list || []).find(x => x.id === A.S().friend);
    if (!p) return;
    const E = A.econ();
    A.app.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-label="${A.esc(p.n)}님 정보"><div class="res fr-card">
      <div class="fr-stage nx-me" style="background:${AV.BGS[p.av.bg][1]}">${LookUI.stage(p.av, { eq: p.eq })}</div>
      <h2>${A.esc(p.n)}${p.me ? '(나)' : ''}</h2>
      <p class="fr-st${p.on ? ' on' : ''}">${p.on ? '접속 중' : `비접속 · ${ago(p.t)}까지 있었어요`}</p>
      <div class="wallet-box"><div class="wallet-row"><span>보유 금액</span><b>${E.fmtWon(p.money)}</b></div>
        ${p.debt ? `<div class="wallet-row debt"><span>빚</span><b>${E.fmtWon(p.debt)}</b></div>` : ''}
        ${p.br ? `<div class="wallet-row debt"><span>파산 딱지</span><b>${p.br}개</b></div>` : ''}</div>
      ${!p.me && TalkUI.can() ? `<button class="btn tk-send" data-talk="to" data-to="${A.esc(p.id)}">💬 메시지 보내기</button>` : ''}
      ${!p.me && !p.on ? '<button class="fr-self" data-self="1">다른 기기에서 쓰던 내 이름이에요</button>' : ''}
      <div class="btns"><button class="btn${p.at ? ' ghost' : ''}" id="friendClose">닫기</button>${p.at ? joinBtn(p) : ''}</div></div></div>`);
  }

  function init(tools) {
    A = tools;
    if (!window.NP_FIREBASE || !window.firebase) return; // 예비 서버(MQTT)에는 저장할 곳이 없다
    uid = A.store.get('uid', '');
    if (!/^u[a-z0-9]{10}$/.test(uid)) { uid = 'u' + rnd(); A.store.set('uid', uid); }
    const db = firebase.database();
    ref = db.ref('rooms/' + ROOM + '/p'); meRef = ref.child(uid);
    db.ref('.info/connected').on('value', s => {
      up = s.val() === true; sent = ''; spotSent = '';
      if (!up) return;
      // 연결할 때마다 새 접속번호를 쓴다. 같은 번호를 다시 쓰면 끊긴 옛 연결이 뒤늦게 정리되면서 지금 접속까지 지워 버린다
      if (here) here.remove().catch(() => {});
      here = ref.child('s' + rnd());
      here.onDisconnect().remove();
      tellSpot();
      publish();
    });
    ref.on('value', s => read(s.val() || {}), () => {});
    setInterval(publish, 2000);
  }
  window.FriendsUI = {
    init, strip, sheet, where, ago,
    plays: () => addUp(Object.assign({}, gp), A && A.store.get('plays', null)), // 게임마다 친구 모두가 한 횟수
    get: id => (list || []).find(x => x.ids.includes(id)) || null,
    room: id => { const p = (list || []).find(x => x.id === id); return p && p.at; },
    inRooms: () => (list || []).filter(p => p.at).length
  };
})();
