// 컴퓨터의 디자인 앱(character.js)에서 만든 캐릭터를 휴대폰 게임(look.js)으로 넘긴다.
// 브라우저마다 저장 칸이 따로라서, np-0004/p/<숫자 6개> { j: 캐릭터 코드, t 시각 } 에 잠깐 두었다가 받은 쪽이 지운다.
// 0 으로 시작하는 방 코드는 만들어지지 않아서 게임 방과 겹치지 않고, Firebase 규칙도 바꾸지 않아도 된다.
(function () {
  'use strict';
  const ROOM = 'rooms/np-0004/p/', KEEP = 10 * 60e3; // 10분이 지난 번호는 쓰지 못한다
  let db = null;
  const open = () => {
    if (db) return db;
    const cfg = window.NP_FIREBASE; if (!cfg || !window.firebase) throw new Error('none');
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
    return db = firebase.database(app);
  };
  const inTime = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);
  const now = async () => Date.now() + (+(await inTime(open().ref('.info/serverTimeOffset').once('value'))).val() || 0); // 휴대폰 시계가 틀려도 되게

  // 숫자를 받는다. 휴대폰이 받아 가면 taken() 을 부른다. stop() 은 번호를 거둔다
  async function give(code, taken) {
    const d = open(), at = await now();
    for (let i = 0; i < 4; i++) {
      const n = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'), ref = d.ref(ROOM + n), old = (await inTime(ref.once('value'))).val();
      if (old && at - old.t < KEEP) continue;
      await inTime(ref.set({ j: code, t: firebase.database.ServerValue.TIMESTAMP }));
      let on = true; const stop = () => { if (!on) return; on = false; ref.off('value', see); clearTimeout(tm); ref.remove().catch(() => {}); };
      const see = s => { if (on && !s.exists()) { on = false; ref.off('value', see); clearTimeout(tm); taken(true); } };
      const tm = setTimeout(() => { stop(); taken(false); }, KEEP);
      ref.on('value', see); ref.onDisconnect().remove();
      return { n, stop };
    }
    throw new Error('busy');
  }
  // 숫자로 캐릭터 코드를 꺼낸다. 없거나 오래됐으면 ''
  async function take(n) {
    const ref = open().ref(ROOM + n), v = (await inTime(ref.once('value'))).val();
    if (!v || !window.AV.dec(v.j) || await now() - v.t > KEEP) return '';
    return v.j;
  }
  const done = n => open().ref(ROOM + n).remove().catch(() => {});
  window.LookSend = { give, take, done };
})();
