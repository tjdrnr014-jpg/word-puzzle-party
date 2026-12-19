// 로그인 없이 쓰는 온라인 방: 공개 MQTT 서버로 각자의 상태(presence)를 주고받는다.
// game.js가 쓰는 claude.use('room')과 같은 모양(join → presence / onPeers / leave)을 흉내 낸다.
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

  async function join(name) {
    const base = PREFIX + name + '/', myTopic = base + myId;
    let client = null;
    for (const url of BROKERS) {
      try { client = await connectOne(url, myTopic); break; } catch (e) { /* 다음 서버 */ }
    }
    if (!client) throw new Error('upstream_error');

    let mine = {}, others = {}, handlers = [], snap = null, left = false, sendTimer = 0;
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

    client.on('message', (topic, buf) => {
      const id = topic.slice(base.length);
      if (!id || id === myId || id.includes('/')) return;
      const txt = buf.toString();
      if (!txt) { if (others[id]) { delete others[id]; fire(); } return; }
      try {
        const m = JSON.parse(txt);
        if (m && typeof m.p === 'object' && m.p) { others[id] = { p: Object.freeze(m.p), seen: Date.now() }; fire(); }
      } catch (e) { /* 깨진 메시지는 무시 */ }
    });
    client.on('connect', () => { client.subscribe(base + '+'); send(); }); // 다시 연결될 때
    client.subscribe(base + '+');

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
      onConnection(h) { client.on('connect', () => h(true)); client.on('offline', () => h(false)); return () => {}; },
      emit: () => Promise.resolve(), on: () => () => {},
      leave() {
        if (left) return Promise.resolve();
        bye(); left = true; clearInterval(beat); clearInterval(sweep);
        removeEventListener('pagehide', bye);
        setTimeout(() => client.end(), 300);
        return Promise.resolve();
      }
    };
  }

  const ns = { join };
  window.claude = { use: async n => (n === 'room' ? ns : null) };
}
