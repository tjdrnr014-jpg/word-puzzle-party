// 앱을 닫아도 오는 휴대폰 알림. 보내는 일은 Cloudflare 에 올린 push-server.js 가 한다. 자세한 설명은 README '휴대폰 알림'
//   orders/push { m: 0, j: { url 알림 서버 주소, key 공개 열쇠 } } 관리자가 연결하면 생긴다. 없으면 이 기능은 조용히 쉰다.
//   rooms/np-0002/p/<사람 번호> { j: { e, p, a } } 알림을 허용한 기기. 알림을 끄면 지운다.
(function () {
  'use strict';
  const SUBS = 'rooms/np-0002/p/', ua = navigator.userAgent;
  const kakao = /KAKAOTALK/i.test(ua), ios = /iPhone|iPad|iPod/.test(ua) || /Mac/.test(ua) && navigator.maxTouchPoints > 1;
  const able = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let A, db = null, uid = '', srv = null, sent = '', trouble = '', stuck = false, busy = Promise.resolve();

  const server = () => srv && srv.url ? srv : null;
  // 이 기기에서 할 수 있는 일: ok 받는 중 | wait 켜는 중 | fail 허용했는데 켜지 못함 | ask 허용을 눌러야 함 | denied 막아 둠 | kakao·ios 다른 곳에서 열어야 함 | none 안 됨 | off 서버가 아직 없음
  function state() {
    if (!server()) return 'off';
    if (kakao) return 'kakao';
    if (!able()) return ios ? 'ios' : 'none';
    if (Notification.permission === 'granted') return sent ? 'ok' : trouble ? 'fail' : 'wait'; // 목록에 정말 올라간 뒤에만 받는 중이라고 한다
    return Notification.permission === 'denied' ? 'denied' : 'ask';
  }
  // 허용한 기기를 목록에 올리거나, 알림을 껐으면 뺀다. 겹쳐 돌지 않게 차례로 한다
  function sync() { return busy = busy.then(doSync).then(ok => { trouble = ''; A.changed(); return ok; }, e => { console.warn('push', e); trouble = String(e && e.name || e).slice(0, 40); A.changed(); return false; }); }
  // 허용한 기기인가 (한 사람이 기기를 여럿 쓰면 하나라도). 모르면 null
  const has = ids => server() ? Promise.all(ids.map(id => db.ref(SUBS + id + '/t').get())).then(l => l.some(s => s.exists()), () => null) : Promise.resolve(null);
  // 이 기기로 시험 알림을 보내고 결과를 말로 돌려준다
  async function test() {
    if (!(state() === 'ask' ? await ask() : await sync())) return '알림을 켜지 못했어요. 알림을 허용한 뒤 다시 눌러 주세요.';
    try {
      const r = (await (await call('/test', { to: uid })).json()).status;
      return r >= 200 && r < 300 ? '' : r === 429 ? '5초 뒤에 다시 눌러 주세요.' : r === 401 || r === 403 ? '서버의 열쇠가 맞지 않아요. 관리자가 휴대폰 알림에서 [연결하기]를 다시 눌러야 해요.' : `보내지 못했어요. (번호 ${r})`;
    } catch { return '알림 서버에 닿지 않아요. 잠시 뒤 다시 해 주세요.'; }
  }
  async function doSync() {
    if (!db || !able()) return false;
    const on = A.isOn() && server() && Notification.permission === 'granted';
    const reg = on ? await navigator.serviceWorker.ready : await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.pushManager) return false;
    let sub = await reg.pushManager.getSubscription();
    if (!on) {
      if (sub && (!A.isOn() || Notification.permission !== 'granted')) { await sub.unsubscribe(); await db.ref(SUBS + uid).remove(); sent = ''; }
      return false;
    }
    const have = sub && sub.options && sub.options.applicationServerKey;
    if (sub && have && b64(have) !== srv.key) { await sub.unsubscribe(); sub = null; } // 서버의 열쇠가 바뀌었다
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(srv.key) });
    const j = JSON.stringify({ e: sub.endpoint, p: b64(sub.getKey('p256dh')), a: b64(sub.getKey('auth')) });
    if (j !== sent) { await db.ref(SUBS + uid).set({ j, t: firebase.database.ServerValue.TIMESTAMP }); sent = j; }
    return true;
  }
  // 허용 창이 안 뜨거나 막혀 있을 때, 이 기기에서 켜는 방법
  function where() {
    const app = ['fullscreen', 'standalone', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches) && !document.fullscreenElement || navigator.standalone === true;
    return { app, os: ios ? 'ios' : /Android/.test(ua) ? 'android' : 'pc', br: /SamsungBrowser/.test(ua) ? 'samsung' : /Edg/.test(ua) ? 'edge' : /Whale/.test(ua) ? 'whale' : /Firefox/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : 'etc' };
  }
  function guide() {
    const w = where(), name = { samsung: '삼성 인터넷', edge: '엣지', whale: '웨일', firefox: '파이어폭스', chrome: '크롬', etc: '이 브라우저' }[w.br], l = [];
    const site = '주소창 <b>왼쪽 그림</b>을 눌러 <b>Permissions(권한)</b> → <b>Notifications(알림)</b>를 <b>Allow(허용)</b>로 바꿔요.';
    if (w.os === 'ios') l.push('아이폰 <b>Settings(설정)</b> → <b>Notifications(알림)</b>에서 이 앱을 찾아 <b>Allow Notifications(알림 허용)</b>를 켜요.');
    else if (w.os === 'android') {
      l.push('화면 위나 아래에 작은 <b>Allow(허용)</b>가 있으면 눌러요.');
      if (w.app) l.push('없으면 바탕화면의 이 앱 아이콘을 <b>길게</b> 눌러 <b>App info(앱 정보, ⓘ)</b> → <b>Notifications(알림)</b>를 켜요.');
      else l.push('없으면 ' + site);
      l.push(`그래도 안 되면 휴대폰 <b>Settings(설정)</b> → <b>Apps(애플리케이션)</b> → <b>${name}</b> → <b>Notifications(알림)</b>를 켜요.`);
    } else {
      l.push('주소창 <b>오른쪽의 종 그림</b>이 있으면 눌러 <b>Allow(허용)</b>해요.');
      l.push('없으면 주소창 <b>왼쪽 그림</b>을 눌러 <b>Notifications(알림)</b>를 켜요.');
    }
    l.push('여기로 돌아와 앱을 완전히 닫았다가 다시 열어요.');
    return `<ol>${l.map(t => `<li>${t}</li>`).join('')}</ol><small>확인용: ${w.os} · ${w.br} · ${w.app ? '설치한 앱' : '브라우저'} · ${able() ? Notification.permission : '없음'}</small>`;
  }
  // 꼭 누른 순간에 부른다
  async function ask() {
    if (!able()) return false;
    if (Notification.permission === 'default') {
      // 요즘 크롬은 허용 창을 작게 띄우거나 숨겨서, 누를 때까지 답이 오지 않기도 한다. 잠시 기다려도 답이 없으면 켜는 방법을 보여 준다
      const slow = setTimeout(() => { stuck = true; A.help(); }, 1500);
      const asked = Notification.requestPermission(); // 누른 순간에 바로 불러야 한다
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); // 전체 화면이면 허용 창이 가려질 수 있다
      try { await asked; } catch (e) { console.warn('push', e); }
      clearTimeout(slow);
    }
    const p = Notification.permission; stuck = p !== 'granted';
    if (stuck) { A.help(); return false; }
    A.changed();
    if (!server()) { A.toast('이제 화면을 내려 두어도 알려 드려요', 'info'); return false; }
    const ok = await sync();
    A.toast(ok ? '이제 앱을 닫아 두어도 알려 드려요' : '알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요', 'info');
    return ok;
  }
  const call = (path, o, more) => fetch(srv.url + path, Object.assign({ method: 'POST', body: JSON.stringify(o), headers: { 'Content-Type': 'text/plain' } }, more));
  const send = to => { if (server()) call('/send', { to }, { keepalive: true }).catch(() => {}); };
  const news = () => { if (server()) call('/news', { from: uid }, { keepalive: true }).catch(() => {}); };

  // 음성 채팅의 중계 서버 정보 (voice-chat.js). 서버가 없거나 옛 코드면 빈 목록
  const ice = async () => { if (!server()) return []; try { const r = await call('/ice', { u: uid }, { signal: AbortSignal.timeout(4000) }), o = r.ok ? await r.json() : null; return o && Array.isArray(o.iceServers) ? o.iceServers : []; } catch { return []; } };

  // ---------- 관리자: 알림 서버 연결 (account.js 의 창에 그린다) ----------
  let code = '';
  async function makeCode() {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), j = await crypto.subtle.exportKey('jwk', k.privateKey);
    const r = await fetch('push-server.js', { cache: 'no-cache' }); if (!r.ok) throw new Error('no code');
    const t = await r.text(); if (!t.includes("'__KEY__'")) throw new Error('bad code');
    return t.replace("'__KEY__'", `'${[j.d, j.x, j.y].join('.')}'`);
  }
  async function connect(text) {
    let u; try { u = new URL(/^https?:/i.test(text.trim()) ? text.trim() : 'https://' + text.trim()); } catch { throw { say: '주소를 다시 확인해 주세요.' }; }
    if (/(^|\.)cloudflare\.com$/.test(u.hostname)) throw { say: '이 주소는 Cloudflare 설정 화면이에요. workers.dev로 끝나는 주소를 넣어 주세요.' };
    if (u.hostname === location.hostname || !u.hostname.includes('.')) throw { say: 'workers.dev로 끝나는 주소를 넣어 주세요.' };
    const url = 'https://' + u.host;
    let r; try { r = await fetch(url + '/key', { signal: AbortSignal.timeout(10000) }); } catch { throw { say: '서버에 닿지 않아요. 주소를 확인하고, 방금 만들었다면 2~3분 뒤 다시 눌러 주세요.' }; }
    const k = await r.json().then(x => x.key, () => '');
    if (!/^[\w-]{87}$/.test(k || '')) throw { say: '코드가 아직 안 바뀌었어요. [코드 복사]로 복사한 코드를 붙여 넣고 Deploy(배포)를 눌렀는지 확인해 주세요.' };
    return { url, key: k };
  }
  function admin(T) { // T { sheet, msg, val, put(j), back }
    code = '';
    const s = server(), link = (h, t) => `<a href="${h}" target="_blank" rel="noopener">${t}</a>`;
    T.sheet(`<h2>휴대폰 알림</h2><p class="sub">${s ? '✅ 알림 서버가 연결되어 있어요' : '알림 서버를 한 번만 연결하면, 앱을 닫아 두어도 알림이 와요. PC에서 해 주세요.'}</p>
      <ol class="pu-steps"${s ? ' hidden' : ''}>
        <li>${link('https://dash.cloudflare.com/sign-up', 'Cloudflare 가입하기')}</li>
        <li>${link('https://dash.cloudflare.com/?to=/:account/workers-and-pages', 'Workers 화면')}에서 <b>Create application</b>(애플리케이션 만들기) → <b>Start with Hello World!</b>(Hello World로 시작) → <b>Get started</b>(시작하기) → <b>Deploy</b>(배포)</li>
        <li><button type="button" class="btn small" data-x="copy" disabled>코드 복사</button><br><b>Edit code</b>(코드 편집)를 눌러 있던 글을 모두 지우고 붙여 넣은 뒤 <b>Deploy</b>(배포)</li>
        <li><b>workers.dev</b>로 끝나는 주소를 아래에 붙여 넣고 [연결하기]</li></ol>
      <form class="ac-form"><label>알림 서버 주소<input id="puUrl" autocomplete="off" placeholder="예: https://이름.계정.workers.dev" value="${s ? A.esc(s.url) : ''}"></label><p class="ac-msg" role="alert"></p><button class="btn">연결하기</button></form>
      ${s ? '<div class="btns"><button class="btn" data-x="test">시험 알림</button><button class="btn ghost" data-x="steps">연결 순서</button></div>' : ''}
      <div class="btns"><button type="button" class="btn ghost" data-x="home">돌아가기</button></div>`, async w => {
      const say = (t, good) => T.msg(t, good);
      if (w === 'home') return T.back();
      if (w === 'steps') { document.querySelector('.pu-steps').hidden = false; return; }
      if (w === 'copy') {
        try { await navigator.clipboard.writeText(code); say('코드를 복사했어요. Cloudflare에만 붙여 넣어 주세요.', true); } catch { say('복사하지 못했어요. 크롬이나 엣지에서 다시 해 주세요.'); }
      } else if (w === 'submit') {
        say('확인하는 중…', true);
        try { const o = await connect(T.val('puUrl')); await T.put(JSON.stringify(o)); srv = o; admin(T); say('연결했어요! 이제 [시험 알림]을 눌러 보세요.', true); A.changed(); }
        catch (e) { say(e.say || '연결하지 못했어요. 잠시 뒤 다시 해 주세요.'); if (!e.say) console.warn(e); }
      } else if (w === 'test') {
        const st = state();
        if (!A.isOn()) return say('이 기기는 알림이 꺼져 있어요. ⚙️ 설정에서 먼저 켜 주세요.');
        if (['denied', 'kakao', 'ios', 'none'].includes(st)) return say(st === 'denied' ? '이 브라우저에서 알림이 막혀 있어요. 주소창 왼쪽 단추를 눌러 알림을 허용해 주세요.' : '이 브라우저는 알림을 받을 수 없어요. 크롬에서 해 주세요.');
        say('보내는 중…', true);
        const bad = await test(); say(bad || '보냈어요! 몇 초 안에 알림이 떠요.', !bad);
      }
    });
    makeCode().then(c => { code = c; const b = document.querySelector('#acLayer [data-x=copy]'); if (b) b.disabled = false; }, () => T.msg('코드를 불러오지 못했어요. 이 창을 닫고 다시 열어 주세요.'));
  }

  function init(tools) { // { esc, toast, isOn, changed, store }
    A = tools;
    if (!window.NP_FIREBASE || !window.firebase) return;
    uid = A.store.get('uid', ''); if (!/^u[a-z0-9]{10}$/.test(uid)) return;
    db = firebase.database();
    db.ref('orders/push').on('value', s => {
      let o = null; try { o = JSON.parse(s.child('j').val()); } catch {}
      srv = o && /^https:\/\/[a-z0-9.-]+$/i.test(o.url) && /^[\w-]{87}$/.test(o.key) ? { url: o.url, key: o.key } : null;
      A.changed(); if (srv) sync();
    }, () => {});
  }
  window.PushUI = { init, state, ask, sync, has, test, guide, stuck: () => stuck, trouble: () => trouble, send, news, ice, admin };
})();
