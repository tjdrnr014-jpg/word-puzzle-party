// Firebase Realtime Database로 온라인 방을 연결한다 (설정값이 있을 때만).
// mqtt-room.js와 같은 모양(join → presence / onPeers / leave)을 제공한다.
{
  const cfg = window.NP_FIREBASE;
  if (cfg && window.firebase) {
    window.NP_STANDALONE = true;
    const app = firebase.initializeApp(cfg);
    const db = firebase.database(app);
    if (window.NP_FIREBASE_EMULATOR) db.useEmulator(...window.NP_FIREBASE_EMULATOR);
    const myId = Math.random().toString(36).slice(2, 12);

    async function join(name) {
      const roomRef = db.ref('rooms/' + name + '/p');
      const myRef = roomRef.child(myId);
      // 연결이 되는지 먼저 확인 (8초)
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => { db.ref('.info/connected').off('value', h); reject(new Error('upstream_error')); }, 8000);
        const h = s => { if (s.val() === true) { clearTimeout(t); db.ref('.info/connected').off('value', h); resolve(); } };
        db.ref('.info/connected').on('value', h);
      });
      let mine = {}, others = {}, handlers = [], snap = null, left = false, timer = 0, queued = false;
      const build = () => (snap = Object.freeze([{ peer: myId, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: Object.freeze({ ...mine }), updatedAt: Date.now() }]
        .concat(Object.keys(others).sort().map(id => ({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: others[id], updatedAt: Date.now() })))));
      const fire = () => {
        if (queued) return; queued = true;
        setTimeout(() => { queued = false; if (left) return; const p = build(); handlers.forEach(h => { try { h({ peers: p, joined: [], left: [], updated: [] }); } catch (e) { console.error(e); } }); }, 0);
      };
      const send = () => { timer = 0; if (!left) myRef.set({ j: JSON.stringify(mine), t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {}); };
      myRef.onDisconnect().remove();
      // 다시 연결되면 내 상태를 다시 올리고 끊김 시 지우기도 다시 건다
      const onConn = s => { if (s.val() === true && !left) { myRef.onDisconnect().remove(); send(); } };
      db.ref('.info/connected').on('value', onConn);
      const onVal = s => {
        const v = s.val() || {}, next = {};
        for (const id in v) {
          if (id === myId || !v[id] || typeof v[id].j !== 'string') continue;
          try { const p = JSON.parse(v[id].j); if (p && typeof p === 'object') next[id] = others[id] && JSON.stringify(others[id]) === v[id].j ? others[id] : Object.freeze(p); } catch (e) {}
        }
        others = next; fire();
      };
      roomRef.on('value', onVal);
      return {
        name,
        presence(patch) {
          for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
          if (!timer) timer = setTimeout(send, 50);
          fire();
          return Promise.resolve();
        },
        peers: () => snap || build(),
        onPeers(h) { handlers.push(h); fire(); return () => { handlers = handlers.filter(x => x !== h); }; },
        connected: () => true, onConnection: () => () => {},
        emit: () => Promise.resolve(), on: () => () => {},
        leave() {
          if (left) return Promise.resolve();
          left = true; roomRef.off('value', onVal); db.ref('.info/connected').off('value', onConn);
          return myRef.remove().catch(() => {});
        }
      };
    }
    window.claude = { use: async n => (n === 'room' ? { join } : null) };
  }
}
