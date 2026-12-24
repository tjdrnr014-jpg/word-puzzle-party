// 세계 땅부자의 입체 판과 둘레 풍경. 모두 직접 그린 SVG
// 판은 u(오른쪽 아래로), v(왼쪽 아래로) 두 방향의 길이 10짜리 마름모이고, 화면 자리는 x=(u-v)·A, y=(u+v-10)·B 이다
(function () {
  const L = 10, C = 1.5; // 한 변의 길이, 모서리 칸의 크기 (보통 칸은 1 × 1.5)
  const f = n => +n.toFixed(1), poly = (p, c, x = '') => `<path d="M${p.map(q => f(q[0]) + ' ' + f(q[1])).join('L')}Z" fill="${c}"${x}/>`, line = (d, c, w = 1, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${x}/>`;
  const el = (x, y, a, b, c, o = 1) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(a)}" ry="${f(b)}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`, box = (x, y, w, h, c, r = 0) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}"${r ? ` rx="${r}"` : ''}/>`, put = (x, y, k, s) => `<g transform="translate(${f(x)} ${f(y)}) scale(${k})">${s}</g>`;

  // 칸의 네모: [u0, u1, v0, v1], 어느 변인지, 화면에서 아래쪽이 어느 방향인지
  function rect(i) {
    const k = i % 8, s = i >> 3, a = L - C - k, b = C + k - 1;
    if (!k) return s === 0 ? [L - C, L, L - C, L] : s === 1 ? [0, C, L - C, L] : s === 2 ? [0, C, 0, C] : [L - C, L, 0, C];
    return s === 0 ? [a, a + 1, L - C, L] : s === 1 ? [0, C, a, a + 1] : s === 2 ? [b, b + 1, 0, C] : [L - C, L, b, b + 1];
  }
  const at = (u, v, A, B) => [(u - v) * A, (u + v - L) * B];
  const mid = (i, A, B) => { const r = rect(i); return at((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, A, B); };
  // 칸 안에서 화면 아래쪽으로 n 만큼 간 자리 (이름은 아래쪽, 건물은 위쪽)
  const low = (i, n, A, B) => i % 8 === 0 ? [0, n * B * 1.5] : (i >> 3) % 2 ? [n * A, n * B] : [-n * A, n * B];

  // 두께가 있는 칸 하나
  function tile(i, A, B) {
    const [u0, u1, v0, v1] = rect(i), g = .045, m = mid(i, A, B), p = (u, v) => { const q = at(u, v, A, B); return [q[0] - m[0], q[1] - m[1]]; }, t = B * .5, dn = q => [q[0], q[1] + t];
    const T = p(u0 + g, v0 + g), R = p(u1 - g, v0 + g), D = p(u1 - g, v1 - g), Q = p(u0 + g, v1 - g), w = Math.ceil(R[0] - Q[0]) + 6, h = Math.ceil(D[1] - T[1] + t) + 6, x = f(Q[0] - 3), y = f(T[1] - 3), mix = (a, b, n) => [a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n];
    const k = i % 8, s = i >> 3, e = .15; // 판 안쪽 가장자리에 색 띠
    const band = !k ? '' : s === 0 ? [T, R, mix(R, D, e), mix(T, Q, e)] : s === 2 ? [Q, D, mix(D, R, e), mix(Q, T, e)] : s === 1 ? [R, D, mix(D, Q, e), mix(R, T, e)] : [T, Q, mix(Q, D, e), mix(T, R, e)];
    return `<svg class="tp" viewBox="${x} ${y} ${w} ${h}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" aria-hidden="true"><path class="e1" d="M${[Q, D, dn(D), dn(Q)].map(q => q.map(f).join(' ')).join('L')}Z"/><path class="e2" d="M${[D, R, dn(R), dn(D)].map(q => q.map(f).join(' ')).join('L')}Z"/><path class="f" d="M${[T, R, D, Q].map(q => q.map(f).join(' ')).join('L')}Z"/>${band ? `<path class="bd" d="M${band.map(q => q.map(f).join(' ')).join('L')}Z"/>` : ''}<path class="gl" d="M${[mix(T, D, .05), mix(R, Q, .06), mix(mix(R, Q, .06), D, .28), mix(mix(Q, R, .06), T, .42), mix(Q, R, .06)].map(q => q.map(f).join(' ')).join('L')}Z"/></svg>`;
  }

  // 판의 테두리와 가운데 공원
  const PARK = { world: ['#8fc866', '#7ab955', '#e8dcc0', '#cbb893'], korea: ['#a3cf74', '#8dbe60', '#efe3c8', '#d0b98c'], space: ['#6a5bb8', '#5a4ba6', '#a99be8', '#7f70cf'] };
  function base(map, A, B, rim) {
    const p = (u, v, z = 0) => { const q = at(u, v, A, B); return [q[0], q[1] + z]; }, o = .32, sq = (a, b, z) => [p(a, a, z), p(b, a, z), p(b, b, z), p(a, b, z)], H = B * 1.15, i0 = C + .28, i1 = L - C - .28, d = B * .75, G = PARK[map] || PARK.world, id = 'ldp' + Math.round(A * 10), r = n => el(0, d, A * n * 1.414, B * n * 1.414, '#000');
    const ring = (n, c, w) => `<ellipse cx="0" cy="${f(d)}" rx="${f(A * n * 1.35)}" ry="${f(B * n * 1.35)}" fill="none" stroke="${c}" stroke-width="${f(w)}"/>`;
    const post = (u, v) => { const q = p(u, v); return el(q[0], q[1] + B * .1, A * .3, B * .3, '#0003') + el(q[0], q[1] - B * .1, A * .26, B * .26, '#ffe066') + el(q[0], q[1] - B * .22, A * .2, B * .2, '#fff6c2'); };
    const bush = (u, v, k = 1) => { const q = p(u, v, d); return el(q[0], q[1], A * .4 * k, B * .34 * k, '#0002') + el(q[0], q[1] - B * .25 * k, A * .36 * k, B * .45 * k, G[1]) + el(q[0] - A * .08, q[1] - B * .4 * k, A * .2 * k, B * .24 * k, '#fff', .25); };
    return `<svg class="ld-base" width="1" height="1" aria-hidden="true"><defs><clipPath id="${id}">${poly(sq(i0, i1, 0), '#000')}</clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${G[1]}"/><stop offset="1" stop-color="${G[0]}"/></linearGradient></defs>`
      + `<g opacity=".28">${poly([p(-o - .1, L + o + .3, H + B * .5), p(L + o, -o, H + B * .4), p(L + o + .5, L + o + .5, H + B * .2)], '#04122e')}</g>`
      + poly([p(-o, L + o), p(L + o, L + o), p(L + o, L + o, H), p(-o, L + o, H)], rim[1], ` stroke="${rim[1]}" stroke-width="3" stroke-linejoin="round"`) + poly([p(L + o, L + o), p(L + o, -o), p(L + o, -o, H), p(L + o, L + o, H)], rim[2], ` stroke="${rim[2]}" stroke-width="3" stroke-linejoin="round"`)
      + Array.from({ length: 9 }, (_, k) => { const a = -o + (L + 2 * o) * (k + .5) / 9; return line(`M${p(a, L + o, B * .25).map(f).join(' ')}L${p(a, L + o, H - B * .12).map(f).join(' ')}M${p(L + o, a, B * .25).map(f).join(' ')}L${p(L + o, a, H - B * .12).map(f).join(' ')}`, '#ffffff2e', Math.max(1.5, A * .12)); }).join('')
      + poly(sq(-o, L + o), rim[0], ` stroke="${rim[3]}" stroke-width="${f(Math.max(2, A * .1))}" stroke-linejoin="round"`)
      + `<g clip-path="url(#${id})">${poly(sq(i0, i1, 0), rim[1])}${poly([p(i0, i0), p(i1, i0), p(i1, i0, d), p(i0, i0, d)], rim[1])}${poly([p(i0, i0), p(i0, i1), p(i0, i1, d), p(i0, i0, d)], rim[2])}${poly(sq(i0, i1, d), `url(#${id}g)`)}`
      + Array.from({ length: 7 }, (_, k) => k % 2 ? '' : poly([p(i0 + k, i0, d), p(i0 + k + 1, i0, d), p(i0 + k + 1, i1, d), p(i0 + k, i1, d)], '#ffffff12')).join('')
      + ring(2.55, G[3], A * .5) + ring(2.55, G[2], A * .4) + poly([p(5.22, 5.22, d), p(i1, 5.22, d), p(i1, 4.78, d), p(4.78, 4.78, d)], G[2]) + poly([p(5.22, 4.78, d), p(5.22, i1, d), p(4.78, i1, d), p(4.78, 4.78, d)], G[2]) + poly([p(i0, 4.78, d), p(5, 4.78, d), p(5, 5.22, d), p(i0, 5.22, d)], G[2]) + poly([p(4.78, i0, d), p(5.22, i0, d), p(5.22, 5, d), p(4.78, 5, d)], G[2])
      + el(0, d + B * .1, A * 2.2, B * 2.2, G[3]) + el(0, d, A * 2.1, B * 2.1, G[2]) + el(0, d, A * 1.75, B * 1.75, G[0])
      + [[2.6, 2.6], [3.3, 6.7], [6.7, 3.3], [7.4, 7.4], [2.5, 5.9], [5.9, 2.5], [4.1, 7.5], [7.5, 4.1]].map(q => bush(q[0], q[1], .9)).join('') + '</g>'
      + poly(sq(i0, i1, 0), 'none', ` stroke="${rim[3]}" stroke-width="${f(Math.max(1.5, A * .07))}" stroke-linejoin="round"`)
      + [[-o / 2, -o / 2], [L + o / 2, -o / 2], [L + o / 2, L + o / 2], [-o / 2, L + o / 2]].map(q => post(q[0], q[1])).join('') + '</svg>';
  }

  // ---------- 둘레 풍경의 물건들. 기준점은 바닥 가운데, 크기는 100 안팎 ----------
  const iso = (x, y, w, d, h, c) => { const a = [x, y], b = [x + w, y - w * .5], e = [x - d, y - d * .5], up = q => [q[0], q[1] - h]; return poly([a, e, up(e), up(a)], c[1]) + poly([a, b, up(b), up(a)], c[2]) + poly([up(a), up(b), [x + w - d, y - (w + d) * .5 - h], up(e)], c[0]); };
  const win = (x, y, w, d, h, c, n = 3) => { let s = ''; for (let k = 1; k <= n; k++) { const t = h * k / (n + .6); s += `M${f(x - d * .85)} ${f(y - d * .425 - t)}L${f(x - d * .15)} ${f(y - d * .075 - t)}M${f(x + w * .15)} ${f(y - w * .075 - t)}L${f(x + w * .85)} ${f(y - w * .425 - t)}`; } return line(s, c, Math.max(2, h / n * .3), ' stroke-dasharray="4 3.500" style="stroke-linecap:butt"'); };
  const tower = (x, y, w, d, h, c, n) => iso(x, y, w, d, h, c) + win(x, y, w, d, h, '#ffffffa6', n);
  const BL = ['#bcd4f5', '#6f93d6', '#8fb0ea'], WH = ['#fff', '#c3cde6', '#e3e9f7'], OR = ['#ffd9b0', '#d98a55', '#f2ac76'], GR = ['#c8f0dc', '#58a98a', '#82cbaa'], PU = ['#d9cdfb', '#7e6bc9', '#a492e6'];
  const tree = (x, y, k = 1, c = '#3f9a55') => put(x, y, k, el(0, 1, 11, 4, '#0003') + box(-2, -10, 4, 11, '#8a5a3a') + el(0, -17, 11, 11, c) + el(0, -25, 8, 8, c) + el(-3, -26, 4, 4, '#fff', .28)), pine = (x, y, k = 1) => put(x, y, k, el(0, 1, 10, 4, '#0003') + box(-2, -8, 4, 9, '#7a4f33') + poly([[0, -40], [11, -18], [-11, -18]], '#4fae6a') + poly([[0, -30], [13, -6], [-13, -6]], '#3f9a5a'));
  const cloud = (x, y, k = 1) => put(x, y, k, `<g opacity=".85">${el(0, 0, 34, 12, '#fff')}${el(-14, -7, 16, 13, '#fff')}${el(10, -10, 18, 15, '#fff')}</g>`);
  const P = {
    isle: () => el(0, 6, 62, 26, '#bff0ff', .6) + el(0, 2, 50, 20, '#f2c974') + el(0, -3, 46, 18, '#ffe7a6') + el(-22, 3, 9, 6, '#9db4d6') + el(26, 2, 11, 7, '#8ea6cc') + line('M8 -6Q16 -34 8 -58', '#9a6538', 6) + poly([[8, -58], [-16, -66], [-26, -50], [-8, -54]], '#3faf5a') + poly([[8, -58], [30, -72], [44, -54], [22, -56]], '#52c46e') + poly([[8, -58], [-4, -80], [16, -78]], '#66d17f') + poly([[8, -58], [30, -44], [30, -34], [14, -48]], '#349a4d') + box(-22, -14, 24, 14, '#a5673a', 3) + poly([[-24, -14], [-20, -22], [0, -22], [4, -14]], '#c98548') + box(-12, -15, 5, 6, '#ffd43b', 1),
    needle: () => el(0, 4, 40, 15, '#0b2a5533') + el(0, 0, 36, 14, '#9fc1e8') + el(0, -5, 32, 12, '#dcebfb') + poly([[-9, -6], [-5, -120], [5, -120], [9, -6]], '#eef4fd') + poly([[2, -5], [2, -120], [5, -120], [9, -6]], '#b9cbe6') + el(0, -118, 28, 11, '#5d86c4') + poly([[-28, -118], [-20, -106], [20, -106], [28, -118]], '#4a72b3') + el(0, -124, 30, 11, '#dcebfb') + el(0, -130, 24, 9, '#7fb2ec') + el(0, -136, 14, 5, '#fff') + poly([[-7, -136], [0, -206], [7, -136]], '#fff') + poly([[-5.600, -150], [-4, -166], [4, -166], [5.600, -150]], '#ff6b8a') + poly([[-2.500, -182], [-1, -196], [1, -196], [2.500, -182]], '#ff6b8a'),
    city: () => el(0, -20, 92, 40, '#7cb76a') + tower(-34, -34, 24, 20, 78, BL, 6) + tower(10, -42, 24, 22, 108, WH, 8) + tower(52, -30, 20, 20, 60, OR, 4) + tower(-52, -8, 20, 18, 44, GR, 3) + tower(-6, 0, 28, 24, 56, PU, 4) + tower(38, 0, 22, 18, 34, WH, 2) + tree(-24, 10) + tree(66, -4) + tree(24, 14, .9) + tree(-74, -14),
    port: () => el(0, -8, 98, 38, '#9fb0c4') + el(0, -12, 94, 35, '#bcc9d8') + line('M-70 -8L20 -44M-40 8L60 -32', '#fff', 3, ' stroke-dasharray="10 8"') + iso(36, -24, 46, 30, 22, ['#8ec5f5', '#4d83c4', '#6fa6e2']) + win(36, -24, 46, 30, 22, '#ffffffc0', 1) + tower(80, -34, 9, 9, 52, WH, 1) + el(80, -92, 17, 7, '#4d83c4') + el(80, -98, 17, 7, '#cfe6fb') + plane(-22, -14, 1.1),
    bridge: () => line('M-110 26L110 -38', '#4b5b80', 15) + line('M-110 22L110 -42', '#6f82ab', 12) + line('M-110 22L110 -42', '#fff', 1.500, ' stroke-dasharray="8 8"') + [[-46, 4], [46, -23]].map(([x, y]) => line(`M${x - 9} ${y + 26}V${y - 58}M${x + 9} ${y + 20}V${y - 62}M${x - 9} ${y - 34}L${x + 9} ${y - 39}M${x - 9} ${y - 54}L${x + 9} ${y - 58}`, '#e8506a', 6)).join('') + line('M-110 12Q-78 -4 -46 -54Q0 6 46 -81Q74 -50 110 -52', '#ff8fa3', 3),
    ship: () => el(0, 6, 50, 13, '#ffffff66') + poly([[-46, -10], [48, -10], [34, 8], [-34, 8]], '#e85a6a') + box(-30, -24, 52, 14, '#fff', 3) + box(-20, -35, 34, 12, '#e6eefb', 3) + line('M-24 -17H16', '#4d83c4', 4, ' stroke-dasharray="4 5"') + box(-4, -50, 11, 16, '#ffb84d', 2),
    wheel: () => el(0, 2, 44, 14, '#0b2a5530') + line('M-24 0L0 -56L24 0', '#eef4fd', 6) + `<circle cx="0" cy="-58" r="42" fill="#ffffff22" stroke="#ff8fb3" stroke-width="6"/>` + line('M-42 -58H42M0 -100V-16M-30 -88L30 -28M30 -88L-30 -28', '#ffffffc0', 2) + Array.from({ length: 8 }, (_, k) => el(Math.cos(k * .785) * 42, -58 + Math.sin(k * .785) * 42 + 5, 7, 7, ['#ffd43b', '#74c0fc', '#ff8787', '#8ce99a'][k % 4])).join(''),
    globe: () => el(0, 2, 40, 16, '#0b2a5533') + iso(0, 4, 26, 26, 16, WH) + iso(0, -14, 16, 16, 10, ['#f7e0b2', '#c69a54', '#ddb673']) + el(0, -62, 34, 34, '#e0a94e') + el(-4, -66, 29, 29, '#f6cf7e') + poly([[-24, -80], [-6, -90], [2, -74], [-12, -62], [-26, -66]], '#d49638') + poly([[4, -62], [22, -70], [24, -52], [10, -40], [2, -50]], '#d49638') + line('M-34 -46Q0 -18 38 -62', '#fff3cf', 3),
    light: () => el(0, 6, 36, 14, '#bff0ff', .6) + el(0, 2, 26, 11, '#8ea6cc') + el(0, -2, 22, 9, '#b9cbe6') + poly([[-12, -4], [-7, -64], [7, -64], [12, -4]], '#fff') + poly([[-10.500, -20], [-9.200, -36], [9.200, -36], [10.500, -20]], '#e8506a') + poly([[-8, -50], [-7, -64], [7, -64], [8, -50]], '#e8506a') + box(-6, -76, 12, 12, '#ffe98a') + poly([[-10, -76], [0, -88], [10, -76]], '#c43d56'),
    // 우리나라
    palace: () => el(0, -8, 92, 36, '#d8c49a') + iso(0, 6, 62, 62, 9, ['#e6e0d2', '#b5ab95', '#cfc6b1']) + iso(0, -6, 48, 48, 22, ['#c44', '#9d3b2f', '#c0503f']) + line('M-40 -30V-44M-24 -22V-36M-8 -14V-28M8 -14V-28M24 -22V-36M40 -30V-44', '#5fae8c', 4) + poly([[-64, -58], [0, -26], [64, -58], [40, -78], [0, -96], [-40, -78]], '#3e4c66') + poly([[-64, -58], [0, -26], [0, -92], [-36, -74]], '#54658a') + line('M-36 -76L0 -94L36 -76', '#e9edf7', 5) + line('M-64 -58L0 -26L64 -58', '#e9edf7', 3) + pine(-78, 0) + pine(80, -4, .9),
    hanok: () => [[-30, -8, 1], [34, -14, .9], [0, 16, 1]].map(([x, y, k]) => put(x, y, k, iso(0, 0, 22, 26, 13, ['#fff', '#e4d3b4', '#f6ead0']) + poly([[-34, -22], [0, -4], [30, -20], [22, -30], [-6, -42], [-26, -32]], '#4a5878') + poly([[-34, -22], [0, -4], [-3, -36], [-24, -30]], '#64759b') + line('M-24 -31L-3 -37L22 -30', '#e9edf7', 3))).join('') + pine(-62, 6, .8) + pine(66, 4, .8),
    hill: () => poly([[-110, 0], [-66, -58], [-34, -30], [6, -92], [54, -34], [78, -52], [116, 0]], '#5fa867') + poly([[6, -92], [54, -34], [116, 0], [20, 0]], '#4b9157') + poly([[-66, -58], [-34, -30], [-40, 0], [-84, 0]], '#4b9157') + poly([[6, -92], [22, -72], [8, -66], [-8, -72]], '#eaf6ea') + pine(-70, 4) + pine(-20, 6, 1.1) + pine(48, 5) + pine(88, 4, .8),
    // 우주
    planet: () => el(0, -40, 42, 42, '#e58a5c') + el(-6, -46, 34, 34, '#ffb27d') + line('M-34 -56Q0 -44 32 -62M-40 -34Q0 -22 40 -38', '#e58a5c', 6) + `<ellipse cx="0" cy="-40" rx="66" ry="16" fill="none" stroke="#ffe6b3" stroke-width="7" transform="rotate(-14 0 -40)" stroke-dasharray="118 90" stroke-dashoffset="-2"/>`,
    dome: () => el(0, -4, 84, 32, '#6e62a8') + el(0, -8, 78, 28, '#8a7cc9') + [[-34, -10, 1], [30, -6, 1.2], [0, 10, .8]].map(([x, y, k]) => put(x, y, k, el(0, 0, 26, 9, '#4c4188') + `<path d="M-24 -2A24 26 0 0 1 24 -2Q0 8 -24 -2Z" fill="#9fe8ff" opacity=".9"/><path d="M-16 -8A18 18 0 0 1 -2 -22" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>` + box(-7, -8, 14, 10, '#e9e5ff', 3))).join('') + line('M-60 -14V-54M60 -20V-46', '#e9e5ff', 3) + el(-60, -56, 5, 5, '#ff8fb3') + el(60, -48, 5, 5, '#ffd43b'),
    rocket: () => el(0, 4, 44, 15, '#4c4188') + el(0, 0, 40, 13, '#a99be8') + line('M-24 0L-14 -30M24 0L14 -30', '#6e62a8', 5) + poly([[-15, -28], [-26, -8], [-10, -16]], '#ff6b8a') + poly([[15, -28], [26, -8], [10, -16]], '#ff6b8a') + `<path d="M0 -124Q-20 -92 -16 -16H16Q20 -92 0 -124Z" fill="#fff"/><path d="M0 -124Q20 -92 16 -16H5Q10 -90 0 -124Z" fill="#cdd3ef"/><path d="M0 -124Q-10 -108 -13 -92H13Q10 -108 0 -124Z" fill="#ff6b8a"/>` + el(0, -72, 8, 8, '#4c4188') + el(0, -72, 5.500, 5.500, '#9fe8ff'),
    rock: () => el(0, 0, 50, 20, '#8a7cc9') + el(0, -4, 46, 17, '#b0a4e8') + el(-14, -6, 11, 4, '#8a7cc9') + el(16, -2, 8, 3, '#8a7cc9') + el(6, -12, 6, 2.500, '#8a7cc9') + poly([[-30, -10], [-24, -34], [-14, -12]], '#66d9e8') + poly([[-24, -34], [-14, -12], [-22, -10]], '#3bc9db')
  };
  function plane(x, y, k) { return put(x, y, k, el(0, 12, 40, 8, '#0b2a5533') + poly([[-6, -4], [-30, 22], [-16, 22], [16, -6]], '#a9cdf0') + poly([[-46, -4], [-58, -26], [-46, -26], [-30, -8]], '#3b8fe0') + `<path d="M-50 -2Q-20 -20 36 -20Q56 -18 54 -10Q44 2 0 6Q-40 8 -50 -2Z" fill="#fff"/><path d="M-50 -2Q-6 0 54 -10Q44 2 0 6Q-40 8 -50 -2Z" fill="#5fb0f2"/>` + poly([[2, -14], [-16, -34], [-6, -34], [22, -17]], '#cfe3f8') + line('M-26 -10L36 -14', '#3b6ea8', 3, ' stroke-dasharray="3 4"')); }
  // [물건, x, y, 크기]. 자리는 판 가운데를 0 으로 하고 화면 반쪽 너비·높이를 1 로 본 비율이다. w 가로 화면, h 세로 화면
  const PLAN = {
    world: { w: [['isle', -.55, -.48, .8], ['needle', -.885, .42, 1.05], ['ship', -.98, -.2, .7], ['city', .8, -.24, 1.05], ['globe', .47, -.62, .62], ['port', .83, .36, .8], ['wheel', -.6, .82, .62], ['bridge', .5, .97, .8], ['light', -.43, .99, .5]], h: [['isle', -.6, -.6, .9], ['ship', -.02, -.9, .7], ['city', .66, -.56, .82], ['needle', -.8, .83, .7], ['wheel', -.42, .9, .62], ['port', .6, .74, .8], ['light', .1, .98, .5], ['bridge', .7, .98, .6]] },
    korea: { w: [['hill', -.62, -.52, .9], ['needle', -.885, .42, 1.05], ['palace', .8, -.28, 1], ['ship', -.98, -.2, .7], ['port', .84, .38, .75], ['hanok', -.6, .86, .8], ['bridge', .52, .97, .8]], h: [['hill', -.55, -.6, .9], ['palace', .62, -.55, .85], ['needle', -.82, .83, .7], ['hanok', -.35, .88, .75], ['port', .6, .74, .8], ['ship', .15, .97, .6]] },
    space: { w: [['planet', -.62, -.42, 1], ['rocket', -.885, .38, 1.1], ['dome', .8, -.3, 1], ['rock', .84, .36, 1], ['rock', -.58, .82, .9], ['planet', .5, .96, .5]], h: [['planet', -.6, -.56, .95], ['dome', .62, -.6, .85], ['rocket', -.72, .84, .8], ['rock', .6, .74, 1], ['rock', -.1, .95, .8]] }
  };
  const LANDC = { world: ['#9ad07a', '#7dbb63', '#f4dfa4'], korea: ['#a8d888', '#86c06a', '#f4dfa4'], space: ['#4a3f92', '#3a3078', '#7a6cc8'] };
  // 화면 전체를 채우는 풍경. w, h 는 화면 크기, cy 는 판 가운데의 높이
  function view(map, w, h, cx, cy, A, B) {
    const wide = w > h * 1.1, K = Math.max(.5, Math.min(1.7, wide ? h / 520 : w / 560)), pl = PLAN[map] || PLAN.world, G = LANDC[map] || LANDC.world, sp = map === 'space', M = (u, v) => { const q = at(u, v, A, B); return [cx + q[0], cy + q[1]]; };
    let s = '';
    if (sp) for (let i = 0; i < 90; i++) { const x = i * 137.5 % w, y = i * 89.3 % h; s += el(x, y, .8 + i % 3 * .6, .8 + i % 3 * .6, i % 7 ? '#fff' : '#ffe066', .75); }
    else { for (let i = 0; i < 46; i++) { const x = i * 151.7 % w, y = i * 83.1 % h; s += line(`M${f(x)} ${f(y)}q6 -4 12 0t12 0`, '#ffffff3d', 2); } }
    // 땅은 오른쪽에 넓게, 왼쪽 아래에 조금. 판 둘레로 길이 난다
    const far = w + h, blob = (p, c, sw) => `<path d="M${p.map(q => q.map(f).join(' ')).join('L')}Z" fill="${c}" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"/>`, land = [M(1.5, -1.5), M(L + 3, -1.5 - 2), [far, -far * .2], [far, far], M(L + 5, L + 5), M(L + 1.5, L + 1.5), M(L + 1.5, 5)], land2 = [M(-1, L + 1.5), M(4, L + 1.6), M(L, L + 2), M(L + 2, L + 7), [-60, far], [-60, cy + h * .22]];
    const north = [M(1.5, -1.5), M(9, -9), [w + 60, -60], M(L + 3, -1.6)];
    [land, land2, north].forEach(p => s += blob(p, sp ? '#ffffff22' : '#c9f2ff88', 34 * K)); [land, land2, north].forEach(p => s += blob(p, G[2], 20 * K)); [land, land2, north].forEach(p => s += blob(p, G[0], 9 * K));
    const rd = [M(-1.5, L + 1.5), M(L + 1.5, L + 1.5), M(L + 1.5, -1.5)], road = `M${rd.map(q => q.map(f).join(' ')).join('L')}M${M(L + 1.5, L * .62).map(f).join(' ')}L${M(L + 14, L * .62).map(f).join(' ')}M${M(L + 1.5, -1.5).map(f).join(' ')}L${M(L + 1.5, -16).map(f).join(' ')}M${M(L * .4, L + 1.5).map(f).join(' ')}L${M(L * .4, L + 16).map(f).join(' ')}`;
    s += line(road, sp ? '#2a2260' : '#5d6c91', 19 * K, ' stroke-linejoin="round"') + line(road, sp ? '#8f80e0' : '#8190b5', 15 * K, ' stroke-linejoin="round"') + line(road, '#fff', 1.6 * K, ' stroke-dasharray="7 8" stroke-linejoin="round"');
    if (!sp) for (let i = 0; i < 26; i++) { const u = L + 2.7 + i * 1.7 % 6, v = -4 + i * 3.1 % 15, q = i % 3 ? M(u, v) : M(v, u); if (q[0] > 0 && q[0] < w && q[1] < h) s += i % 2 ? tree(q[0], q[1], .8 * K, i % 4 > 2 ? '#4fae5f' : '#3f9a55') : pine(q[0], q[1], .75 * K); }
    (wide ? pl.w : pl.h).map(([k, x, y, z]) => [k, cx + x * w / 2, y < 0 ? cy + y * cy : cy + y * (h - cy), z * K]).sort((a, b) => a[2] - b[2]).forEach(([k, x, y, z]) => s += put(x, y, z.toFixed(2), P[k]()));
    if (!sp) s += cloud(w * .06, h * .1, 1.1 * K) + cloud(w * .3, h * .03, .8 * K) + cloud(w * .97, h * .05, 1 * K);
    return `<svg width="${Math.ceil(w)}" height="${Math.ceil(h)}" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" aria-hidden="true">${s}</svg>`;
  }
  window.LandScene = { L, C, rect, at, mid, low, tile, base, view };
})();
