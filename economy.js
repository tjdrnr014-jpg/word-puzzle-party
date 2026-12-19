// 경제 · 은행/유저 대출 · 선이자 · 파산 딱지 · 500만원 단위 의상/아이템 · 컴퓨터 5명 지속 프로필
{
  const KEY = 'nmpz:econ:v1';
  const START_MONEY = 1000000;      // 초반 돈 100만원
  const MAX_DEBT = 5000000;         // 부채 한도 500만원 (초과 시 파산)
  const BANK_RATE = 0.10;           // 은행 하루 선이자 10%
  const PEER_RATE = 0.05;           // 유저 대출 선이자 5%
  const BADGE_MIN_CASH = 10000000;  // 딱지 반납 조건: 1,000만원 보유
  const BADGE_RETURN_COST = 5000000;// 딱지 반납 비용: 500만원

  const CPU_NAMES = ['민수', '서연', '지훈', '하은', '도윤', '수아', '준호', '예린', '태양', '소희', '현우', '지민', '건우', '채원', '시우'];
  const dayKey = () => Math.floor(Date.now() / 86400000);
  const fmtWon = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR') + '원';
  const shortWon = n => {
    const a = Math.abs(Math.round(n)), sg = n < 0 ? '-' : '';
    if (a >= 100000000) return sg + (a / 100000000).toFixed(a % 100000000 ? 1 : 0) + '억';
    if (a >= 10000) return sg + Math.floor(a / 10000) + '만' + (a % 10000 >= 1000 ? Math.floor((a % 10000) / 1000) + '천' : '');
    return sg + a.toLocaleString('ko-KR');
  };

  // 판돈 설정 규칙 (카드·고스톱: 100~1000, 100단위 / 그 외: 1000~10000, 1000단위)
  function stakeRule(kind) {
    if (kind === 'poker' || kind === 'holdem' || kind === 'gostop') return { def: 100, min: 100, max: 1000, step: 100, label: kind === 'gostop' ? '점당 금액' : '기본 판돈' };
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
      bankDebt: 0,
      peerDebts: {}, // { peerName: amount }
      bankrupt: 0,   // 파산 딱지 수
      lastDay: dayKey(),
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
    if (!data.me.peerDebts) data.me.peerDebts = {};
    if (!Number.isFinite(data.me.money)) data.me.money = START_MONEY;
    if (!Number.isFinite(data.me.maxMoney)) data.me.maxMoney = Math.max(START_MONEY, data.me.money);
    if (!Number.isFinite(data.me.bankDebt)) data.me.bankDebt = 0;
    if (!Number.isFinite(data.me.bankrupt)) data.me.bankrupt = 0;
    if (!Number.isFinite(data.me.lastDay)) data.me.lastDay = dayKey();
    data.cpus.forEach((c, i) => {
      if (!c.eq) c.eq = freshProfile().eq;
      if (!c.peerDebts) c.peerDebts = {};
      if (!Number.isFinite(c.money)) c.money = START_MONEY;
      if (!Number.isFinite(c.maxMoney)) c.maxMoney = Math.max(START_MONEY, c.money);
      if (!Number.isFinite(c.bankDebt)) c.bankDebt = 0;
      if (!Number.isFinite(c.bankrupt)) c.bankrupt = 0;
      if (!Number.isFinite(c.lastDay)) c.lastDay = dayKey();
      if (!c.name) c.name = CPU_NAMES[i % CPU_NAMES.length];
    });
    return data;
  }

  let D = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} }

  function peerDebtSum(p) {
    return Object.values(p.peerDebts || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  }
  function totalDebt(p) { return Math.round((p.bankDebt || 0) + peerDebtSum(p)); }

  function checkBankrupt(p) {
    if (totalDebt(p) > MAX_DEBT) {
      p.bankrupt = (p.bankrupt || 0) + 1;
      p.bankDebt = 0;
      p.peerDebts = {};
      p.money = START_MONEY;
      return true;
    }
    return false;
  }

  // 하루에 10% 은행 이자 적용
  function applyDailyInterest(p) {
    const today = dayKey();
    const days = Math.max(0, Math.min(30, today - (p.lastDay || today)));
    if (days > 0) {
      if (p.bankDebt > 0) {
        p.bankDebt = Math.round(p.bankDebt * ((1 + BANK_RATE) ** days));
        checkBankrupt(p);
      }
      p.lastDay = today;
    }
  }
  applyDailyInterest(D.me);
  D.cpus.forEach(applyDailyInterest);
  save();

  // 내 프로필 / 컴퓨터(90..94) 접근
  const cpuIdx = slot => slot === 9 ? 0 : (slot >= 90 && slot <= 94 ? slot - 90 : -1);
  const isCpuSlot = slot => cpuIdx(slot) >= 0;
  function getProfile(slot) {
    const ci = cpuIdx(slot);
    if (ci >= 0) return D.cpus[ci];
    return D.me;
  }

  // 잔액 조정 (+ 이득 / - 손실). 컴퓨터는 0 이하로 떨어지면 자동으로 은행에서 대출
  function applyDelta(profile, delta) {
    if (!profile || !delta) return { bankrupt: false };
    profile.money = Math.round((profile.money || 0) + delta);
    if (profile.money > (profile.maxMoney || 0)) profile.maxMoney = profile.money;
    // 파산 체크
    let br = false;
    if (profile.money < 0 && profile !== D.me) {
      const need = Math.ceil((-profile.money) / 100000) * 100000;
      borrowBank(profile, need);
      br = totalDebt(profile) > MAX_DEBT || checkBankrupt(profile);
    } else if (profile === D.me && profile.money < 0) {
      const need = -profile.money;
      profile.money = 0;
      profile.bankDebt = (profile.bankDebt || 0) + need;
      br = checkBankrupt(profile);
    }
    // 컴퓨터 자동 아이템 업그레이드
    if (profile !== D.me) autoEquipBest(profile);
    save();
    return { bankrupt: br };
  }

  function autoEquipBest(p) {
    ['outfit', 'bag', 'acc', 'car', 'house'].forEach(cat => {
      const avail = ITEMS.filter(x => x.cat === cat && x.need <= (p.maxMoney || 0));
      if (avail.length) p.eq[cat] = avail[avail.length - 1].id;
    });
  }

  // 은행 대출 (선이자 10% 차감 후 지급)
  function borrowBank(p, amount) {
    amount = Math.max(0, Math.round(amount));
    if (!amount) return { ok: false, msg: '금액을 입력해 주세요.' };
    if (totalDebt(p) + amount > MAX_DEBT) {
      // 한도 초과 → 파산 처리 안내
      p.bankDebt += amount;
      const br = checkBankrupt(p);
      save();
      return { ok: true, bankrupt: br, msg: br ? '부채가 500만원을 넘어 파산했어요! 파산 딱지가 붙고 100만원으로 다시 시작합니다.' : '' };
    }
    const fee = Math.round(amount * BANK_RATE);
    const recv = amount - fee;
    p.bankDebt = (p.bankDebt || 0) + amount;
    p.money = (p.money || 0) + recv;
    if (p.money > p.maxMoney) p.maxMoney = p.money;
    save();
    return { ok: true, bankrupt: false, recv, fee, msg: `은행에서 ${fmtWon(amount)} 대출! (선이자 10% ${fmtWon(fee)} 차감 → ${fmtWon(recv)} 입금)` };
  }

  // 유저 대출 (선이자 5% 차감 후 지급)
  function borrowPeer(p, peerName, amount) {
    peerName = String(peerName || '상대 유저').slice(0, 12);
    amount = Math.max(0, Math.round(amount));
    if (!amount) return { ok: false, msg: '금액을 입력해 주세요.' };
    if (totalDebt(p) + amount > MAX_DEBT) {
      p.peerDebts[peerName] = (p.peerDebts[peerName] || 0) + amount;
      const br = checkBankrupt(p);
      save();
      return { ok: true, bankrupt: br, msg: br ? '부채가 500만원을 넘어 파산했어요! 파산 딱지가 붙고 100만원으로 다시 시작합니다.' : '' };
    }
    const fee = Math.round(amount * PEER_RATE);
    const recv = amount - fee;
    p.peerDebts[peerName] = (p.peerDebts[peerName] || 0) + amount;
    p.money = (p.money || 0) + recv;
    if (p.money > p.maxMoney) p.maxMoney = p.money;
    save();
    return { ok: true, bankrupt: false, recv, fee, msg: `${peerName}님에게 ${fmtWon(amount)} 대출! (선이자 5% ${fmtWon(fee)} 차감 → ${fmtWon(recv)} 입금)` };
  }

  // 상환 (은행)
  function repayBank(p, amount) {
    amount = Math.min(Math.round(amount || 0), Math.round(p.bankDebt || 0), Math.max(0, Math.round(p.money || 0)));
    if (amount <= 0) return { ok: false, msg: '상환할 금액이나 보유 자금이 부족해요.' };
    p.bankDebt -= amount;
    p.money -= amount;
    save();
    return { ok: true, paid: amount, msg: `은행 빚 ${fmtWon(amount)} 상환 완료!` };
  }

  // 상환 (특정 유저)
  function repayPeer(p, peerName, amount) {
    const owed = Math.round((p.peerDebts && p.peerDebts[peerName]) || 0);
    amount = Math.min(Math.round(amount || 0), owed, Math.max(0, Math.round(p.money || 0)));
    if (amount <= 0) return { ok: false, msg: '상환할 금액이나 보유 자금이 부족해요.' };
    p.peerDebts[peerName] = owed - amount;
    if (p.peerDebts[peerName] <= 0) delete p.peerDebts[peerName];
    p.money -= amount;
    save();
    return { ok: true, paid: amount, msg: `${peerName}님 빚 ${fmtWon(amount)} 상환 완료!` };
  }

  // 접속 종료/방 나가기 시 유저에게 빌린 돈은 자동으로 은행에서 빌려 유저에게 상환
  function settlePeerDebtsToBank() {
    const p = D.me;
    const sum = peerDebtSum(p);
    if (sum <= 0) return 0;
    p.peerDebts = {};
    p.bankDebt = (p.bankDebt || 0) + sum;
    checkBankrupt(p);
    save();
    return sum;
  }

  // 파산 딱지 반납 (1,000만원 이상 보유 시 500만원 내고 1개 반납)
  function returnBadge(p) {
    if ((p.bankrupt || 0) <= 0) return { ok: false, msg: '반납할 파산 딱지가 없어요.' };
    if ((p.money || 0) < BADGE_MIN_CASH) return { ok: false, msg: '파산 딱지 반납은 1,000만원 이상 모였을 때 가능해요.' };
    p.money -= BADGE_RETURN_COST;
    p.bankrupt -= 1;
    save();
    return { ok: true, msg: '500만원을 내고 파산 딱지 1개를 반납했어요!' };
  }

  function equip(itemId) {
    const it = itemById(itemId);
    if (!it) return false;
    if (it.need > (D.me.maxMoney || 0)) return false;
    D.me.eq[it.cat] = it.id;
    save();
    return true;
  }

  function myLook() {
    return {
      eq: Object.assign({}, D.me.eq),
      bankrupt: D.me.bankrupt || 0,
      money: D.me.money || 0,
      maxMoney: D.me.maxMoney || START_MONEY,
      bankDebt: D.me.bankDebt || 0,
      peerDebt: peerDebtSum(D.me)
    };
  }

  function cpuLook(slot) {
    const c = getProfile(slot);
    return {
      eq: Object.assign({}, c.eq),
      bankrupt: c.bankrupt || 0,
      money: c.money || 0,
      maxMoney: c.maxMoney || START_MONEY,
      bankDebt: c.bankDebt || 0,
      peerDebt: peerDebtSum(c)
    };
  }

  // 캐릭터 아바타 HTML 생성 (파산 노화/허름함 + 옷/가방/악세사리/차/집 + 감정 모션!)
  function renderAvatar(charIdx, look, mood = 'idle', label = '', sub = '') {
    const c = Number.isInteger(charIdx) && charIdx >= 0 && charIdx < 4 ? charIdx : 0;
    const eq = (look && look.eq) || {};
    const br = (look && look.bankrupt) || 0;
    const emoIdx = mood === 'dance' || mood === 'mockHappy' ? 5 : mood === 'kneel' || mood === 'clapCry' ? 2 : 0;
    const iconOf = id => { const it = itemById(id); return it && it.icon ? it.icon : ''; };
    const outfitI = iconOf(eq.outfit);
    const bagI = iconOf(eq.bag);
    const accI = iconOf(eq.acc);
    const carI = iconOf(eq.car);
    const houseI = iconOf(eq.house);
    const ageCls = br >= 3 ? ' age3' : br === 2 ? ' age2' : br === 1 ? ' age1' : '';
    const badges = [
      houseI ? `<span class="it-b house" title="집">${houseI}</span>` : '',
      carI ? `<span class="it-b car" title="자동차">${carI}</span>` : '',
      accI ? `<span class="it-b acc" title="악세사리">${accI}</span>` : '',
      bagI ? `<span class="it-b bag" title="가방">${bagI}</span>` : '',
      outfitI && eq.outfit !== 'o0' ? `<span class="it-b out" title="옷">${outfitI}</span>` : ''
    ].filter(Boolean).join('');
    const brTag = br > 0 ? `<em class="br-badge">파산×${br}</em>` : '';
    const moodFx = mood === 'clapCry' ? '<span class="mood-fx clap">👏😭</span>'
      : mood === 'mockHappy' ? '<span class="mood-fx mock">😆👎 메롱~</span>'
      : mood === 'kneel' ? '<div class="puddle"></div>' : '';
    return `<div class="av-card ${mood}${ageCls}">
      <div class="av-stage">
        ${moodFx}
        ${br >= 1 ? '<span class="rag-fx" aria-hidden="true">🩹</span>' : ''}
        ${br >= 2 ? '<span class="old-fx" aria-hidden="true">👴</span>' : ''}
        <img src="img/emo/${c}-${emoIdx}.webp" alt="" draggable="false">
        <div class="av-items">${badges}</div>
      </div>
      ${label ? `<b class="av-nm">${label}${brTag}</b>` : ''}
      ${sub ? `<small class="av-sub">${sub}</small>` : ''}
    </div>`;
  }

  window.ECON = {
    START_MONEY, MAX_DEBT, BANK_RATE, PEER_RATE, BADGE_MIN_CASH, BADGE_RETURN_COST,
    ITEMS, CAT_LABELS, itemById, stakeRule, fmtWon, shortWon,
    me: () => D.me,
    cpus: () => D.cpus,
    cpuIdx, isCpuSlot, getProfile,
    cpuName: slot => { const i = cpuIdx(slot); return i >= 0 ? D.cpus[i].name : ''; },
    totalDebt, peerDebtSum,
    applyDelta, borrowBank, borrowPeer, repayBank, repayPeer,
    settlePeerDebtsToBank, returnBadge, equip, myLook, cpuLook,
    renderAvatar, save,
    setMyName(n) { if (n) { D.me.name = String(n).slice(0, 8); save(); } },
    setMyChar(c) { if (Number.isInteger(c) && c >= 0 && c < 4) { D.me.char = c; save(); } }
  };

  window.addEventListener('beforeunload', () => { settlePeerDebtsToBank(); });
}
