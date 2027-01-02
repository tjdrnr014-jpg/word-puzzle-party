// 캐릭터 꾸미기 화면. 그림은 avatar.js, 저장·전송은 game.js 의 도구(init 으로 받음)를 쓴다.
(function () {
  'use strict';
  const AV = window.AV;
  let A; // game.js 가 넘겨 주는 도구
  const L = { cat: 'who', sub: {}, undo: [], seed: 1, first: false, back: 'home', key: '' };
  let me = null, dressed = false;

  // ---------- 내 모습 ----------
  function load() {
    const s = A.store.get('look', null);
    me = s && AV.dec(s.a); dressed = !!(s && s.d);
    gift();
    return !!me;
  }
  // 반려동물이 생기기 전에 만든 캐릭터에게는 한 번만 한 마리를 붙여 준다 (없음으로 바꾸면 그대로 둔다)
  const anyPet = () => { const free = AV.PETS.map((_, i) => i).filter(i => i && !AV.NEED.pet[i]); return free[Math.floor(Math.random() * free.length)]; };
  function gift() {
    if (!me || A.store.get('petGift', 0)) return;
    if (!me.pet) { me.pet = anyPet(); A.store.set('look', { a: AV.enc(me), d: dressed ? 1 : 0 }); }
    A.store.set('petGift', 1);
  }
  // 고양이 집사는 관리자만 쓴다. 관리자인지는 로그인 쪽(account.js)이 정한다
  const isAdmin = () => !!(window.NP_isAdmin && window.NP_isAdmin());
  function toButler() { const k = me || AV.preset(0); me = AV.make(Object.assign({}, AV.BUTLER, { pet: k.pet || 12, pet2: k.pet2 })); }
  // 로그인·로그아웃 뒤에 부른다: 관리자는 처음 한 번 집사로 바꾸고, 관리자가 아니면 집사를 벗긴다
  function syncAdmin() {
    if (isAdmin()) {
      if (A.store.get('butler', 0)) return;
      A.store.set('butler', 1);
      if (me) A.store.set('lookBefore', AV.enc(me));
      toButler(); save();
    } else if (me && me.base === 5) {
      const p = AV.dec(A.store.get('lookBefore', null));
      me = p && p.base !== 5 ? p : AV.make({ base: 4, pet: me.pet, pet2: me.pet2 }); A.store.set('butler', 0); save();
    }
  }
  // 넣은 사진이 친구에게도 보이게 서버와 맞춘다. 연달아 바꿀 때는 마지막 것만
  let picT; const pics = ms => { clearTimeout(picT); picT = setTimeout(() => { if (me && window.LookPics) LookPics.sync(me).catch(() => {}); }, ms); };
  const save = () => { pics(3000); A.store.set('look', { a: AV.enc(me), d: dressed ? 1 : 0 }); if (A.S()) A.changed(); }; // 첫 화면이 뜨기 전이면 저장만 한다
  const mine = () => me || AV.preset(0);

  // ---------- 캐릭터 디자인 앱 (character.html) ----------
  // 게임 위에 그대로 띄워서 방에 있어도 나가지지 않는다. 디자인 앱이 저장 칸 'look' 에 쓰고 알려 주면 다시 읽는다
  // 디자인 앱은 컴퓨터에서만 연다. 휴대폰과 태블릿에서는 컴퓨터가 보여 주는 숫자로 받는다 (look-send.js)
  const isPC = () => !/Android|iPhone|iPad|iPod|Mobile|KAKAOTALK/i.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // 아직 못 쓰는 물건과 관리자 모습은 뺀다 (다른 기기에서 가져왔을 때)
  function allow(o, max) {
    o = AV.make(o); if (o.base === 5) o = AV.make({ base: 4, pet: o.pet, pet2: o.pet2 });
    for (const k in AV.NEED) if (AV.NEED[k][o[k]] > max) o[k] = 0;
    return o;
  }
  const getBox = () => document.getElementById('lkGet');
  function openGet() {
    if (getBox()) return;
    const d = document.createElement('div'); d.id = 'lkGet'; d.className = 'modal';
    d.innerHTML = `<form class="res" role="dialog" aria-label="컴퓨터에서 받기"><h2>컴퓨터에서 받기</h2><p class="sub">컴퓨터에서 게임을 열고 <b>꾸미기 → 디자인 앱</b>에서 캐릭터를 만든 다음, <b>휴대폰으로 보내기</b>를 눌러 나온 숫자 6개를 적어 주세요.</p>
      <input id="lkNum" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="숫자 6개" aria-label="숫자 6개"><p class="lk-msg" role="alert"></p><div class="btns"><button type="button" class="btn ghost" id="lkGetX">닫기</button><button class="btn" id="lkGetGo">받기</button></div></form>`;
    document.body.appendChild(d);
    const say = t => { d.querySelector('.lk-msg').textContent = t; }, go = d.querySelector('#lkGetGo'), inp = d.querySelector('#lkNum');
    d.querySelector('#lkGetX').onclick = closeGet;
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const n = inp.value.replace(/\D/g, ''); if (go.disabled) return;
      if (n.length !== 6) return say('숫자 6개를 모두 적어 주세요.');
      go.disabled = true; say('받는 중…');
      try {
        const code = await window.LookSend.take(n);
        if (!d.isConnected) return;
        if (!code) { go.disabled = false; return say('숫자가 맞지 않거나 시간이 지났어요. 컴퓨터에 나온 숫자를 다시 봐 주세요.'); }
        const whole = !window.LookPics || await LookPics.keep(code); if (!d.isConnected) return;
        const o = AV.dec(code), a = allow(o, maxMoney()), cut = AV.enc(a) !== AV.enc(o);
        A.saveNick(); change(() => { me = a; dressed = true; }); window.LookSend.done(n); closeGet();
        A.toast(!whole ? '캐릭터를 받았는데 사진은 다 받지 못했어요. 다시 보내 주세요.' : cut ? '캐릭터를 받았어요. 이 기기에서 아직 못 쓰는 물건은 뺐어요.' : '컴퓨터에서 만든 캐릭터를 입었어요!', 'ok');
      } catch (err) { console.warn('look', err.message); go.disabled = false; say('연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'); }
    };
    inp.focus();
  }
  function closeGet() { const d = getBox(); if (!d) return false; d.remove(); return true; }
  const studio = () => document.getElementById('lkStudio');
  function openStudio() {
    if (studio()) return;
    if (me) save();
    const f = document.createElement('iframe'); f.id = 'lkStudio'; f.title = '캐릭터 디자인'; f.src = 'character.html?in=game'; document.body.appendChild(f);
  }
  function closeStudio() { if (closeGet()) return true; const f = studio(); if (!f) return false; f.remove(); return true; }
  function reload() {
    const s = A.store.get('look', null), n = s && AV.dec(s.a);
    if (!n || me && AV.enc(n) === AV.enc(me)) return;
    if (me) { L.undo.push(Object.assign({}, me)); if (L.undo.length > 40) L.undo.shift(); }
    me = n; dressed = !!s.d; pics(3000);
    if (!A.S()) return;
    A.changed(); if (A.S().screen === 'look') { render(true); pop(); }
  }
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !studio() || e.source !== studio().contentWindow || !e.data) return;
    if (e.data.np === 'look') { A.saveNick(); closeStudio(); reload(); A.toast('디자인한 캐릭터를 입었어요!', 'ok'); } else if (e.data.np === 'lookClose') closeStudio();
  });
  window.addEventListener('storage', e => { if (A && e.key === 'nmpz:look') reload(); }); // 디자인 앱을 다른 창에서 열어 두고 보냈을 때

  // ---------- 고르는 것들 ----------
  const NAMES = {
    face: ['계란형', '둥근형', '각진형', '브이라인', '긴 얼굴', '볼살 통통', '하트형'], eye: ['또렷한 눈', '날렵한 눈', '가는 눈', '순한 눈', '고양이 눈', '동그란 눈', '왕눈이', '웃는 눈'],
    brow: ['자연스럽게', '진하게', '가늘게', '아치형', '굵게', '산 모양'], nose: ['보통', '작은 코', '큰 코', '오똑한 코', '아기 코', '동글 코'], cheek: ['기본', '발그레', '주근깨', '점', '주름', '하트'], beard: ['없음', '까칠까칠', '콧수염', '턱수염', '덥수룩'],
    hair: AV.HAIR, expr: AV.EXPR, pose: AV.POSE, top: AV.TOPS.map(t => t[0]), bot: AV.BOTS.map(t => t[0]), shoe: AV.SHOES, hat: AV.HATS, glass: AV.GLASS, ear: AV.EARS, neck: AV.NECKS, hand: AV.HANDS, back: AV.BACKS, pet: AV.PETS, pet2: AV.PETS, bg: AV.BGS.map(b => b[0])
  };
  const CATS = [['who', '🙂', '캐릭터'], ['pet', '🐶', '반려동물'], ['face', '👀', '얼굴'], ['hair', '💇', '머리'], ['mood', '😆', '표정'], ['body', '💪', '몸'], ['wear', '👕', '옷'], ['deco', '🎩', '소품'], ['room', '🌈', '배경']];
  // [칸, 이름, 색 칸, 미리보기 모양]
  const SUBS = {
    face: [['face', '얼굴형', 'skin', 'face'], ['eye', '눈', 'ecol', 'face'], ['brow', '눈썹', '', 'face'], ['nose', '코', '', 'face'], ['cheek', '볼', '', 'face'], ['lip', '입술색', '', 'face'], ['beard', '수염', '', 'face']],
    hair: [['hair', '머리 모양', 'hcol', 'face']],
    mood: [['expr', '표정', '', 'face'], ['pose', '자세', '', 'full']],
    wear: [['top', '윗옷', 'tcol', 'top'], ['bot', '아래옷', 'bcol', 'body'], ['shoe', '신발', 'scol', 'body']],
    deco: [['hat', '모자', 'hatc', 'hat'], ['glass', '안경', 'glc', 'face'], ['ear', '귀걸이', '', 'face'], ['neck', '목', '', 'top'], ['hand', '손', '', 'full'], ['back', '등', '', 'full']],
    pet: [['pet', '오른쪽 친구', '', 'pet'], ['pet2', '왼쪽 친구', '', 'pet2']],
    room: [['bg', '배경', '', 'bg'], ['car', '자동차', '', 'econ'], ['house', '집', '', 'econ']]
  };
  const COLORS = { skin: AV.SKIN, hcol: AV.HCOL, ecol: AV.ECOL, tcol: AV.COL, bcol: AV.COL, scol: AV.COL, hatc: AV.COL, glc: AV.COL };
  const COLN = { skin: '피부', hcol: '머리색', ecol: '눈동자', tcol: '색', bcol: '색', scol: '색', hatc: '색', glc: '색' };
  const BODY = [['build', '체형', ['마름', '날씬', '보통', '통통', '듬직']], ['height', '키', ['작게', '보통', '크게']], ['arm', '팔 길이', ['짧게', '보통', '길게']], ['leg', '다리 길이', ['짧게', '보통', '길게']], ['head', '머리 크기', ['작게', '보통', '크게']]];
  // 고양이 집사가 고르는 것: 얼굴 칸은 털과 눈, 옷 칸은 정장과 나비넥타이 색
  const BUT = { face: [['skin', '털', AV.FUR.map(f => f[1]), AV.FUR.map(f => f[0])], ['ecol', '눈', AV.CATEYE]], wear: [['tcol', '정장 색', AV.COL], ['hatc', '나비넥타이 색', AV.COL]] };
  const LIPN = ['자연', '코랄', '핑크', '레드', '와인'];
  const PHOTO_EXPR = [0, 5, 9, 6, 8, 4, 1, 3]; // 기본 캐릭터 얼굴로 나타낼 수 있는 표정

  const maxMoney = () => A.econ() ? A.econ().me().maxMoney || 0 : 0;
  const lockOf = (k, i) => { const n = AV.NEED[k] && AV.NEED[k][i]; return n && n > maxMoney() ? n : 0; };
  const usable = (k, i) => !lockOf(k, i);
  const recs = () => { let h = L.seed * 7919; const r = () => { h = (h * 1103515245 + 12345) % 2147483648; return h / 2147483648; }; for (let i = 0; i < 5; i++) r(); return Array.from({ length: 12 }, (_, i) => AV.random(r, i % 2, usable)); };

  // 무대: 배경 + 전신 + 집·자동차
  function stage(av, look, opt) {
    const it = id => { const x = A.econ() && A.econ().itemById(id); return x ? x.icon : ''; }, eq = look && look.eq || {};
    return `<i class="lk-home">${it(eq.house)}</i><i class="lk-car">${it(eq.car)}</i>${AV.svg(av, opt || { view: 'stand' })}`;
  }

  // ---------- 화면 ----------
  function options() {
    const cat = L.cat;
    if (cat === 'who') {
      const card = (av, on, attr, name) => `<button class="lk-it${on ? ' on' : ''}" ${attr}>${AV.svg(av, { view: 'bust' })}<small>${name}</small></button>`;
      const blank = s => Object.assign({}, me, { base: 4, sex: s, hair: me.sex === s && me.base === 4 ? me.hair : s ? 10 : 1, lip: s ? 1 : 0, beard: 0 });
      const but = isAdmin() ? `<div class="lk-h">👑 관리자 전용 고양이 집사</div><div class="lk-grid six">${card(me.base === 5 ? me : AV.make(AV.BUTLER), me.base === 5, 'data-lk="butler:1"', '집사')}</div>` : '';
      return `${but}<div class="lk-h">새로 만들기 <span>·</span> 기본 캐릭터</div><div class="lk-grid six">${[0, 1].map(s => card(blank(s), me.base === 4 && me.sex === s, `data-lk="new:${s}"`, s ? '여자' : '남자')).join('')}${[0, 1, 2, 3].map(c => card(AV.preset(c), me.base === c, `data-lk="base:${c}" data-char="${c}"`, `${c + 1}번`)).join('')}</div>
        <div class="lk-h">추천 캐릭터 <button data-lk="recs">🔄 다른 추천</button></div><div class="lk-grid six">${recs().map((a, i) => card(a, false, `data-lk="rec:${i}"`, '고르기')).join('')}</div>`;
    }
    if (me.base === 5 && BUT[cat]) return BUT[cat].map(([k, n, cs, nm]) => `<div class="lk-h">${n}</div>` + (nm ? `<div class="lk-grid six">${nm.map((t, i) => `<button class="lk-it${me[k] === i ? ' on' : ''}" data-lk="set:${k}:${i}">${AV.svg(Object.assign({}, me, { [k]: i }), { view: 'face' })}<small>${t}</small></button>`).join('')}</div>` : `<div class="lk-cols wrap" role="group" aria-label="${n}">${cs.map((c, i) => `<button class="${me[k] === i ? 'on' : ''}" style="--c:${c}" data-lk="set:${k}:${i}" aria-label="${n} ${i + 1}"></button>`).join('')}</div>`)).join('');
    if (me.base === 5 && cat === 'hair') return '<div class="lk-ask"><p>고양이 집사는 머리 대신 털을 골라요.<br>얼굴 칸에서 바꿀 수 있어요.</p></div>';
    if ((cat === 'face' || cat === 'hair') && me.base !== 4) return `<div class="lk-ask"><p>기본 캐릭터는 얼굴과 머리가 정해져 있어요.<br>직접 만들면 하나하나 고를 수 있어요!</p><div><button class="btn small" data-lk="new:0">남자로 만들기</button><button class="btn small" data-lk="new:1">여자로 만들기</button></div></div>`;
    if (cat === 'body') return `<div class="lk-rows">${me.base === 4 ? seg('sex', '성별', ['남자', '여자']) : ''}${BODY.map(b => seg(...b)).join('')}</div>`;
    const subs = me.base === 5 && cat === 'deco' ? SUBS.deco.filter(s => ['glass', 'hand', 'back'].includes(s[0])) : SUBS[cat], [k, , ck, view] = subs.find(s => s[0] === L.sub[cat]) || subs[0];
    const chips = subs.length > 1 ? `<div class="lk-subs">${subs.map(s => `<button class="${s[0] === k ? 'on' : ''}" data-lk="sub:${s[0]}">${s[1]}</button>`).join('')}</div>` : '';
    const pic = AV.PIC[me.top]; // 그림 옷은 한 벌이라 아래옷(과 신발)을 따로 고르지 않는다
    if (pic && (k === 'bot' || k === 'shoe' && pic[5])) return `${chips}<div class="lk-ask"><p>'${NAMES.top[me.top]}'에는 ${pic[5] ? '바지와 신발까지' : '치마까지'} 들어 있어요.<br>윗옷을 바꾸면 따로 고를 수 있어요.</p></div>`;
    const cols = ck && !(k === 'top' && pic) ? `<div class="lk-cols" role="group" aria-label="${COLN[ck]}">${COLORS[ck].map((c, i) => `<button class="${me[ck] === i ? 'on' : ''}" style="--c:${c}" data-lk="set:${ck}:${i}" aria-label="${COLN[ck]} ${i + 1}"></button>`).join('')}</div>` : '';
    let body;
    if (view === 'econ') {
      const E = A.econ(), m = E ? E.me() : null;
      body = m ? E.ITEMS.filter(x => x.cat === k).map(x => { const lock = x.need > (m.maxMoney || 0); return `<button class="lk-it ico${m.eq[k] === x.id ? ' on' : ''}${lock ? ' lock' : ''}" data-lk="${lock ? `need:${x.need}` : `eq:${x.id}`}"><b>${x.icon || '🚫'}</b><small>${lock ? `🔒 ${E.shortWon(x.need)}` : x.name}</small></button>`; }).join('') : '';
    } else {
      const n = k === 'lip' ? AV.LIP.length : NAMES[k].length;
      let ids = Array.from({ length: n }, (_, i) => i);
      if (me.base < 4 && k === 'expr') ids = PHOTO_EXPR;
      if (me.base < 4 && k === 'glass') ids = AV.PHOTO_GLASS;
      if (k === 'hair') ids.sort((a, z) => (AV.WOMH.includes(z) === !!me.sex) - (AV.WOMH.includes(a) === !!me.sex) || a - z);
      if (k === 'top') { const w = i => (AV.PIC[i] ? 2 : 0) + (me.sex && [20, 21, 22, 25].includes(i) ? 1 : 0); ids.sort((a, z) => w(z) - w(a) || a - z); } // 그림 옷을 맨 앞에
      body = ids.map(i => {
        const lock = lockOf(k, i), t = Object.assign({}, me, { [k]: i }), nm = k === 'lip' ? LIPN[i] : NAMES[k][i];
        if (k === 'hand' || k === 'back') { t.pet = t.pet2 = 0; }
        if (k === 'hair') t.hat = 0;
        const pic = view === 'bg' ? `<span class="lk-bg" style="background:${AV.BGS[i][1]}"></span>` : (view === 'pet' || view === 'pet2') && !i ? '<b>🚫</b>' : AV.svg(t, { view });
        return `<button class="lk-it v-${view}${me[k] === i ? ' on' : ''}${lock ? ' lock' : ''}" data-lk="${lock ? `need:${lock}` : `set:${k}:${i}`}">${pic}<small>${lock ? `🔒 ${A.econ().shortWon(lock)}` : nm}</small></button>`;
      }).join('');
    }
    return `${chips}${cols}<div class="lk-grid${view === 'full' ? ' tall' : ''}">${body}</div>`;
  }
  const seg = (k, name, l) => `<div class="lk-row"><b>${name}</b><div class="lk-seg">${l.map((n, i) => `<button class="${me[k] === i ? 'on' : ''}" data-lk="set:${k}:${i}">${n}</button>`).join('')}</div></div>`;

  function render(force) {
    if (!me) me = AV.preset(A.myChar());
    const key = L.cat + (L.sub[L.cat] || ''), root = document.getElementById('lk'), old = root && root.querySelector('.lk-body'), top = old && L.key === key ? old.scrollTop : 0, sx = root ? root.querySelector('.lk-tabs').scrollLeft : 0;
    if (root && !force) return; // 다른 사람이 들고 나도 고르던 화면은 그대로 둔다
    const nm = document.getElementById('nick'), nick = nm ? nm.value : A.S().nick;
    L.key = key;
    A.app.innerHTML = `<div class="lk" id="lk">
      <div class="lk-top"><button class="back" data-lk="done">← ${L.first ? '첫 화면' : '돌아가기'}</button><b>${L.first ? '내 캐릭터 만들기' : '캐릭터 꾸미기'}</b><span><button class="lk-studio" data-lk="studio">${isPC() ? '디자인 앱' : 'PC에서 받기'}</button></span></div>
      <div class="lk-stage" style="background:${AV.BGS[me.bg][1]}">
        <div class="lk-av" id="lkAv">${stage(me, A.econ() && A.econ().myLook())}</div>
        <label class="lk-name"><input id="nick" maxlength="8" placeholder="이름을 적어 주세요" value="${A.esc(nick)}" autocomplete="off"><i>✏️</i></label>
        <div class="lk-side"><button data-lk="rand" aria-label="아무렇게나"><i>🎲</i><small>랜덤</small></button><button data-lk="undo" ${L.undo.length ? '' : 'disabled'} aria-label="되돌리기"><i>↩️</i><small>되돌리기</small></button></div>
      </div>
      <div class="lk-tabs">${CATS.map(c => `<button class="${c[0] === L.cat ? 'on' : ''}" data-lk="cat:${c[0]}"><i>${c[1]}</i>${c[2]}</button>`).join('')}</div>
      <div class="lk-body">${options()}</div>
      <div class="lk-foot"><button class="btn" id="lkDone" data-lk="done">${L.first ? '이 모습으로 시작하기' : '다 됐어요'}</button></div></div>`;
    A.app.querySelector('.lk-body').scrollTop = top;
    const tabs = A.app.querySelector('.lk-tabs'), on = tabs.querySelector('.on');
    tabs.scrollLeft = sx;
    if (on.offsetLeft < tabs.scrollLeft || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - tabs.clientWidth / 2 + on.offsetWidth / 2;
  }
  const pop = () => { const e = document.getElementById('lkAv'); if (e) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } };

  function change(fn) {
    L.undo.push(Object.assign({}, me)); if (L.undo.length > 40) L.undo.shift();
    fn(); me = AV.make(me); save(); render(true); pop();
  }
  const randomAll = () => { const b = me.base, r = AV.random(Math.random, me.base === 4 ? null : me.sex, usable); r.pet = r.pet || me.pet; me = r; if (b < 4) { me.base = b; if (!AV.PHOTO_GLASS.includes(me.glass)) me.glass = 0; if (!PHOTO_EXPR.includes(me.expr)) me.expr = 0; } dressed = true; };
  function takeBase(c) { // 이미 옷을 골랐으면 옷은 두고 얼굴만 바꾼다
    const p = AV.preset(c);
    if (dressed) { me.base = c; me.sex = p.sex; if (!AV.PHOTO_GLASS.includes(me.glass)) me.glass = 0; if (!PHOTO_EXPR.includes(me.expr)) me.expr = 0; return; }
    const keep = {}; ['skin', 'face', 'hair', 'hcol', 'eye', 'ecol', 'brow', 'nose', 'lip', 'cheek', 'beard', 'pet', 'pet2', 'x'].forEach(k => { keep[k] = me[k]; });
    me = Object.assign(p, keep);
  }
  function takeNew(s) {
    const was = me.base === 4 && me.sex === s; if (was) return;
    me.base = 4; me.sex = s;
    if (AV.WOMH.includes(me.hair) !== !!s) me.hair = s ? 10 : 1;
    me.lip = s ? me.lip || 1 : 0; if (s) me.beard = 0; me.brow = s ? 0 : me.brow;
  }
  function act(v) {
    const [w, k, i] = v.split(':');
    A.saveNick();
    if (w === 'done') { A.sfx()?.btn(); L.first = false; if (!A.store.get('look', null)) save(); A.close(L.back); return; }
    if (w === 'studio') { A.sfx()?.btn(); isPC() ? openStudio() : openGet(); return; }
    if (w === 'cat') { A.sfx()?.btn(); L.cat = k; render(true); return; }
    if (w === 'sub') { A.sfx()?.btn(); L.sub[L.cat] = k; render(true); return; }
    if (w === 'recs') { A.sfx()?.btn(); L.seed++; render(true); return; }
    if (w === 'need') { A.sfx()?.wrong(); A.toast(`🔒 재산이 ${A.econ().shortWon(+k)}원이 되면 쓸 수 있어요`, 'info'); return; }
    A.sfx()?.tick();
    if (w === 'eq') { if (A.econ().equip(k)) { A.changed(); render(true); pop(); } return; }
    if (w === 'undo') { const p = L.undo.pop(); if (p) { me = p; save(); render(true); pop(); } return; }
    if (w === 'butler') { if (isAdmin() && me.base !== 5) change(toButler); }
    else if (w === 'new') change(() => takeNew(+k));
    else if (w === 'base') change(() => takeBase(+k));
    else if (w === 'rec') { const a = recs()[+k]; change(() => { a.pet = a.pet || me.pet; me = a; dressed = true; }); }
    else if (w === 'rand') change(() => { if (me.base === 5) { const r = AV.random(Math.random, null, usable); Object.assign(me, { skin: r.skin, ecol: r.ecol, tcol: [1, 14, 9, 0, 3, 7][r.tcol % 6], hatc: r.hatc, expr: r.expr, pose: r.pose, bg: r.bg, pet: r.pet || me.pet, pet2: r.pet2 }); } else randomAll(); });
    else if (w === 'set') {
      if (lockOf(k, +i)) return;
      change(() => { me[k] = +i; me.x = AV.unfree(me.x, k); if (k === 'sex' && AV.WOMH.includes(me.hair) !== !!me.sex) me.hair = me.sex ? 10 : 1; if (['top', 'bot', 'shoe', 'hat', 'glass', 'hand', 'back', 'neck', 'ear', 'tcol', 'bcol', 'scol', 'hatc'].includes(k)) dressed = true; });
    }
  }
  // 첫 화면·대기실에서 바로 표정/자세 넘기기
  function next(k) {
    const l = k === 'expr' && me.base < 4 ? PHOTO_EXPR : Array.from({ length: AV.COUNT[k] }, (_, i) => i);
    me[k] = l[(l.indexOf(me[k]) + 1) % l.length]; save();
    return NAMES[k][me[k]];
  }

  window.LookUI = {
    init(tools) {
      A = tools;
      A.app.addEventListener('click', e => { const b = e.target.closest('[data-lk]'); if (b && !b.disabled) { e.stopImmediatePropagation(); act(b.dataset.lk); } }, true);
      const had = load(); pics(8000); return had; // 지난번에 못 올린 사진이 있으면 이때 올린다
    },
    render, stage, next, mine, syncAdmin, closeStudio, isPC, allow,
    lists: { NAMES, COLORS, COLN, BODY, LIPN, PHOTO_EXPR }, // 디자인 앱도 같은 목록을 쓴다
    open(back, first) { L.back = back; L.first = !!first; L.undo = []; if (first) { L.cat = 'who'; if (!me) me = A.S().char == null ? AV.make({ base: 4 }) : AV.preset(A.myChar()); if (!me.pet && !A.store.get('petGift', 0)) { me.pet = anyPet(); A.store.set('petGift', 1); } } const r = document.getElementById('lk'); if (r) r.remove(); },
    code: () => AV.enc(mine()), has: () => !!me
  };
})();
