// 접속자 현황: 이 사이트를 쓰는 사람들의 이름, 접속/비접속, 캐릭터, 보유 금액.
// 방 코드로는 만들어지지 않는 np-0000 자리에 저장해서 Firebase 규칙을 바꾸지 않아도 된다.
//   u + 기기번호 : 그 사람의 마지막 모습 { n 이름, av 캐릭터, lk 재산 } (나가도 남는다, t 는 마지막 접속)
//   s + 접속번호 : 지금 열려 있는 화면 { u 기기번호 } (연결이 끊기면 서버가 지운다)
(function () {
  'use strict';
  const ROOM = window.NP_FRIENDS_ROOM || 'np-0000', KEEP_MS = 30 * 86400e3; // 30일 넘게 안 온 사람은 목록에서 뺀다
  const rnd = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
  let A, uid = '', list = null, sent = '', ref = null, meRef = null, up = false;

  const mine = () => ({ n: String(A.S().nick || '').trim().slice(0, 8), av: LookUI.code(), lk: A.econ() ? A.econ().myLook() : {} });
  // 이름·모습·금액이 바뀌었을 때만 보낸다
  function publish() {
    if (!up) return;
    const m = mine(), j = JSON.stringify(m);
    if (!m.n || !LookUI.has() || j === sent) return;
    sent = j;
    const t = firebase.database.ServerValue.TIMESTAMP;
    meRef.set({ j, t }).then(() => { if (up) meRef.child('t').onDisconnect().set(t); }).catch(() => { if (sent === j) sent = ''; });
  }
  function read(v) {
    const on = new Set(), all = [];
    for (const id in v) {
      let p; try { p = JSON.parse(v[id].j); } catch { continue; }
      if (!p || typeof p !== 'object') continue;
      if (id[0] === 's') on.add(String(p.u));
      else if (id[0] === 'u' && typeof p.n === 'string' && p.n.trim()) {
        const lk = p.lk && typeof p.lk === 'object' ? p.lk : {}, won = k => Math.max(0, Math.round(+lk[k] || 0));
        all.push({ id, me: id === uid, n: p.n.trim().slice(0, 8), av: AV.dec(p.av) || AV.preset(0), eq: lk.eq && typeof lk.eq === 'object' ? lk.eq : {}, money: won('money'), debt: won('bankDebt') + won('peerDebt'), br: won('bankrupt'), t: +v[id].t || 0 });
      }
    }
    all.forEach(p => { p.on = p.me || on.has(p.id); });
    all.sort((a, z) => z.me - a.me || z.on - a.on || z.t - a.t);
    // 같은 사람이 다른 브라우저로 들어오면 같은 이름이 또 생긴다. 접속 중이 아닌 것은 최근 것 하나만 남긴다
    const seen = new Set();
    list = all.filter(p => { const dup = seen.has(p.n); seen.add(p.n); return p.on || !dup && Date.now() - p.t < KEEP_MS; });
    show();
  }
  function show() {
    const box = document.getElementById('friends');
    if (box) box.outerHTML = strip();
    if (A.S().friend && A.S().screen === 'home') A.render();
  }

  const ago = t => { const m = Math.max(0, Date.now() - t) / 60000; return m < 1 ? '방금 전' : m < 60 ? `${m | 0}분 전` : m < 1440 ? `${m / 60 | 0}시간 전` : `${m / 1440 | 0}일 전`; };
  // 첫 화면의 한 줄 목록
  function strip() {
    if (!ref) return '';
    const l = list || [];
    return `<section class="fr" id="friends" aria-label="접속자 현황"><h2>접속자<b>${l.filter(p => p.on).length}</b></h2><div>${l.map(p => `<button class="fr-p${p.on ? ' on' : ''}" data-friend="${A.esc(p.id)}"><i>${AV.svg(p.av, { view: 'face' })}</i><span><b>${A.esc(p.n)}${p.me ? '(나)' : ''}</b><small>${p.on ? '접속' : '비접속'}</small></span></button>`).join('')
      || `<p>${!list ? '불러오는 중…' : '이름을 적으면 여기에 나와요'}</p>`}</div></section>`;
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
      <div class="btns"><button class="btn" id="friendClose">닫기</button></div></div></div>`);
  }

  function init(tools) {
    A = tools;
    if (!window.NP_FIREBASE || !window.firebase) return; // 예비 서버(MQTT)에는 저장할 곳이 없다
    uid = A.store.get('uid', '');
    if (!/^u[a-z0-9]{10}$/.test(uid)) { uid = 'u' + rnd(); A.store.set('uid', uid); }
    const db = firebase.database();
    ref = db.ref('rooms/' + ROOM + '/p'); meRef = ref.child(uid);
    const here = ref.child('s' + rnd());
    db.ref('.info/connected').on('value', s => {
      up = s.val() === true; sent = '';
      if (!up) return;
      here.onDisconnect().remove();
      here.set({ j: JSON.stringify({ u: uid }), t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {});
      publish();
    });
    ref.on('value', s => read(s.val() || {}), () => {});
    setInterval(publish, 2000);
  }
  window.FriendsUI = { init, strip, sheet };
})();
