// 틀린그림찾기의 규칙: 문제 만들기, 컴퓨터 상대, 단계. 화면은 spot-ui.js, 그림 목록은 spot-pics.js (tools/spot-build.py 가 만든다)
// 바탕 그림 한 장과 '바뀐 조각'으로 두 그림을 만든다. 어느 조각을 위·아래 어디에 붙일지를 씨앗으로 정해서, 같은 그림도 할 때마다 틀린 곳이 다르다.
(function (root) {
  const PICS = root.SPOT_PICS, VER = 1, LEVELS = ['', '쉬움', '보통', '어려움'];
  const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (l, r) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const hit = (a, b, m = 8) => a[1] < b[1] + b[3] + m && b[1] < a[1] + a[3] + m && a[2] < b[2] + b[4] + m && b[2] < a[2] + a[4] + m;
  const WEIGHT = [[4, 1, .15], [1, 1, .6], [.4, 1.4, 1.8]];
  // 그림 한 장의 문제. d: [{ n 이름, l 어려움, x, y, w, h(뒤집은 뒤의 자리), s 어느 쪽(0 위, 1 아래), q 원래 조각 }]
  function make(pic, seed, lv, want) {
    const p = PICS[pic], r = rng(seed), W = WEIGHT[lv - 1], flip = !!p.f && r() < .5;
    const l = p.d.map(d => [d, Math.pow(r(), 1 / W[(d[7] || 1) - 1])]).sort((a, b) => b[1] - a[1]).map(x => x[0]), got = [];
    for (const d of l) { // 겹치는 두 곳은 함께 쓰지 않는다
      if (got.length >= want) break; if (!got.some(g => hit(g, d))) got.push(d); }
    return { p, pic, flip, d: got.map(d => ({ n: d[0], l: d[7] || 1, x: flip ? p.w - d[1] - d[3] : d[1], y: d[2], w: d[3], h: d[4], s: r() < .5 ? 0 : 1, q: d })) };
  }
  // 컴퓨터가 i번째 틀린 곳을 찾는 시각(ms). 모든 기기에서 같다
  function cpu(seed, slot, round, P, lv, top, many) {
    const r = rng(seed ^ Math.imul(slot, 7919) ^ Math.imul(round + 1, 104729)), t = []; let at = 1800;
    shuffle(P.d.map((_, i) => i), r).forEach(i => { at += (top ? 9000 : 12500) * [.9, 1, 1.15][lv - 1] * [.75, 1, 1.4][P.d[i].l - 1] * (.45 + r() * 1.1) * (1 + .3 * (many - 1)); t[i] = Math.round(at); }); return t;
  }
  // 빨리 찾기에서 컴퓨터가 지금까지 찾은 수
  function cpuCount(seed, slot, ms, top, lv) { const r = rng(seed ^ Math.imul(slot, 7919)); let at = 2500, n = 0; while (at < ms && n < 99) { at += (top ? 5600 : 7600) * [.85, 1, 1.15][lv - 1] * (.45 + r() * 1.1); if (at < ms) n++; } return n; }
  // 단계 지도. 다섯 번째마다 그림 석 장
  function stage(n) { const big = n % 5 === 4, pics = big ? 3 : n < 3 ? 1 : 2, lv = n < 5 ? 1 : n < 15 ? 2 : 3, per = Math.max(26, 62 - n * 1.1); const s = 9001 + n * 131; return { lv, n: pics, big, want: n < 3 ? 3 + n : 5, sec: Math.round(pics * per / 5) * 5, seed: s, q: shuffle(PICS.map((_, i) => i), rng(77 + Math.floor(n / 8) * 13)).concat(shuffle(PICS.map((_, i) => i), rng(5 + n))).slice((n % 8) * 3, (n % 8) * 3 + pics) }; }
  const daily = day => ({ lv: [2, 1, 2, 2, 3, 2, 1][day % 7], n: 3, want: 5, sec: 150, seed: day * 7331, q: shuffle(PICS.map((_, i) => i), rng(day * 7331)).slice(0, 3) });
  root.SPOT = { PICS, VER, LEVELS, rng, shuffle, make, cpu, cpuCount, stage, daily };
})(typeof window === 'undefined' ? globalThis : window);
