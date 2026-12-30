// 우리의 게임 알림 서버 (Cloudflare Worker). 사이트를 닫아 둔 친구의 휴대폰으로 알림을 보낸다.
// 이 글을 바로 붙여 넣지 말고, 사이트의 관리자 화면 → 휴대폰 알림 → [코드 복사]를 쓴다. 그때 아래 KEY 에 비밀 열쇠가 들어간다.
// 열쇠가 들어간 코드는 Cloudflare 에만 붙여 넣고 다른 곳에 올리지 않는다.
const KEY = '__KEY__';
const SITE = 'https://tjdrnr014-jpg.github.io';
const DB = 'https://word-puzzle-party-default-rtdb.asia-southeast1.firebasedatabase.app';
const SUBS = 'rooms/np-0002/p'; // 알림을 허용한 기기들 (push.js 가 적는다)
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//i;

const enc = new TextEncoder();
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...l) => { const r = new Uint8Array(l.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of l) { r.set(a, i); i += a.length; } return r; };
const okUid = u => /^u[a-z0-9]{10}$/.test(u);
const [KD, KX, KY] = KEY.split('.');
const publicKey = () => join(new Uint8Array([4]), raw(KX), raw(KY));

const db = async path => { const r = await fetch(`${DB}/${path}.json`); return r.ok ? r.json() : null; };
const parse = s => { try { return JSON.parse(s); } catch { return null; } };
const subOf = v => { const s = v && parse(v.j); return s && HOSTS.test(s.e) ? s : null; };

// 누가 보내는지 알리는 서명. 같은 곳에는 한동안 다시 쓴다
const signed = new Map();
async function auth(origin) {
  const now = Math.floor(Date.now() / 1000), was = signed.get(origin);
  if (was && was.exp - now > 3600) return was.v;
  const exp = now + 12 * 3600, key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: KD, x: KX, y: KY }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const body = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(enc.encode(JSON.stringify({ aud: origin, exp, sub: SITE })));
  const v = `vapid t=${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)))}, k=${b64(publicKey())}`;
  signed.set(origin, { exp, v });
  return v;
}
// 받는 기기만 풀 수 있게 잠근다 (RFC 8291, aes128gcm)
async function seal(text, sub) {
  const theirs = raw(sub.p), pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), pub = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, pair.privateKey, 256));
  const ikm = await hkdf(raw(sub.a), shared, join(enc.encode('WebPush: info\0'), theirs, mine), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, data);
}
// 보내고 결과 번호를 돌려준다. 201 이면 보냈다, 404·410 은 알림을 끈 기기라서 목록에서 지운다
async function push(uid, sub, msg) {
  try {
    const r = await fetch(sub.e, { method: 'POST', body: await seal(JSON.stringify(msg), sub), headers: { Authorization: await auth(new URL(sub.e).origin), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '259200', Urgency: 'high' } });
    if (r.status === 404 || r.status === 410) await fetch(`${DB}/${SUBS}/${uid}.json`, { method: 'DELETE' });
    return r.status;
  } catch { return 0; }
}

// 메시지: 편지함에 정말 있는 편지만 알린다. 접속해 있는 사람은 바로 받아서 편지가 없어지므로 알림이 두 번 가지 않는다
async function letters(list) {
  await new Promise(r => setTimeout(r, 2500));
  await Promise.all(list.slice(0, 8).map(async x => {
    if (!Array.isArray(x) || !okUid(x[0]) || !/^[a-z0-9]{12}$/.test(x[1])) return;
    const v = await db(`rooms/np-1${x[0].slice(1, 4)}/p/${x[1]}`), m = v && parse(v.j);
    if (!m || m.to !== x[0] || !okUid(m.f) || Date.now() - v.t > 120000) return;
    const sub = subOf(await db(`${SUBS}/${x[0]}`));
    if (sub) await push(x[0], sub, { h: `${String(m.n || '친구').slice(0, 8)}님의 메시지`, b: m.k === 't' ? String(m.x || '').slice(0, 200) : '이모티콘을 보냈어요', go: m.f });
  }));
}
// 관리자 소식: 방금(5분 안에) 올라온 것만 모두에게. 소식은 관리자만 쓸 수 있는 자리에 있다
const told = new Set();
async function news(from) {
  const v = await db('orders/notice'), n = (v && parse(v.j) || [])[0];
  if (!n || Date.now() - n.t > 300000 || told.has(n.id)) return;
  told.add(n.id);
  const [subs, people] = await Promise.all([db(SUBS), db('people')]);
  const to = Object.keys(subs || {}).filter(id => okUid(id) && id !== from && !(people && people[id] && people[id].x)).slice(0, 30);
  await Promise.all(to.map(id => { const s = subOf(subs[id]); return s && push(id, s, { h: String(n.h).slice(0, 30), b: String(n.b || '관리자가 소식을 보냈어요').slice(0, 300), go: 'news' }); }));
}
// 음성 채팅에서 바로 연결되지 않는 사람을 이어 주는 중계 서버(Cloudflare TURN)의 4시간짜리 열쇠.
// Worker 설정에 TURN_ID 와 TURN_KEY 를 넣었을 때만, 음성 채팅이 켜져 있을 때 들어올 수 있는 사람에게만 준다
async function ice(uid, env) {
  if (!env.TURN_ID || !env.TURN_KEY || !okUid(uid)) return [];
  const [on, seat] = await Promise.all([db('orders/voice/m'), db(`people/${uid}/s`)]);
  if (on !== 1 || !seat) return [];
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_ID.trim())}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: 'Bearer ' + env.TURN_KEY.trim(), 'Content-Type': 'application/json' }, body: '{"ttl":14400}' });
  const o = r.ok ? await r.json() : null;
  // 53번은 브라우저가 막아서 기다리기만 하게 된다
  return (o && [].concat(o.iceServers || []) || []).map(s => ({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length);
}
const tested = new Map();
async function test(uid) {
  if (!okUid(uid)) return 0;
  if (Date.now() - (tested.get(uid) || 0) < 5000) return 429;
  tested.set(uid, Date.now());
  const sub = subOf(await db(`${SUBS}/${uid}`));
  return sub ? push(uid, sub, { h: '알림이 잘 와요!', b: '이제 앱을 닫아 두어도 메시지가 오면 알려 드려요.', go: 'msg' }) : 0;
}

export default {
  async fetch(req, env, ctx) {
    const from = req.headers.get('Origin'), path = new URL(req.url).pathname, cors = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store' };
    const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
    if (!KY) return new Response('비밀 열쇠가 없어요. 사이트의 관리자 화면 → 휴대폰 알림에서 [코드 복사]를 눌러 다시 붙여 넣어 주세요.', { headers: { 'Content-Type': 'text/plain;charset=utf-8', ...cors } });
    if (path === '/key') return say({ key: b64(publicKey()) });
    if (req.method !== 'POST') return new Response('알림 서버가 켜져 있어요. 이 주소를 복사해서 사이트의 관리자 화면 → 휴대폰 알림에 붙여 넣어 주세요.', { headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
    if (from !== SITE) return say({ ok: false }, 403);
    const q = parse((await req.text()).slice(0, 2000)) || {};
    if (path === '/send' && Array.isArray(q.to)) { ctx.waitUntil(letters(q.to)); return say({ ok: true }); }
    if (path === '/news') { ctx.waitUntil(news(q.from)); return say({ ok: true }); }
    if (path === '/ice') return say({ iceServers: await ice(q.u, env).catch(() => []) });
    if (path === '/test') return say({ status: await test(q.to) });
    return say({ ok: false }, 404);
  }
};
