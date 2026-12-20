// 로그인 없이 쓰는 온라인 방: 공개 MQTT 서버로 각자의 상태(presence)와 실시간 이벤트를 주고받는다.
window.NP_STANDALONE = true;
{
  const BROKERS = window.NP_BROKERS || [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt'
  ];
  const PREFIX = 'nmpz-party/v1/';
  const STALE_MS = 45000, BEAT_MS = 15000;
  const myId = Math.random().toString(36).slice(2, 12);

  function connectOne(url, topic) {
    return new Promise((resolve, reject) => {
      const c = mqtt.connect(url, {
        clientId: 'np_' + myId + '_' + Math.random().toString(36).slice(2, 6),
        clean: true, connectTimeout: 7000, reconnectPeriod: 2000, keepalive: 20,
        will: { topic, payload: '', retain: true, qos: 0 }
      });
      const t = setTimeout(() => { c.end(true); reject(new Error('timeout')); }, 8000);
      c.once('connect', () => { clearTimeout(t); resolve(c); });
      c.once('error', () => {});
    });
  }

  // 이벤트는 최대 8KB, 타입은 영문/숫자/._- 1~40자만 허용한다.
  function normalizeEvent(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('invalid_event');
    const type = String(input.type || '');
    if (!/^[a-zA-Z0-9._-]{1,40}$/.test(type)) throw new Error('invalid_event_type');
    const data = input.data == null ? null : input.data;
    const event = { v: 1, id: myId + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), type, from: myId, at: Date.now(), data };
    const raw = JSON.stringify(event);
    if (raw.length > 8192) throw new Error('event_too_large');
    return { event, raw };
  }

  async function join(name) {
    const base = PREFIX + name + '/', myTopic = base + myId, eventTopic = base + '_events';
    let client = null;
    for (const url of BROKERS) {
      try { client = await connectOne(url, myTopic); break; } catch (e) { /* 다음 서버 */ }
    }
    if (!client) throw new Error('upstream_error');

    let mine = {}, others = {}, handlers = [], eventHandlers = new Map(), seenEvents = new Set();
    let snap = null, left = false, sendTimer = 0;
    const self = () => ({ peer: myId, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: Object.freeze({ ...mine }), updatedAt: Date.now() });
    const build = () => {
      snap = Object.freeze([self()].concat(Object.keys(others).sort().map(id => ({
        peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: others[id].p, updatedAt: others[id].seen
      }))));
      return snap;
    };
    let fireQueued = false;
    const fire = () => {
      if (fireQueued) return; fireQueued = true;
      setTimeout(() => { fireQueued = false; if (left) return; const p = build(); handlers.forEach(h => { try { h({ peers: p, joined: [], left: [], updated: [] }); } catch (e) { console.error(e); } }); }, 0);
    };
    const send = () => {
      if (left || !client) return;
      client.publish(myTopic, JSON.stringify({ p: mine }), { retain: true, qos: 0 });
    };
    const sendSoon = () => { if (sendTimer) return; sendTimer = setTimeout(() => { sendTimer = 0; send(); }, 40); };
    const dispatchEvent = event => {
      if (!event || event.v !== 1 || typeof event.id !== 'string' || typeof event.type !== 'string') return;
      if (!/^[a-zA-Z0-9._-]{1,40}$/.test(event.type) || seenEvents.has(event.id)) return;
      seenEvents.add(event.id);
      if (seenEvents.size > 512) seenEvents.delete(seenEvents.values().next().value);
      const list = eventHandlers.get(event.type);
      if (list) list.forEach(h => { try { h(event); } catch (e) { console.error(e); } });
    };

    client.on('message', (topic, buf) => {
      if (topic === eventTopic) {
        try {
          const raw = buf.toString();
          if (raw.length <= 8192) dispatchEvent(JSON.parse(raw));
        } catch (e) { /* 잘못된 이벤트 무시 */ }
        return;
      }
      if (!topic.startsWith(base)) return;
      const id = topic.slice(base.length);
      if (!id || id === myId || id.includes('/') || id === '_events') return;
      const txt = buf.toString();
      if (!txt) { if (others[id]) { delete others[id]; fire(); } return; }
      try {
        const m = JSON.parse(txt);
        if (m && typeof m.p === 'object' && m.p) { others[id] = { p: Object.freeze(m.p), seen: Date.now() }; fire(); }
      } catch (e) { /* 깨진 메시지는 무시 */ }
    });
    const subscribe = () => { client.subscribe([base + '+', eventTopic]); send(); };
    client.on('connect', subscribe);
    client.subscribe([base + '+', eventTopic]);

    const beat = setInterval(send, BEAT_MS);
    const sweep = setInterval(() => {
      const now = Date.now(); let ch = false;
      for (const id in others) if (now - others[id].seen > STALE_MS) { delete others[id]; ch = true; }
      if (ch) fire();
    }, 5000);
    const bye = () => { try { client.publish(myTopic, '', { retain: true, qos: 0 }); } catch (e) {} };
    addEventListener('pagehide', bye);

    return {
      name,
      presence(patch) {
        for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
        sendSoon(); fire();
        return Promise.resolve();
      },
      peers: () => snap || build(),
      onPeers(h) { handlers.push(h); fire(); return () => { handlers = handlers.filter(x => x !== h); }; },
      connected: () => !!client && client.connected,
      onConnection(h) { const yes = () => h(true), no = () => h(false); client.on('connect', yes); client.on('offline', no); return () => { client.off('connect', yes); client.off('offline', no); }; },
      emit(input) {
        if (left) return Promise.reject(new Error('room_closed'));
        try {
          const { event, raw } = normalizeEvent(input);
          client.publish(eventTopic, raw, { retain: false, qos: 1 }, err => {});
          return Promise.resolve(event.id);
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
        bye(); left = true; clearInterval(beat); clearInterval(sweep);
        if (sendTimer) clearTimeout(sendTimer);
        handlers = []; eventHandlers.clear(); seenEvents.clear();
        removeEventListener('pagehide', bye);
        setTimeout(() => client.end(), 300);
        return Promise.resolve();
      }
    };
  }

  const ns = { join };
  window.claude = { use: async n => (n === 'room' ? ns : null) };
}
