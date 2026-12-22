// 낱말 퀴즈 엔진: 문제 고르기, 십자말 판·글자판 만들기, 초성·자모, 판 데이터 주고받기. 화면은 quiz-ui.js
// 방장이 만든 십자말 판은 문자열로 보내므로 기기마다 난수가 달라도 같은 판을 푼다.
(function (root) {
  const req = typeof require === 'function' && typeof module !== 'undefined';
  const G = req ? require('./words.js').TOPIC_GROUPS : TOPIC_GROUPS;
  const C = req ? require('./clues.js') : { CLUES, HARD_WORDS };
  const X = req ? require('./quiz-extra.js') : { EXTRA, EMOJI, EMOJI_PUZ };

  const ICON = { 음식: '🍜', 동물: '🐶', 스포츠: '⚽', 생활상식: '🏠', '자연·날씨': '🌈', '직업·장소': '🏪', '나라·도시': '🌍', 우리나라: '🇰🇷', '역사·전통': '🏯', '동화·이야기': '📖', '사람·마음': '💗', '옷·꾸미기': '👗', '학교·과학': '🔬', '음악·놀이': '🎵', '탈것·교통': '🚗', 사자성어: '📜', 속담: '🐯', 신조어: '😎', 난센스: '🤪' };
  const VER = 1; // 낱말·규칙이 바뀌면 올린다
  const TOPICS = Object.keys(G), SPECIALS = Object.keys(X.EXTRA), ALL_TOPICS = TOPICS.concat(SPECIALS);
  const LEVELS = [null,
    { name: '새싹', words: 6, size: 7, decoy: 2, cho: 0, max: 4 },
    { name: '보통', words: 8, size: 8, decoy: 4, cho: 1, max: 5 },
    { name: '고수', words: 10, size: 9, decoy: 6, cho: 2, max: 6 },
    { name: '달인', words: 13, size: 10, decoy: 8, cho: 3, max: 6 }];

  const WHERE = {}; // 낱말 → [주제, 갈래]
  const BY_TOPIC = {}; // 주제 → 낱말들
  TOPICS.forEach(t => {
    const set = new Set();
    Object.keys(G[t]).forEach(g => G[t][g].trim().split(/\s+/).forEach(w => { set.add(w); if (!WHERE[w]) WHERE[w] = [t, g]; }));
    BY_TOPIC[t] = [...set];
  });
  const SPECIAL = {};
  SPECIALS.forEach(t => { SPECIAL[t] = {}; X.EXTRA[t].forEach(([w, q]) => { SPECIAL[t][w] = q; }); });
  const EMO = {}; X.EMOJI.forEach(([w, e]) => { EMO[w] = e; });
  const WORD_COUNT = new Set([].concat(...TOPICS.map(t => BY_TOPIC[t]), ...SPECIALS.map(t => Object.keys(SPECIAL[t])))).size;
  const CLUE_COUNT = Object.keys(C.CLUES).length + SPECIALS.reduce((a, t) => a + X.EXTRA[t].length, 0) + X.EMOJI.length + X.EMOJI_PUZ.length;

  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const hash = s => { let h = 7; for (const c of String(s)) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };

  // ---------- 한글 ----------
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
  const SPLIT = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㅐ: 'ㅏㅣ', ㅒ: 'ㅑㅣ', ㅔ: 'ㅓㅣ', ㅖ: 'ㅕㅣ', ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅏㅣ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅓㅣ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
  const parts = ch => { const n = ch.charCodeAt(0) - 0xAC00; return n < 0 || n > 11171 ? null : [Math.floor(n / 588), Math.floor(n % 588 / 28), n % 28]; };
  const chosung = w => [...w].map(ch => { const p = parts(ch); return p ? CHO[p[0]] : ch; }).join('');
  const jamo = w => [...[...w].map(ch => { const p = parts(ch); return p ? [CHO[p[0]], JUNG[p[1]], JONG[p[2]]].map(x => SPLIT[x] || x).join('') : ch; }).join('')];

  // ---------- 뜻풀이 ----------
  // 답 하나의 문제: { tag: 문제 종류, text, cat: 갈래 }
  function clue(w, topic, lv) {
    if (SPECIAL[topic] && SPECIAL[topic][w]) return { tag: topic, text: SPECIAL[topic][w], cat: topic };
    const wh = WHERE[w], cat = wh ? wh[1] : '';
    if (lv === 1 && EMO[w] && hash(w) % 3 === 0) return { tag: '그림', text: EMO[w], cat, big: true };
    if (C.CLUES[w]) return { tag: '뜻풀이', text: C.CLUES[w], cat: lv <= 2 ? cat : '' };
    for (const t of SPECIALS) if (SPECIAL[t][w]) return { tag: t, text: SPECIAL[t][w], cat: t };
    return { tag: '초성', text: chosung(w), cat, big: true };
  }
  const clued = w => !!C.CLUES[w];
  const isHard = w => C.HARD_WORDS.has(w);
  const meaning = w => C.CLUES[w] || (SPECIALS.map(t => SPECIAL[t][w]).find(Boolean) || '').replace(/○/g, '') || (WHERE[w] ? WHERE[w].join(' · ') : '');
  const topicOf = w => WHERE[w] ? WHERE[w][0] : SPECIALS.find(t => SPECIAL[t][w]) || '';

  // 난이도에 맞는 낱말 모음 { main: 뜻풀이 있는 낱말, cho: 초성 문제로 낼 낱말, fill: 모자랄 때 빌려 올 낱말 }
  function pools(topic, lv, avoid) {
    const L = LEVELS[lv], ok = w => w.length >= 2 && w.length <= L.max;
    const any = [].concat(...TOPICS.map(t => BY_TOPIC[t]));
    const src = SPECIAL[topic] ? [] : BY_TOPIC[topic] || any;
    let main = SPECIAL[topic] ? Object.keys(SPECIAL[topic]).filter(w => w.length >= 2 && w.length <= 6) : src.filter(w => ok(w) && clued(w) && (lv >= 3 || !isHard(w)));
    let cho = src.filter(w => ok(w) && !clued(w) && w.length <= 4);
    const fill = any.filter(w => ok(w) && clued(w) && (lv >= 3 || !isHard(w)));
    if (avoid && avoid.size) {
      const fresh = main.filter(w => !avoid.has(w));
      if (fresh.length >= 70) main = fresh;
      cho = cho.filter(w => !avoid.has(w));
    }
    return { main: [...new Set(main)], cho: [...new Set(cho)], fill: [...new Set(fill)] };
  }

  // ---------- 십자말 판 ----------
  function buildOnce(r, lv, P, useFill) {
    const L = LEVELS[lv], grid = new Map(), dirs = new Map(), out = [], used = new Set();
    const K = (y, x) => y * 100 + x;
    let y0 = 99, y1 = -1, x0 = 99, x1 = -1, choLeft = L.cho;
    let main = shuffle(P.main, r);
    if (lv === 4) main = main.filter(isHard).concat(main.filter(w => !isHard(w))).map((w, i) => [w, i + r() * main.length * .7]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const cho = shuffle(P.cho, r).slice(0, 150), fill = useFill ? shuffle(P.fill, r).slice(0, 400) : [];
    const index = list => { const m = new Map(); list.forEach(w => [...w].forEach((ch, i) => { if (!m.has(ch)) m.set(ch, []); m.get(ch).push([w, i]); })); return m; };
    const iMain = index(main), iCho = index(cho), iFill = index(fill);
    function fits(w, y, x, d) {
      const dy = d ? 1 : 0, dx = d ? 0 : 1, n = w.length;
      const ya = Math.min(y0, y), yb = Math.max(y1, y + dy * (n - 1)), xa = Math.min(x0, x), xb = Math.max(x1, x + dx * (n - 1));
      if (yb - ya >= L.size || xb - xa >= L.size) return -1;
      if (grid.has(K(y - dy, x - dx)) || grid.has(K(y + dy * n, x + dx * n))) return -1;
      let cross = 0;
      for (let i = 0; i < n; i++) {
        const yy = y + dy * i, xx = x + dx * i, ex = grid.get(K(yy, xx));
        if (ex) { if (ex !== w[i] || dirs.get(K(yy, xx)) !== 1 - d) return -1; cross++; }
        else if (grid.has(K(yy + dx, xx + dy)) || grid.has(K(yy - dx, xx - dy))) return -1;
      }
      return cross === n ? -1 : cross * 10 - ((yb - ya) + (xb - xa)) * .6;
    }
    function put(w, y, x, d) {
      for (let i = 0; i < w.length; i++) {
        const yy = y + (d ? i : 0), xx = x + (d ? 0 : i), k = K(yy, xx);
        dirs.set(k, grid.has(k) ? 2 : d); grid.set(k, w[i]);
        y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); x0 = Math.min(x0, xx); x1 = Math.max(x1, xx);
      }
      used.add(w); out.push({ w, d, r: y, c: x });
    }
    put(main.find(w => w.length >= 3) || main[0], 40, 40, r() < .5 ? 0 : 1);
    while (out.length < L.words) {
      const find = idx => {
        const c = [];
        for (const [k, ch] of grid) {
          if (dirs.get(k) === 2) continue;
          const d = 1 - dirs.get(k), y = Math.floor(k / 100), x = k % 100;
          for (const [w, i] of idx.get(ch) || []) {
            if (used.has(w)) continue;
            const s = fits(w, d ? y - i : y, d ? x : x - i, d);
            if (s > -1e3 && s !== -1) c.push([s + r() * 6 + (w.length > 2 ? 2 : 0), w, d ? y - i : y, d ? x : x - i, d]);
          }
        }
        return c.length ? c.reduce((a, b) => b[0] > a[0] ? b : a) : null;
      };
      let b = null;
      if (choLeft && out.length > 2 && r() < .3) { b = find(iCho); if (b) choLeft--; }
      b = b || find(iMain);
      if (!b && choLeft) { b = find(iCho); if (b) choLeft--; }
      b = b || (useFill && find(iFill));
      if (!b) break;
      put(b[1], b[2], b[3], b[4]);
    }
    return { rows: y1 - y0 + 1, cols: x1 - x0 + 1, words: out.map(o => ({ w: o.w, d: o.d, r: o.r - y0, c: o.c - x0 })) };
  }
  function cross(seed, lv, topic, avoid) {
    const P = pools(topic, lv, avoid), L = LEVELS[lv];
    let best = null;
    for (let a = 0; a < 24; a++) {
      const p = buildOnce(rng(seed + a * 977), lv, P, a >= 10);
      if (!best || p.words.length > best.words.length) best = p;
      if (best.words.length >= L.words) break;
    }
    return prepare(best);
  }
  // 칸, 번호, 엇갈림을 붙여 화면에서 쓰는 모양으로 만든다. 틀린 데이터면 null
  function prepare(p) {
    const cells = {}, order = p.words.slice().sort((a, b) => a.r - b.r || a.c - b.c || a.d - b.d);
    let no = 0; const nos = {};
    for (let wi = 0; wi < order.length; wi++) {
      const o = order[wi], k0 = o.r + ',' + o.c;
      if (!nos[k0]) nos[k0] = ++no;
      o.no = nos[k0]; o.cells = [];
      for (let i = 0; i < o.w.length; i++) {
        const k = (o.r + (o.d ? i : 0)) + ',' + (o.c + (o.d ? 0 : i));
        if (cells[k] && cells[k].ch !== o.w[i]) return null;
        (cells[k] = cells[k] || { ch: o.w[i], words: [], r: +k.split(',')[0], c: +k.split(',')[1] }).words.push(wi);
        o.cells.push(k);
      }
    }
    Object.keys(nos).forEach(k => { cells[k].no = nos[k]; });
    return { rows: p.rows, cols: p.cols, words: order, cells };
  }
  const pack = p => p.rows + '.' + p.cols + '|' + p.words.map(o => [o.d, o.r, o.c, o.w].join('.')).join('|');
  function unpack(s) {
    if (typeof s !== 'string' || s.length > 900) return null;
    const a = s.split('|'), h = /^(\d{1,2})\.(\d{1,2})$/.exec(a[0]);
    if (!h) return null;
    const rows = +h[1], cols = +h[2], words = [];
    if (rows > 12 || cols > 12 || a.length < 2 || a.length > 20) return null;
    for (const x of a.slice(1)) {
      const m = /^([01])\.(\d{1,2})\.(\d{1,2})\.([가-힣]{2,7})$/.exec(x);
      if (!m) return null;
      const o = { d: +m[1], r: +m[2], c: +m[3], w: m[4] };
      if (o.r + (o.d ? o.w.length : 1) > rows || o.c + (o.d ? 1 : o.w.length) > cols) return null;
      words.push(o);
    }
    return prepare({ rows, cols, words });
  }

  // ---------- 글자 블록: 답 글자 + 헷갈리는 가짜 글자 ----------
  function tray(w, decoy, seed) {
    const r = rng(hash(w) ^ seed), need = [...w], wh = WHERE[w];
    const near = wh ? G[wh[0]][wh[1]].trim().split(/\s+/) : TOPICS.length ? BY_TOPIC[TOPICS[Math.floor(r() * TOPICS.length)]] : [];
    const n = Math.max(6, Math.min(14, need.length + decoy)) - need.length, bad = [];
    const src = shuffle(near.filter(x => x !== w), r).slice(0, 40).join('') + shuffle(Object.keys(C.CLUES), r).slice(0, 20).join('');
    for (const ch of src) { if (bad.length >= n) break; if (!need.includes(ch) && !bad.includes(ch)) bad.push(ch); }
    return shuffle(need.map(ch => ({ ch, ok: true })).concat(bad.map(ch => ({ ch, ok: false }))), r);
  }

  // ---------- 이어지는 문제 (스피드 · 초성 · 이모지) ----------
  function questions(kind, seed, topic, lv, n) {
    const r = rng(seed ^ 0x51ab), P = pools(SPECIAL[topic] ? '' : topic, Math.min(lv, 3), null);
    if (kind === 'emoji') return shuffle(shuffle(X.EMOJI_PUZ, r).slice(0, n).concat(lv < 3 ? shuffle(X.EMOJI, r).slice(0, n >> 1) : []), r).slice(0, n).map(([w, e]) => ({ w, q: e, cat: WHERE[w] ? WHERE[w][1] : '' }));
    if (kind === 'cho') return shuffle(P.main.filter(w => w.length >= 2 && w.length <= (lv < 3 ? 4 : 5)), r).slice(0, n).map(w => ({ w, q: chosung(w), cat: WHERE[w][1] }));
    const sp = SPECIAL[topic] ? Object.keys(SPECIAL[topic]) : null;
    const list = shuffle(sp || P.main, r).slice(0, n);
    return list.map(w => {
      const same = sp || G[WHERE[w][0]][WHERE[w][1]].trim().split(/\s+/);
      let o = shuffle(same.filter(x => x !== w && Math.abs(x.length - w.length) <= 1), r).slice(0, 3);
      if (o.length < 3) o = o.concat(shuffle(P.main.filter(x => x !== w && !o.includes(x) && x.length === w.length), r).slice(0, 3 - o.length));
      return { w, q: sp ? SPECIAL[topic][w] : C.CLUES[w], cat: sp ? topic : WHERE[w][1], opt: shuffle(o.concat(w), r) };
    });
  }

  // ---------- 낱말 찾기 ----------
  function findGrid(seed, topic, lv) {
    const N = [0, 6, 7, 8, 9][lv], want = [0, 5, 7, 9, 11][lv];
    const D = [[0, 1], [1, 0]].concat(lv > 1 ? [[1, 1]] : [], lv > 2 ? [[1, -1]] : []);
    const P = pools(SPECIAL[topic] && topic !== '사자성어' ? '' : topic, Math.min(lv, 3), null);
    for (let a = 0; ; a++) {
      const r = rng(seed + a * 131), g = Array(N * N).fill(''), words = [];
      for (const w of shuffle(P.main.filter(x => x.length >= 2 && x.length <= Math.min(5, N - 1)), r).slice(0, 200)) {
        if (words.length >= want) break;
        if (words.some(o => o.w.includes(w) || w.includes(o.w)) || w.length === 2 && words.filter(o => o.w.length === 2).length > want / 3) continue;
        for (let t = 0; t < 30; t++) {
          const [dy, dx] = D[Math.floor(r() * D.length)], y = Math.floor(r() * N), x = Math.floor(r() * N), ye = y + dy * (w.length - 1), xe = x + dx * (w.length - 1);
          if (ye >= N || xe >= N || xe < 0) continue;
          const at = [...w].map((_, i) => (y + dy * i) * N + x + dx * i);
          if (at.some((k, i) => g[k] && g[k] !== w[i])) continue;
          at.forEach((k, i) => { g[k] = w[i]; }); words.push({ w, at }); break;
        }
      }
      if (words.length < want && a < 20) continue;
      const syl = shuffle(P.main, r).slice(0, 80).join('');
      for (let i = 0; i < g.length; i++) if (!g[i]) g[i] = syl[Math.floor(r() * syl.length)];
      return { N, g, words };
    }
  }

  // ---------- 오늘의 낱말 (자음·모음 6개) ----------
  const SIX = Object.keys(C.CLUES).filter(w => (w.length === 2 || w.length === 3) && !isHard(w) && jamo(w).length === 6).sort((a, b) => hash(a) - hash(b));
  const todayWord = day => SIX[(day * 37 % SIX.length + SIX.length) % SIX.length];
  function judge(guess, answer) { // 2 자리까지 맞음 · 1 들어 있음 · 0 없음
    const g = [...guess], a = [...answer], res = Array(g.length).fill(0), left = {};
    a.forEach((ch, i) => { if (g[i] === ch) res[i] = 2; else left[ch] = (left[ch] || 0) + 1; });
    g.forEach((ch, i) => { if (!res[i] && left[ch] > 0) { res[i] = 1; left[ch]--; } });
    return res;
  }

  // ---------- 끝말잇기 ----------
  // 두음법칙: 리→이, 녀→여, 라→나 … 이어 쓸 수 있는 첫 글자들
  function heads(ch) {
    const p = parts(ch); if (!p) return [ch];
    const out = [ch], mk = c => String.fromCharCode(0xAC00 + CHO.indexOf(c) * 588 + p[1] * 28 + p[2]), v = JUNG[p[1]], y = 'ㅑㅕㅖㅛㅠㅣ'.includes(v);
    if (CHO[p[0]] === 'ㄹ') out.push(mk(y ? 'ㅇ' : 'ㄴ'));
    if (CHO[p[0]] === 'ㄴ' && y) out.push(mk('ㅇ'));
    return out;
  }
  function chainDict(text) {
    const words = new Set(text.split('\n').filter(Boolean)), by = {};
    words.forEach(w => { (by[w[0]] = by[w[0]] || []).push(w); });
    const next = ch => heads(ch).reduce((a, h) => a + (by[h] ? by[h].length : 0), 0);
    const common = {}; Object.keys(WHERE).forEach(w => { if (w.length >= 2 && w.length <= 5 && words.has(w)) (common[w[0]] = common[w[0]] || []).push(w); });
    return {
      size: words.size,
      check(w, prev, used) { // 문제가 있으면 까닭, 없으면 ''
        if (!/^[가-힣]{2,5}$/.test(w)) return '두 글자에서 다섯 글자 낱말로 써 주세요';
        if (prev && !heads(prev[prev.length - 1]).includes(w[0])) return `'${heads(prev[prev.length - 1]).join("' 또는 '")}'(으)로 시작해야 해요`;
        if (!words.has(w)) return '사전에 없는 낱말이에요';
        if (used.includes(w)) return '이미 나온 낱말이에요';
        if (next(w[w.length - 1]) < 4) return '이을 말이 거의 없는 한방 낱말은 쓸 수 없어요';
        return '';
      },
      start(seed) { const r = rng(seed), l = Object.keys(C.CLUES).filter(w => w.length >= 2 && w.length <= 3 && words.has(w) && next(w[w.length - 1]) > 60); return l[Math.floor(r() * l.length)]; },
      pick(prev, used) {
        const hs = heads(prev[prev.length - 1]);
        for (const src of [common, by]) {
          const l = [].concat(...hs.map(h => src[h] || [])).filter(w => !used.includes(w) && w !== prev && next(w[w.length - 1]) >= 4);
          if (l.length) return l[Math.floor(Math.random() * l.length)];
        }
        return '';
      }
    };
  }

  // ---------- 여행 지도 ----------
  const STOPS = '서울🏯 인천⚓ 수원🏰 춘천🍗 강릉🌅 속초🦑 평창⛷️ 안동🎭 경주🛕 대구🍎 울산🐳 부산🌉 통영🦪 여수🌃 순천🌾 담양🎋 광주🎨 전주🍚 대전🔬 제주🍊 도쿄🗼 베이징🐼 홍콩🌃 방콕🐘 싱가포르🦁 델리🕌 두바이🏙️ 이스탄불🎈 카이로🐫 나이로비🦒 로마🏛️ 베네치아🛶 파리🥐 런던💂 베를린🥨 바르셀로나⛪ 암스테르담🌷 모스크바🪆 시드니🐨 하와이🌺 로스앤젤레스🎬 라스베이거스🎰 뉴욕🗽 토론토🍁 멕시코시티🌮 리우데자네이루🎉 마추픽추🦙 남극🐧 달나라🌙 은하수🌌'
    .split(' ').map(x => { const m = /^([가-힣]+)(.+)$/u.exec(x); return { name: m[1], icon: m[2] }; });
  function stage(n) { // 0부터
    return { lv: n < 10 ? 1 : n < 24 ? 2 : n < 38 ? 3 : 4, topic: n % 5 === 4 ? '' : n % 11 === 10 ? '사자성어' : TOPICS[(n * 7 + 3) % TOPICS.length], seed: 90001 + n * 7919 };
  }

  const api = { VER, G, ICON, TOPICS, SPECIALS, ALL_TOPICS, LEVELS, BY_TOPIC, WORD_COUNT, CLUE_COUNT, SIX, STOPS, stage, rng, shuffle, hash, chosung, jamo, clue, clued, isHard, meaning, topicOf, groupOf: w => WHERE[w] ? WHERE[w][1] : '', cross, pack, unpack, tray, questions, findGrid, todayWord, judge, heads, chainDict };
  if (req) module.exports = api; else root.QZ = api;
})(typeof window !== 'undefined' ? window : globalThis);
