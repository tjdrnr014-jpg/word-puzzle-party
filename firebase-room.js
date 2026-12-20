// Firebase Realtime Database로 온라인 방을 연결한다 (설정값이 있을 때만).
// mqtt-room.js와 같은 presence 및 실시간 이벤트 인터페이스를 제공한다.
{
  const cfg = window.NP_FIREBASE;
  if (cfg && window.firebase) {
    window.NP_STANDALONE = true;
    const app = firebase.initializeApp(cfg);
    const db = firebase.database(app);
    if (window.NP_FIREBASE_EMULATOR) db.useEmulator(...window.NP_FIREBASE_EMULATOR);
    const myId = Math.random().toString(36).slice(2, 12);

    function normalizeEvent(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('invalid_event');
      const type = String(input.type || '');
      if (!/^[a-zA-Z0-9._-]{1,40}$/.test(type)) throw new Error('invalid_event_type');
      const event = { v: 1, id: myId + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), type, from: myId, at: Date.now(), data: input.data == null ? null : input.data };
      if (JSON.stringify(event).length > 8192) throw new Error('event_too_large');
      return event;
    }

    async function join(name) {
      const roomRef = db.ref('rooms/' + name + '/p');
      const myRef = roomRef.child(myId);
      const eventRef = db.ref('rooms/' + name + '/events');
      const lobbyRef = db.ref('lobby/' + name + '/' + myId);
      let meta = null;
      const sendMeta = () => { if (meta && !left) { lobbyRef.onDisconnect().remove(); lobbyRef.set(Object.assign({}, meta, { t: firebase.database.ServerValue.TIMESTAMP })).catch(() => {}); } };
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => { db.ref('.info/connected').off('value', h); reject(new Error('upstream_error')); }, 8000);
        const h = s => { if (s.val() === true) { clearTimeout(t); db.ref('.info/connected').off('value', h); resolve(); } };
        db.ref('.info/connected').on('value', h);
      });
      let mine = {}, others = {}, handlers = [], eventHandlers = new Map(), seenEvents = new Set();
      let snap = null, left = false, timer = 0, queued = false;
      const build = () => (snap = Object.freeze([{ peer: myId, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: Object.freeze({ ...mine }), updatedAt: Date.now() }]
        .concat(Object.keys(others).sort().map(id => ({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: others[id], updatedAt: Date.now() })))));
      const fire = () => {
        if (queued) return; queued = true;
        setTimeout(() => { queued = false; if (left) return; const p = build(); handlers.forEach(h => { try { h({ peers: p, joined: [], left: [], updated: [] }); } catch (e) { console.error(e); } }); }, 0);
      };
      const send = () => { timer = 0; if (!left) myRef.set({ j: JSON.stringify(mine), t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {}); };
      const dispatchEvent = event => {
        if (!event || event.v !== 1 || typeof event.id !== 'string' || typeof event.type !== 'string') return;
        if (!/^[a-zA-Z0-9._-]{1,40}$/.test(event.type) || seenEvents.has(event.id)) return;
        seenEvents.add(event.id);
        if (seenEvents.size > 512) seenEvents.delete(seenEvents.values().next().value);
        const list = eventHandlers.get(event.type);
        if (list) list.forEach(h => { try { h(event); } catch (e) { console.error(e); } });
      };
      myRef.onDisconnect().remove();
      const onConn = s => { if (s.val() === true && !left) { myRef.onDisconnect().remove(); send(); sendMeta(); } };
      db.ref('.info/connected').on('value', onConn);
      const onVal = s => {
        const v = s.val() || {}, next = {};
        for (const id in v) {
          if (id === myId || !v[id] || typeof v[id].j !== 'string') continue;
          try { const p = JSON.parse(v[id].j); if (p && typeof p === 'object') next[id] = others[id] && JSON.stringify(others[id]) === v[id].j ? others[id] : Object.freeze(p); } catch (e) {}
        }
        others = next; fire();
      };
      const EVENT_TTL_MS = 15000;
      // 재접속 시 남아 있는 오래된 이벤트를 정리한다. 진행 중 이벤트는 각 클라이언트가 독립적으로 수신한다.
      eventRef.orderByChild('at').endAt(Date.now() - EVENT_TTL_MS).once('value').then(old => {
        old.forEach(child => child.ref.remove().catch(() => {}));
      }).catch(() => {});
      const onEventValue = s => {
        const event = s.val();
        // 늦게 전달되거나 재접속 후 재생된 클릭 이벤트는 점수에 반영하지 않는다.
        if (event && Number.isFinite(+event.at) && Math.abs(Date.now() - (+event.at)) <= EVENT_TTL_MS && JSON.stringify(event).length <= 8192) dispatchEvent(event);
      };
      roomRef.on('value', onVal);
      eventRef.on('child_added', onEventValue);
      return {
        name,
        presence(patch) {
          for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
          if (!timer) timer = setTimeout(send, 50);
          fire();
          return Promise.resolve();
        },
        peers: () => snap || build(),
        meta(d) { meta = { k: String(d.k || 'word').slice(0, 10), nm: String(d.nm || '').slice(0, 20), h: d.h ? 1 : 0, p: d.p ? 1 : 0, s: d.s ? 1 : 0 }; sendMeta(); },
        onPeers(h) { handlers.push(h); fire(); return () => { handlers = handlers.filter(x => x !== h); }; },
        connected: () => true, onConnection: () => () => {},
        emit(input) {
          if (left) return Promise.reject(new Error('room_closed'));
          try {
            const event = normalizeEvent(input);
            return eventRef.push(event).then(ref => {
              // Firebase 이벤트 노드를 짧게 보관해 DB가 클릭 이벤트로 무한히 커지지 않게 한다.
              setTimeout(() => ref.remove().catch(() => {}), EVENT_TTL_MS);
              return ref.key;
            });
          } catch (e) { return Promise.reject(e); }
        },
        on(type, handler) {
          if (!/^[a-zA-Z0-9._-]{1,40}$/.test(String(type)) || typeof handler !== 'function') throw new Error('invalid_event_subscription');
          const key = String(type), list = eventHandlers.get(key) || [];
          list.push(handler); eventHandlers.set(key, list);
          return () => { const next = (eventHandlers.get(key) || []).filter(x => x !== handler); if (next.length) eventHandlers.set(key, next); else eventHandlers.delete(key); };
        },
        leave() {
          if (left) return Promise.resolve();
          left = true;
          if (timer) clearTimeout(timer);
          roomRef.off('value', onVal); eventRef.off('child_added', onEventValue);
          db.ref('.info/connected').off('value', onConn);
          handlers = []; eventHandlers.clear(); seenEvents.clear();
          lobbyRef.remove().catch(() => {}); lobbyRef.onDisconnect().cancel().catch(() => {});
          return myRef.remove().catch(() => {});
        }
      };
    }
    window.claude = { use: async n => (n === 'room' ? { join } : null) };
    window.NP_LOBBY = {
      watch(cb, onErr) {
        const ref = db.ref('lobby');
        const h = snap => {
          const v = snap.val() || {}, out = [], old = Date.now() - 12 * 3600e3;
          for (const room in v) {
            const m = /^np-([a-z0-9]{4})$/.exec(room);
            if (!m || !v[room]) continue;
            const es = Object.values(v[room]).filter(e => e && typeof e.k === 'string' && !(e.t < old));
            if (!es.length) continue;
            const host = es.find(e => e.h) || es[0];
            out.push({ code: m[1], k: host.k, nm: String(host.nm || ''), n: es.filter(e => e.s).length, playing: es.some(e => e.p), t: Math.min(...es.map(e => +e.t || 0)) });
          }
          out.sort((a, z) => z.t - a.t);
          cb(out);
        };
        ref.on('value', h, e => onErr && onErr(e));
        return () => ref.off('value', h);
      }
    };
  }
}
