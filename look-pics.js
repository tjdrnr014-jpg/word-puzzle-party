// 캐릭터에 넣은 사진. 캐릭터 코드에는 사진 번호만 있고 (avatar.js 의 getX), 그림은 여기서 번호로 찾는다.
//   내 사진: 이 브라우저의 nmpz:pic:<번호>
//   친구에게 보일 사진: np-0005/p/<번호 10글자 + 조각 0~3> { j 조각, t 시각 }. 방에 보내는 글은 6000자까지라서 조각으로 나눈다
// 번호는 그림 내용으로 만들어서(SHA-256) 다른 그림으로 바꿔치기하면 보이지 않는다. 캐릭터에서 사진을 빼면 서버에서도 지운다.
(function () {
  'use strict';
  const AV = window.AV, ROOM = 'rooms/np-0005/p/', CUT = 5600, PARTS = 4, MAX = CUT * PARTS, KEY = 'nmpz:pic:';
  const OK = /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+=*$/;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch {} } };
  const mem = new Map(), wait = new Map(); // 번호 → 그림, 번호 → 받는 중인 약속
  const good = u => typeof u === 'string' && u.length <= MAX && OK.test(u);
  async function idOf(u) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u))); let n = 0n;
    for (let i = 0; i < 8; i++) n = n * 256n + BigInt(h[i]);
    return (n % 36n ** 10n).toString(36).padStart(10, '0');
  }
  const idsOf = code => { const o = typeof code === 'string' ? AV.dec(code) : code; return o && o.x ? [...new Set(Object.values(AV.getX(o.x).pics).map(q => q.id))] : []; };
  const local = id => { const u = ls.get(KEY + id); return good(u) ? u : ''; };
  let db = null;
  const open = () => {
    if (db) return db;
    const cfg = window.NP_FIREBASE; if (!cfg || !window.firebase) throw new Error('none');
    return db = firebase.database(firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg));
  };
  const inTime = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 10000))]);
  const fetchOne = async id => {
    const l = await inTime(Promise.all(Array.from({ length: PARTS }, (_, i) => open().ref(ROOM + id + i).once('value')))), u = l.map(s => { const v = s.val(); return v && typeof v.j === 'string' ? v.j : ''; }).join('');
    return good(u) && await idOf(u) === id ? u : '';
  };
  const show = (id, u) => document.querySelectorAll(`image[data-pic="${id}"]`).forEach(e => e.setAttribute('href', u));
  // 그림을 구한다. 못 구하면 30초 뒤에야 다시 물어본다
  function get(id) {
    if (mem.has(id)) return Promise.resolve(mem.get(id));
    const u = local(id); if (u) { mem.set(id, u); return Promise.resolve(u); }
    if (!wait.has(id)) wait.set(id, fetchOne(id).catch(() => '').then(v => { if (v) { if (mem.size > 60) mem.delete(mem.keys().next().value); mem.set(id, v); wait.delete(id); show(id, v); } else setTimeout(() => wait.delete(id), 30000); return v; }));
    return wait.get(id);
  }
  // avatar.js 가 그릴 때 부른다. 아직 없으면 빈칸을 주고, 받는 대로 화면의 빈칸을 채운다
  AV.picUrl = id => { if (mem.has(id)) return mem.get(id); get(id); return local(id); };
  // 그림판에 옮겨 그릴 때(bishi-art.js, 그림 저장): 빈칸을 먼저 채운다
  async function fill(svg) { for (const id of new Set([...svg.matchAll(/data-pic="([0-9a-z]{10})"/g)].map(m => m[1]))) { const u = await get(id); svg = svg.replaceAll(`data-pic="${id}" href=""`, `data-pic="${id}" href="${u}"`); } return svg; }
  async function add(u) { if (!good(u)) throw new Error('bad'); const id = await idOf(u); mem.set(id, u); if (!ls.set(KEY + id, u)) throw new Error('full'); return id; }

  // 서버에 있는 내 사진을 지금 캐릭터와 맞춘다: 없으면 올리고, 안 쓰면 지운다
  const sent = () => { try { const l = JSON.parse(ls.get('nmpz:picsUp') || '[]'); return Array.isArray(l) ? l.filter(x => /^[0-9a-z]{10}$/.test(x)) : []; } catch { return []; } };
  async function put(id) {
    const u = local(id); if (!u) return false;
    if (await fetchOne(id) === u) return true;
    const up = {}; for (let i = 0; i < PARTS; i++) { const j = u.slice(i * CUT, (i + 1) * CUT); up[id + i] = j ? { j, t: firebase.database.ServerValue.TIMESTAMP } : null; }
    await inTime(Promise.all(Object.keys(up).map(k => open().ref(ROOM + k).set(up[k])))); return true;
  }
  async function sync(code) {
    const now = idsOf(code), was = sent(); if (!now.length && !was.length) return true;
    ls.set('nmpz:picsUp', JSON.stringify([...new Set(was.concat(now.filter(local)))]));
    let ok = true;
    for (const id of now) try { await put(id); } catch { ok = false; }
    const left = now.filter(local);
    for (const id of was) if (!now.includes(id)) try { await inTime(Promise.all(Array.from({ length: PARTS }, (_, i) => open().ref(ROOM + id + i).remove()))); } catch { ok = false; left.push(id); }
    ls.set('nmpz:picsUp', JSON.stringify(left)); return ok;
  }
  // 휴대폰이 받아 간 사진은 이제 휴대폰이 맡는다 (여기서 지우지 않는다)
  const given = code => { const l = idsOf(code); ls.set('nmpz:picsUp', JSON.stringify(sent().filter(x => !l.includes(x)))); };
  // 다른 기기에서 받은 캐릭터의 사진을 이 브라우저에도 둔다
  async function keep(code) { let ok = true; for (const id of idsOf(code)) { const u = await get(id); if (!u || !ls.set(KEY + id, u)) ok = false; } ls.set('nmpz:picsUp', JSON.stringify([...new Set(sent().concat(idsOf(code)))])); return ok; }
  // 어디에도 쓰지 않는 사진을 이 브라우저에서 지운다
  function tidy(codes) { const use = new Set(codes.flatMap(idsOf)); try { Object.keys(localStorage).filter(k => k.startsWith(KEY) && !use.has(k.slice(KEY.length))).forEach(ls.del); } catch {} }
  window.LookPics = { MAX, good, get, add, fill, sync, keep, given, tidy, idsOf };
})();
