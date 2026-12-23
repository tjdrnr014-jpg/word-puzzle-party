// 빙고 파티: 카드, 부르는 순서, 무늬, 컴퓨터 상대. 화면은 club-bingo.js
// 같은 씨앗(seed)이면 모든 기기에서 똑같은 카드와 순서가 나온다. 그래서 진행자가 따로 없어도 같은 번호가 같은 때에 불린다.
(function () {
  const { rng, shuffle } = window.DUEL, VER = 1, FREE = 0, MID = 12;
  const LINES = []; for (let i = 0; i < 5; i++) { LINES.push([0, 1, 2, 3, 4].map(j => i * 5 + j)); LINES.push([0, 1, 2, 3, 4].map(j => j * 5 + i)); } LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  const PATS = [['엑스', 'X...X|.X.X.|..X..|.X.X.|X...X'], ['십자', '..X..|..X..|XXXXX|..X..|..X..'], ['네모', 'XXXXX|X...X|X...X|X...X|XXXXX'], ['하트', '.X.X.|XXXXX|XXXXX|.XXX.|..X..'], ['다이아몬드', '..X..|.X.X.|X...X|.X.X.|..X..'], ['화살표', '..X..|.XXX.|X.X.X|..X..|..X..'], ['웃는 얼굴', '.X.X.|.X.X.|.....|X...X|.XXX.'], ['집', '..X..|.XXX.|XXXXX|.X.X.|.X.X.'], ['꽉 채우기', 'XXXXX|XXXXX|XXXXX|XXXXX|XXXXX']]
    .map(([n, s]) => ({ n, c: [...s.replace(/\|/g, '')].map((x, i) => x === 'X' ? i : -1).filter(i => i >= 0) }));
  // 그림 빙고 낱말 40개씩
  const T = s => s.split(' ').map(x => { const i = x.indexOf(':'); return [x.slice(0, i), x.slice(i + 1)]; });
  const WORDS = {
    food: ['먹을거리', T('🍎:사과 🍌:바나나 🍇:포도 🍓:딸기 🍉:수박 🍑:복숭아 🍒:체리 🍍:파인애플 🥝:키위 🍋:레몬 🥕:당근 🌽:옥수수 🥔:감자 🍠:고구마 🍆:가지 🥒:오이 🍅:토마토 🧅:양파 🧄:마늘 🍄:버섯 🍞:식빵 🥐:크루아상 🧀:치즈 🥚:달걀 🍗:닭다리 🍔:햄버거 🍕:피자 🌭:핫도그 🍟:감자튀김 🍜:라면 🍣:초밥 🍙:주먹밥 🍤:새우튀김 🍦:아이스크림 🍩:도넛 🍪:쿠키 🎂:케이크 🍫:초콜릿 🍿:팝콘 🥛:우유')],
    animal: ['동물', T('🐶:강아지 🐱:고양이 🐭:쥐 🐰:토끼 🦊:여우 🐻:곰 🐼:판다 🐨:코알라 🐯:호랑이 🦁:사자 🐮:소 🐷:돼지 🐸:개구리 🐵:원숭이 🐔:닭 🐧:펭귄 🦆:오리 🦅:독수리 🦉:부엉이 🦇:박쥐 🐺:늑대 🐴:말 🐝:벌 🦋:나비 🐌:달팽이 🐞:무당벌레 🐢:거북이 🐍:뱀 🐙:문어 🦀:게 🐟:물고기 🐬:돌고래 🐳:고래 🦈:상어 🐘:코끼리 🦒:기린 🦘:캥거루 🐑:양 🦌:사슴 🐿️:다람쥐')],
    thing: ['물건과 탈것', T('🚗:자동차 🚌:버스 🚑:구급차 🚒:소방차 🚲:자전거 🚂:기차 ✈️:비행기 🚀:로켓 ⛵:돛단배 🚁:헬리콥터 ⌚:손목시계 📱:휴대전화 💻:노트북 📷:사진기 📺:텔레비전 🔑:열쇠 🔨:망치 ✂️:가위 ✏️:연필 📚:책 🎒:책가방 👓:안경 👑:왕관 👟:운동화 🧦:양말 🧤:장갑 👕:티셔츠 👖:바지 🎩:모자 ☂️:우산 🎈:풍선 🎁:선물 🎸:기타 🎹:피아노 🥁:북 ⚽:축구공 🏀:농구공 🎲:주사위 🕯️:양초 🛏️:침대')]
  };
  const LEVELS = [null, { name: '느긋', gap: 4300 }, { name: '보통', gap: 3400 }, { name: '빠름', gap: 2700 }, { name: '번개', gap: 2100 }];

  function card(seed, seat, k) { // 1~40 가운데 세로줄마다 여덟 숫자씩. 가운데는 공짜 칸
    const r = rng(seed + seat * 7919 + k * 104729 + 13), c = Array(25);
    for (let x = 0; x < 5; x++) shuffle(Array.from({ length: 8 }, (_, i) => x * 8 + i + 1), r).slice(0, 5).forEach((v, y) => { c[y * 5 + x] = v; });
    c[MID] = FREE; return c;
  }
  const board25 = (seed, seat) => shuffle(Array.from({ length: 25 }, (_, i) => i + 1), rng(seed + seat * 7919 + 13));
  const lines = on => LINES.filter(l => l.every(i => on[i]));
  // 무엇을 채우면 끝인가. goal = { n: 줄 수 } 또는 { pat: 무늬 번호 }
  const reach = (goal, marks) => goal.pat >= 0 ? marks.some(on => PATS[goal.pat].c.every(i => on[i])) : marks.reduce((s, on) => s + lines(on).length, 0) >= goal.n;
  // 부르는 순서. 기억 빙고는 카드에 있는 숫자만 부른다
  const order = (seed, only) => shuffle(only ? only.filter(v => v) : Array.from({ length: 40 }, (_, i) => i + 1), rng(seed * 3 + 77));
  // 빠뜨리지 않고 다 칠하면 몇 번째 번호에서 끝나는가
  function ideal(cards, ord, goal) { const m = cards.map(c => c.map(v => v === FREE)); for (let k = 0; k < ord.length; k++) { cards.forEach((c, i) => { const j = c.indexOf(ord[k]); if (j >= 0) m[i][j] = true; }); if (reach(goal, m)) return k + 1; } return ord.length; }
  // 계산 빙고: 답이 v 가 되는 식
  function formula(v, lv, r) {
    const f = [() => { const a = Math.floor(r() * (v + 1)); return `${a} + ${v - a}`; }, () => { const a = 1 + Math.floor(r() * (lv > 1 ? 20 : 9)); return `${v + a} − ${a}`; }];
    if (lv > 1) for (let a = 2; a <= 9; a++) if (v % a === 0 && v / a > 1 && v / a < 10) f.push(() => `${a} × ${v / a}`);
    if (lv > 2) { f.push(() => { const a = 2 + Math.floor(r() * 5), b = Math.floor(v / a), c = v - a * b; return b ? `${a} × ${b}${c ? ` + ${c}` : ''}` : `${v + 7} − 7`; }, () => { const a = 2 + Math.floor(r() * 4); return `${v * a} ÷ ${a}`; }); }
    return f[Math.floor(r() * f.length)]();
  }
  // 컴퓨터가 라이브 빙고를 하는 모습을 미리 다 계산해 둔다: [시각, 줄 수] 와 끝낸 시각
  function robot(seed, seat, cards, ord, goal, gap, lv, per = 1) {
    const r = rng(seed + seat * 31 + 5), m = cards.map(c => c.map(v => v === FREE)), log = []; let done = 0;
    for (let k = 0; k < ord.length && !done; k++) {
      const t = Math.floor(k / per) * gap + 900 + r() * [0, 3800, 2800, 1900, 1200][lv]; if (r() > [0, .7, .82, .92, .98][lv]) continue;
      cards.forEach((c, i) => { const j = c.indexOf(ord[k]); if (j >= 0) m[i][j] = true; });
      log.push([t, m.reduce((s, on) => s + lines(on).length, 0), m.reduce((s, on) => s + on.filter(Boolean).length - 1, 0)]); if (reach(goal, m)) done = Math.round(t + 700);
    }
    return { log, done, at: t => { let x = [0, 0, 0]; for (const e of log) if (e[0] <= t) x = e; return x; } };
  }
  // 번호 부르기에서 컴퓨터가 고르는 번호
  function choose(boards, seat, called, lv) {
    const b = boards[seat], ok = b.filter(v => !called.has(v)), noise = [0, 9, 4, 1.5, .3][lv]; let best = ok[0], bs = -1e9;
    ok.forEach(v => { let s = Math.random() * noise; boards.forEach((o, k) => { const on = o.map(x => called.has(x)), i = o.indexOf(v); LINES.forEach(l => { if (!l.includes(i)) return; const c = l.filter(j => on[j]).length; s += (c * c + .5) * (k === seat ? 1 : c === 4 ? -3 : -.25); }); }); if (s > bs) { bs = s; best = v; } });
    return best;
  }
  // 셋 중 하나: 이번에 고를 수 있는 칸 셋. 황금 칸이 든 줄은 두 배
  const offer = (seed, n, on) => shuffle(Array.from({ length: 25 }, (_, i) => i), rng(seed + n * 977 + 3)).filter(i => !on[i]).slice(0, 3);
  const golds = seed => shuffle([0, 2, 4, 6, 8, 10, 14, 16, 18, 20, 22, 24], rng(seed + 9)).slice(0, 3);
  const pickScore = (on, gold) => on.filter(Boolean).length * 10 + lines(on).reduce((s, l) => s + (l.some(i => gold.includes(i)) ? 200 : 100), 0);
  const pickValue = (on, gold, i) => LINES.reduce((s, l) => l.includes(i) ? s + (l.filter(j => on[j]).length + 1) ** 2 * (l.some(j => gold.includes(j)) ? 1.7 : 1) : s, 0);
  window.BINGO = { VER, FREE, MID, LINES, PATS, WORDS, LEVELS, card, board25, lines, reach, order, ideal, formula, robot, choose, offer, golds, pickScore, pickValue };
})();
