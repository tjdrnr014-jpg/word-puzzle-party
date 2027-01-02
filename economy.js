// 경제: 게임을 하면 별과 돈을 받고, 돈은 별을 사는 데 쓰고, 별로 집을 고친다 (house.js). 의상/아이템, 컴퓨터 5명 프로필도 여기 있다.
// 빚은 없다. 카드 게임은 가진 돈까지만 잃고, 돈이 떨어지면 하루 한 번 FREE_MONEY 까지 무료로 채운다.
{
  const KEY = 'nmpz:econ:v1';
  const START_MONEY = 1000000;      // 초반 돈 100만원
  const FREE_MONEY = 100000;        // 하루 한 번 무료로 채우는 금액. 별 하나 값(20만원)보다 작아야 공짜 돈이 별이 되지 않는다
  const RESET_PASSWORD = '1225';    // 전체 초기화 비밀번호

  // 오늘의 퍼즐을 처음 깼을 때 받는 보상
  const dailyReward = days => 30000 + Math.min(Math.max(1, days) - 1, 6) * 10000; // 연속 출석일수에 따라 30,000~90,000원

  const CPU_NAMES = ['민수', '서연', '지훈', '하은', '도윤', '수아', '준호', '예린', '태양', '소희', '현우', '지민', '건우', '채원', '시우'];
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const fmtWon = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR') + '원';
  const shortWon = n => {
    const a = Math.abs(Math.round(n)), sg = n < 0 ? '-' : '';
    if (a >= 100000000) return sg + (a / 100000000).toFixed(a % 100000000 ? 1 : 0) + '억';
    if (a >= 10000) return sg + Math.floor(a / 10000) + '만' + (a % 10000 >= 1000 ? Math.floor((a % 10000) / 1000) + '천' : '');
    return sg + a.toLocaleString('ko-KR');
  };

  // 베팅은 카드 게임에서만 한다. 나머지 게임은 잃는 돈 없이 이긴 사람이 상금을 받는다.
  const BET_KINDS = ['gostop', 'poker2', 'holdem2'];
  const WIN_REWARDS = [10000, 20000, 30000]; // 이기거나 깨면 받는 상금: 쉬움, 보통, 어려움 (단계가 없는 게임은 보통)
  const winReward = (kind, lv) => WIN_REWARDS[window.MG && MG.games[kind] && MG.games[kind].race ? Math.max(0, Math.min(2, (lv || 1) - 1)) : 1];
  const isBet = kind => BET_KINDS.includes(kind);

  // 판돈 설정 규칙 (고스톱: 100~1000 / 포커·홀덤: 100~10000 / 오목·오셀로·빙고: 1000~100000 / 나머지: 1000~10000)
  function stakeRule(kind) {
    if (kind === 'gostop') return { def: 100, min: 100, max: 1000, step: 100, label: '점당 금액' };
    // 포커·홀덤: 기본 판돈 100원 ~ 10,000원 (1천원까지는 100원씩, 그 위로는 1천원씩)
    if (kind === 'poker2' || kind === 'holdem2') return { def: 1000, min: 100, max: 10000, step: 100, label: '기본 판돈', next: (cur, dir) => dir > 0 ? (cur < 1000 ? cur + 100 : cur + 1000) : (cur <= 1000 ? cur - 100 : cur - 1000) };
    // 오목·오셀로·빙고·숫자 타일·주사위·원카드·과일 종·비밀 숫자: 1,000원 ~ 100,000원 (1만원까지는 1천원씩, 그 위로는 1만원씩)
    if (['omok2', 'oth2', 'bingo2'].includes(kind) || window.TABLE_META && window.TABLE_META.KINDS.includes(kind)) {
      return { def: 1000, min: 1000, max: 100000, step: 1000, label: '판돈',
        next: (cur, dir) => dir > 0 ? (cur < 10000 ? cur + 1000 : cur + 10000) : (cur <= 10000 ? cur - 1000 : cur - 10000) };
    }
    return { def: 1000, min: 1000, max: 10000, step: 1000, label: '판돈' };
  }

  // 500만원 단위 의상 · 아이템 카탈로그
  const ITEMS = [
    // 옷 (outfit)
    { id: 'o0', cat: 'outfit', name: '기본티', icon: '👕', need: 0 },
    { id: 'o1', cat: 'outfit', name: '예쁜 원피스', icon: '👗', need: 5000000 },
    { id: 'o2', cat: 'outfit', name: '명품 정장', icon: '🤵', need: 10000000 },
    { id: 'o3', cat: 'outfit', name: '럭셔리 코트', icon: '🧥', need: 15000000 },
    { id: 'o4', cat: 'outfit', name: '왕족 드레스', icon: '👑', need: 25000000 },
    // 가방 (bag)
    { id: 'b0', cat: 'bag', name: '없음', icon: '', need: 0 },
    { id: 'b1', cat: 'bag', name: '캔버스백', icon: '👜', need: 5000000 },
    { id: 'b2', cat: 'bag', name: '명품 토트백', icon: '🛍️', need: 10000000 },
    { id: 'b3', cat: 'bag', name: '골드 백', icon: '💼', need: 20000000 },
    // 악세사리 (acc)
    { id: 'a0', cat: 'acc', name: '없음', icon: '', need: 0 },
    { id: 'a1', cat: 'acc', name: '선글라스', icon: '🕶️', need: 5000000 },
    { id: 'a2', cat: 'acc', name: '진주 목걸이', icon: '📿', need: 10000000 },
    { id: 'a3', cat: 'acc', name: '다이아 반지', icon: '💎', need: 15000000 },
    { id: 'a4', cat: 'acc', name: '황금 왕관', icon: '👑', need: 20000000 },
    // 자동차 (car)
    { id: 'c0', cat: 'car', name: '없음', icon: '', need: 0 },
    { id: 'c1', cat: 'car', name: '경차', icon: '🚗', need: 5000000 },
    { id: 'c2', cat: 'car', name: 'SUV', icon: '🚙', need: 10000000 },
    { id: 'c3', cat: 'car', name: '스포츠카', icon: '🏎️', need: 20000000 },
    // 집 (house)
    { id: 'h0', cat: 'house', name: '없음', icon: '', need: 0 },
    { id: 'h1', cat: 'house', name: '아늑한 원룸', icon: '🏠', need: 5000000 },
    { id: 'h2', cat: 'house', name: '고급 아파트', icon: '🏢', need: 15000000 },
    { id: 'h3', cat: 'house', name: '대저택', icon: '🏰', need: 30000000 }
  ];
  const CAT_LABELS = { outfit: '옷', bag: '가방', acc: '악세사리', car: '자동차', house: '집' };
  const itemById = id => ITEMS.find(x => x.id === id);

  function freshProfile(name, charIdx) {
    return {
      name: name || '플레이어',
      char: charIdx != null ? charIdx : 0,
      money: START_MONEY,
      maxMoney: START_MONEY,
      freeDay: '',   // 무료 충전을 받은 날
      stars: 0,      // 집 고치기 별
      homes: {},     // 고친 곳 { 집 id: [key, ...] }
      eq: { outfit: 'o0', bag: 'b0', acc: 'a0', car: 'c0', house: 'h0' }
    };
  }
  function makeCpus() {
    const pool = CPU_NAMES.slice().sort(() => Math.random() - 0.5);
    return Array.from({ length: 5 }, (_, i) => freshProfile(pool[i], (i + 1) % 4));
  }

  function load() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
    if (!data || !data.me) data = { me: freshProfile('플레이어', 0), cpus: makeCpus() };
    if (!Array.isArray(data.cpus) || data.cpus.length < 5) data.cpus = makeCpus();
    if (!data.me.eq) data.me.eq = freshProfile().eq;
    if (!Number.isFinite(data.me.money)) data.me.money = START_MONEY;
    if (!Number.isFinite(data.me.maxMoney)) data.me.maxMoney = Math.max(START_MONEY, data.me.money);
    data.cpus.forEach((c, i) => {
      if (!c.eq) c.eq = freshProfile().eq;
      if (!Number.isFinite(c.money)) c.money = START_MONEY;
      if (!Number.isFinite(c.maxMoney)) c.maxMoney = Math.max(START_MONEY, c.money);
      if (!c.name) c.name = CPU_NAMES[i % CPU_NAMES.length];
    });
    // 예전의 대출, 이자, 파산 기록은 지운다 (가진 돈, 별, 집은 그대로)
    delete data.bank;
    for (const p of [data.me, ...data.cpus]) for (const k of ['bankDebt', 'peerDebts', 'bankrupt', 'lastDay']) delete p[k];
    return data;
  }

  let D = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} }

  save();

  // 내 프로필 / 컴퓨터(90..94) 접근
  const cpuIdx = slot => slot === 9 ? 0 : (slot >= 90 && slot <= 94 ? slot - 90 : -1);
  const isCpuSlot = slot => cpuIdx(slot) >= 0;
  function getProfile(slot) {
    const ci = cpuIdx(slot);
    if (ci >= 0) return D.cpus[ci];
    return D.me;
  }

  // 잔액 조정 (+ 이득 / - 손실). 0원 아래로는 내려가지 않는다. 컴퓨터는 돈이 떨어지면 처음 돈으로 다시 시작한다
  function applyDelta(profile, delta) {
    if (!profile || !delta) return;
    profile.money = Math.max(0, Math.round((profile.money || 0) + delta));
    if (profile !== D.me && profile.money < FREE_MONEY) profile.money = START_MONEY;
    if (profile.money > (profile.maxMoney || 0)) profile.maxMoney = profile.money;
    if (profile !== D.me) autoEquipBest(profile);
    save();
  }

  // 하루 한 번 무료 충전: FREE_MONEY 보다 적을 때 그만큼까지 채운다
  const canFree = () => D.me.money < FREE_MONEY && D.me.freeDay !== today();
  function takeFree() {
    if (!canFree()) return 0;
    const add = FREE_MONEY - D.me.money;
    D.me.money = FREE_MONEY; D.me.freeDay = today();
    save();
    return add;
  }

  function autoEquipBest(p) {
    ['outfit', 'bag', 'acc', 'car', 'house'].forEach(cat => {
      const avail = ITEMS.filter(x => x.cat === cat && x.need <= (p.maxMoney || 0));
      if (avail.length) p.eq[cat] = avail[avail.length - 1].id;
    });
  }

  function equip(itemId) {
    const it = itemById(itemId);
    if (!it) return false;
    if (it.need > (D.me.maxMoney || 0)) return false;
    D.me.eq[it.cat] = it.id;
    save();
    return true;
  }

  // ---- 초기화 ----
  // 한 명만 초기화: 돈·별·고친 집·장비만 되돌리고 이름/캐릭터는 유지
  function resetOne(kind, idx) {
    const p = kind === 'me' ? D.me : D.cpus[idx];
    if (!p) return { ok: false, msg: '대상을 찾을 수 없어요.' };
    const f = freshProfile(p.name, p.char);
    p.money = f.money; p.maxMoney = f.maxMoney; p.eq = f.eq; p.stars = 0; p.homes = {};
    save();
    return { ok: true, msg: `${p.name}님을 처음으로 되돌렸어요.` };
  }
  // 전체 초기화: 비밀번호 필요. 나와 컴퓨터 모두
  function resetAll(password) {
    if (String(password || '').trim() !== RESET_PASSWORD) return { ok: false, msg: '비밀번호가 맞지 않아요.' };
    const name = D.me.name, ch = D.me.char;
    D = { me: freshProfile(name, ch), cpus: makeCpus() };
    save();
    return { ok: true, msg: '나와 컴퓨터의 돈, 별, 집이 모두 초기화됐어요.' };
  }

  function myLook() {
    return {
      eq: Object.assign({}, D.me.eq),
      money: D.me.money || 0,
      maxMoney: D.me.maxMoney || START_MONEY
    };
  }

  function cpuLook(slot) {
    const c = getProfile(slot);
    return {
      eq: Object.assign({}, c.eq),
      money: c.money || 0,
      maxMoney: c.maxMoney || START_MONEY
    };
  }

  // 캐릭터 아바타 HTML 생성 (옷/가방/악세사리/차/집 + 감정 모션!)
  function renderAvatar(charIdx, look, mood = 'idle', label = '', sub = '') {
    const c = Number.isInteger(charIdx) && charIdx >= 0 && charIdx < 4 ? charIdx : 0;
    const eq = (look && look.eq) || {};
    // 옷·소품은 avatar.js 가 그린다. 기분에 맞는 표정과 자세로 바꿔 보여 준다
    const av = (look && look.av) || AV.preset(c);
    const pic = AV.svg(av, Object.assign({ view: 'bust', pal: 1 }, { dance: { ex: 5, pose: 2 }, mockHappy: { ex: 12, pose: 1 }, kneel: { ex: 2, pose: 0 }, clapCry: { ex: 2, pose: 7 } }[mood]));
    const iconOf = id => { const it = itemById(id); return it && it.icon ? it.icon : ''; };
    const carI = iconOf(eq.car);
    const houseI = iconOf(eq.house);
    const badges = [
      houseI ? `<span class="it-b house" title="집">${houseI}</span>` : '',
      carI ? `<span class="it-b car" title="자동차">${carI}</span>` : ''
    ].filter(Boolean).join('');
    const moodFx = mood === 'clapCry' ? '<span class="mood-fx clap">👏😭</span>'
      : mood === 'mockHappy' ? '<span class="mood-fx mock">😆👎 메롱~</span>'
      : mood === 'kneel' ? '<div class="puddle"></div>' : '';
    return `<div class="av-card ${mood}">
      <div class="av-stage">
        ${moodFx}
        ${pic}
        <div class="av-items">${badges}</div>
      </div>
      ${label ? `<b class="av-nm">${label}</b>` : ''}
      ${sub ? `<small class="av-sub">${sub}</small>` : ''}
    </div>`;
  }

  window.ECON = {
    START_MONEY, FREE_MONEY,
    ITEMS, CAT_LABELS, itemById, isBet, WIN_REWARDS, winReward, stakeRule, fmtWon, shortWon,
    dailyReward,
    me: () => D.me,
    cpus: () => D.cpus,
    cpuIdx, isCpuSlot, getProfile,
    cpuName: slot => { const i = cpuIdx(slot); return i >= 0 ? D.cpus[i].name : ''; },
    applyDelta, canFree, takeFree, equip, myLook, cpuLook,
    resetOne, resetAll,
    renderAvatar, save,
    setMyName(n) { if (n) { D.me.name = String(n).slice(0, 8); save(); } },
    setMyChar(c) { if (Number.isInteger(c) && c >= 0 && c < 4) { D.me.char = c; save(); } }
  };
}
