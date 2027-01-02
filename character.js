// 캐릭터 디자인 앱 (컴퓨터 전용). 그림은 avatar.js, 고르는 목록은 look.js 의 것을 게임과 함께 쓴다.
// 게임과 같은 주소에 있어서 저장 칸 'nmpz:look' 에 쓰면 게임 캐릭터가 바로 바뀐다. 게임 안에서는 look.js 가 이 화면을 띄운다.
(function () {
  'use strict';
  const AV = window.AV, LI = window.LookUI.lists, app = document.getElementById('app');
  const IN = /[?&]in=game/.test(location.search) && window.parent !== window, DEMO = !!window.NP_DEMO;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('nmpz:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('nmpz:' + k, JSON.stringify(v)); return true; } catch { return false; } }
  };
  // 휴대폰과 태블릿에서는 안내만 보여 준다
  if (!window.LookUI.isPC()) {
    app.className = 'phone';
    app.innerHTML = `<div>${AV.svg(AV.make({ base: 4, sex: 0, top: 0, tcol: 8, pose: 4, expr: 14 }), { view: 'stand' })}<h1>컴퓨터에서 열어 주세요</h1><p>캐릭터 디자인 앱은 컴퓨터용이에요. 컴퓨터에서 만든 캐릭터는 휴대폰 게임의 <b>꾸미기 → PC에서 받기</b>로 가져올 수 있어요.</p>${DEMO ? '' : '<a class="go" href="./">게임으로 가기</a>'}</div>`;
    return;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => n >= 1e8 ? n / 1e8 + '억' : Math.floor(n / 1e4) + '만';

  // ---------- 지금 만드는 캐릭터 ----------
  const econ = store.get('econ:v1', null), maxMoney = econ && econ.me && +econ.me.maxMoney || 0;
  const lockOf = (k, i) => { const n = AV.NEED[k] && AV.NEED[k][i]; return n && n > maxMoney ? n : 0; };
  const fresh = s => AV.make({ base: 4, sex: s, hair: s ? 10 : 1, lip: s ? 1 : 0, expr: 14, pet: 0 });
  const allow = o => window.LookUI.allow(o, maxMoney);
  const game = () => { const s = store.get('look', null); return s && s.a || ''; };
  let me, undo = [], redo = [];
  { const d = store.get('studio', null), g = game(); me = allow(d && d.from === g && AV.dec(d.a) || AV.dec(g) || (DEMO ? demo() : fresh(0))); }
  const U = { tab: 'face', sub: {}, view: 'full', tool: 'pen', col: 4, mirror: true, ask: -1 };
  let px = artOf(); // px: 그림판에 놓인 칸들

  function artOf() { const a = AV.getX(me.x).art; return a ? a.px.slice() : Array(256).fill(0); }
  const X = () => { const r = AV.getX(me.x); return { tune: (r.tune || Array(12).fill(0)).slice(), free: Object.assign({}, r.free), art: r.art, pics: Object.assign({}, r.pics) }; };
  const keep = () => store.set('studio', { a: AV.enc(me), from: game() });
  function mark() { undo.push(AV.enc(me)); if (undo.length > 80) undo.shift(); redo = []; }
  function change(fn) { mark(); fn(); me = AV.make(me); keep(); render(); pop(); }
  function jump(from, to) { const c = from.pop(); if (!c) return; to.push(AV.enc(me)); me = AV.dec(c); px = artOf(); keep(); render(); pop(); }

  // ---------- 탭 ----------
  // 얼굴: [칸, 이름, 색 칸, 조절 번호들]
  const TUNE = { 0: '크기', 1: '간격', 2: '높이', 3: '눈꼬리', 4: '높이', 5: '기울기', 6: '크기', 7: '높이', 8: '크기', 9: '높이', 10: '얼굴 너비', 11: '얼굴 길이' };
  const ENDS = { 0: ['작게', '크게'], 1: ['모으기', '벌리기'], 2: ['위', '아래'], 3: ['처지게', '올라가게'], 4: ['위', '아래'], 5: ['순하게', '세게'], 6: ['작게', '크게'], 7: ['위', '아래'], 8: ['작게', '크게'], 9: ['위', '아래'], 10: ['좁게', '넓게'], 11: ['짧게', '길게'] };
  const TABS = [['face', '얼굴'], ['hair', '머리'], ['mood', '표정'], ['body', '몸'], ['wear', '옷'], ['draw', '무늬 그리기'], ['pic', '사진·그림'], ['deco', '소품'], ['bag', '보관함']];
  const SUBS = {
    face: [['who', '바탕'], ['face', '얼굴형', 'skin', [10, 11]], ['eye', '눈', 'ecol', [0, 1, 2, 3]], ['brow', '눈썹', '', [4, 5]], ['nose', '코', '', [6, 7]], ['lip', '입', '', [8, 9]], ['cheek', '볼'], ['beard', '수염']],
    hair: [['hair', '머리 모양', 'hcol']],
    mood: [['expr', '표정'], ['pose', '자세']],
    wear: [['top', '윗옷', 'tcol'], ['bot', '아래옷', 'bcol'], ['shoe', '신발', 'scol']],
    deco: [['hat', '모자', 'hatc'], ['glass', '안경', 'glc'], ['ear', '귀걸이'], ['neck', '목'], ['hand', '손'], ['back', '등'], ['pet', '오른쪽 친구'], ['pet2', '왼쪽 친구'], ['bg', '배경']]
  };
  const SIGHT = { face: 'face', eye: 'face', brow: 'face', nose: 'face', lip: 'face', cheek: 'face', beard: 'face', hair: 'face', expr: 'face', pose: 'full', top: 'top', bot: 'body', shoe: 'body', hat: 'hat', glass: 'face', ear: 'face', neck: 'top', hand: 'full', back: 'full', pet: 'pet', pet2: 'pet2', bg: 'bg' };
  const COLN = { skin: '피부색', hcol: '머리색', ecol: '눈동자색', tcol: '옷 색', bcol: '옷 색', scol: '신발 색', hatc: '모자 색', glc: '안경테 색' };

  const chips = (l, on, w) => `<div class="chips">${l.map(s => `<button class="${s[0] === on ? 'on' : ''}" data-a="${w}:${s[0]}">${s[1]}</button>`).join('')}</div>`;
  function colors(f) {
    const i = AV.FREE.indexOf(f), own = AV.getX(me.x).free[i], l = LI.COLORS[f];
    return `<div class="row"><b>${COLN[f]}</b><div class="cols">${l.map((c, n) => `<button class="${!own && me[f] === n ? 'on' : ''}" style="--c:${c}" data-a="set:${f}:${n}" aria-label="${COLN[f]} ${n + 1}"></button>`).join('')}<label class="own${own ? ' on' : ''}" style="--c:${own || '#fff'}"><input type="color" id="free-${i}" data-free="${i}" value="${own || l[me[f]] || l[0]}" aria-label="${COLN[f]} 직접 고르기">${own ? '' : '<i>+</i>'}</label></div></div>`;
  }
  const sliders = ids => { const t = X().tune; return `<div class="tunes">${ids.map(i => `<label><b>${TUNE[i]}</b><small>${ENDS[i][0]}</small><input type="range" id="tune-${i}" min="-10" max="10" step="1" value="${t[i]}" data-tune="${i}"><small>${ENDS[i][1]}</small></label>`).join('')}${ids.some(i => t[i]) ? `<button data-a="flat:${ids.join('.')}">처음대로</button>` : ''}</div>`; };
  const ask = (t, b) => `<div class="ask"><p>${t}</p><div>${b}</div></div>`;
  const NEW = '<button data-a="new:0">남자로 만들기</button><button data-a="new:1">여자로 만들기</button>';

  function items(k) {
    const n = k === 'lip' ? LI.LIPN.length : LI.NAMES[k].length, view = SIGHT[k];
    let ids = Array.from({ length: n }, (_, i) => i);
    if (me.base < 4 && k === 'expr') ids = LI.PHOTO_EXPR;
    if (me.base < 4 && k === 'glass') ids = AV.PHOTO_GLASS;
    if (k === 'hair') ids.sort((a, z) => (AV.WOMH.includes(z) === !!me.sex) - (AV.WOMH.includes(a) === !!me.sex) || a - z);
    return `<div class="grid${view === 'full' ? ' tall' : ''}">${ids.map(i => {
      const lock = lockOf(k, i), t = Object.assign({}, me, { [k]: i }), nm = k === 'lip' ? LI.LIPN[i] : LI.NAMES[k][i];
      if (k === 'hand' || k === 'back' || k === 'pose') t.pet = t.pet2 = 0;
      if (k === 'hair') t.hat = 0;
      const pic = view === 'bg' ? `<span style="background:${AV.BGS[i][1]}"></span>` : view[0] === 'p' && !i ? '<em>없음</em>' : AV.svg(t, { view });
      return `<button class="it${me[k] === i ? ' on' : ''}${lock ? ' lock' : ''}" data-a="${lock ? 'need:' + lock : `set:${k}:${i}`}">${pic}<small>${lock ? won(lock) + '원 필요' : nm}</small></button>`;
    }).join('')}</div>`;
  }

  // ---------- 무늬 그리기 ----------
  function wide(rows, c) { const o = Array(256).fill(0), h = rows.length, w = rows[0].length, y0 = (16 - h) >> 1, x0 = (16 - w) >> 1; rows.forEach((r, y) => [...r].forEach((q, x) => { if (q !== '.') o[(y + y0) * 16 + x + x0] = q === '#' ? c : parseInt(q, 16); })); return o; };
  const fill = f => Array.from({ length: 256 }, (_, i) => f(i % 16, i >> 4));
  const SAMPLE = [
    ['하트', wide(['..###....###..', '.#####..#####.', '##22##########', '##2###########', '##############', '##############', '.############.', '..##########..', '...########...', '....######....', '.....####.....', '......##......'], 4)],
    ['별', wide(['.......##.......', '.......##.......', '......####......', '......####......', '.....######.....', '################', '.##############.', '..############..', '...##########...', '...##########...', '..############..', '..#####..#####..', '.####......####.', '.##..........##.'], 6)],
    ['고양이', wide(['55........55', '5c5......5c5', '555555555555', '555555555555', '551155551155', '551155551155', '555555555555', '5cc55cc55cc5', '555511115555', '.5555555555.', '..55555555..'], 5)],
    ['스마일', wide(['....######....', '..##########..', '.############.', '.############.', '###11####11###', '###11####11###', '##############', '##############', '##1########1##', '###1######1###', '.###111111###.', '.############.', '..##########..', '....######....'], 6)],
    ['꽃', wide(['....cc.cc....', '...cccccccc..', '...cccccccc..', '.cccc666cccc.', 'cccc66666cccc', 'cccc66666cccc', '.cccc666cccc.', '...cccccccc..', '...cccccccc..', '....cc7cc....', '......7.77...', '...77.777....', '....777......'], 12)],
    ['번개', wide(['.....#####', '....#####.', '...#####..', '..#####...', '.########.', '########..', '...####...', '...###....', '..###.....', '..##......', '.##.......', '.#........'], 6)],
    ['줄무늬', fill((x, y) => y % 8 < 4 ? 9 : 2)],
    ['체크', fill((x, y) => (x % 8 < 4 ? 1 : 0) + (y % 8 < 4 ? 1 : 0) === 2 ? 4 : x % 8 < 4 || y % 8 < 4 ? 12 : 15)],
    ['땡땡이', fill((x, y) => { const d = (a, b) => (x - a) ** 2 + (y - b) ** 2 < 9; return d(3.5, 3.5) || d(11.5, 11.5) ? 2 : 12; })],
    ['얼룩무늬', fill((x, y) => { const v = Math.sin(x * .785 + Math.sin(y * .785) * 1.6) + Math.cos(y * .785 + x * .3925 * 2); return v > .7 ? 8 : v < -.7 ? 13 : 7; })]
  ];
  const thumb = p => { const d = {}; p.forEach((c, i) => { if (c) d[c] = (d[c] || '') + `M${i % 16},${i >> 4}h1v1h-1Z`; }); return `<svg viewBox="0 0 16 16" aria-hidden="true">${Object.keys(d).map(c => `<path d="${d[c]}" fill="${AV.ART[c]}" stroke="${AV.ART[c]}" stroke-width=".06"/>`).join('')}</svg>`; };
  const mode = () => { const a = AV.getX(me.x).art; return a ? a.mode : store.get('studioMode', 1); };
  function setArt(m) { const r = X(); r.art = { mode: m == null ? mode() : m, px: px.slice() }; me.x = AV.putX(r); }
  function drawTab() {
    const m = mode(), pic = AV.PIC[me.top];
    return `${pic ? ask(`'${LI.NAMES.top[me.top]}'은 그림으로 된 옷이라 무늬가 보이지 않아요.`, '<button data-a="set:top:0">기본 티로 갈아입기</button>') : ''}
      <div class="draw"><canvas id="pad" width="320" height="320" aria-label="16칸 그림판"></canvas>
      <div class="side"><div class="pal">${AV.ART.map((c, i) => i ? `<button class="${U.tool !== 'era' && U.col === i ? 'on' : ''}" style="--c:${c}" data-a="col:${i}" aria-label="색 ${i}"></button>` : '').join('')}</div>
      <div class="tools">${[['pen', '펜'], ['fill', '채우기'], ['era', '지우개']].map(t => `<button class="${U.tool === t[0] ? 'on' : ''}" data-a="tool:${t[0]}">${t[1]}</button>`).join('')}<button class="${U.mirror ? 'on' : ''}" data-a="mirror" aria-pressed="${U.mirror}">좌우 똑같이</button><button data-a="wipe">모두 지우기</button></div></div></div>
      <div class="row"><b>무늬 자리</b><div class="seg">${['가슴에 작게', '가슴에 크게', '옷 전체'].map((t, i) => `<button class="${m === i ? 'on' : ''}" data-a="mode:${i}">${t}</button>`).join('')}</div></div>
      <div class="row"><b>견본</b><small>펜 B · 채우기 G · 지우개 E 또는 오른쪽 단추 · 되돌리기 Ctrl+Z</small><label class="photo">사진으로 만들기<input type="file" id="photo" accept="image/*"></label></div>
      <div class="grid five">${SAMPLE.map((s, i) => `<button class="it" data-a="sample:${i}">${thumb(s[1])}<small>${s[0]}</small></button>`).join('')}</div>`;
  }
  function paintPad() {
    const c = document.getElementById('pad'); if (!c) return;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320);
    for (let i = 0; i < 256; i++) { const x = i % 16 * 20, y = (i >> 4) * 20; if (px[i]) { g.fillStyle = AV.ART[px[i]]; g.fillRect(x, y, 20, 20); } else if ((i % 16 + (i >> 4)) % 2) { g.fillStyle = '#eef0f7'; g.fillRect(x, y, 20, 20); } }
    g.strokeStyle = 'rgba(24,32,63,.1)'; g.beginPath(); for (let i = 0; i <= 16; i++) { g.moveTo(i * 20, 0); g.lineTo(i * 20, 320); g.moveTo(0, i * 20); g.lineTo(320, i * 20); } g.stroke();
    if (U.mirror) { g.strokeStyle = '#2f6fed'; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(160, 0); g.lineTo(160, 320); g.stroke(); g.setLineDash([]); g.lineWidth = 1; }
  }
  const spot = e => { const r = e.target.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 16), y = Math.floor((e.clientY - r.top) / r.height * 16); return x < 0 || y < 0 || x > 15 || y > 15 ? null : [x, y]; };
  const dot = (x, y) => { const c = rub || U.tool === 'era' ? 0 : U.col; px[y * 16 + x] = c; if (U.mirror) px[y * 16 + 15 - x] = c; };
  function pour(x, y) { const from = px[y * 16 + x], to = U.col; if (from === to) return; const q = [[x, y]]; while (q.length) { const [a, b] = q.pop(); if (a < 0 || b < 0 || a > 15 || b > 15 || px[b * 16 + a] !== from) continue; px[b * 16 + a] = to; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } }
  let pen = null, rub = false;
  function padDown(e) {
    const s = spot(e); if (!s) return; e.preventDefault(); mark(); rub = e.button === 2; // 마우스 오른쪽 단추는 지우개
    if (U.tool === 'fill' && !rub) { pour(...s); if (U.mirror) pour(15 - s[0], s[1]); }
    else { dot(...s); pen = s; try { e.target.setPointerCapture(e.pointerId); } catch {} }
    paintPad(); wear();
  }
  function padMove(e) { // 빨리 그어도 끊기지 않게 사이 칸을 잇는다
    const s = pen && spot(e); if (!s || s[0] === pen[0] && s[1] === pen[1]) return;
    const n = Math.max(Math.abs(s[0] - pen[0]), Math.abs(s[1] - pen[1])); for (let i = 1; i <= n; i++) dot(Math.round(pen[0] + (s[0] - pen[0]) * i / n), Math.round(pen[1] + (s[1] - pen[1]) * i / n));
    pen = s; paintPad(); wear();
  }
  const wear = () => { setArt(); stage(); };
  function fromPhoto(f) {
    const u = URL.createObjectURL(f), im = new Image();
    im.onerror = () => { URL.revokeObjectURL(u); say('이 사진은 열 수 없어요. 다른 사진으로 해 주세요.'); };
    im.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), k = Math.min(im.width, im.height); c.width = c.height = 16;
      g.imageSmoothingQuality = 'high'; g.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, 16, 16); URL.revokeObjectURL(u);
      const d = g.getImageData(0, 0, 16, 16).data, pal = AV.ART.map(h => h && [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
      change(() => { px = Array.from({ length: 256 }, (_, i) => { if (d[i * 4 + 3] < 90) return 0; let b = 1, bd = 1e9; pal.forEach((q, n) => { if (!q) return; const r = (q[0] + d[i * 4]) / 2, x = q[0] - d[i * 4], y = q[1] - d[i * 4 + 1], z = q[2] - d[i * 4 + 2], v = (2 + r / 256) * x * x + 4 * y * y + (3 - r / 256) * z * z; if (v < bd) { bd = v; b = n; } }); return b; }); setArt(); });
      say('사진을 16칸 무늬로 바꿨어요');
    };
    im.src = u;
  }

  // ---------- 사진·그림 넣기 (고치는 화면은 character-photo.js, 저장은 look-pics.js) ----------
  // [이름, 설명, 처음 모양]. 순서는 AV.PLACE
  const SPOT = [['얼굴', '얼굴 안에 들어가고 머리와 모자는 그대로예요. 눈, 코, 입은 사진 것을 써요.', 'face'], ['머리 전체', '머리와 얼굴을 통째로 바꿔요. 배경을 지운 사진이 잘 어울려요.', 'box'], ['가슴', '옷 가슴에 붙어요.', 'round'], ['옷 전체', '옷에 되풀이되는 무늬가 돼요.', 'box'], ['스티커', '캐릭터 앞 아무 데나 붙여요.', 'box'], ['캐릭터 통째로', '몸까지 모두 이 그림으로 바꿔요. 내가 그린 캐릭터를 쓸 때 좋아요.', 'box']];
  const files = {}; // 이번에 넣은 원본 (다시 고칠 때 쓴다. 저장하지 않는다)
  const spotNow = () => U.spot == null ? 0 : U.spot;
  const MOVE = [['s', '크기', 10, 400], ['r', '돌리기', -180, 180], ['x', '좌우', -200, 200], ['y', '위아래', -200, 200]];
  function picTab() {
    const k = spotNow(), q = X().pics[k], cloth = AV.PIC[me.top];
    return `<div class="chips">${SPOT.map((s, i) => `<button class="${i === k ? 'on' : ''}" data-a="spot:${i}">${s[0]}${X().pics[i] ? ' ✓' : ''}</button>`).join('')}</div>
      <p class="note">${SPOT[k][1]}</p>${k === 3 && cloth ? ask(`'${LI.NAMES.top[me.top]}'은 그림으로 된 옷이라 무늬가 보이지 않아요.`, '<button data-a="set:top:0">기본 티로 갈아입기</button>') : ''}
      <div class="drop${q ? ' has' : ''}">${q ? `<img src="${AV.picUrl(q.id)}" alt="넣은 사진">` : ''}<div><label class="photo go">${q ? '다른 파일 넣기' : '그림이나 사진 파일 넣기'}<input type="file" id="pic" accept="image/*"></label>${q ? '<button class="mini" data-a="fix">사진 고치기</button><button class="mini del" data-a="unpic">빼기</button>' : '<p>파일을 여기로 끌어다 놓거나, 복사한 그림을 Ctrl+V로 붙여 넣어도 돼요.</p>'}</div></div>
      ${q ? `<div class="tunes">${MOVE.map(m => `<label><b>${m[1]}</b><input type="range" id="move-${m[0]}" min="${m[2]}" max="${m[3]}" value="${m[0] === 'r' && q.r > 180 ? q.r - 360 : q[m[0]]}" data-move="${m[0]}"></label>`).join('')}</div><p class="note">왼쪽 캐릭터 위에서 끌면 사진이 움직이고, 휠을 돌리면 크기가 바뀌어요.</p><button class="mini" data-a="center">자리 처음대로</button>` : ''}
      <p class="note warn">사진은 이 컴퓨터에만 있다가, 게임이나 휴대폰으로 보내면 작게 줄여서 게임 서버에 올려요. 그때부터 친구들도 볼 수 있어요. 캐릭터에서 빼고 다시 보내면 서버에서도 지워요.</p>`;
  }
  function editPic(img, k) {
    window.PhotoEdit.open(img, { shape: SPOT[k][2], say, done: async u => {
      let id; try { id = await window.LookPics.add(u); } catch (e) { say(e.message === 'full' ? '저장 공간이 가득 찼어요. 보관함의 캐릭터를 지우고 다시 해 주세요.' : '이 사진은 넣을 수 없어요.'); return; }
      files[k] = { id, img };
      change(() => { const r = X(), q = r.pics[k]; if (k === 0 && me.base !== 4) { me.base = 4; if (AV.WOMH.includes(me.hair) !== !!me.sex) me.hair = me.sex ? 10 : 1; } r.pics[k] = q ? Object.assign({}, q, { id }) : { id, x: 0, y: 0, s: 100, r: 0 }; me.x = AV.putX(r); });
      say('캐릭터에 넣었어요');
    } });
  }
  function takeFile(f) {
    if (!f || window.PhotoEdit.busy()) return;
    if (!/^image\//.test(f.type)) { say('그림이나 사진 파일만 넣을 수 있어요.'); return; }
    const u = URL.createObjectURL(f), img = new Image(), k = spotNow();
    img.onerror = () => { URL.revokeObjectURL(u); say('이 파일은 열 수 없어요. JPG나 PNG로 바꿔서 넣어 주세요.'); };
    img.onload = () => { editPic(img, k); URL.revokeObjectURL(u); }; img.src = u;
  }
  function moveBy(fn) { const r = X(), k = spotNow(), q = r.pics[k]; if (!q) return false; r.pics[k] = Object.assign({}, q); fn(r.pics[k]); me.x = AV.putX(r); me = AV.make(me); stage(); return true; }
  const settle = () => { keep(); render(); };
  const again = () => [AV.enc(me), game()].concat(undo, redo, bag().map(x => x.a)); // 아직 쓰는 사진이 있는 모습들

  // ---------- 보관함 ----------
  const bag = () => { const l = store.get('looks', []); return Array.isArray(l) ? l.filter(x => x && AV.dec(x.a)) : []; };
  function bagTab() {
    const l = bag();
    return `<div class="row"><b>보관함</b><button class="mini" data-a="stash">지금 캐릭터 보관하기</button></div>
      ${l.length ? `<div class="grid bag">${l.map((x, i) => `<div class="it${x.a === AV.enc(me) ? ' on' : ''}"><button data-a="wear:${i}" aria-label="${esc(x.n)} 꺼내기">${AV.svg(AV.dec(x.a), { view: 'stand', solo: 1 })}</button><input id="bag-${i}" data-name="${i}" maxlength="10" value="${esc(x.n)}" aria-label="이름"><button class="del" data-a="drop:${i}">${U.ask === i ? '정말 지우기' : '지우기'}</button></div>`).join('')}</div>` : '<p class="note">아직 보관한 캐릭터가 없어요. 마음에 드는 모습을 30개까지 모아 두고 바꿔 입을 수 있어요.</p>'}
      <div class="row"><b>캐릭터 코드로 옮기기</b></div>
      <div class="code"><input id="code" value="" placeholder="캐릭터 코드를 붙여 넣어 주세요" autocomplete="off" aria-label="캐릭터 코드"><button class="mini" data-a="load">불러오기</button><button class="mini" data-a="copy">내 코드 복사</button></div>`;
  }

  // ---------- 화면 ----------
  function body() {
    const t = U.tab, photo = me.base < 4;
    if (t === 'draw') return drawTab();
    if (t === 'pic') return picTab();
    if (t === 'bag') return bagTab();
    if (t === 'body') return [['sex', '성별', ['남자', '여자']]].filter(() => !photo).concat(LI.BODY).map(([k, n, l]) => `<div class="row"><b>${n}</b><div class="seg">${l.map((x, i) => `<button class="${me[k] === i ? 'on' : ''}" data-a="set:${k}:${i}">${x}</button>`).join('')}</div></div>`).join('');
    const subs = SUBS[t], [k, , col, tune] = subs.find(s => s[0] === U.sub[t]) || subs[0], head = subs.length > 1 ? chips(subs, k, 'sub') : '';
    if (k === 'who') {
      const card = (av, on, a, n) => `<button class="it${on ? ' on' : ''}" data-a="${a}">${AV.svg(av, { view: 'bust' })}<small>${n}</small></button>`;
      return `${head}<div class="grid">${[0, 1].map(s => card(me.base === 4 && me.sex === s ? me : fresh(s), me.base === 4 && me.sex === s, 'new:' + s, s ? '여자' : '남자')).join('')}${[0, 1, 2, 3].map(c => card(AV.preset(c), me.base === c, 'base:' + c, `${c + 1}번 얼굴`)).join('')}</div>
        <p class="note">남자와 여자는 얼굴을 하나하나 디자인할 수 있어요. 1~4번은 얼굴이 정해져 있고 옷과 소품을 바꿀 수 있어요.</p>`;
    }
    if (photo && (t === 'face' || t === 'hair')) return head + ask('이 캐릭터는 얼굴과 머리가 정해져 있어요. 직접 만들면 하나하나 바꿀 수 있어요.', NEW);
    const pic = AV.PIC[me.top];
    if (pic && (k === 'bot' || k === 'shoe' && pic[5])) return head + ask(`'${LI.NAMES.top[me.top]}'에는 ${pic[5] ? '바지와 신발까지' : '치마까지'} 들어 있어요. 윗옷을 바꾸면 따로 고를 수 있어요.`, '');
    return head + (tune ? sliders(tune) : '') + (col && !(pic && k === 'top') ? colors(col) : '') + items(k);
  }
  function stage() {
    const e = document.getElementById('av'); if (!e) return;
    const v = U.view;
    e.className = 'av ' + v;
    e.innerHTML = v === 'game' ? `<div class="g-row"><i>${AV.svg(me, { view: 'face' })}</i><b>나</b><em>내 차례예요</em></div><div class="g-cards">${[[5, 2, '이겼을 때'], [0, 0, '기다릴 때'], [2, 7, '졌을 때']].map(c => `<div style="background:${AV.BGS[me.bg][1]}">${AV.svg(me, { view: 'bust', ex: c[0], pose: c[1] })}<small>${c[2]}</small></div>`).join('')}</div>` : AV.svg(me, { view: v === 'face' ? 'face' : 'stand' });
    document.getElementById('room').style.background = v === 'game' ? '#3f86f5' : AV.BGS[me.bg][1];
    const sent = AV.enc(me) === game(), b = document.getElementById('send');
    b.textContent = sent ? '게임에 있는 모습이에요' : '게임에 보내기'; b.disabled = sent && !IN;
    if (sent && IN) b.textContent = '게임으로 돌아가기';
    document.getElementById('undo').disabled = !undo.length; document.getElementById('redo').disabled = !redo.length;
  }
  let lastKey = '';
  function render() {
    if (!document.getElementById('av')) {
      app.innerHTML = `<header>${IN ? '<button data-a="close">← 게임으로</button>' : DEMO ? '<span></span>' : '<a href="./">← 게임으로</a>'}<h1>캐릭터 디자인</h1><div><button id="install" data-a="install" hidden>컴퓨터에 설치</button><button data-a="png">그림 저장</button></div></header>
        <section class="stage"><div id="room"><div id="av"></div></div>
          <div class="views" role="group" aria-label="보는 방법">${[['full', '전신'], ['face', '얼굴'], ['game', '게임에서']].map(v => `<button data-a="view:${v[0]}">${v[1]}</button>`).join('')}</div>
          <div class="acts"><button id="undo" data-a="undo">되돌리기</button><button id="redo" data-a="redo">다시 하기</button><button data-a="rand">랜덤</button></div></section>
        <section class="work"><nav>${TABS.map(t => `<button data-a="tab:${t[0]}">${t[1]}</button>`).join('')}</nav><div id="body"></div><footer><button data-a="stash">보관하기</button><button data-a="phone">휴대폰으로 보내기</button><button id="send" class="go" data-a="send"></button></footer></section><div id="dlg" hidden></div>`;
    }
    const b = document.getElementById('body'), key = U.tab + (U.sub[U.tab] || ''), top = key === lastKey ? b.scrollTop : 0, chip = b.querySelector('.chips'), cx = chip && key.startsWith(U.tab) ? chip.scrollLeft : 0, cols = [...b.querySelectorAll('.cols')].map(x => x.scrollLeft);
    b.innerHTML = body(); b.scrollTop = top;
    const nc = b.querySelector('.chips'); if (nc) { nc.scrollLeft = cx; near(nc); }
    if (key === lastKey) b.querySelectorAll('.cols').forEach((x, i) => { x.scrollLeft = cols[i] || 0; });
    lastKey = key; app.dataset.tab = U.tab;
    app.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x.dataset.a === 'tab:' + U.tab)); near(app.querySelector('nav'));
    app.querySelectorAll('.views button').forEach(x => { const on = x.dataset.a === 'view:' + U.view; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    document.getElementById('install').hidden = !setup;
    stage(); paintPad();
  }
  const near = l => { const o = l.querySelector('.on'); if (o && (o.offsetLeft - l.offsetLeft < l.scrollLeft || o.offsetLeft - l.offsetLeft + o.offsetWidth > l.scrollLeft + l.clientWidth)) l.scrollLeft = o.offsetLeft - l.offsetLeft - l.clientWidth / 2 + o.offsetWidth / 2; };
  const pop = () => { const e = document.getElementById('av'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
  let sayT; function say(t) { const e = document.getElementById('toast'); e.textContent = t; e.className = 'on'; clearTimeout(sayT); sayT = setTimeout(() => { e.className = ''; }, 2600); }

  // ---------- 그림으로 저장 ----------
  const as64 = src => fetch(src).then(r => r.blob()).then(b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }));
  async function png() {
    let s = await window.LookPics.fill(AV.svg(me, { view: 'stand', solo: 1 }));
    for (const src of new Set(s.match(/(faces\/\d-\d|clothes\/[a-z]+)\.webp/g) || [])) s = s.split(src).join(await as64(src));
    s = s.replace(/viewBox="[^"]*"/, 'viewBox="0 -46 260 432"').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1728" ');
    const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); });
    const c = document.createElement('canvas'); c.width = 1040; c.height = 1728; c.getContext('2d').drawImage(im, 0, 0, 1040, 1728); return c.toDataURL('image/png');
  }
  async function showPng() {
    let u; try { u = await png(); } catch { say('그림을 만들지 못했어요. 다시 눌러 주세요.'); return; }
    const d = document.getElementById('dlg'); d.hidden = false;
    d.innerHTML = `<div role="dialog" aria-label="그림 저장"><img src="${u}" alt="내 캐릭터"><p>배경이 투명한 그림이에요.${DEMO ? ' 그림을 마우스 오른쪽 단추로 눌러 저장해 주세요.' : ''}</p><div><button data-a="shut">닫기</button>${DEMO ? '' : `<a class="go" href="${u}" download="my-character.png">저장하기</a>`}</div></div>`;
  }

  // ---------- 휴대폰으로 보내기 (look-send.js) ----------
  let gift = null, turn = 0;
  function shut() { turn++; if (gift) { gift.stop(); gift = null; } const d = document.getElementById('dlg'); if (d) d.hidden = true; }
  // 사진이 든 캐릭터를 처음 내보낼 때 한 번 묻는다
  function agreed(next) {
    const ids = window.LookPics.idsOf(me), ok = store.get('picOk', []); if (ids.every(i => ok.includes(i))) return true;
    const d = document.getElementById('dlg'); d.hidden = false;
    d.innerHTML = `<div role="dialog" aria-label="사진 올리기"><h2>사진을 함께 보낼까요?</h2><p>캐릭터에 넣은 사진이 게임 서버에 올라가고, 게임을 하는 친구들이 볼 수 있어요. 서버에는 비밀번호가 없어서 주소를 아는 사람도 볼 수 있어요. 다른 사람의 얼굴이라면 먼저 물어봐 주세요.</p><div><button data-a="shut">취소</button><button class="go" data-a="agree:${next}">보내기</button></div></div>`;
    return false;
  }
  // 게임에 있는 모습의 사진도 서버에 남겨 둔 채로 지금 사진을 올린다
  const upAll = () => { const a = X(), b = AV.dec(game()), l = Object.values(b ? AV.getX(b.x).pics : {}).concat(Object.values(a.pics)), pics = {}; [...new Map(l.map(q => [q.id, q])).values()].slice(-6).forEach((q, i) => { pics[i] = q; }); return AV.make(Object.assign({}, me, { x: AV.putX({ pics }) })); };
  async function toPhone() {
    shut(); const my = turn, d = document.getElementById('dlg');
    const box = h => { d.hidden = false; d.innerHTML = `<div role="dialog" aria-label="휴대폰으로 보내기"><h2>휴대폰으로 보내기</h2>${h}</div>`; };
    const STEP = '<ol><li>휴대폰에서 게임을 열고 <b>꾸미기</b>를 눌러요.</li><li>오른쪽 위 <b>PC에서 받기</b>를 눌러요.</li><li>이 숫자를 적으면 캐릭터가 바뀌어요.</li></ol>', CLOSE = '<button data-a="shut">닫기</button>';
    if (!DEMO && !agreed('phone')) return;
    if (DEMO) { box(`<strong class="num">123 456</strong>${STEP}<p>체험판이라 이 숫자는 보기예요.</p><div>${CLOSE}</div>`); return; }
    box(`<p>숫자를 만드는 중…</p><div>${CLOSE}</div>`);
    try {
      if (!await window.LookPics.sync(upAll())) throw new Error('pics');
      const now = AV.enc(me), g = await window.LookSend.give(now, ok => { if (ok) window.LookPics.given(now); if (my !== turn) return; gift = null; box(ok ? `<p class="big">휴대폰에서 받았어요!</p><div>${CLOSE}</div>` : `<p>10분이 지나서 숫자를 쓸 수 없어요.</p><div>${CLOSE}<button class="go" data-a="phone">새 숫자 받기</button></div>`); });
      if (my !== turn) { g.stop(); return; }
      gift = g; box(`<strong class="num">${g.n.slice(0, 3)} ${g.n.slice(3)}</strong>${STEP}<p>숫자는 10분 동안, 이 창을 닫기 전까지 쓸 수 있어요.</p><div>${CLOSE}</div>`);
    } catch (e) { console.warn('look', e.message); if (my === turn) box(`<p>연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.</p><div>${CLOSE}<button class="go" data-a="phone">다시 하기</button></div>`); }
  }
  // 컴퓨터 바탕화면에 앱으로 설치 (크롬, 엣지)
  let setup = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (IN) return; setup = e; const b = document.getElementById('install'); if (b) b.hidden = false; });

  // ---------- 누르기 ----------
  function stash() {
    const l = bag(), a = AV.enc(me);
    if (l.some(x => x.a === a)) { say('이미 보관한 모습이에요'); return; }
    if (l.length >= 30) { say('보관함이 가득 찼어요. 하나를 지우고 다시 해 주세요.'); return; }
    l.unshift({ a, n: `캐릭터 ${l.length + 1}` });
    say(store.set('looks', l) ? '보관함에 넣었어요' : '저장 공간이 없어서 보관하지 못했어요');
    if (U.tab === 'bag') render();
  }
  function send() {
    if (DEMO) { say('체험판이라 실제 게임에는 보내지 않아요'); return; }
    if (!agreed('send')) return;
    if (AV.enc(me) !== game()) {
      if (!store.set('look', { a: AV.enc(me), d: 1 })) { say('저장 공간이 없어서 보내지 못했어요'); return; }
      store.set('petGift', 1); keep();
      if (!IN) say('게임 캐릭터를 바꿨어요');
    }
    const done = () => { if (IN) window.parent.postMessage({ np: 'look' }, location.origin); else stage(); };
    if (!window.LookPics.idsOf(me).length) { window.LookPics.sync(me).catch(() => {}); done(); return; }
    const b = document.getElementById('send'); b.disabled = true; b.textContent = '사진 올리는 중…';
    window.LookPics.sync(me).catch(() => false).then(ok => { if (!ok) say('내 캐릭터는 바꿨어요. 사진은 인터넷이 연결되면 친구들에게 보여요.'); setTimeout(done, ok ? 0 : IN ? 1800 : 0); });
  }
  function act(v) {
    const [w, k, i] = v.split(':');
    if (w !== 'drop') U.ask = -1;
    if (w === 'phone') { toPhone(); return; }
    if (w === 'install') { setup?.prompt(); setup = null; render(); return; }
    if (w === 'tab') { U.tab = k; if (k === 'draw' || k === 'wear' || k === 'body' || k === 'pic') { if (U.view === 'face') U.view = 'full'; } else if (k === 'face' || k === 'hair') { if (U.view === 'full') U.view = 'face'; } render(); }
    else if (w === 'sub') { U.sub[U.tab] = k; render(); }
    else if (w === 'view') { U.view = k; render(); }
    else if (w === 'undo') jump(undo, redo);
    else if (w === 'redo') jump(redo, undo);
    else if (w === 'need') say(`게임에서 재산이 ${won(+k)}원이 되면 쓸 수 있어요`);
    else if (w === 'set') change(() => { me[k] = +i; me.x = AV.unfree(me.x, k); if (k === 'sex' && AV.WOMH.includes(me.hair) !== !!me.sex) me.hair = me.sex ? 10 : 1; });
    else if (w === 'flat') change(() => { const r = X(); k.split('.').forEach(n => { r.tune[n] = 0; }); me.x = AV.putX(r); });
    else if (w === 'new') { if (me.base === 4 && me.sex === +k) return; change(() => { const s = +k; me.base = 4; me.sex = s; if (AV.WOMH.includes(me.hair) !== !!s) me.hair = s ? 10 : 1; me.lip = s ? me.lip || 1 : 0; if (s) me.beard = 0; }); }
    else if (w === 'base') change(() => { me.base = +k; me.sex = AV.preset(+k).sex; if (!AV.PHOTO_GLASS.includes(me.glass)) me.glass = 0; if (!LI.PHOTO_EXPR.includes(me.expr)) me.expr = 0; });
    else if (w === 'rand') change(() => { const r = AV.random(Math.random, me.base === 4 ? null : me.sex, (a, n) => !lockOf(a, n)), x = X(); if (me.base < 4) { r.base = me.base; if (!AV.PHOTO_GLASS.includes(r.glass)) r.glass = 0; if (!LI.PHOTO_EXPR.includes(r.expr)) r.expr = 0; } r.pet = me.pet; r.pet2 = me.pet2; x.free = {}; x.tune = x.tune.map(() => Math.round((Math.random() + Math.random() - 1) * 6)); r.x = AV.putX(x); me = r; }); // 그린 무늬, 사진, 반려동물은 그대로 둔다
    else if (w === 'col') { U.col = +k; if (U.tool === 'era') U.tool = 'pen'; render(); }
    else if (w === 'tool') { U.tool = k; render(); }
    else if (w === 'mirror') { U.mirror = !U.mirror; render(); }
    else if (w === 'mode') { store.set('studioMode', +k); change(() => setArt(+k)); }
    else if (w === 'wipe') change(() => { px = Array(256).fill(0); setArt(); });
    else if (w === 'sample') { const all = +k > 5; change(() => { px = SAMPLE[+k][1].slice(); setArt(all ? 2 : mode() === 2 ? 1 : mode()); }); }
    else if (w === 'stash') stash();
    else if (w === 'wear') { const x = bag()[+k]; if (x) change(() => { me = allow(AV.dec(x.a)); px = artOf(); }); }
    else if (w === 'drop') { if (U.ask !== +k) { U.ask = +k; render(); return; } U.ask = -1; const l = bag(); l.splice(+k, 1); store.set('looks', l); render(); }
    else if (w === 'copy') { const c = AV.enc(me); Promise.resolve().then(() => navigator.clipboard.writeText(c)).then(() => say('캐릭터 코드를 복사했어요'), () => { const e = document.getElementById('code'); e.value = c; e.select(); say('Ctrl+C를 눌러 복사해 주세요'); }); }
    else if (w === 'load') { const o = AV.dec(document.getElementById('code').value.trim()); if (!o) { say('코드가 맞지 않아요. 처음부터 끝까지 복사했는지 봐 주세요.'); return; } const a = allow(o), cut = AV.enc(a) !== AV.enc(o); change(() => { me = a; px = artOf(); }); say(cut ? '불러왔어요. 아직 못 쓰는 물건은 뺐어요.' : '코드로 불러왔어요'); }
    else if (w === 'spot') { U.spot = +k; render(); }
    else if (w === 'unpic') { change(() => { const r = X(); delete r.pics[spotNow()]; me.x = AV.putX(r); }); }
    else if (w === 'center') change(() => { const r = X(), q = r.pics[spotNow()]; if (q) r.pics[spotNow()] = { id: q.id, x: 0, y: 0, s: 100, r: 0 }; me.x = AV.putX(r); });
    else if (w === 'fix') { const n = spotNow(), q = X().pics[n], f = files[n]; if (!q) return; if (f && f.id === q.id) { editPic(f.img, n); return; } const im = new Image(); im.onload = () => editPic(im, n); im.src = AV.picUrl(q.id); }
    else if (w === 'agree') { store.set('picOk', [...new Set(store.get('picOk', []).concat(window.LookPics.idsOf(me)))].slice(-60)); shut(); k === 'send' ? send() : toPhone(); }
    else if (w === 'png') showPng();
    else if (w === 'shut') shut();
    else if (w === 'send') send();
    else if (w === 'close') window.parent.postMessage({ np: 'lookClose' }, location.origin);
  }
  app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a); else if (e.target.id === 'dlg') shut(); });
  // 밀대와 색 고르기: 움직이는 동안은 그림만 바꾸고, 놓으면 목록까지 다시 그린다
  app.addEventListener('contextmenu', e => { if (e.target.id === 'pad') e.preventDefault(); });
  app.addEventListener('dragover', e => e.preventDefault());
  app.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && U.tab === 'draw') fromPhoto(f); else if (f) { if (U.tab !== 'pic') { U.tab = 'pic'; render(); } takeFile(f); } }); // 사진 끌어다 놓기
  addEventListener('paste', e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])].find(x => /^image\//.test(x.type)); if (!f || window.PhotoEdit.busy()) return; e.preventDefault(); if (U.tab !== 'pic') { U.tab = 'pic'; render(); } takeFile(f); });
  // 캐릭터 위에서 끌어 사진 옮기기, 휠로 크기
  let hold = null, wheelT;
  const unit = () => { const s = document.querySelector('#av svg'), m = s && s.getScreenCTM(); return m ? 1 / m.a : 1; };
  app.addEventListener('pointerdown', e => { if (U.tab !== 'pic' || U.view === 'game' || e.button || !e.target.closest('#room') || !X().pics[spotNow()]) return; e.preventDefault(); mark(); const q = X().pics[spotNow()]; hold = { x: e.clientX, y: e.clientY, q, u: unit() }; });
  addEventListener('pointermove', e => { if (hold) moveBy(q => { q.x = Math.max(-200, Math.min(200, hold.q.x + (e.clientX - hold.x) * hold.u)); q.y = Math.max(-200, Math.min(200, hold.q.y + (e.clientY - hold.y) * hold.u)); }); });
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => { if (hold) { hold = null; settle(); } });
  app.addEventListener('wheel', e => { if (U.tab !== 'pic' || U.view === 'game' || !e.target.closest('#room') || !X().pics[spotNow()]) return; e.preventDefault(); if (!wheelT) mark(); clearTimeout(wheelT); moveBy(q => { q.s = Math.max(10, Math.min(400, q.s * (e.deltaY < 0 ? 1.06 : 1 / 1.06) + (e.deltaY < 0 ? .5 : -.5))); }); wheelT = setTimeout(() => { wheelT = 0; settle(); }, 350); }, { passive: false });
  let live = false;
  app.addEventListener('input', e => {
    const t = e.target, d = t.dataset;
    if (d.tune == null && d.free == null && d.move == null) return;
    if (!live) { mark(); live = true; }
    if (d.move) { moveBy(q => { q[d.move] = d.move === 'r' ? (+t.value + 360) % 360 : +t.value; }); return; }
    const r = X(); if (d.tune != null) r.tune[+d.tune] = +t.value; else r.free[d.free] = t.value.toLowerCase();
    me.x = AV.putX(r); stage();
  });
  app.addEventListener('change', e => {
    const t = e.target, d = t.dataset;
    if (d.tune != null || d.free != null || d.move != null) { live = false; me = AV.make(me); keep(); render(); const n = document.getElementById(t.id); if (n) n.focus({ preventScroll: true }); }
    else if (d.name != null) { const l = bag(); if (l[+d.name]) { l[+d.name].n = t.value.trim().slice(0, 10) || '캐릭터'; store.set('looks', l); } }
    else if (t.id === 'photo' && t.files[0]) fromPhoto(t.files[0]);
    else if (t.id === 'pic' && t.files[0]) { takeFile(t.files[0]); t.value = ''; }
  });
  app.addEventListener('pointerdown', e => { if (e.target.id === 'pad') padDown(e); });
  app.addEventListener('pointermove', e => { if (e.target.id === 'pad') padMove(e); });
  for (const x of ['pointerup', 'pointercancel']) app.addEventListener(x, () => { if (pen || U.tab === 'draw') { pen = null; keep(); } });
  addEventListener('keydown', e => {
    const text = /^(text|)$/.test(e.target.type || '') && e.target.tagName === 'INPUT';
    if (window.PhotoEdit.busy()) return;
    if (e.key === 'Escape') shut();
    if (U.tab === 'draw' && !text && !e.ctrlKey && !e.metaKey && !e.altKey) { const t = { b: 'pen', g: 'fill', e: 'era' }[e.key.toLowerCase()] || { KeyB: 'pen', KeyG: 'fill', KeyE: 'era' }[e.code]; if (t) act('tool:' + t); } // 한글 자판이어도 되게 자리로도 본다
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !text) { e.preventDefault(); e.shiftKey ? jump(redo, undo) : jump(undo, redo); }
  });
  addEventListener('storage', e => { if (e.key === 'nmpz:look') stage(); });

  // 체험판을 처음 열었을 때의 모습
  function demo() {
    const q = AV.make({ base: 4, sex: 1, skin: 0, face: 6, hair: 9, eye: 4, lip: 1, cheek: 1, expr: 14, top: 0, tcol: 0, bot: 7, shoe: 1, scol: 12, hat: 15, hatc: 3, pet: 1, bg: 8, pose: 4, build: 1 });
    q.x = AV.putX({ tune: [3, 0, 1, 2, 0, 0, -2, 0, 0, 0, 0, 0], free: { 1: '#b5523b', 4: '#3d6fd1' }, art: { mode: 1, px: wide(['55........55', '5c5......5c5', '555555555555', '555555555555', '551155551155', '551155551155', '555555555555', '5cc55cc55cc5', '555511115555', '.5555555555.', '..55555555..'], 5) } });
    return q;
  }
  U.view = 'full'; render(); window.LookPics.tidy(again()); // 지난번에 쓰다 만 사진은 지운다
})();
