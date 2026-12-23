// 두더지 팡팡 그림: 두더지·도움 물건·망치·마당을 모두 코드(SVG)로 직접 그린다
(function () {
  const OL = '#3b2417', S = `stroke="${OL}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const el = (x, y, rx, ry, f, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${more}/>`, path = (d, f = 'none', more = S) => `<path d="${d}" fill="${f}" ${more}/>`;
  const svg = (b, cls = '', vb = '0 0 120 140') => `<svg class="wk-svg ${cls}" viewBox="${vb}" aria-hidden="true">${b}</svg>`;
  // 두더지 몸: c 몸 색, b 배 색
  const BODY = 'M18 150V74C18 38 36 18 60 18S102 38 102 74V150Z';
  const paws = c => [24, 96].map((x, i) => path(`M${x - 13} 112c0-11 6-16 13-16s13 5 13 16c0 8-6 11-13 11s-13-3-13-11Z`, c) + [-6, 0, 6].map(d => `<path d="M${x + d} 114v7" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>`).join('')).join('');
  const eyes = (k = 0) => `<g class="a">${k === 1 ? path('M36 52l13 5M84 52l-13 5') : ''}${[44, 76].map(x => el(x, 62, 7.5, 9, '#2a1710') + el(x + 2.500, 58.500, 2.800, 3.200, '#fff') + el(x - 2, 66, 1.500, 1.500, '#fff')).join('')}${path('M52 92q8 8 16 0', '#fff')}<path d="M56 94.500v5h8v-5" fill="#fff" stroke="${OL}" stroke-width="2"/></g>`
    + `<g class="z">${[44, 76].map(x => path(`M${x - 7} 55l14 14M${x + 7} 55l-14 14`, 'none', `stroke="#2a1710" stroke-width="4.500" stroke-linecap="round"`)).join('')}${el(60, 98, 9, 8, '#8c2f39', S)}${el(60, 102, 5, 3.500, '#ff8fa3')}<g class="stars">${[[22, 18], [60, 2], [98, 18]].map(([x, y]) => `<path d="M${x} ${y - 9}l2.700 6 6.500.6-5 4.300 1.500 6.400-5.700-3.400-5.700 3.400 1.500-6.400-5-4.300 6.500-.6Z" fill="#ffd43b" stroke="#e8890c" stroke-width="1.500"/>`).join('')}</g></g>`;
  const nose = el(60, 80, 10, 7.500, '#ff8fa3', S) + el(57, 77.500, 3, 2, '#ffd6de') + path('M38 80l-16-4M38 85l-16 3M82 80l16-4M82 85l16 3', 'none', `stroke="${OL}" stroke-width="2" stroke-linecap="round" opacity=".55"`);
  const cheeks = el(33, 80, 7, 5, '#ff8fa3', 'opacity=".55"') + el(87, 80, 7, 5, '#ff8fa3', 'opacity=".55"');
  const mole = (c, b, o = {}) => path(BODY, c) + el(60, 128, 27, 34, b) + (o.shine ? path('M30 46c3-9 9-15 16-18', 'none', 'stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"') : '') + (o.mask || '') + cheeks + eyes(o.k) + nose + paws(o.paw || '#f2b8a0') + (o.top || '');
  const cap = c => `<g class="hat">${path('M27 42C28 18 44 8 60 8s32 10 33 34Z', c)}${path('M24 42h72c9 0 13 4 13 8H60 24c-4 0-4-8 0-8Z', c)}${el(60, 9, 5, 4, '#fff', S)}<path d="M38 34c2-9 8-14 14-16" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6" fill="none"/></g>`;
  const helmet = `<g class="hat">${path('M22 48C22 16 40 5 60 5s38 11 38 43Z', '#ffb703')}${path('M52 6h16v41H52Z', '#fb8500')}${path('M15 47h90v8H15Z', '#fb8500')}<path d="M33 36c1-9 6-15 12-18" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/></g>`;
  const bolt = (x, y) => el(x, y, 3, 3, '#dee2e6', `stroke="${OL}" stroke-width="1.500"`);
  const crown = path('M32 26l-6-24 18 11L60-6l16 19 18-11-6 24Z', '#ffd43b') + el(60, 14, 4.500, 5.500, '#e03131') + el(41, 17, 3.500, 4, '#339af0') + el(79, 17, 3.500, 4, '#40c057');
  const box = (b, more = '') => `<g class="bob">${el(60, 78, 44, 44, '#fff', 'opacity=".35"')}${b}</g>${more}`;
  const ART = {
    n: () => mole('#9a6a45', '#f0d3ac'),
    h: () => mole('#9a6a45', '#f0d3ac', { top: helmet }),
    i: () => mole('#8d99ae', '#cfd8e3', { paw: '#adb5bd', shine: 1, k: 1, top: `<g class="hat">${path('M20 50C20 14 40 4 60 4s40 10 40 46Z', '#5c677d')}${path('M60 4V-10', 'none')}${el(60, -11, 5, 5, '#ff6b6b', S)}</g>` + bolt(28, 46) + bolt(92, 46) + bolt(60, 24) }),
    g: () => mole('#ffc107', '#fff3bf', { shine: 1, paw: '#ffe066', top: crown }),
    q: () => mole('#343a5e', '#7079b5', { paw: '#f2b8a0', k: 1, mask: path('M19 70C19 60 22 50 27 47H93C98 50 101 60 101 70V74H19Z', '#ffe3cf') + path('M20 48C24 28 40 17 60 17S96 28 100 48Z', '#252a48') + path('M19 40h82v10H19Z', '#e03131') + path('M100 43l20-9-5 12 6 8-21-4Z', '#e03131') }),
    o: () => `<g opacity=".62">${path('M18 150V74C18 38 36 18 60 18S102 38 102 74V150Z', '#e7f5ff')}${cheeks}${eyes()}${nose}${paws('#fff')}</g>`,
    b: () => path('M74 20c4-14 14-18 24-14', 'none', `stroke="${OL}" stroke-width="5" stroke-linecap="round"`) + `<g class="fuse">${el(100, 5, 9, 9, '#ff922b')}${el(100, 5, 4.500, 4.500, '#fff3bf')}</g>` + path('M50 28V16h22v12Z', '#495057') + el(60, 74, 46, 48, '#212529', S) + path('M32 50c4-10 11-15 19-17', 'none', 'stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"') + path('M36 56l16 7M84 56l-16 7', 'none', 'stroke="#ff6b6b" stroke-width="5" stroke-linecap="round"') + el(46, 70, 6, 7, '#ff6b6b') + el(74, 70, 6, 7, '#ff6b6b') + path('M42 92l6-6 6 6 6-6 6 6 6-6 6 6', 'none', 'stroke="#ff6b6b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"'),
    r: () => [[40, -10], [80, 10]].map(([x, a]) => `<g transform="rotate(${a} ${x} 40)">${el(x, 14, 11, 32, '#fff', S)}${el(x, 16, 5, 22, '#ffc9d6')}</g>`).join('') + path('M20 150V84C20 54 38 40 60 40S100 54 100 84V150Z', '#fff') + `<g class="a">${el(44, 74, 6, 8, '#2a1710')}${el(76, 74, 6, 8, '#2a1710')}${el(46, 71, 2, 2.500, '#fff')}${el(78, 71, 2, 2.500, '#fff')}${path('M53 92q3.500 5 7 0q3.500 5 7 0')}</g><g class="z">${path('M37 74q7-8 14 0M69 74q7-8 14 0')}${path('M52 97q8-8 16 0')}${path('M40 80c-3 6-3 9 0 10s4-4 0-10ZM80 80c-3 6-3 9 0 10s4-4 0-10Z', '#74c0fc', '')}</g>` + el(32, 88, 7, 5, '#ff8fa3', 'opacity=".7"') + el(88, 88, 7, 5, '#ff8fa3', 'opacity=".7"') + el(60, 86, 5, 4, '#ff8fa3', S) + paws('#fff'),
    c: () => box(path('M34 40l-10-12M86 40l10-12', 'none', `stroke="${OL}" stroke-width="6" stroke-linecap="round"`) + el(60, 78, 38, 38, '#4dabf7', S) + el(60, 78, 28, 28, '#fff', S) + path('M60 60v18l12 8', 'none', `stroke="${OL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`) + `<text x="60" y="34" text-anchor="middle" font-size="26" fill="#fff" stroke="#1864ab" stroke-width="5" paint-order="stroke" font-family="Jua">+3초</text>`),
    m: () => box(`<g transform="rotate(-25 60 78)">${path('M54 78h12v46H54Z', '#c68a4e')}${path('M22 46h76v36H22Z', '#fa5252')}${path('M22 46h12v36H22ZM86 46h12v36H86Z', '#ffd43b')}</g>`),
    t: () => box(path('M60 32l13 28 31 4-23 21 6 31-27-15-27 15 6-31-23-21 31-4Z', '#ffd43b') + el(50, 76, 3.500, 5, OL) + el(70, 76, 3.500, 5, OL) + path('M53 86q7 6 14 0')),
    x: () => box(path('M26 66h68v50H26Z', '#ff6b9d') + path('M20 50h80v18H20Z', '#ff8fb4') + path('M53 50h14v66H53Z', '#ffd43b') + path('M60 50C46 28 28 34 36 46c4 5 14 5 24 4 10 1 20 1 24-4 8-12-10-18-24 4Z', '#ffd43b')),
    l: () => box(path('M60 114C30 92 18 76 24 58c6-16 26-18 36-2 10-16 30-14 36 2 6 18-6 34-36 56Z', '#ff4d6d') + path('M34 62c2-6 7-8 12-7', 'none', 'stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"')),
    k: () => mole('#7a4a2e', '#e8c49a', { k: 1, top: crown + path('M34 108q26 14 52 0l4 12q-30 16-60 0Z', '#c92a2a') })
  };
  const memo = {};
  const kind = (k, c) => { const id = k + (c == null ? '' : c); return memo[id] || (memo[id] = svg(c != null ? mole('#9a6a45', '#f0d3ac', { top: cap(window.WHACK.HATS[c][1]) }) : ART[k](), 'k-' + k, k === 'r' ? '0 -20 120 160' : k === 'i' || k === 'g' || k === 'k' ? '0 -16 120 156' : '0 -8 120 148')); };

  // 망치: 머리가 왼쪽 위, 손잡이 끝(100,100)을 축으로 휘두른다
  const stick = c => path('M34 40l6-6 58 58-6 6Z', c);
  const HAM = {
    wood: ['나무 망치', 0, stick('#b9793f') + `<g transform="rotate(45 36 36)">${path('M6 22h60v28H6Z', '#d9a066')}${path('M6 22h9v28H6ZM57 22h9v28h-9Z', '#a8703a')}</g>`],
    toy: ['뿅망치', 20000, stick('#ffd43b') + `<g transform="rotate(45 36 36)">${path('M14 20h44v32H14Z', '#fa5252')}${path('M4 18h12v36H4ZM56 18h12v36H56Z', '#ffd43b')}<path d="M25 20v32M36 20v32M47 20v32" stroke="${OL}" stroke-width="2.500"/></g>`],
    pan: ['프라이팬', 30000, stick('#495057') + el(34, 34, 28, 28, '#343a40', S) + el(34, 34, 20, 20, '#5c636a') + el(34, 34, 13, 12, '#fff') + el(35, 34, 6, 6, '#ffd43b')],
    leek: ['대파', 40000, path('M36 44l8-8 52 52-8 8Z', '#f8f9fa') + path('M44 36C40 22 26 6 10 4c2 10 10 16 14 20C12 20 6 22 2 28c12 2 20 8 34 16Z', '#51cf66') + path('M40 40l14 14', 'none', 'stroke="#8ce99a" stroke-width="8"')],
    fish: ['붕어빵', 60000, stick('#c68a4e') + path('M8 30C16 8 44 6 58 24l12-12 2 30-16-4C46 58 14 56 8 30Z', '#e0a050') + el(20, 27, 3.500, 3.500, OL) + path('M34 18q8 12 0 26M44 20q7 10 0 20')],
    duck: ['고무 오리', 80000, stick('#74c0fc') + path('M10 40c0-8 6-10 10-10-8-16 18-26 26-10 4 10-2 12-2 14 8 2 16-2 22-8 4 24-10 32-28 32S10 52 10 40Z', '#ffd43b') + path('M18 22l-14 3 13 6Z', '#ff922b') + el(28, 20, 3.500, 4, OL)],
    guitar: ['기타', 120000, stick('#8d5524') + path('M8 32c-6-14 8-26 20-18 6 4 6 8 14 8 12 0 20 14 12 24-6 8-18 6-22 14C24 66 14 46 8 32Z', '#e8590c') + el(28, 34, 8, 8, OL) + path('M14 24l40 40', 'none', 'stroke="#fff" stroke-width="1.500"')],
    bolt: ['번개 망치', 200000, stick('#5f3dc4') + `<g transform="rotate(45 36 36)">${path('M4 18h64v36H4Z', '#4263eb')}${path('M40 12L22 38h12l-6 22 22-28H38Z', '#ffe066')}</g>`],
    gold: ['황금 망치', 500000, stick('#f08c00') + `<g transform="rotate(45 36 36)">${path('M4 20h64v32H4Z', '#ffd43b')}${path('M4 20h11v32H4ZM57 20h11v32H57Z', '#fab005')}<path d="M22 27h24" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/></g>`]
  };
  const hammer = id => svg((HAM[id] || HAM.wood)[2], 'ham', '0 0 100 100');

  // 마당: [이름, 값, 하늘(위 색, 아래 색), 땅(밝은 색, 어두운 색), 구멍 둘레]
  const YARDS = {
    grass: ['풀밭', 0, ['#6cc5f7', '#c5f1ff'], ['#8fd65a', '#5fae3a'], '#8b5e34'], snow: ['눈밭', 30000, ['#6aa7e8', '#dbeeff'], ['#ffffff', '#c9dff5'], '#8fa9c4'], beach: ['바닷가', 30000, ['#22b8cf', '#bff5ff'], ['#ffe8ab', '#eec674'], '#c99653'],
    autumn: ['단풍 숲', 50000, ['#f08c4a', '#ffe0b0'], ['#e8a44c', '#b86b2b'], '#6b3f1f'], candy: ['과자 나라', 80000, ['#f783ac', '#ffe3f0'], ['#ffd6e8', '#f5a3c7'], '#8a4b2d'], lava: ['화산', 80000, ['#5a1a1a', '#e8590c'], ['#6b4a4a', '#3d2727'], '#ff6b2c'], moon: ['달나라', 150000, ['#141432', '#4a3f8f'], ['#c8c9d8', '#8c8da6'], '#5d5e78'], gold: ['황금 궁전', 300000, ['#a86f00', '#ffe9a8'], ['#ffe066', '#e0a106'], '#8a5a00']
  };
  window.WhackArt = { kind, hammer, HAM, YARDS, svg };
})();
