// 주사위 마스터 · 원카드 마스터 · 딩동 과일 종 · 비밀 숫자 탐정: 규칙과 컴퓨터 상대. 화면은 party-ui.js, 진행은 club-table.js
// 판은 언제나 수 목록(짧은 글자들)을 처음부터 다시 두어서 만든다. 섞는 순서와 주사위 눈은 씨앗 숫자로 정해져서 모두 같다.
// 게임마다 init(cfg), play(cfg, st, 수) -> 됐는가, bot(cfg, st, 자리, 실력) -> 수, auto(cfg, st, 자리) -> 시간이 다 됐을 때의 수
(function (G) {
  const VER = 1, N = G.NUMT, { rng, shuffle, sum } = N, range = n => Array.from({ length: n }, (_, i) => i), rnd = n => Math.floor(Math.random() * n), side = (cfg, i) => cfg.sd ? cfg.sd[i] : i, mates = (cfg, i) => range(cfg.n).filter(k => side(cfg, k) === side(cfg, i));
  const topOf = (cfg, score) => { const m = Math.max(...score); return range(cfg.n).filter(i => score[side(cfg, i)] === m); };
  function replay(core, cfg, log) { const st = core.init(cfg); st.r = rng(cfg.seed * 17 + 3); st.log = []; if (core.ready) core.ready(cfg, st); for (const a of log) if (!st.over && core.play(cfg, st, a)) st.log.push(a); return st; }

  // ==================== 주사위 ====================
  const CATS = ['1', '2', '3', '4', '5', '6', '초이스', '포카드', '풀하우스', '작은 줄', '큰 줄', '요트'];
  const cnt = d => { const c = Array(7).fill(0); d.forEach(x => c[x]++); return c; };
  function five(d, k) { // 다섯 알의 점수
    const c = cnt(d), s = sum(d); if (k < 6) return c[k + 1] * (k + 1); if (k === 6) return s; if (k === 7) return c.some(x => x >= 4) ? s : 0; if (k === 8) return c.includes(3) && c.includes(2) ? s : 0;
    const len = Math.max(...[1, 2, 3].map(a => { let n = 0; while (c[a + n]) n++; return n; })); if (k === 9) return len >= 4 ? 15 : 0; if (k === 10) return len >= 5 ? 30 : 0; return c.includes(5) ? 50 : 0;
  }
  const scoreOf = (d, k) => d.length <= 5 ? five(d, k) : Math.max(...d.map((_, i) => five(d.filter((_, j) => j !== i), k)));
  const total = sh => { const up = sum(sh.slice(0, 6).map(x => x || 0)); return sum(sh.map(x => x || 0)) + (up >= 63 ? 35 : 0); }, upper = sh => sum(sh.slice(0, 6).map(x => x || 0));
  function tenScore(d) { // 만 점 따기: 고른 주사위가 모두 점수가 될 때만 점수, 아니면 0
    const c = cnt(d); if (!d.length) return 0; if (d.length === 6 && [1, 2, 3, 4, 5, 6].every(i => c[i] === 1)) return 1500; if (d.length === 6 && c.filter(x => x === 2).length === 3) return 1500;
    let v = 0; for (let i = 1; i < 7; i++) { if (c[i] >= 3) v += (i === 1 ? 1000 : i * 100) * 2 ** (c[i] - 3); else if (i === 1) v += c[i] * 100; else if (i === 5) v += c[i] * 50; else if (c[i]) return 0; } return v;
  }
  function tenPick(d) { let best = [0, 0]; for (let m = 1; m < 1 << d.length; m++) { const v = tenScore(d.filter((_, i) => m >> i & 1)); if (v > best[0]) best = [v, m]; } return best; }
  const PAR = [2, 5, 8, 12, 15, 19, 22, 13, 17, 11, 12, 9]; // 칸마다 보통 받는 점수
  const MULTI = [], IDX = new Map(); (function fill(a, m) { if (a.length === 5) { IDX.set(a.join(''), MULTI.length); MULTI.push(a.slice()); return; } for (let i = m; i < 7; i++) fill(a.concat(i), i); })([], 1);
  const ROLLS = [[[[], 1]]]; for (let k = 1; k < 6; k++) { const m = new Map(); (function go(a) { if (a.length === k) { const s = a.slice().sort().join(''); m.set(s, (m.get(s) || 0) + 1); return; } for (let i = 1; i < 7; i++) go(a.concat(i)); })([]); ROLLS.push([...m].map(([s, c]) => [[...s].map(Number), c / 6 ** k])); }
  function valueTable(open, sh) { const need = 63 - upper(sh), left = open.filter(k => k < 6); return MULTI.map(d => { let b = -99; open.forEach(k => { let v = five(d, k) - PAR[k]; if (k < 6 && need > 0 && left.length) v += (five(d, k) - 3 * (k + 1)) * .5; if (v > b) b = v; }); return b; }); }
  function holds(d) { const out = new Map(); for (let m = 0; m < 1 << d.length; m++) { const k = d.filter((_, i) => m >> i & 1).sort((a, b) => a - b), s = k.join(''); if (!out.has(s)) out.set(s, [k, m]); } return [...out.values()]; }
  function expect(keep, tb) { let e = 0; for (const [r, p] of ROLLS[5 - keep.length]) e += p * tb[IDX.get(keep.concat(r).sort((a, b) => a - b).join(''))]; return e; }
  function bestHold(d, tb, two) { // two: 두 번 더 굴릴 수 있으면 한 번 뒤의 가장 좋은 선택까지 내다본다
    let t = tb; if (two) { const memo = new Map(), ex = k => { const s = k.join(''); if (!memo.has(s)) memo.set(s, expect(k, tb)); return memo.get(s); }; t = MULTI.map(m => Math.max(...holds(m).map(h => ex(h[0])))); }
    return holds(d).map(([k, m]) => [expect(k, t), m]).sort((a, b) => b[0] - a[0]);
  }
  const DICE = {
    RULES: { std: { t: 'y' }, fast: { t: 'y', pick: 6 }, order: { t: 'y', order: 1 }, six: { t: 'y', d: 6 }, team: { t: 'y' }, co: { t: 'y', co: 1 }, surv: { t: 'y', pick: 6 }, pig: { t: 'pig', goal: 60 }, ten: { t: 'ten', goal: 3000 }, bluff: { t: 'bluff' } },
    goal: lv => 130 + 9 * lv,
    init(cfg) {
      const R = cfg.r, st = { turn: Math.abs(cfg.seed) % cfg.n, n: 0, over: false, win: [], last: null, moves: 0 }, S = cfg.sd ? Math.max(...cfg.sd) + 1 : cfg.n;
      if (R.t === 'y') { const all = range(12); st.cats = R.pick ? shuffle(range(6), rng(cfg.seed)).slice(0, 3).concat(shuffle(range(6).map(i => i + 6), rng(cfg.seed + 1)).slice(0, 3)).sort((a, b) => a - b) : all; st.sheets = range(S).map(() => Array(12).fill(null)); st.d = Array(R.d || 5).fill(0); st.roll = 0; st.keep = 0; }
      else if (R.t === 'bluff') { st.dice = range(cfg.n).map(() => Array(cfg.n > 2 ? 4 : 5).fill(1)); st.bid = null; st.show = null; }
      else { st.score = Array(S).fill(0); st.pot = 0; st.d = Array(R.t === 'pig' ? 2 : 6).fill(0); st.used = []; st.bad = false; st.roll = 0; } return st;
    },
    ready(cfg, st) { if (cfg.r.t === 'bluff') this.shake(cfg, st); },
    shake(cfg, st) { st.dice = st.dice.map(d => d.map(() => 1 + Math.floor(st.r() * 6)).sort((a, b) => a - b)); st.bid = null; st.show = null; },
    open: (cfg, st, i = st.turn) => { const s = st.sheets[side(cfg, i)], l = st.cats.filter(k => s[k] == null); return cfg.r.order ? l.slice(0, 1) : l; },
    next(cfg, st) { let k = 0; do { st.turn = (st.turn + 1) % cfg.n; k++; } while (st.dice && !st.dice[st.turn].length && k < 9); },
    play(cfg, st, a) {
      const R = cfg.r, k = a[0], v = parseInt(a.slice(1), 36), i = st.turn; st.last = null;
      if (R.t === 'y') {
        if (k === 'r') { if (st.roll > 2) return false; const h = st.roll ? v || 0 : 0; if (h >= (1 << st.d.length) - 1) return false; st.d = st.d.map((x, j) => h >> j & 1 ? x : 1 + Math.floor(st.r() * 6)); st.keep = h; st.roll++; st.last = { i, k: 'r', h }; return true; }
        if (k !== 's' || !st.roll || !this.open(cfg, st).includes(v)) return false; const s = scoreOf(st.d, v); st.sheets[side(cfg, i)][v] = s; st.last = { i, k: 's', c: v, s, d: st.d.slice() }; st.roll = 0; st.keep = 0; st.moves++; this.next(cfg, st);
        if (st.sheets.every(sh => st.cats.every(c => sh[c] != null))) { st.over = true; const t = st.sheets.map(total); st.win = R.co ? t[0] >= this.goal(cfg.lv) ? range(cfg.n) : [] : topOf(cfg, t); } return true;
      }
      if (R.t === 'pig') { // 1 하나면 이번 차례 점수를 잃고, 1 둘이면 모은 점수를 다 잃는다
        if (k === 'r') { st.d = st.d.map(() => 1 + Math.floor(st.r() * 6)); st.roll++; const o = st.d.filter(x => x === 1).length; st.last = { i, k: 'r', h: 0, bad: o }; if (o) { if (o > 1) st.score[side(cfg, i)] = 0; st.pot = 0; st.roll = 0; this.next(cfg, st); } else st.pot += sum(st.d) * (st.d[0] === st.d[1] ? 2 : 1); return true; }
        if (k !== 'h' || !st.pot) return false;
      } else if (R.t === 'ten') {
        if (k === 'r') { // v: 따로 빼 두는 주사위
          if (st.roll) { const s = tenScore(st.d.filter((_, j) => v >> j & 1)); if (!s || st.d.some((x, j) => v >> j & 1 && !x)) return false; st.pot += s; st.used = st.used.concat(st.d.filter((_, j) => v >> j & 1)); st.d = st.d.filter((_, j) => !(v >> j & 1)); if (!st.d.length) { st.d = Array(6).fill(0); st.used = []; } }
          st.d = st.d.map(() => 1 + Math.floor(st.r() * 6)); st.roll++; const dead = !tenPick(st.d)[0]; st.last = { i, k: 'r', h: 0, bad: dead ? 1 : 0, d: st.d.slice() }; if (dead) { st.bust = st.d.slice(); st.pot = 0; st.roll = 0; st.used = []; st.d = Array(6).fill(0); this.next(cfg, st); } return true;
        }
        if (k !== 'h' || !st.roll) return false; const s = tenScore(st.d.filter((_, j) => v >> j & 1)); if (!s) return false; st.pot += s;
      } else return this.bluff(cfg, st, k, v, i);
      const S = side(cfg, i); st.score[S] += st.pot; st.last = { i, k: 'h', s: st.pot }; st.pot = 0; st.roll = 0; st.used = []; st.d = st.d.length === 2 ? st.d : Array(6).fill(0); st.moves++; if (st.score[S] >= R.goal) { st.over = true; st.win = mates(cfg, i); } else this.next(cfg, st); return true;
    },
    bluff(cfg, st, k, v, i) { // 수: b(개수*8+눈), c 의심하기, n 다음 판
      if (k === 'n') { if (!st.show) return false; const L = st.show.lose; st.dice[L].pop(); const live = range(cfg.n).filter(x => st.dice[x].length); if (live.length < 2) { st.over = true; st.win = live; return true; } st.turn = L; if (!st.dice[L].length) this.next(cfg, st); this.shake(cfg, st); st.moves++; return true; }
      if (st.show) return false; const all = sum(st.dice.map(d => d.length));
      if (k === 'b') { const q = v >> 3, f = v & 7; if (f < 2 || f > 6 || q < 1 || q > all || st.bid && !(q > st.bid.q || q === st.bid.q && f > st.bid.f)) return false; st.bid = { q, f, i }; st.last = { i, k: 'b', q, f }; this.next(cfg, st); return true; }
      if (k !== 'c' || !st.bid) return false; const real = sum(st.dice.map(d => d.filter(x => x === st.bid.f || x === 1).length)), ok = real >= st.bid.q; st.show = { real, ok, by: i, lose: ok ? i : st.bid.i }; st.last = { i, k: 'c' }; return true;
    },
    bot(cfg, st, i, lv) {
      const R = cfg.r, foul = Math.random() > .35 + lv * .065;
      if (R.t === 'y') {
        if (!st.roll) return 'r'; const open = this.open(cfg, st, i), sh = st.sheets[side(cfg, i)]; if (R.d === 6 || foul) { // 어림으로: 많이 나온 눈을 모은다
          const c = cnt(st.d), f = c.indexOf(Math.max(...c.slice(1)), 1); if (st.roll < 3 && !(open.some(k => k > 7 && scoreOf(st.d, k)))) { const m = st.d.reduce((a, x, j) => x === f ? a | 1 << j : a, 0); if (m !== (1 << st.d.length) - 1) return 'r' + m.toString(36); } return 's' + this.pick(st, open, sh).toString(36);
        }
        const tb = valueTable(open, sh); if (st.roll < 3) { const b = bestHold(st.d, tb, st.roll < 2 && lv > 3)[0]; if (b[1] !== 31) return 'r' + b[1].toString(36); } return 's' + this.pick(st, open, sh).toString(36);
      }
      if (R.t === 'pig') { const me = st.score[side(cfg, i)], top = Math.max(...st.score); if (!st.pot) return 'r'; if (me + st.pot >= R.goal) return 'h'; const stop = foul ? 8 + rnd(28) : 20 + (top > R.goal - 15 && top > me ? 14 : 0); return st.pot >= stop ? 'h' : 'r'; }
      if (R.t === 'ten') { if (!st.roll) return 'r'; const [v, m] = tenPick(st.d), rest = st.d.filter((_, j) => !(m >> j & 1)).length || 6, pot = st.pot + v, mt = m.toString(36); if (st.score[side(cfg, i)] + pot >= R.goal) return 'h' + mt; const lim = foul ? 150 + rnd(700) : [0, 200, 250, 350, 600, 1200, 9999][rest]; return pot >= lim ? 'h' + mt : 'r' + mt; }
      if (st.show) return 'n'; const mine = st.dice[i], c = cnt(mine), un = sum(st.dice.map(d => d.length)) - mine.length, has = f => c[f] + (f === 1 ? 0 : c[1]), P = k => { if (k <= 0) return 1; let p = 0; for (let x = k; x <= un; x++) { let b = 1; for (let y = 0; y < x; y++) b = b * (un - y) / (y + 1); p += b * (1 / 3) ** x * (2 / 3) ** (un - x); } return p; }, wob = foul ? (Math.random() - .5) * .5 : (Math.random() - .5) * .1;
      const b = st.bid; if (b && P(b.q - has(b.f)) + wob < .32) return 'c'; const l = []; for (let f = 2; f < 7; f++) for (let q = b ? b.q : 1; q <= un + mine.length; q++) { if (b && !(q > b.q || q === b.q && f > b.f)) continue; const p = P(q - has(f)); l.push([p, q, f]); }
      if (!l.length) return 'c'; const good = l.filter(x => x[0] > .5), ch = good.length && Math.random() < .8 ? good.sort((x, y) => y[1] - x[1] || y[0] - x[0])[rnd(Math.min(3, good.length))] : l.sort((x, y) => y[0] - x[0])[0]; if (b && ch[0] + wob < .25) return 'c'; return 'b' + (ch[1] * 8 + ch[2]).toString(36);
    },
    pick(st, open, sh) { const need = 63 - upper(sh); return open.map(k => { const s = scoreOf(st.d, k); return [s - PAR[k] + (k < 6 && need > 0 ? (s - 3 * (k + 1)) * .4 : 0), k]; }).sort((a, b) => b[0] - a[0])[0][1]; },
    auto(cfg, st, i) { const R = cfg.r; if (R.t === 'y') return st.roll ? 's' + this.pick(st, this.open(cfg, st, i), st.sheets[side(cfg, i)]).toString(36) : 'r'; if (R.t === 'pig') return st.pot ? 'h' : 'r'; if (R.t === 'ten') return st.roll ? 'h' + tenPick(st.d)[1].toString(36) : 'r'; return this.bot(cfg, st, i, 5); },
    score(cfg, st, i) { const R = cfg.r; return R.t === 'y' ? total(st.sheets[side(cfg, i)]) : R.t === 'bluff' ? st.dice[i].length : st.score[side(cfg, i)]; }
  };

  // ==================== 원카드 ====================
  // 카드: (숫자 0~12: 2,3,…,K,A) * 4 + 무늬(♠♦♥♣), 52 흑백 조커, 53 색깔 조커
  const rk = c => c > 51 ? -1 : c >> 2, su = c => c > 51 ? -1 : c & 3, ATK = c => c === 53 ? 7 : c === 52 ? 5 : rk(c) === 12 ? 3 : rk(c) === 0 ? 2 : 0, isJ = c => rk(c) === 9, isQ = c => rk(c) === 10, isK = c => rk(c) === 11, is7 = c => rk(c) === 5, is3 = c => rk(c) === 1;
  const NEWS = [['🎁', '모두 한 장씩 받기'], ['🔄', '손패를 옆 사람에게 넘기기'], ['🎨', '무늬가 바뀌었어요'], ['🍀', '모두 한 장씩 버리기'], ['💣', '다음 차례는 공격 3장']];
  const ONEC = {
    RULES: { std: { hand: 7 }, fast: { hand: 5 }, same: { hand: 7, same: 1 }, bomb: { hand: 7, bomb: 1 }, news: { hand: 7, news: 1 }, last: { hand: 6, last: 1 }, three: { hand: 5, rounds: 3 }, team: { hand: 6 }, co: { hand: 6 }, surv: { hand: 7 } }, MAX: 18,
    init: cfg => ({ turn: Math.abs(cfg.seed) % cfg.n, hands: range(cfg.n).map(() => []), dir: 1, pend: 0, suit: 0, top: 0, used: [], over: false, win: [], out: [], bust: [], call: null, last: null, round: 0, total: Array(cfg.n).fill(0), moves: 0, news: null, wait: 0 }),
    ready(cfg, st) { this.deal(cfg, st); },
    deal(cfg, st) { let d = range(54); if (cfg.r.bomb) d = d.concat([0, 1, 2, 3, 48, 49, 50, 51, 52, 53]); st.deck = shuffle(d, st.r); st.hands = range(cfg.n).map(() => st.deck.splice(0, cfg.r.hand)); let k = st.deck.findIndex(c => c < 52 && !ATK(c) && !isJ(c) && !isQ(c) && !isK(c) && !is7(c)); st.top = st.deck.splice(k, 1)[0]; st.suit = su(st.top); st.used = [st.top]; st.pend = 0; st.dir = 1; st.call = null; st.out = []; st.bust = []; st.turn = (Math.abs(cfg.seed) + st.round) % cfg.n; st.wait = 0; st.news = null; st.last = null; st.rm = 0; st.late = 0; },
    live: (cfg, st) => range(cfg.n).filter(i => !st.out.includes(i) && !st.bust.includes(i)),
    can(cfg, st, c) { const t = st.top; if (st.pend) { const a = ATK(c); if (is3(c) && su(c) === st.suit && t < 52) return true; return !!a && a >= ATK(t) && (c > 51 || t > 51 || su(c) === st.suit || rk(c) === rk(t)); } return c > 51 || t > 51 && st.suit < 0 || su(c) === st.suit || rk(c) === rk(t); },
    group: (cfg, st, i, c) => cfg.r.same && c < 52 ? st.hands[i].filter(x => x !== c && rk(x) === rk(c)) : [],
    draw(cfg, st, i, n) { let g = 0; for (; n > 0; n--) { if (!st.deck.length) { st.deck = shuffle(st.used.slice(0, -1), st.r); st.used = st.used.slice(-1); if (!st.deck.length) break; } st.hands[i].push(st.deck.pop()); g++; } if (st.hands[i].length > (cfg.r.bomb ? 25 : this.MAX) && !cfg.sd && this.live(cfg, st).length > 1) { st.bust.push(i); st.used.unshift(...st.hands[i]); st.hands[i] = []; } return g; },
    step(cfg, st) { let k = 0; do { st.turn = (st.turn + st.dir + cfg.n) % cfg.n; k++; } while ((st.out.includes(st.turn) || st.bust.includes(st.turn)) && k < 9); },
    end(cfg, st, w) { // w: 이긴 자리. 세 판 승부면 남은 카드 수만큼 점수를 얻는다
      const L = st.hands.map((h, i) => st.bust.includes(i) ? this.MAX : h.length); if (cfg.r.rounds) { st.total[w] += sum(L); st.gain = [w, sum(L)]; if (st.round + 1 < cfg.r.rounds) { st.wait = 1; st.call = null; return; } st.over = true; const m = Math.max(...st.total); st.win = range(cfg.n).filter(i => st.total[i] === m); return; } st.over = true; st.win = mates(cfg, w);
    },
    done(cfg, st, i) { // 손을 털었거나 한 사람만 남았으면 끝. 끝났으면 true
      const l = this.live(cfg, st); if (st.hands[i] && !st.hands[i].length && l.includes(i)) { if (!cfg.r.last) { this.end(cfg, st, i); return true; } st.out.push(i); } const m = this.live(cfg, st); if (m.length < 2) { if (cfg.r.last) { st.over = true; st.rank = st.out.concat(m, st.bust.slice().reverse()); st.win = st.rank.slice(0, Math.max(1, cfg.n - 1)); } else this.end(cfg, st, m[0]); return true; } return false;
    },
    play(cfg, st, a) { // p카드들[무늬] 내기, d 가져오기, u자리 원카드 외치기, x 그냥 지나가기, n 다음 판
      const k = a[0], i = st.turn, H = st.hands[i];
      if (k === 'n') { if (!st.wait) return false; st.round++; this.deal(cfg, st); return true; } if (st.wait) return false;
      if (st.call) { if (k !== 'u' && k !== 'x') return false; const w = st.call.i; if (k === 'u') { const b = parseInt(a.slice(1), 36); if (!(b >= 0 && b < cfg.n) || b !== w && side(cfg, b) === side(cfg, w)) return false; if (b !== w) this.draw(cfg, st, w, 2); st.last = { k: 'u', i: b, w }; } else st.last = { k: 'x', i: w }; st.call = null; if (st.bust.includes(w)) this.done(cfg, st, w); return true; }
      if (k === 'd') { const n = st.pend || 1; st.pend = 0; const g = this.draw(cfg, st, i, n); st.last = { k: 'd', i, n: g, hit: n > 1 }; st.moves++; if (this.done(cfg, st, i)) return true; this.step(cfg, st); this.tell(cfg, st); return true; }
      if (k !== 'p') return false; const m = a.slice(1).match(/^((?:[0-9a-z]{2})+)([A-D]?)$/); if (!m) return false; const cs = m[1].match(/../g).map(x => parseInt(x, 36)); if (cs.some(c => !H.includes(c)) || !this.can(cfg, st, cs[0])) return false; if (cs.length > 1 && (!cfg.r.same || cs.some(c => c > 51 || rk(c) !== rk(cs[0])) || new Set(cs).size !== cs.length)) return false;
      const c = cs[cs.length - 1], was = st.pend; cs.forEach(x => { H.splice(H.indexOf(x), 1); st.used.push(x); }); st.top = c; st.suit = su(c); let hop = 1; st.moves++;
      if (was && is3(c)) st.pend = 0; else { const at = sum(cs.map(ATK)); if (at) st.pend = was + at; } if (is7(c)) st.suit = m[2] ? m[2].charCodeAt(0) - 65 : st.suit; const duo = this.live(cfg, st).length === 2;
      if (isJ(c)) hop += cs.length; if (isQ(c) && cs.length % 2) { if (duo) hop++; else st.dir = -st.dir; } if (isK(c)) hop = 0; st.last = { k: 'p', i, cs, was, suit: is7(c) ? st.suit : -1 };
      if (this.done(cfg, st, i)) return true; if (H.length === 1) st.call = { i }; if (st.out.includes(i) && !hop) hop = 1; if (duo && isJ(c)) hop = cs.length % 2 ? 2 : 1; for (; hop > 0; hop--) this.step(cfg, st); this.tell(cfg, st); return true;
    },
    late(cfg, st) { // 너무 길어지면(한 사람에 40번꼴) 남은 카드가 적은 차례로 끝낸다
      const l = this.live(cfg, st).sort((a, b) => st.hands[a].length - st.hands[b].length); st.late = 1; st.call = null; if (!cfg.r.last) { this.end(cfg, st, l[0]); return; } st.over = true; st.rank = st.out.concat(l, st.bust.slice().reverse()); st.win = st.rank.slice(0, cfg.n - 1);
    },
    tell(cfg, st) { // 한 차례가 끝날 때마다. 돌발 뉴스는 여섯 번마다
      st.news = null; if (++st.rm >= cfg.n * 40) { this.late(cfg, st); return; } if (!cfg.r.news || st.moves % 6 || st.over) return; const l = this.live(cfg, st), e = Math.floor(st.r() * 5); st.news = e;
      if (e === 0) l.forEach(i => this.draw(cfg, st, i, 1)); else if (e === 1) { const h = l.map(i => st.hands[i]); l.forEach((i, k) => { st.hands[i] = h[(k - st.dir + l.length) % l.length]; }); st.call = null; } else if (e === 2 && !st.pend) st.suit = (Math.max(0, st.suit) + 1 + Math.floor(st.r() * 3)) % 4; else if (e === 3) l.forEach(i => { if (st.hands[i].length > 2) st.used.unshift(st.hands[i].splice(Math.floor(st.r() * st.hands[i].length), 1)[0]); }); else if (e === 4 && !st.pend && st.top < 52) st.pend = 3; if (st.bust.length) this.done(cfg, st, 0);
    },
    code: (cs, s) => 'p' + cs.map(c => c.toString(36).padStart(2, '0')).join('') + (s >= 0 ? String.fromCharCode(65 + s) : ''),
    bestSuit(h) { const c = [0, 0, 0, 0]; h.forEach(x => { if (x < 52) c[x & 3]++; }); return c.indexOf(Math.max(...c)); },
    bot(cfg, st, i, lv) {
      if (st.wait) return 'n'; const H = st.hands[i], ok = H.filter(c => this.can(cfg, st, c)); if (!ok.length || lv < 4 && !st.pend && Math.random() < .12 - lv * .02) return 'd'; const nx = (i + st.dir + cfg.n) % cfg.n, foe = side(cfg, nx) !== side(cfg, i), near = foe && st.hands[nx].length <= 3, sc = [0, 0, 0, 0]; H.forEach(x => { if (x < 52) sc[x & 3]++; });
      const val = c => { if (lv < 4) return Math.random(); let v = Math.random() * (11 - lv) * .3, a = ATK(c); if (st.pend) return v + (is3(c) ? 3 : 0) - a * .4; if (a) v += foe ? near ? 6 + a : H.length < 5 ? 1.5 : -a * .5 : -4; if (is7(c)) v += H.length < 4 ? 1 : -1.5; if (isK(c)) v += sc[c & 3] > 1 ? 2.5 : -.5; if (isJ(c) || isQ(c)) v += near ? 4 : .8; if (c < 52) v += sc[c & 3] * .5; return v + this.group(cfg, st, i, c).length * 2; };
      const c = ok.map(x => [val(x), x]).sort((a, b) => b[0] - a[0])[0][1], cs = [c].concat(this.group(cfg, st, i, c)); return this.code(cs, is7(cs[cs.length - 1]) ? this.bestSuit(H.filter(x => !cs.includes(x))) : -1);
    },
    auto: (cfg, st) => st.call ? 'x' : st.wait ? 'n' : 'd',
    score: (cfg, st, i) => cfg.r.rounds ? st.total[i] : cfg.r.last && st.rank ? 9 - st.rank.indexOf(i) : st.bust.includes(i) ? -99 : cfg.sd ? -Math.min(...mates(cfg, i).map(k => st.hands[k].length)) : -st.hands[i].length
  };

  // ==================== 과일 종 ====================
  // 수: f 다음 카드 뒤집기, r자리 종 치기(그 순간의 판으로 맞고 틀림을 가린다)
  const BELL = {
    RULES: { std: { t: 'five' }, fast: { t: 'five', gap: .62 }, ten: { t: 'ten' }, pair: { t: 'pair' }, trap: { t: 'five', trap: 1 }, only: { t: 'only' }, team: { t: 'five' }, co: { t: 'five' }, surv: { t: 'five' } }, FR: ['딸기', '바나나', '포도', '귤'],
    init: cfg => ({ n: 0, tops: Array(cfg.n).fill(null), pot: 0, score: Array(cfg.n).fill(0), hit: Array(cfg.n).fill(0), miss: Array(cfg.n).fill(0), over: false, win: [], last: null, len: cfg.n * 14 + (cfg.n < 3 ? 14 : 0), turn: -1, moves: 0 }),
    ready(cfg, st) { // 종 칠 일이 알맞게 나오도록 섞는다: 너무 오래 없으면 다시 섞기
      const one = []; for (let f = 0; f < 4; f++) [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5].forEach(n => one.push({ f, n })); if (cfg.r.trap) for (let i = 0; i < 4; i++) one.push({ f: 8, n: 1 }, { f: 9, n: 1 }); if (cfg.r.t === 'pair') one.splice(0, one.length, ...range(4).flatMap(f => [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5].map(n => ({ f, n }))));
      let best = null; for (let t = 0; t < 14; t++) { const d = []; while (d.length < st.len) d.push(...shuffle(one.slice(), st.r)); d.length = st.len; const tops = Array(cfg.n).fill(null); let gap = 0, bad = 0; d.forEach((c, i) => { tops[i % cfg.n] = c; gap++; if (this.good(cfg, tops)) { gap = 0; tops.fill(null); } else if (gap > 6) bad++; }); if (!best || bad < best[0]) best = [bad, d]; } st.deck = best[1];
    },
    good(cfg, tops) { // 지금 종을 쳐도 되는가
      const l = tops.filter(Boolean); if (!l.length) return false; if (cfg.r.trap) { if (l.some(c => c.f === 8)) return false; if (l.some(c => c.f === 9)) return true; } const s = [0, 0, 0, 0]; l.forEach(c => { if (c.f < 4) s[c.f] += c.n; });
      if (cfg.r.t === 'five') return s.includes(5); if (cfg.r.t === 'ten') return sum(s) === 10; if (cfg.r.t === 'pair') return l.some((c, i) => l.some((d, j) => j > i && c.f === d.f && c.n === d.n)); return l.length > 1 && l.length === tops.length && new Set(l.map(c => c.f)).size === 1 || l.length > 2 && new Set(l.map(c => c.f)).size === l.length && l.length === tops.length;
    },
    why(cfg, tops) { const s = [0, 0, 0, 0]; tops.forEach(c => { if (c && c.f < 4) s[c.f] += c.n; }); if (tops.some(c => c && c.f === 9)) return '별이다!'; if (cfg.r.t === 'five') return `${this.FR[s.indexOf(5)]} 다섯 개!`; if (cfg.r.t === 'ten') return '모두 열 개!'; if (cfg.r.t === 'pair') return '똑같은 카드!'; return new Set(tops.filter(Boolean).map(c => c.f)).size === 1 ? '모두 같은 과일!' : '모두 다른 과일!'; },
    play(cfg, st, a) {
      if (a[0] === 'f') { if (st.n >= st.len) { st.over = true; const s = [...new Set(range(cfg.n).map(i => side(cfg, i)))].map(k => sum(st.score.filter((_, i) => side(cfg, i) === k))), l = []; range(cfg.n).forEach(i => { l[side(cfg, i)] = s[[...new Set(range(cfg.n).map(k => side(cfg, k)))].indexOf(side(cfg, i))]; }); st.win = topOf(cfg, l); return true; } st.at = st.n % cfg.n; st.tops[st.at] = st.deck[st.n++]; st.pot++; st.last = { k: 'f', i: st.at }; return true; }
      if (a[0] !== 'r') return false; const i = parseInt(a[1], 36); if (!(i >= 0 && i < cfg.n)) return false; const ok = this.good(cfg, st.tops); st.moves++;
      if (ok) { const v = Math.max(2, st.pot); st.score[i] += v; st.hit[i]++; st.last = { k: 'r', i, ok, v, why: this.why(cfg, st.tops) }; st.tops = st.tops.map(() => null); st.pot = 0; } else { st.score[i] -= 2; st.miss[i]++; st.last = { k: 'r', i, ok, v: -2 }; } return true;
    },
    bot: () => 'f', auto: () => 'f', score: (cfg, st, i) => cfg.sd ? sum(mates(cfg, i).map(k => st.score[k])) : st.score[i],
    react: (lv, r) => 1750 - lv * 95 + (r - .3) * 700 // 컴퓨터가 종을 치기까지 걸리는 시간
  };

  // ==================== 비밀 숫자 ====================
  // 타일: 색(0 검정, 1 하양, 2 빨강) * 13 + 숫자 0~11, 12는 조커(-). st.key 는 늘어놓는 자리
  const cc = t => Math.floor(t / 13), cv = t => t % 13;
  const CODE = {
    RULES: { std: { c: 2, m: 12 }, joker: { c: 2, m: 12, jk: 1 }, three: { c: 3, m: 9 }, fast: { c: 2, m: 12 }, small: { c: 2, m: 8 }, team: { c: 2, m: 12 }, surv: { c: 2, m: 12 }, ball: { solo: 1 }, color: { solo: 1 } },
    init: cfg => ({ turn: Math.abs(cfg.seed) % cfg.n, hands: range(cfg.n).map(() => []), drawn: null, hit: 0, over: false, win: [], no: [], last: null, moves: 0, dead: [] }),
    ready(cfg, st) { const R = cfg.r, d = []; for (let c = 0; c < R.c; c++) { for (let n = 0; n < R.m; n++) d.push(c * 13 + n); if (R.jk) d.push(c * 13 + 12); } st.key = {}; shuffle(d, st.r).forEach(t => { st.key[t] = cv(t) === 12 ? st.r() * R.m - .5 : cv(t) + cc(t) * .1; }); st.deck = d; const k = R.m < 9 ? 3 : cfg.n > 3 ? 3 : 4; st.hands = range(cfg.n).map(() => d.splice(0, k).map(t => ({ t, o: false }))); st.hands.forEach(h => this.sort(st, h)); st.drawn = st.deck.pop(); },
    sort: (st, h) => h.sort((a, b) => st.key[a.t] - st.key[b.t]), hid: h => h.filter(x => !x.o).length,
    next(cfg, st) { let k = 0; do { st.turn = (st.turn + 1) % cfg.n; k++; } while (!this.hid(st.hands[st.turn]) && k < 9); st.drawn = st.deck.length ? st.deck.pop() : null; st.hit = 0; st.moves++; },
    done(cfg, st) { const l = range(cfg.n).filter(i => this.hid(st.hands[i]) || i === st.turn && st.drawn != null), s = new Set(l.map(i => side(cfg, i))); range(cfg.n).forEach(i => { if (!l.includes(i) && !st.dead.includes(i)) st.dead.push(i); }); if (s.size > 1) return false; st.over = true; st.win = range(cfg.n).filter(i => s.has(side(cfg, i))); return true; },
    play(cfg, st, a) { // g자리 칸 숫자, s 그만하기
      const i = st.turn, H = st.hands[i]; if (a === 's') { if (!st.hit) return false; if (st.drawn != null) { H.push({ t: st.drawn, o: false }); this.sort(st, H); } st.last = { k: 's', i }; st.drawn = null; this.next(cfg, st); return true; }
      if (a[0] !== 'g' || a.length !== 4) return false; const [w, p, v] = [...a.slice(1)].map(x => parseInt(x, 36)), T = st.hands[w] && st.hands[w][p]; if (!T || T.o || side(cfg, w) === side(cfg, i) || !(v >= 0 && v < (cfg.r.jk ? 13 : cfg.r.m)) || v >= cfg.r.m && v !== 12) return false;
      const ok = cv(T.t) === v; st.last = { k: 'g', i, w, p, v, ok, t: T.t }; if (ok) { T.o = true; st.hit++; this.done(cfg, st); return true; } st.no.push([T.t, v]);
      if (st.drawn != null) { H.push({ t: st.drawn, o: true, nw: 1 }); this.sort(st, H); st.last.open = st.drawn; st.drawn = null; } else { const l = H.filter(x => !x.o); if (l.length) { const x = l[Math.floor(st.r() * l.length)]; x.o = true; st.last.open = x.t; } } if (this.done(cfg, st)) return true; this.next(cfg, st); return true;
    },
    // 자리마다 어떤 숫자일 수 있는지: 순서를 지키는 모든 경우를 세어서 확률로 돌려준다
    odds(cfg, st, i, w) {
      const R = cfg.r, seen = new Set(st.hands.flatMap((h, k) => h.filter(x => x.o || k === i).map(x => x.t))); if (i === st.turn && st.drawn != null) seen.add(st.drawn); const h = st.hands[w], no = new Set(st.no.map(([t, v]) => t + ':' + v)), S = R.m * 3 + 1, ks = t => cv(t) * 3 + cc(t) + 1;
      const opts = h.map(x => x.o ? cv(x.t) === 12 ? [[0, 12, 1]] : [[ks(x.t), cv(x.t), 1]] : range(R.m).map(v => cc(x.t) * 13 + v).filter(t => !seen.has(t) && !no.has(x.t + ':' + cv(t))).map(t => [ks(t), cv(t), 1]).concat(R.jk && !seen.has(cc(x.t) * 13 + 12) && !no.has(x.t + ':12') ? [[0, 12, .7]] : []));
      let f = [Array(S).fill(0)]; f[0][0] = 1; opts.forEach((o, k) => { const n = Array(S).fill(0), ac = []; let c = 0; f[k].forEach((x, j) => { ac[j] = c; c += x; }); o.forEach(([s, , p]) => { if (s) n[s] += ac[s] * p; else f[k].forEach((x, j) => { n[j] += x * p; }); }); f.push(n); });
      let b = Array(S).fill(1); const out = []; for (let k = h.length - 1; k >= 0; k--) { const o = opts[k], pr = {}, ac = []; let c = 0; f[k].forEach((x, j) => { ac[j] = c; c += x; }); o.forEach(([s, v, p]) => { pr[v] = s ? ac[s] * b[s] * p : sum(f[k].map((x, j) => x * b[j])) * p; }); const t = sum(Object.values(pr)); for (const v in pr) pr[v] = t ? pr[v] / t : 0; out[k] = h[k].o ? null : pr; const nb = Array(S).fill(0); for (let j = 0; j < S; j++) o.forEach(([s, , p]) => { if (s) { if (s > j) nb[j] += b[s] * p; } else nb[j] += b[j] * p; }); b = nb; } return out;
    },
    guesses(cfg, st, i) { const l = []; range(cfg.n).forEach(w => { if (side(cfg, w) === side(cfg, i)) return; this.odds(cfg, st, i, w).forEach((o, p) => { if (o) for (const v in o) l.push([o[v], w, p, +v]); }); }); return l.sort((a, b) => b[0] - a[0]); },
    bot(cfg, st, i, lv) { const l = this.guesses(cfg, st, i); if (!l.length) return st.hit ? 's' : 'g'; if (st.hit && l[0][0] < .62 - lv * .015) return 's'; const c = lv >= 9 ? l[0] : l[Math.min(l.length - 1, rnd(1 + Math.round((10 - lv) * 1.1)))]; return 'g' + c[1].toString(36) + c[2].toString(36) + c[3].toString(36); },
    auto(cfg, st, i) { return st.hit ? 's' : this.bot(cfg, st, i, 1); },
    score: (cfg, st, i) => sum(mates(cfg, i).map(k => st.hands[k].filter(x => !x.o).length)),
    // 혼자 푸는 놀이: 숫자 야구와 색 암호
    secret(rule, seed, lv) { const r = rng(seed * 11 + 5); return rule === 'ball' ? shuffle(range(10), r).slice(0, lv < 4 ? 3 : 4) : range(lv < 7 ? 4 : 5).map(() => Math.floor(r() * (lv < 4 ? 5 : lv < 8 ? 6 : 7))); },
    tries: (rule, lv) => rule === 'ball' ? lv < 4 ? 9 : 11 - (lv > 8) : lv < 4 ? 9 : 10,
    judge(s, g) { let a = 0, b = 0; const l = s.slice(); g.forEach((x, i) => { if (s[i] === x) a++; }); g.forEach(x => { const k = l.indexOf(x); if (k >= 0) { b++; l[k] = -1; } }); return [a, b - a]; }
  };
  const CORE = { dice2: DICE, onec: ONEC, bell: BELL, code: CODE };
  G.PARTY = { VER, CORE, replay, side, mates, range, CATS, scoreOf, total, upper, tenScore, tenPick, cnt, rk, su, ATK, isJ, isQ, isK, is7, is3, NEWS, cc, cv, cfgOf: (g, c) => Object.assign({}, c, { r: CORE[g].RULES[c.rule] || CORE[g].RULES.std }) };
})(typeof self !== 'undefined' ? self : globalThis);
