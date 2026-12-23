// 두더지 팡팡: 두더지 종류, 나오는 순서 만들기, 순서·계산·낱말 문제, 숨바꼭질 셈, 여행 단계
// 같은 씨앗(seed)이면 어느 기기에서나 똑같은 두더지가 똑같은 때에 나온다. 화면은 whack-ui.js, 그림은 whack-art.js
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const VER = 1;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const LEVELS = [null, '쉬움', '보통', '어려움', '달인'];
  const GRID = [null, [3, 3], [3, 4], [3, 4], [4, 4]]; // 가로 × 세로 구멍 수

  // p 점수, h 때리는 횟수, l 머무는 시간 배수, no 때리면 안 됨, it 도움 물건
  const KIND = {
    n: { n: '두더지', p: 10, h: 1, l: 1, d: '한 번 때리면 10점이에요.' },
    h: { n: '헬멧 두더지', p: 25, h: 2, l: 1.25, d: '두 번 때려야 해요. 첫 번째에 헬멧이 벗겨져요.' },
    i: { n: '강철 두더지', p: 45, h: 3, l: 1.5, d: '세 번 때려야 하는 단단한 두더지예요.' },
    g: { n: '황금 두더지', p: 50, h: 1, l: .75, d: '금방 숨어요. 잡으면 50점!' },
    q: { n: '닌자 두더지', p: 30, h: 1, l: .6, d: '번개처럼 나왔다 사라져요.' },
    o: { n: '유령 두더지', p: 30, h: 1, l: .9, d: '흐릿해서 잘 안 보여요.' },
    b: { n: '폭탄 두더지', p: -30, h: 1, l: 1.1, no: 1, d: '때리면 터져요! 점수가 깎이고 잠깐 멈춰요.' },
    r: { n: '아기 토끼', p: -20, h: 1, l: 1.1, no: 1, d: '친구예요. 때리지 마세요.' },
    c: { n: '시계', p: 5, h: 1, l: 1, it: 1, d: '시간이 3초 늘어나요.' },
    m: { n: '왕망치', p: 5, h: 1, l: 1, it: 1, d: '6초 동안 옆 구멍까지 한꺼번에 때려요.' },
    t: { n: '별', p: 5, h: 1, l: 1, it: 1, d: '바로 피버! 점수가 두 배예요.' },
    x: { n: '선물 상자', p: 5, h: 1, l: 1, it: 1, d: '친구와 겨룰 때는 앞선 친구에게 장난을, 아니면 보너스 50점!' },
    l: { n: '하트', p: 5, h: 1, l: 1, it: 1, d: '목숨이 하나 늘어나요.' },
    k: { n: '대장 두더지', p: 15, h: 99, l: 1, d: '큰 두더지예요. 숨기 전에 마구 때리세요!' }
  };
  const GOOD = k => !KIND[k].no && !KIND[k].it;
  const HATS = [['빨간', '#fa5252'], ['노란', '#fcc419'], ['파란', '#339af0'], ['초록', '#40c057']];
  // [머무는 시간 처음, 끝, 나오는 간격 처음, 끝]
  const SPEED = [null, [2200, 1650, 780, 500], [1750, 1250, 620, 380], [1450, 980, 500, 300], [1200, 780, 410, 240]];
  const WEIGHT = {
    classic: { n: 60, h: 12, i: 4, g: 5, q: 8, o: 5, b: 8, r: 5, c: 2, m: 2, t: 2, x: 3 },
    survive: { n: 62, h: 12, i: 3, g: 5, q: 6, o: 4, b: 10, r: 5, m: 2, l: 3 },
    grab: { n: 60, h: 10, i: 3, g: 7, q: 8, o: 4, b: 10, m: 1.5, t: 2, x: 3 },
    char: { n: 80, g: 14 }, land: { n: 74, h: 8, g: 7, b: 10 },
    color: { n: 100 }, quick: { n: 66, g: 8, b: 26 },
    farm: { n: 62, h: 12, i: 3, g: 5, q: 6, r: 8, b: 5, m: 3 },
    boss: { n: 62, h: 12, i: 4, g: 5, q: 6, o: 3, b: 8, m: 2, t: 2 }
  };
  const EASY = { i: 1, o: 1, q: .4 }; // 쉬움에서는 거의 안 나온다

  const RULE_MS = 8000; // 모자 색이 바뀌는 간격
  const rules = seed => { const r = rng(seed ^ 0x51f3), out = []; let p = -1; for (let i = 0; i < 20; i++) { let c = Math.floor(r() * 4); if (c === p) c = (c + 1) % 4; out.push(p = c); } return out; };

  // 나오는 순서: { t 언제, h 구멍, k 종류, l 머무는 시간, w 캐릭터 자리 번호, c 모자 색 }
  function plan(o) { // { m, lv, seed, dur, holes, kinds, who, many, dense }
    const r = rng(o.seed), S = SPEED[o.lv], W = WEIGHT[o.m] || WEIGHT.classic, out = [], busy = Array(o.holes).fill(0), rule = o.m === 'color' ? rules(o.seed) : null;
    const ks = Object.keys(W).filter(k => k === 'n' || !o.kinds || o.kinds.includes(k)), ws = ks.map(k => W[k] * (o.lv === 1 && EASY[k] != null ? (EASY[k] === 1 ? 0 : EASY[k]) : 1)), sum = ws.reduce((a, b) => a + b, 0);
    const kind = () => { let x = r() * sum, i = 0; while (i < ks.length - 1 && (x -= ws[i]) > 0) i++; return ks[i]; };
    const mult = (o.dense || 1) * (o.m === 'farm' ? 1.4 : 1), slow = o.m === 'farm' ? 1.25 : 1;
    const put = (t, k, p, more) => {
      const free = []; busy.forEach((b, i) => { if (b <= t) free.push(i); }); if (!free.length) return false;
      const h = free[Math.floor(r() * free.length)], l = Math.round((S[0] + (S[1] - S[0]) * p) * KIND[k].l * slow * (.88 + r() * .24)), s = Object.assign({ t: Math.round(t), h, k, l }, more);
      if (o.m === 'color') { const c = rule[Math.floor(t / RULE_MS)]; s.c = r() < .48 ? c : Math.floor(r() * 4); s.l = Math.round(s.l * 1.2); }
      if (o.m === 'char') s.w = Math.floor(r() * o.who);
      busy[h] = t + s.l + 260; out.push(s); return true;
    };
    if (o.m === 'quick') { let t = 900; for (let i = 0; i < o.dur; i++) { const k = kind(), l = [0, 1700, 1350, 1100, 900][o.lv]; out.push({ t: Math.round(t), h: Math.floor(r() * o.holes), k, l }); t += l + 500 + r() * 1300; } return out; }
    let t = 350, wave = 11000 + r() * 3000, king = 9000, item = 0;
    while (t < o.dur - 500) {
      const p = Math.min(1, t / Math.min(o.dur, 90000));
      if (o.m === 'boss' && t >= king) { const h = Math.floor(r() * o.holes); if (busy[h] <= t) { out.push({ t: Math.round(t), h, k: 'k', l: 4200 }); busy[h] = t + 4500; king = t + 13000; } }
      if (t >= wave && o.m !== 'color') { const n = Math.min(3 + (o.lv > 2 ? 1 : 0), Math.floor(o.holes / 2)); for (let i = 0; i < n; i++) put(t + i * 40, 'n', p * .6); wave = t + 11000 + r() * 4000; t += 700; continue; } // 우르르 나오기
      let k = kind(); if (KIND[k].it) { if (t - item < 6000) k = 'n'; else item = t; }
      put(t, k, p); t += (S[2] + (S[3] - S[2]) * p) * mult * (.7 + r() * .6);
    }
    return out.sort((a, b) => a.t - b.t);
  }
  const par = (list, m, seed) => { const rule = m === 'color' ? rules(seed) : null; return list.reduce((n, s) => n + (rule ? (s.c === rule[Math.floor(s.t / RULE_MS)] ? 10 : 0) : GOOD(s.k) ? (s.k === 'k' ? 120 : KIND[s.k].p) : 0), 0); };

  // 컴퓨터가 i번째 두더지를 때리는 데 걸리는 시간 (못 때리면 -1). 씨앗으로 정해져서 모든 기기에서 같다
  const ACC = [0, .5, .64, .77, .88], RT = [0, 1050, 820, 640, 490];
  function cpuHit(seed, lv, slot, i, s) {
    const r = rng(seed ^ Math.imul(slot + 7, 7919) ^ Math.imul(i + 1, 104729)); r();
    if (r() > ACC[lv] || KIND[s.k].no || s.k === 'k') return -1;
    const v = Math.round(RT[lv] * (.65 + r() * .8) + (KIND[s.k].h - 1) * 180); return v < s.l * .96 ? v : -1;
  }
  // 함께 쓰는 판의 임자: 나온 뒤 가장 빨리 때린 사람. logs: { 자리: Map(번호 → 걸린 시간) }
  function owner(logs, i) { let best = -1, rt = 1e9; for (const s in logs) { const v = logs[s].get(i); if (v != null && (v < rt || v === rt && +s < best)) { rt = v; best = +s; } } return best; }
  const cross = (h, C, R) => { const x = h % C, y = Math.floor(h / C); return [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]].filter(([a, b]) => a >= 0 && b >= 0 && a < C && b < R).map(([a, b]) => b * C + a); };
  function land(list, logs, C, R) { // 구멍마다 마지막으로 잡은 사람
    const own = Array(C * R).fill(-1), n = list.length;
    for (let i = 0; i < n; i++) { const s = list[i]; if (KIND[s.k].no) continue; const w = owner(logs, i); if (w < 0) continue; own[s.h] = w; if (s.k === 'g') cross(s.h, C, R).forEach(x => { own[x] = w; }); }
    return own;
  }
  const b36 = (n, w) => Math.max(0, Math.min(36 ** w - 1, Math.round(n))).toString(36).padStart(w, '0');
  const pack = map => [...map].map(([i, rt]) => b36(i, 2) + b36(rt / 10, 2)).join('');
  const unpack = (s, max) => { const out = []; for (let i = 0; i + 4 <= s.length && i < 5200; i += 4) { const a = parseInt(s.slice(i, i + 2), 36), b = parseInt(s.slice(i + 2, i + 4), 36); if (a < max && b >= 0) out.push([a, b * 10]); } return out; };

  // ---------- 순서대로 때리기: 숫자, 계산, 낱말 ----------
  // { q 문제, sub, tag: 구멍마다 글자, ans: 차례로 때릴 글자, show: 채워 갈 칸 }
  let bank = null;
  function words() {
    if (bank) return bank; const C = root.CLUES_FOR_WHACK || (typeof CLUES !== 'undefined' ? CLUES : {}), H = typeof HARD_WORDS !== 'undefined' ? HARD_WORDS : new Set(), all = Object.keys(C).filter(w => /^[가-힣]{2,5}$/.test(w) && new Set(w).size === w.length && C[w].length <= 26);
    return bank = { easy: all.filter(w => !H.has(w) && w.length <= 3), hard: all.filter(w => w.length >= 3), C };
  }
  function quest(m, lv, seed, no, holes) {
    const r = rng(seed ^ Math.imul(no + 1, 99991)); r(); const spots = shuffle([...Array(holes).keys()], r), tag = Array(holes).fill(null), ri = n => Math.floor(r() * n);
    const place = l => { l.forEach((x, i) => { tag[spots[i]] = String(x); }); };
    if (m === 'num') {
      const n = [0, 6, 9, 10, 14][lv], down = lv > 2 && no % 2 === 1, set = new Set(); if (lv < 3) for (let i = 1; i <= n; i++) set.add(i); else while (set.size < n) set.add(1 + ri(lv === 3 ? 50 : 99));
      const l = [...set].sort((a, b) => down ? b - a : a - b); place(l); return { q: down ? '큰 수부터 차례로!' : lv < 3 ? `1부터 ${n}까지!` : '작은 수부터 차례로!', tag, ans: l.map(String) };
    }
    if (m === 'math') {
      let a, b, c, v, q; const t = ri(lv === 1 ? 2 : lv === 2 ? 3 : 4);
      if (t === 0) { a = 1 + ri([0, 9, 30, 60, 90][lv]); b = 1 + ri([0, 9, 20, 40, 90][lv]); v = a + b; q = `${a} + ${b}`; } else if (t === 1) { v = ri([0, 9, 30, 50, 90][lv]); b = 1 + ri([0, 9, 15, 40, 80][lv]); q = `${v + b} - ${b}`; }
      else if (t === 2) { a = 2 + ri(8); b = 2 + ri(lv > 3 ? 11 : 8); v = a * b; q = `${a} × ${b}`; } else { a = 2 + ri(8); b = 2 + ri(8); c = 1 + ri(20); v = a * b + c; q = `${a} × ${b} + ${c}`; }
      const set = new Set([v]); while (set.size < [0, 4, 5, 6, 8][lv]) { const d = v + (r() < .35 ? (r() < .5 ? 10 : -10) : ri(17) - 6); if (d >= 0) set.add(d); }
      place([...set]); return { q: q + ' = ?', tag, ans: [String(v)] };
    }
    const B = words(), l = lv < 3 ? B.easy : B.hard, w = l.length ? l[ri(l.length)] : '두더지', near = new Set(), all = B.easy.concat(B.hard), size = Math.min(holes, w.length + [0, 2, 4, 5, 8][lv]);
    for (let g = 0; g < 300 && near.size < size - w.length && all.length; g++) { const x = all[ri(all.length)], ch = x[ri(x.length)]; if (!w.includes(ch)) near.add(ch); }
    place([...w, ...near]); return { q: B.C[w] || '땅굴을 파는 동물', tag, ans: [...w], show: 1 };
  }
  // 따라 치기: 나온 순서 그대로
  const memo = seed => { const r = rng(seed ^ 0x7a31); let p = -1; return holes => { const out = []; for (let i = 0; i < 40; i++) { let h = Math.floor(r() * holes); if (h === p) h = (h + 1) % holes; out.push(p = h); } return out; }; };

  // ---------- 숨바꼭질 ----------
  const HIDE = { rounds: 6, hide: 5000, hit: 4500, wait: 900, show: 3300 }; HIDE.len = HIDE.hide + HIDE.hit + HIDE.wait + HIDE.show;
  const autoPick = (seed, slot, n, what, holes) => { const r = rng(seed ^ Math.imul(slot * 13 + n * 3 + what + 1, 15485863)); r(); return Math.floor(r() * holes); };
  // picks: { 자리: [[숨은 구멍, 때린 구멍], …] } → 라운드마다 { 자리: { hide, hit, got: [잡은 사람], by: [나를 잡은 사람], p } }
  function hideRound(pl, picks, n, seed, holes) {
    const out = {}; pl.forEach(s => { const x = (picks[s] || [])[n] || []; const ok = v => Number.isInteger(v) && v >= 0 && v < holes; out[s] = { hide: ok(x[0]) ? x[0] : autoPick(seed, s, n, 0, holes), hit: ok(x[1]) ? x[1] : s >= 90 ? autoPick(seed, s, n, 1, holes) : -1, got: [], by: [], p: 0 }; });
    pl.forEach(a => pl.forEach(b => { if (a !== b && out[a].hit === out[b].hide) { out[a].got.push(b); out[b].by.push(a); } }));
    pl.forEach(s => { out[s].p = out[s].got.length * 30 + (out[s].by.length ? 0 : 10); }); return out;
  }

  // ---------- 여행 ----------
  const STOPS = [['앞마당', '🏡', 105], ['당근밭', '🥕', 28], ['딸기밭', '🍓', 345], ['옥수수밭', '🌽', 48], ['호박밭', '🎃', 25], ['꽃밭', '🌷', 325], ['버섯 숲', '🍄', 5], ['대나무 숲', '🎋', 130], ['단풍 언덕', '🍁', 15], ['도토리 산', '🐿️', 32], ['시냇가', '🐟', 195], ['연꽃 연못', '🪷', 310], ['바닷가', '🏖️', 42], ['산호섬', '🐠', 185], ['등대', '🗼', 210], ['벚꽃 길', '🌸', 335], ['녹차밭', '🍵', 110], ['감귤밭', '🍊', 30], ['목장', '🐄', 95], ['양떼 언덕', '🐑', 140],
    ['눈밭', '⛄', 205], ['얼음 동굴', '🧊', 195], ['썰매 마을', '🛷', 220], ['온천', '♨️', 12], ['화산', '🌋', 8], ['사막', '🏜️', 38], ['피라미드', '🐫', 42], ['정글', '🦜', 145], ['공룡 계곡', '🦕', 120], ['보물섬', '🏴‍☠️', 180], ['놀이공원', '🎡', 290], ['과자 나라', '🍭', 330], ['장난감 가게', '🧸', 24], ['시장 골목', '🏮', 2], ['야구장', '⚾', 115], ['도서관', '📚', 260], ['한옥 마을', '🏯', 160], ['구름 위', '☁️', 205], ['달나라', '🌙', 250], ['별나라', '🌟', 275]];
  const NEWS = { 1: 'h', 3: 'b', 5: 'g', 8: 'm', 9: 'k', 11: 'q', 13: 'r', 16: 'c', 18: 't', 21: 'i', 25: 'o', 28: 'x' };
  const TOUR = ['classic', 'classic', 'color', 'classic', 'num', 'farm', 'classic', 'quick', 'math', 'boss', 'classic', 'word', 'color', 'farm', 'classic', 'num', 'survive', 'quick', 'classic', 'boss'];
  function stage(n) { return { m: TOUR[n % TOUR.length], lv: n < 8 ? 1 : n < 22 ? 2 : n < 45 ? 3 : 4, seed: 7001 + n * 7919, kinds: ['n'].concat(Object.keys(NEWS).filter(k => +k <= n).map(k => NEWS[k])) }; }

  root.WHACK = { VER, KIND, GOOD, HATS, LEVELS, GRID, RULE_MS, HIDE, STOPS, NEWS, rng, shuffle, plan, par, rules, cpuHit, owner, cross, land, pack, unpack, words, quest, memo, hideRound, autoPick, stage };
  if (typeof module !== 'undefined') module.exports = root.WHACK;
})();
