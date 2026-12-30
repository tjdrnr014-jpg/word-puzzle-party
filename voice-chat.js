// 말로 이야기하는 음성 채팅. 게임 방 안('room')과, 방 밖에서도 되는 첫 화면의 수다방('lounge') 두 곳이 있고 한 번에 한 곳만 참여한다. 자세한 설명은 README '음성 채팅'
//   목소리는 브라우저끼리 바로 오간다(WebRTC). 서버에 저장하지 않는다.
//   orders/voice { m: 1 켜짐 | 0 꺼짐 } 관리자만 켤 수 있다. 없으면 꺼진 것이다.
//   방에서 presence.vc { i 이번 참여 번호, t 참여한 시각, m 마이크 켬 }, 연결 정보는 방 이벤트 'vc' 로 주고받는다.
//   수다방은 rooms/np-0003 자리를 쓴다. 0으로 시작하는 방 코드는 만들어지지 않는다. 게임 방에 들어가도 끊기지 않는다.
//     두 사람 중 접속 번호가 앞선 쪽이 먼저 건다(offer). 끊기면 그쪽이 다시 건다.
(function () {
  'use strict';
  const MAX = 4, ICE_KEEP = 3 * 3600e3, GONE_MS = 8000, LOUNGE = 'np-0003';
  const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  const kakao = /KAKAOTALK/i.test(navigator.userAgent);
  const rnd = () => Math.random().toString(36).slice(2, 10);
  let A, db = null, on = false, known = false, told = null;
  let me = null; // 참여 중 { where 'room' | 'lounge', peers 수다방 사람들, i, t, room, mic, track, off 이벤트 끊기, timer }
  let seen = [], watch = null; // 수다방에 참여하지 않았을 때 보이는 사람들
  let busy = false, err = '', needTap = false, ice = { t: 0, l: [] };
  const links = new Map(), hush = new Set(), talking = new Set(), heardAt = new Map(); // heardAt 마지막으로 소리가 난 때 · links 접속 번호 → { vid, pc, c, el, sender, at, tries, bad, gone }

  const O = () => A.O();
  const can = () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const vcOf = p => { const v = p.presence.vc; return v && typeof v === 'object' && typeof v.i === 'string' && v.i.length < 20 && Number.isFinite(+v.t) ? v : null; };
  const peersOf = w => w === 'lounge' ? me && me.where === w ? me.peers : seen : O() ? O().peers : [];
  const members = w => peersOf(w).filter(vcOf).sort((a, z) => vcOf(a).t - vcOf(z).t || (a.peer < z.peer ? -1 : 1));
  const nameOf = p => String(p.presence.n || '친구').slice(0, 8);
  const myId = () => { const p = me && peersOf(me.where).find(p => p.sameTab); return p ? p.peer : ''; };
  const mine = () => ({ i: me.i, t: me.t, m: me.mic ? 1 : 0 });
  const presence = () => me && me.where === 'room' ? mine() : null; // 게임 방에 알리는 것
  function push() { if (me && me.where === 'lounge') me.room.presence({ n: A.name(), vc: mine() }).catch(() => {}); else if (O()) A.push(); }

  // ---------- 마이크 ----------
  async function openMic() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    return s.getAudioTracks()[0];
  }
  function micSay(e) {
    const n = e && e.name;
    if (kakao) return '카카오톡 안에서는 마이크가 안 될 수 있어요. 크롬이나 사파리에서 열어 주세요. (새 기기로 세어져 자리를 하나 더 써요)';
    if (n === 'NotAllowedError' || n === 'SecurityError') return '마이크가 막혀 있어요. 주소창 왼쪽 그림을 눌러 Microphone(마이크)을 Allow(허용)로 바꿔 주세요.';
    if (n === 'NotFoundError') return '마이크를 찾지 못했어요. 듣기만 할 수 있어요.';
    if (n === 'NotReadableError') return '다른 앱이 마이크를 쓰고 있어요. 통화를 끊고 다시 눌러 주세요.';
    return '마이크를 켜지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  }
  function useTrack(track) {
    me.track = track; me.mic = true;
    track.onended = () => { if (me && me.track === track) { me.track = null; me.mic = false; carry(); push(); paint(); } }; // 전화가 오거나 마이크를 뺐을 때
    carry();
  }
  const carry = () => links.forEach(l => { if (l.sender) l.sender.replaceTrack(me.track).catch(() => {}); });

  // ---------- 참여 · 나가기 ----------
  // track 은 다른 곳에서 옮겨 올 때 쓰던 마이크
  async function join(mic, where, track = null) {
    const o = O(), far = where === 'lounge';
    if (busy || me || !on || !far && (!o || !o.room)) { if (track) track.stop(); return; }
    if (!can()) { err = kakao ? micSay() : '이 브라우저는 음성 채팅을 할 수 없어요. 크롬이나 사파리에서 열어 주세요.'; return paint(); }
    if (members(where).length >= MAX) { if (track) track.stop(); err = `음성 채팅은 ${MAX}명까지 할 수 있어요.`; return paint(); }
    busy = true; err = ''; paint();
    try { if (mic && !track) track = await openMic(); } catch (e) { console.warn('mic', e); err = micSay(e); busy = false; return paint(); }
    await loadIce();
    let room = o && o.room;
    if (far) { try { room = await A.ns().join(LOUNGE); } catch (e) { console.warn('voice', e); err = '수다방에 들어가지 못했어요. 잠시 뒤 다시 눌러 주세요.'; room = null; } }
    busy = false;
    if (!on || !room || !far && O() !== o) { track && track.stop(); if (far && room) room.leave(); return paint(); } // 기다리는 사이 방을 나갔거나 관리자가 껐다
    me = { where, peers: [], i: rnd(), t: Date.now(), room, mic: false, track: null };
    me.off = room.on('vc', heard);
    if (far) { const m = me; room.onPeers(c => { if (me === m) { m.peers = c.peers; sync(); } }); m.peers = room.peers(); }
    me.timer = setInterval(tick, 250);
    if (track) useTrack(track);
    if (far) A.store.set('lounge', 1); // 나가기를 누를 때까지 다음 접속에도 다시 들어간다
    push(); sync(); paint();
  }
  // 지난번에 수다방에 있었으면 다시 들어간다. 모르는 사이 말소리가 나가지 않게 마이크는 늘 끈 채로
  async function back(n = 0) {
    if (!on || me || busy || !can() || !A.store.get('lounge', 0)) return;
    if (!A.ns()) { if (n < 30) setTimeout(back, 1000, n + 1); return; }
    if (members('lounge').length >= MAX) return A.toast('수다방이 꽉 차서 이번에는 들어가지 못했어요', 'info');
    await join(false, 'lounge');
    if (me && me.where === 'lounge') A.toast('☕ 수다방에 다시 들어왔어요. 마이크는 꺼져 있어요', 'info');
    else if (on && !me && n < 30) { err = ''; paint(); setTimeout(back, 10000, n + 10); }
  }
  function stop(keep) { // keep 이면 마이크를 끄지 않고 돌려준다
    const m = me; if (!m) return null;
    me = null; clearInterval(m.timer); m.off();
    if (m.track) { m.track.onended = null; if (!keep) m.track.stop(); }
    [...links.keys()].forEach(drop); talking.clear(); heardAt.clear(); hush.clear(); needTap = false;
    if (m.where === 'lounge') m.room.leave(); else if (O()) A.push();
    paint();
    return m.track;
  }
  // 수다방에서 이야기하다가 지금 있는 게임 방의 음성 채팅으로 옮긴다
  function move() { if (busy || !me || !O()) return; if (members('room').length >= MAX) { err = '이 방의 음성 채팅이 꽉 찼어요.'; return paint(); } const mic = me.mic, t = stop(mic); err = ''; join(mic, 'room', mic ? t : null); }
  async function flip() { // 마이크 켜기 · 끄기
    const m = me; if (!m || busy) return;
    err = '';
    if (m.mic) { m.mic = false; m.track.enabled = false; }
    else if (m.track) { m.mic = true; m.track.enabled = true; }
    else {
      busy = true; paint();
      let t = null; try { t = await openMic(); } catch (e) { console.warn('mic', e); err = micSay(e); }
      busy = false;
      if (me !== m) { t && t.stop(); return paint(); }
      if (t) useTrack(t);
    }
    push(); paint();
  }

  // ---------- 연결 ----------
  async function loadIce() { // 바로 연결되지 않는 사람을 위한 중계 서버. 없으면 바로 연결만 해 본다
    if (Date.now() - ice.t < ICE_KEEP) return;
    const l = await PushUI.ice(); if (l.length) ice = { t: Date.now(), l };
  }
  function drop(id) { const l = links.get(id); if (!l) return; links.delete(id); talking.delete(id); hang(l); if (l.el) { l.el.srcObject = null; l.el.remove(); } }
  function hang(l) { if (l.pc) { l.pc.ontrack = l.pc.onconnectionstatechange = null; l.pc.close(); } l.pc = l.sender = null; }
  function link(id, vid) {
    let l = links.get(id);
    if (l && l.vid !== vid) { drop(id); l = null; } // 나갔다가 다시 참여했다
    if (!l) links.set(id, l = { vid, pc: null, c: '', el: null, sender: null, at: 0, tries: 0, bad: 0, gone: 0 });
    return l;
  }
  function dial(id, l, c) {
    hang(l);
    const pc = l.pc = new RTCPeerConnection({ iceServers: STUN.concat(ice.l) });
    l.c = c; l.at = Date.now(); l.bad = 0;
    pc.ontrack = e => {
      if (!l.el) { l.el = document.createElement('audio'); l.el.autoplay = true; l.el.setAttribute('playsinline', ''); l.el.hidden = true; document.body.appendChild(l.el); }
      l.el.srcObject = new MediaStream([e.track]); l.el.muted = hush.has(id); play(l);
    };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'connected') { l.tries = 0; l.bad = 0; } else if (s === 'failed') l.bad = 1; else if (s === 'disconnected') l.bad = Date.now(); paint(); };
    return pc;
  }
  const play = l => l.el.play().catch(e => { if (e.name === 'NotAllowedError') { needTap = true; paint(); } });
  addEventListener('pointerdown', () => { if (needTap) { needTap = false; links.forEach(l => l.el && play(l)); paint(); } }, true);
  // 주소를 다 찾을 때까지 잠깐 기다렸다가 한 번에 보낸다
  const found = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
  const tell = (id, l, k, pc) => me.room.emit({ type: 'vc', data: { to: id, k, c: l.c, a: me.i, b: l.vid, sdp: pc.localDescription.sdp } });
  async function call(id, l) {
    l.tries++;
    const pc = dial(id, l, rnd());
    try {
      l.sender = pc.addTransceiver(me.track || 'audio', { direction: 'sendrecv' }).sender;
      await pc.setLocalDescription(await pc.createOffer()); await found(pc);
      if (l.pc === pc && me) await tell(id, l, 'o', pc);
    } catch (e) { if (l.pc === pc) console.warn('voice', e); }
  }
  async function heard(e) {
    const d = e.data, id = String(e.from);
    if (!me || !d || d.to !== myId() || d.b !== me.i || typeof d.sdp !== 'string' || typeof d.a !== 'string' || typeof d.c !== 'string') return;
    try {
      if (d.k === 'o' && id < myId()) {
        const l = link(id, d.a), pc = dial(id, l, d.c);
        await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        if (l.pc !== pc) return;
        const tr = pc.getTransceivers()[0]; tr.direction = 'sendrecv'; l.sender = tr.sender;
        await tr.sender.replaceTrack(me ? me.track : null);
        await pc.setLocalDescription(await pc.createAnswer()); await found(pc);
        if (l.pc === pc && me) await tell(id, l, 'a', pc);
      } else if (d.k === 'a') {
        const l = links.get(id);
        if (l && l.pc && l.vid === d.a && l.c === d.c && l.pc.signalingState === 'have-local-offer') await l.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
      }
    } catch (x) { console.warn('voice', x); }
  }
  // 방 사람들이 바뀔 때마다 부른다
  function sync() {
    if (!A) return;
    const o = O(), all = members(me ? me.where : 'room'), self = myId();
    if (me && me.where === 'room' && (!o || o.room !== me.room)) return stop();
    if (!me) {
      if (on && o && told !== o.room && all.length) { told = o.room; A.toast(`🎤 ${nameOf(all[0])}님이 음성 채팅 중이에요. 채팅 단추를 누르면 같이할 수 있어요`, 'info'); }
      return paint();
    }
    const spot = all.findIndex(p => p.peer === self);
    if (spot >= MAX) { stop(); err = `음성 채팅은 ${MAX}명까지 할 수 있어요.`; return paint(); } // 동시에 눌렀을 때 늦은 사람
    const live = new Set();
    all.slice(0, MAX).forEach(p => {
      if (p.peer === self) return;
      live.add(p.peer);
      const l = link(p.peer, vcOf(p).i); l.gone = 0;
      if (!l.pc && self && self < p.peer) call(p.peer, l);
    });
    // 인터넷이 잠깐 흔들려 목록에서 빠진 사람은 조금 기다린다
    links.forEach((l, id) => { if (!live.has(id) && !l.gone) l.gone = Date.now(); });
    paint();
  }
  // 지난번에 본 뒤로 오간 소리의 평균 크기로 말하는지 가린다. way 'in' 그 사람의 목소리 | 'out' 내 마이크
  async function loud(l, way) {
    const pc = l.pc, type = way === 'in' ? 'inbound-rtp' : 'media-source'; let y = false;
    (await pc.getStats()).forEach(s => {
      if (s.type !== type || !(s.totalSamplesDuration >= 0)) return;
      const k = '_' + way, was = pc[k]; pc[k] = { e: s.totalAudioEnergy, d: s.totalSamplesDuration };
      const d = was ? s.totalSamplesDuration - was.d : 0;
      if (d > 0) y = Math.sqrt(Math.max(0, s.totalAudioEnergy - was.e) / d) > 0.01;
    });
    return y;
  }
  function tick() {
    const now = Date.now(), self = myId();
    links.forEach((l, id) => {
      if (l.gone && now - l.gone > GONE_MS) return drop(id);
      if (l.gone || !l.pc || self > id || l.pc.connectionState === 'connected') return;
      const late = now - l.at > 10000 + Math.min(l.tries, 5) * 4000;
      if (late || l.bad === 1 && now - l.at > 3000 * l.tries || l.bad > 1 && now - l.bad > 6000) loadIce().then(() => { if (me && links.get(id) === l && l.at < now) call(id, l); });
    });
    const who = new Set(), hit = id => heardAt.set(id, Date.now()); // 말 사이의 짧은 틈에 표시가 깜박이지 않게 조금 이어 준다
    const any = me.mic && [...links.values()].find(l => l.sender && l.pc.connectionState === 'connected');
    if (any) loud(any, 'out').then(y => { if (y) hit(self); }, () => {});
    if (me.mic && now - (heardAt.get(self) || 0) < 700) who.add(self);
    members(me.where).forEach(p => {
      const l = links.get(p.peer), r = l && l.pc && vcOf(p).m && l.pc.getReceivers()[0];
      if (r) loud(l, 'in').then(y => { if (y) hit(p.peer); }, () => {});
      if (vcOf(p).m && now - (heardAt.get(p.peer) || 0) < 700) who.add(p.peer);
    });
    if (who.size !== talking.size || [...who].some(x => !talking.has(x))) { talking.clear(); who.forEach(x => talking.add(x)); glow(); }
  }

  // ---------- 화면 (채팅 창 맨 위, 채팅 단추의 표시) ----------
  // here 는 그리는 자리: 'room' 채팅 창 | 'lounge' 수다방 창. 이미 참여 중이면 참여한 곳을 보여 준다
  function html(here) {
    if (!on || here === 'room' && !O()) return '';
    const w = me ? me.where : here, self = myId(), all = members(w), full = !me && all.length >= MAX, dis = busy || full ? ' disabled' : '';
    const row = p => {
      const mine = p.peer === self, l = links.get(p.peer), ok = mine || l && l.pc && l.pc.connectionState === 'connected';
      const st = me && !ok ? (l && l.tries > 2 ? '연결이 안 돼요' : '연결 중…') : vcOf(p).m ? '🎤' : '듣는 중';
      const tag = mine || !me ? 'span' : 'button';
      return `<${tag} class="vc-p" data-vp="${A.esc(p.peer)}"${tag === 'button' ? ` data-vc="hush" aria-label="${A.esc(nameOf(p))} 소리 ${hush.has(p.peer) ? '켜기' : '끄기'}"` : ''}><b>${A.esc(mine ? '나' : nameOf(p))}</b><small>${st}</small>${tag === 'button' ? `<i>${hush.has(p.peer) ? '🔇' : '🔊'}</i>` : ''}</${tag}>`;
    };
    return `<div class="vc-in" data-w="${here}">${here === 'room' && w === 'lounge' ? '<p class="vc-where">☕ 수다방에서 이야기하는 중<button data-vc="move">이 방으로 옮기기</button></p>' : ''}${all.length ? `<div class="vc-list">${all.map(row).join('')}</div>` : ''}
      <div class="vc-btns">${me ? `<button class="vc-b ${me.mic ? 'live' : 'go'}" data-vc="mic"${busy ? ' disabled' : ''}>${me.mic ? '🎤 마이크 끄기' : '🎤 마이크 켜기'}</button><button class="vc-b" data-vc="out">나가기</button>`
        : `<button class="vc-b go" data-vc="talk"${dis}>${busy ? '연결 중…' : full ? '음성 채팅이 꽉 찼어요' : '🎤 말하며 하기'}</button><button class="vc-b" data-vc="hear"${dis}>듣기만</button>`}</div>
      ${err ? `<p class="vc-err" role="alert">${A.esc(err)}</p>` : needTap ? '<p class="vc-err">화면을 한 번 누르면 소리가 나와요.</p>' : ''}</div>`;
  }
  function glow() {
    document.querySelectorAll('[data-vp]').forEach(e => e.classList.toggle('say', talking.has(e.dataset.vp)));
    const b = document.getElementById('chatOpen');
    if (b) b.classList.toggle('vc-say', talking.size > 0);
  }
  // 첫 화면의 수다방 한 줄
  function row() {
    if (!on) return '';
    const all = members('lounge'), self = myId(), inn = me && me.where === 'lounge';
    return `<div class="vc-row${all.length ? ' on' : ''}"><button class="vc-who" data-vc="open"><b>☕ 수다방</b><small>${needTap && inn ? '누르면 소리가 나요' : all.length ? all.map(p => `<span data-vp="${A.esc(p.peer)}">${A.esc(p.peer === self ? '나' : nameOf(p))}</span>`).join(' ') : '방에 안 들어가도 말할 수 있어요'}</small></button>${inn
      ? `<button class="vc-b ${me.mic ? 'live' : 'go'}" data-vc="mic" aria-label="마이크 ${me.mic ? '끄기' : '켜기'}"${busy ? ' disabled' : ''}>🎤 ${me.mic ? '끄기' : '켜기'}</button><button class="vc-b" data-vc="out">나가기</button>` : '<button class="vc-b go" data-vc="open">🎤 들어가기</button>'}</div>`;
  }
  const layer = document.createElement('div'); layer.id = 'vcLayer';
  let open = false;
  const sheet = () => open && on ? `<div class="modal" role="dialog" aria-label="수다방"><div class="res vc-res"><h2>☕ 수다방</h2><p class="sub">게임 방에 들어가도 이야기가 이어져요. ${MAX}명까지 할 수 있어요.</p>${html('lounge')}<div class="btns"><button class="btn" data-vc="shut">닫기</button></div></div></div>` : '';
  function closeSheet() { if (!open) return false; open = false; err = ''; paint(); return true; }
  const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } }; // 바뀌었을 때만 다시 그린다
  function paint() {
    if (!A) return;
    if (!layer.isConnected) document.body.appendChild(layer);
    put(document.getElementById('vcBox'), html('room')); put(document.getElementById('vcLounge'), row()); put(layer, sheet());
    const b = document.getElementById('chatOpen');
    if (b) b.dataset.vc = !on ? '' : me ? me.mic ? '🎤' : '🎧' : members('room').length ? '📞' : '';
    glow();
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-vc]'); if (!t || !t.closest('#vcBox,#vcLounge,#vcLayer') || t.disabled) return;
    const w = t.dataset.vc, here = t.closest('#vcBox') ? 'room' : 'lounge'; A.sfx()?.btn();
    if (w === 'open') { A.saveNick(); err = ''; open = true; paint(); } else if (w === 'shut') closeSheet(); else if (w === 'move') move();
    else if (w === 'talk') join(true, here); else if (w === 'hear') join(false, here); else if (w === 'mic') flip(); else if (w === 'out') { err = ''; A.store.set('lounge', 0); stop(); }
    else if (w === 'hush') { const id = t.dataset.vp, l = links.get(id); if (hush.has(id)) hush.delete(id); else hush.add(id); if (l && l.el) l.el.muted = hush.has(id); paint(); }
  });

  // ---------- 관리자: 중계 서버 (account.js 의 창에 그린다) ----------
  function admin(T) {
    const link2 = (h, t) => `<a href="${h}" target="_blank" rel="noopener">${t}</a>`;
    T.sheet(`<h2>음성 중계 서버</h2><p class="sub">없어도 음성 채팅은 돼요. 어떤 친구와 <b>연결이 안 돼요</b>가 계속 나올 때만 PC에서 연결해 주세요.</p>
      <ol class="pu-steps">
        <li>${link2('https://dash.cloudflare.com/', 'Cloudflare')} 왼쪽 메뉴의 <b>Realtime</b>(실시간) → <b>TURN Server</b>(TURN 서버)에서 하나 만들고, 나오는 <b>ID</b>와 <b>비밀 토큰</b>을 적어 둬요. 토큰은 한 번만 보여요.</li>
        <li>알림 서버로 쓰는 Worker → <b>Settings</b>(설정) → <b>Variables and Secrets</b>(변수 및 암호) → <b>Add</b>(추가). 종류는 <b>Secret</b>(암호)로 두 개를 넣어요.<br>이름 <b>TURN_ID</b> 에 ID, 이름 <b>TURN_KEY</b> 에 비밀 토큰 → <b>Deploy</b>(배포)</li>
        <li>관리자 화면의 [휴대폰 알림] → [연결 순서]에서 코드를 다시 복사해 붙여 넣고, [연결하기]까지 눌러요.</li>
        <li>음성 채팅을 켜 둔 채로 아래 [시험하기]를 눌러요.</li></ol>
      <p class="ac-msg" role="alert"></p>
      <div class="btns"><button class="btn ghost" data-x="home">돌아가기</button><button class="btn" data-x="test">시험하기</button></div>`, async w => {
      if (w === 'home') return T.back();
      if (w !== 'test') return;
      if (!on) return T.msg('음성 채팅을 먼저 켜 주세요.');
      T.msg('확인하는 중…', true);
      const l = await PushUI.ice();
      if (!l.length) return T.msg('중계 서버가 아직 연결되지 않았어요. 위 순서를 다시 확인해 주세요.');
      ice = { t: Date.now(), l };
      const ok = await relayWorks(l); T.msg(ok ? '중계 서버가 잘 돼요!' : '서버 열쇠는 받았지만 중계가 안 돼요. ID와 토큰을 확인해 주세요.', ok);
    });
  }
  const relayWorks = l => new Promise(async r => {
    const pc = new RTCPeerConnection({ iceServers: l, iceTransportPolicy: 'relay' }), end = v => { clearTimeout(t); pc.close(); r(v); }, t = setTimeout(() => end(false), 10000);
    pc.onicecandidate = e => { if (e.candidate && / typ relay /.test(e.candidate.candidate)) end(true); };
    try { pc.addTransceiver('audio'); await pc.setLocalDescription(await pc.createOffer()); } catch { end(false); }
  });

  function init(tools) { // { esc, store, toast, sfx, O, ns(방 연결 도구), name(내 이름), saveNick, push(방에 알리기), changed }
    A = tools;
    if (!window.NP_FIREBASE || !window.firebase) return;
    db = firebase.database();
    db.ref('orders/voice/m').on('value', s => {
      const was = on; on = s.val() === 1;
      if (was && !on) { err = ''; if (me) { stop(); A.toast('관리자가 음성 채팅을 껐어요', 'info'); } }
      if (on && !watch) { // 누가 수다방에 있는지 본다. 나는 참여할 때만 올라간다
        let first = true;
        watch = db.ref('rooms/' + LOUNGE + '/p');
        watch.on('value', v => { seen = []; v.forEach(c => { try { const o = JSON.parse(c.child('j').val()); if (o && typeof o === 'object') seen.push({ peer: c.key, sameTab: false, presence: o }); } catch {} }); paint(); if (first) { first = false; back(); } }, () => {});
      } else if (!on && watch) { watch.off(); watch = null; seen = []; open = false; }
      if (known && was === on) return;
      known = true; A.changed(); sync();
    }, () => {});
  }
  // leave 게임 방을 나갈 때: 그 방의 음성만 끝내고 수다방은 이어 간다
  window.VoiceChat = { init, sync, presence, paint, admin, closeSheet, isOn: () => on, inCall: () => busy || !!me && (me.mic || links.size > 0), // 혼자 듣고만 있으면 새 버전으로 바뀌어도 된다. 다시 들어온다
    leave: () => { err = ''; if (me && me.where === 'room') stop(); } };
})();
