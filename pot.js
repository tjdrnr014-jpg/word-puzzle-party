// 같이할 때 쓰는 돈: 각자 가진 돈(기본) 또는 방장이 정한 금액.
// 금액을 정하면 모두 같은 돈으로 시작해서 그 돈만 쓴다. 지갑(economy.js)의 돈은 그대로이고, 다 잃은 사람은 방장이 다시 나눠 줄 때까지 구경만 한다.
// 방장이 { id, amt } 를 알리고, 남은 돈은 각자 자기 기기가 적어 두고 방에 알린다. id 가 바뀌면 모두 새로 받는다.
{
  const AMTS = [10000, 50000, 100000, 300000, 500000, 1000000, 3000000, 5000000, 10000000], MIN = 10000, MAX = 100000000;
  let A, app, mine = null, cpus = null; // mine: 내 남은 돈 { id, m }, cpus: 컴퓨터의 남은 돈 { id, b: { 자리: 돈 } }
  const O = () => A.O(), S = () => A.S(), cur = () => O() && O().pot || null, isCpu = s => s >= 90;
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || 0)), won = n => window.ECON.shortWon(n) + '원', full = n => Math.round(n).toLocaleString('ko-KR') + '원';
  const okId = x => typeof x === 'string' && /^[a-z0-9]{1,10}$/.test(x);
  const people = () => A.players().map(p => p.presence.s);
  const saved = () => { if (!mine) { const x = A.store.get('pot', null); mine = x && okId(x.id) && Number.isFinite(x.m) ? { id: x.id, m: Math.max(0, x.m) } : { id: '', m: 0 }; } return mine; };

  // 이 자리에 남은 돈. 컴퓨터가 다 잃으면 새 돈을 들고 다시 온다
  function left(s, pot = cur()) {
    if (!pot) return 0;
    if (isCpu(s)) return cpus && cpus.id === pot.id && cpus.b[s] > 0 ? cpus.b[s] : pot.amt;
    if (s === O().slot) return saved().id === pot.id ? mine.m : pot.amt;
    const p = A.players().find(x => x.presence.s === s), w = p && p.presence.pw;
    return Array.isArray(w) && w[0] === pot.id ? int(w[1], 0, 1e10) : pot.amt;
  }
  const on = staked => !!(cur() && staked && window.ECON.isBet(O().kind) && people().length > 1); // 내기는 카드 게임에서만 한다

  // 이번 판에 앉을 사람들. 돈이 남은 사람이 둘이 안 되면 다시 나눠 주는 창을 열고 null (force: 이어지는 판은 끝까지 간다)
  function seats(staked, force) {
    const all = [...new Set(people().filter(s => s >= 0 && s < 4).concat(O().slot))].sort((a, b) => a - b).slice(0, 4);
    if (!on(staked)) return all;
    const ok = all.filter(s => left(s) > 0);
    if (ok.length > 1 || force && ok.length) return ok;
    S().potModal = true; A.render(); return null;
  }
  // 판 정보에 싣는 돈: 시작할 때 자리마다 남은 돈
  const spec = (staked, pl) => { if (!on(staked)) return null; const b = {}; pl.forEach(s => { b[s] = left(s); }); return { id: cur().id, amt: cur().amt, b }; };
  function clean(x, pl) { // 받은 정보를 믿지 않고 하나씩 확인한다
    if (!x || typeof x !== 'object' || !okId(x.id)) return null;
    const amt = int(x.amt, MIN, MAX), b = {}; pl.forEach(s => { b[s] = x.b && Number.isFinite(+x.b[s]) ? int(x.b[s], 0, 1e10) : amt; }); return { id: x.id, amt, b };
  }
  // 사람끼리 판돈을 주고받을 때 me 가 얻는 돈. 진 사람은 가진 만큼만 내고, 이긴 사람들이 똑같이 나눈다
  function gain(pot, pl, wins, stake, me) {
    const hum = pl.filter(s => !isCpu(s)), w = hum.filter(s => wins.includes(s)), l = hum.filter(s => !wins.includes(s)), pay = s => Math.min(stake, pot.b[s] || 0);
    if (!w.length || !l.length || !hum.includes(me)) return 0;
    return w.includes(me) ? Math.floor(l.reduce((n, s) => n + pay(s), 0) / w.length) : -pay(me);
  }
  // 딴 돈과 잃은 돈의 목록을 가진 만큼으로 줄인다
  function cap(delta, bank) {
    const lost = delta.map((d, i) => d < 0 ? Math.min(-d, Math.max(0, bank[i])) : 0), sum = lost.reduce((a, b) => a + b, 0), win = delta.reduce((n, d) => n + Math.max(0, d), 0);
    return delta.map((d, i) => d < 0 ? -lost[i] : win ? Math.floor(d * Math.min(1, sum / win)) : 0);
  }
  function pay(pot, d, bonus) { // 내 돈을 더하거나 뺀다
    if (!O() || !cur() || cur().id !== pot.id) return;
    const was = left(O().slot); mine = { id: pot.id, m: Math.max(0, Math.round(was + d)) }; A.store.set('pot', mine);
    if (bonus) bonus.push(mine.m ? `💰 남은 돈 ${full(mine.m)}` : '💸 파산했어요. 이제 구경만 할 수 있어요');
    if (d && !mine.m && was) A.toast('💸 가진 돈을 다 잃었어요. 이제 구경만 할 수 있어요', 'minus');
    if (d) A.pushPresence();
  }
  function payCpu(pot, s, d) { if (!cur() || cur().id !== pot.id) return; const n = left(s); if (!cpus || cpus.id !== pot.id) cpus = { id: pot.id, b: {} }; cpus.b[s] = Math.max(0, Math.round(n + d)); }

  function set(amt) { // 방장이 정한다. 같은 금액을 다시 골라도 모두 새로 받는다
    if (!O() || !O().host) return;
    O().pot = amt ? { id: Math.random().toString(36).slice(2, 8), amt: int(amt, MIN, MAX) } : null;
    S().potModal = false; A.toast(amt ? `모두 ${won(O().pot.amt)}씩 받았어요` : '이제 각자 가진 돈으로 해요', 'info'); A.pushPresence(); A.render();
  }
  function learn() { // 방장이 정한 금액을 따른다
    if (O().host) return;
    const h = O().peers.filter(p => !p.sameTab && p.presence.h).sort((a, b) => a.presence.s - b.presence.s)[0], c = h && h.presence.c; if (!c) return;
    const x = c.pot && okId(c.pot.id) ? { id: c.pot.id, amt: int(c.pot.amt, MIN, MAX) } : null, was = cur(); if ((x && x.id) === (was && was.id)) return;
    O().pot = x; if (x && saved().id !== x.id) A.toast(`방장이 모두에게 ${won(x.amt)}씩 나눠 줬어요`, 'info'); else if (!x) A.toast('이제 각자 가진 돈으로 해요', 'info');
    A.pushPresence();
  }
  // 겨루기에서 자리가 없는 사람(파산)은 게임 안에서 자리 번호 -1 로 구경한다
  const seatIn = Q => { const s = O().slot; return Q && Q.o.pot && !Q.pl.includes(s) ? -1 : s; };

  // ---------- 대기실과 창 ----------
  const row = () => `<div class="stake-row pot-row"><span>쓸 돈</span><button id="potOpen" type="button">${cur() ? `모두 ${won(cur().amt)}` : '각자 가진 돈'}<i>바꾸기</i></button></div>`;
  const note = staked => { if (!on(staked) || O().slot < 0) return ''; const m = left(O().slot); return `<p class="pot-note${m ? '' : ' bust'}">${m ? `💰 모두 <b>${won(cur().amt)}</b>으로 하는 방 · 내 돈 <b>${won(m)}</b>` : '💸 파산했어요. 방장이 돈을 다시 나눠 줄 때까지 구경해요'}</p>`; };
  const tag = (s, staked) => on(staked) && !isCpu(s) ? `<em class="pot-tag${left(s) ? '' : ' bust'}">${left(s) ? won(left(s)) : '파산 · 구경'}</em>` : '';
  function modal() {
    app.querySelectorAll('.pot-modal').forEach(e => e.remove());
    if (!S().potModal) return; if (!O() || !O().host) { S().potModal = false; return; }
    const c = cur(), l = people(), rich = c ? l.filter(s => left(s) > 0) : [], esc = A.esc, last = c && l.length > 1 && rich.length < 2;
    app.insertAdjacentHTML('beforeend', `<div class="modal pot-modal" role="dialog" aria-label="게임에 쓸 돈"><div class="res"><h2>💰 게임에 쓸 돈</h2>
      ${last ? `<p class="pot-last">${rich.length ? `🏆 ${esc(A.nameOf(rich[0]))}님만 남았어요!` : '모두 돈을 다 잃었어요!'}<br>돈을 다시 나눠 주면 모두 새로 시작해요.</p>` : ''}
      ${c ? `<div class="pot-list">${l.map(s => `<p><span>${esc(A.nameOf(s))}</span><b class="${left(s) ? '' : 'bust'}">${left(s) ? full(left(s)) : '파산 · 구경'}</b></p>`).join('')}</div><button class="btn" data-pot="${c.amt}" type="button">${won(c.amt)}씩 다시 나눠 주기</button>` : ''}
      <button class="pot-own${c ? '' : ' on'}" data-pot="0" type="button"><b>각자 가진 돈</b><small>지금 보유 금액으로 해요</small></button>
      <div class="pot-fix${c ? ' on' : ''}"><b>금액 정하기</b><small>모두 같은 돈으로 시작해서 그 돈만 써요. 다 잃으면 구경만 할 수 있어요. 원래 가진 돈은 그대로예요.</small>
        <div class="pot-grid">${AMTS.map(n => `<button class="${c && c.amt === n ? 'on' : ''}" data-pot="${n}" type="button">${won(n)}</button>`).join('')}</div>
        <div class="pot-in"><input id="potIn" type="number" inputmode="numeric" min="1" max="10000" placeholder="직접 쓰기" aria-label="금액 (만원)"><span>만원</span><button id="potInOk" type="button">정하기</button></div></div>
      <button class="btn ghost" id="potClose" type="button">닫기</button></div></div>`);
  }
  // 파산해서 구경하는 동안 화면 아래에 띄워 두는 표시. g: 지금 하는 판
  let pill = null;
  function watch(g) {
    const o = g && g.spec && g.spec.opt, on = !!(o && o.pot && O().slot >= 0 && !g.spec.pl.includes(O().slot));
    if (!on) { if (pill) pill.remove(); pill = null; return; }
    if (!pill) { pill = document.createElement('div'); pill.className = 'pot-watch'; pill.textContent = '👀 구경하는 중'; document.body.appendChild(pill); }
  }
  window.POT = {
    init(api) {
      A = api; app = A.app;
      app.addEventListener('click', e => {
        const t = e.target.closest('button'); if (!t || !O()) return;
        if (t.id === 'potOpen') { A.sfx()?.btn(); S().potModal = true; A.render(); }
        else if (t.id === 'potClose') { A.sfx()?.btn(); S().potModal = false; A.render(); }
        else if (t.id === 'potInOk') { const v = Math.floor(+document.getElementById('potIn').value); if (!(v >= 1 && v <= 10000)) { A.toast('1만원부터 1억원까지 정할 수 있어요', 'warn'); return; } A.sfx()?.chip(); set(v * 10000); }
        else if (t.dataset.pot != null) { A.sfx()?.chip(); set(+t.dataset.pot); }
      });
    },
    seats, spec, clean, gain, cap, pay, payCpu, left, learn, seatIn, row, note, tag, modal, watch,
    host: () => cur(), me: () => cur() && O().slot >= 0 ? [cur().id, left(O().slot)] : null
  };
}
