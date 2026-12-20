/* 캐릭터 두더지 잡기용 SVG 캐릭터 (이미지 파일 없이 코드로 그림).
 * 캐릭터 0~3 = 여(회색 롱패딩) / 남(안경) / 여(긴 머리+안경) / 남(스파이크 머리)
 * 포즈: pop(등장, 정면) · cheer(만세, 정면 2프레임) · run(뒷모습 달리기)
 * 사람 손·손가락은 그리지 않고, 소매 끝을 둥글게 처리한다.
 * 옷(겉옷) 색은 유저별 색(userColor)으로 칠해 게임이 끝날 때까지 유지된다.
 */
(function () {
  'use strict';
  const PAL = ['#ef4b5b', '#2f7df6', '#1fb37a', '#f59f0b'];
  const PAL_NAME = ['빨강', '파랑', '초록', '주황'];
  const SKIN = '#ffe3c8', OL = '#2a1c16', CHEEK = '#ff9aa2';
  const HAIR = ['#6b4430', '#2b2118', '#3d2a22', '#2b2118'];
  const PANTS = ['#26262c', '#262c44', '#2f3b5c', '#2f3b5c'];
  const INNER = ['#3a3a44', '#7a2a3a', '#2e2e36', '#9aa0a8'];

  const userColor = slot => PAL[(((+slot || 0) % 4) + 4) % 4];
  const colorName = slot => PAL_NAME[(((+slot || 0) % 4) + 4) % 4];
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const stroke = (d, col, w) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // 팔: 외곽선 + 겉옷색. 끝은 둥근 소매(손 없음)
  const arm = (d, col) => stroke(d, OL, 17) + stroke(d, col, 12);
  const sparkle = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-7 2-2 7 0 2 2 0 7-2 2-7 0-2-2Z" fill="#ffd23f" stroke="#e8a200" stroke-width=".8"/>`;

  function hairFront(i) {
    const h = HAIR[i];
    const o = `fill="${h}" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"`;
    if (i === 0) return `<path ${o} d="M26 54Q22 16 60 14Q98 16 94 54Q94 68 88 76Q86 60 80 46Q60 38 40 46Q34 60 32 76Q26 68 26 54Z"/><path d="M58 15Q64 6 70 12" fill="none" stroke="${h}" stroke-width="4" stroke-linecap="round"/>`;
    if (i === 1) return `<path ${o} d="M27 50Q24 14 60 13Q96 14 93 50Q84 34 60 35Q36 34 27 50Z"/>`;
    if (i === 2) return `<path ${o} d="M25 54Q22 14 60 13Q98 14 95 54Q92 40 78 40Q66 46 52 38Q36 40 25 54Z"/>`;
    return `<path ${o} d="M26 52Q22 14 60 11Q98 14 94 52Q88 34 76 32Q68 40 60 33Q52 40 44 32Q32 34 26 52Z"/><path d="M48 14 52 4 58 13M64 12 70 3 74 14" fill="${h}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>`;
  }
  function hairBack(i) {
    if (i === 2) return `<path d="M25 52Q22 14 60 13Q98 14 95 52L99 100Q60 108 21 100Z" fill="${HAIR[2]}" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>`;
    return '';
  }
  const glasses = i => (i === 1 || i === 2) ? `<g fill="rgba(255,255,255,.25)" stroke="${OL}" stroke-width="2.4"><circle cx="49" cy="53" r="9.5"/><circle cx="71" cy="53" r="9.5"/><path d="M58.5 52h3" fill="none"/></g>` : '';

  function body(i, col, back) {
    const long = i === 0, bot = long ? 134 : 123, dark = shade(col, .78);
    let s = '';
    s += `<rect x="35" y="79" width="50" height="${bot - 79}" rx="15" fill="${col}" stroke="${OL}" stroke-width="2.6"/>`;
    s += `<path d="M38 ${bot - 12}Q60 ${bot - 6} 82 ${bot - 12}" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
    if (back) {
      s += `<path d="M60 90V${bot - 4}" stroke="${dark}" stroke-width="2.4" opacity=".6"/>`;
      if (i === 1 || i === 3) s += `<path d="M38 82Q60 100 82 82Q78 94 60 97Q42 94 38 82Z" fill="${shade(col, .86)}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>`;
    } else {
      s += `<path d="M52 80 60 94 68 80Z" fill="${INNER[i]}" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>`;
      s += `<path d="M60 94V${bot - 3}" stroke="${dark}" stroke-width="2.4" opacity=".7"/>`;
    }
    return { svg: s, bot };
  }
  function legs(i, bot, run) {
    const top = bot - 4, p = PANTS[i];
    const leg = (x, cls, ox) => `<g class="${cls}" style="transform-origin:${ox}px ${top}px"><rect x="${x}" y="${top}" width="13" height="${144 - top}" rx="5" fill="${p}" stroke="${OL}" stroke-width="2.4"/><ellipse cx="${x + 6.5}" cy="144.5" rx="9" ry="4.6" fill="#55555c" stroke="${OL}" stroke-width="2.2"/></g>`;
    return leg(43, run ? 'ms-lgL' : '', 49.5) + leg(64, run ? 'ms-lgR' : '', 70.5);
  }

  function build(i, pose, color) {
    i = (((+i || 0) % 4) + 4) % 4;
    const col = color || PAL[0];
    const run = pose === 'run';
    const b = body(i, col, run);
    let s = hairBack(i);
    s += legs(i, b.bot, run) + b.svg;
    // 팔
    if (pose === 'pop') s += arm('M41 92Q22 98 33 80', col) + arm('M79 92Q98 98 87 80', col);
    else if (pose === 'cheer1') s += arm('M41 90Q26 86 20 72', col) + arm('M79 90Q94 86 100 72', col);
    else if (pose === 'cheer2') s += arm('M41 88Q28 72 22 52', col) + arm('M79 88Q92 72 98 52', col);
    else s += arm('M38 92Q26 102 24 116', col) + arm('M82 90Q96 80 99 62', col);
    // 머리
    if (run) {
      s += `<circle cx="60" cy="50" r="33" fill="${HAIR[i]}" stroke="${OL}" stroke-width="2.6"/>`;
      s += `<circle cx="27" cy="56" r="5.5" fill="${SKIN}" stroke="${OL}" stroke-width="2"/><circle cx="93" cy="56" r="5.5" fill="${SKIN}" stroke="${OL}" stroke-width="2"/>`;
      s += `<circle cx="27" cy="56" r="0" /><path d="M36 30Q60 18 84 30" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".18"/>`;
      if (i === 0) s += `<path d="M26 56Q24 80 36 84Q60 90 84 84Q96 80 94 56Q92 70 60 72Q28 70 26 56Z" fill="${HAIR[0]}" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>`;
      if (i === 2) s += `<path d="M27 58Q25 92 36 100Q60 106 84 100Q95 92 93 58Q90 76 60 78Q30 76 27 58Z" fill="${HAIR[2]}" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>`;
      return wrap(s);
    }
    s += `<circle cx="27" cy="56" r="5.5" fill="${SKIN}" stroke="${OL}" stroke-width="2"/><circle cx="93" cy="56" r="5.5" fill="${SKIN}" stroke="${OL}" stroke-width="2"/>`;
    s += `<circle cx="60" cy="52" r="33" fill="${SKIN}" stroke="${OL}" stroke-width="2.6"/>`;
    s += hairFront(i);
    s += `<circle cx="42" cy="64" r="5.5" fill="${CHEEK}" opacity=".55"/><circle cx="78" cy="64" r="5.5" fill="${CHEEK}" opacity=".55"/>`;
    const happy = pose !== 'pop';
    if (happy) {
      s += `<path d="M43 55Q49 46 55 55M65 55Q71 46 77 55" fill="none" stroke="${OL}" stroke-width="3.2" stroke-linecap="round"/>`;
      s += `<path d="M49 64Q60 80 71 64Z" fill="#8a2f2f" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/><ellipse cx="60" cy="71.5" rx="5.5" ry="3" fill="#ff8a8a"/>`;
    } else {
      s += `<ellipse cx="49" cy="54" rx="3.4" ry="4.6" fill="${OL}"/><ellipse cx="71" cy="54" rx="3.4" ry="4.6" fill="${OL}"/><circle cx="50.2" cy="52.2" r="1.3" fill="#fff"/><circle cx="72.2" cy="52.2" r="1.3" fill="#fff"/>`;
      s += `<path d="M53 65Q60 72 67 65" fill="none" stroke="${OL}" stroke-width="2.8" stroke-linecap="round"/>`;
    }
    s += glasses(i);
    if (pose === 'cheer2') s += sparkle(12, 26, 1) + sparkle(108, 22, 1.2) + sparkle(8, 84, .8) + sparkle(112, 82, .9);
    return wrap(s);
  }
  const wrap = inner => `<svg class="ms" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${inner}</svg>`;

  // pose: 'pop' | 'cheer' | 'run'
  function char(i, pose, color) {
    if (pose === 'cheer') return `<span class="ms-cheer">${build(i, 'cheer1', color).replace('class="ms"', 'class="ms ms-f1"')}${build(i, 'cheer2', color).replace('class="ms"', 'class="ms ms-f2"')}</span>`;
    return build(i, pose === 'run' ? 'run' : 'pop', color);
  }

  window.MoleSVG = { char, frame: build, userColor, colorName, shade };
})();
