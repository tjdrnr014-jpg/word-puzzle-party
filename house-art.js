{
// 집 고치기 그림: 완성된 집 그림 한 장으로 "낡은 모습"과 "고친 모습"을 그린다. 다른 파일이 필요 없다.
//   drawHouse(canvas, img, house, done, now)
//     canvas: 정사각형 캔버스(예: 768x768)  img: 다 읽은 완성 그림  house: rooms.json의 한 항목
//     done: 고친 곳 key 배열             now: 방금 고친 곳 key(노란 테두리, 없어도 됨)
//   houseItems(house): 고칠 곳 여섯 개. spots를 안 적은 집은 자동으로 여섯 칸으로 나눈다.
// 좌표는 모두 그림을 1024x1024로 봤을 때의 값이다.
const AUTO = [['a','🏠','왼쪽 위',2],['b','🪟','가운데 위',2],['c','🌿','오른쪽 위',1],['d','🧹','왼쪽 아래',2],['e','🪑','가운데 아래',2],['f','🖌️','오른쪽 아래',1]];
function houseItems(h) {
  if (h.spots && h.spots.length) return h.spots.map((s, n) => ({ ...s, key: s.key || String(n), bubble: s.at, shape: s.area || (s.r ? circle(s.at, s.r) : null) }));
  // area: 물건 윤곽. 윤곽 대신 r만 적으면 at 둘레 동그라미. 둘 다 없으면 나머지 전부. 겹치면 뒤에 적은 것이 위.
  return AUTO.map(([key, icon, name, stars], i) => {
    const x = (i % 3) * 342, y = (i / 3 | 0) * 512, r = x + 342, b = y + 512;
    const at = [x + 171, y + 256], area = [[[x, y], [r, y], [r, b], [x, b]]];
    return { key, icon, name, stars, at, area, bubble: at, shape: area };
  });
}
const circle = ([x, y], r) => [Array.from({ length: 28 }, (_, i) => [x + r * Math.cos(i * Math.PI / 14), y + r * Math.sin(i * Math.PI / 14)])];
const layer = s => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
const trace = (g, shape) => { g.beginPath(); for (const p of shape) { p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } };
const MS = 256; // 작은 가림판을 늘려 써서 가장자리가 부드럽다
function masks(items) {
  const soft = items.map(i => { if (!i.shape) return null; const c = layer(MS), g = c.getContext('2d'); g.scale(MS / 1024, MS / 1024); trace(g, i.shape); g.fill(); return c; });
  return items.map((it, n) => {
    const c = layer(MS), g = c.getContext('2d');
    if (soft[n]) g.drawImage(soft[n], 0, 0); else g.fillRect(0, 0, MS, MS);
    g.globalCompositeOperation = 'destination-out';
    soft.forEach((s, k) => { if (s && k !== n && (k > n || !it.shape)) g.drawImage(s, 0, 0); });
    return c;
  });
}
const line = (g, d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const HURT = {
  crack(g) { line(g, 'M0 0l14 26l-9 20l18 24l-6 26l16 22M14 26l22 8l10 18M23 70l-22 14M17 96l-16 20', 'rgba(20,13,7,.85)', 4.5); },
  web(g) { line(g, 'M0 0L100 12M0 0L82 52M0 0L46 86M0 0L8 104M34 4Q32 18 27 17Q22 26 15 28Q8 34 3 35M66 8Q60 32 52 33Q42 50 29 55Q16 64 5 68M96 12Q84 46 78 50Q62 74 43 80Q24 96 8 100', 'rgba(232,228,218,.65)', 1.8); },
  hole(g) { const d = 'M0 0L26-10L44 6L70 4L62 30L74 48L44 52L30 64L10 50L-8 46L4 24Z'; g.fillStyle = '#17110c'; g.fill(new Path2D(d)); line(g, d, '#8d7c62', 4); },
  shard(g) { line(g, 'M0 0L34-46M0 0L50 14M0 0L14 54M0 0L-44 26M0 0L-26-40M14-18L24 8L4 26L-20 10L-12-20Z', 'rgba(238,243,245,.85)', 3); },
  plank(g, w) {
    g.fillStyle = 'rgba(13,7,3,.45)'; g.fillRect(4, 8, w, 40); g.fillStyle = '#8d6a45'; g.fillRect(0, 0, w, 40);
    line(g, `M10 11Q${w * .3} 6 ${w * .55} 12T${w - 8} 10M8 21Q${w * .4} 27 ${w - 10} 20M12 31Q${w * .35} 26 ${w * .6} 32T${w - 8} 30`, 'rgba(70,42,18,.5)', 2.4);
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 4; g.strokeRect(0, 0, w, 40); g.fillStyle = '#2b2530';
    for (const x of [13, w - 13]) { g.beginPath(); g.arc(x, 20, 4.5, 0, 7); g.fill(); }
  },
  patch(g, c) { g.fillStyle = c; g.fillRect(0, 0, 64, 56); g.strokeStyle = '#2a1a0c'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 56); g.setLineDash([8, 6]); g.strokeStyle = '#efe2c2'; g.strokeRect(5, 5, 54, 46); g.setLineDash([]); },
};
function hurt(g, [kind, x, y, a = 1, b]) {
  g.save(); g.translate(x, y);
  if (kind === 'plank' || kind === 'patch') { g.rotate((b || 0) * Math.PI / 180); HURT[kind](g, a); }
  else { g.scale(a * (b || 1), a); HURT[kind](g); }
  g.restore();
}
const autoHurt = ([x, y]) => [['crack', x + 62, y - 60, .8], ['web', x - 110, y - 80, .7], ['crack', x - 80, y + 40, .6]];
function worn(img, S, items, ms) {
  const c = layer(S), g = c.getContext('2d');
  g.drawImage(img, 0, 0, S, S);
  g.globalCompositeOperation = 'saturation'; g.globalAlpha = .62; g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1; g.fillStyle = '#9c8a70'; g.fillRect(0, 0, S, S);
  const v = g.createRadialGradient(S / 2, S / 2, S * .35, S / 2, S / 2, S * .75); v.addColorStop(0, 'rgba(13,7,3,0)'); v.addColorStop(1, 'rgba(13,7,3,.5)');
  g.globalCompositeOperation = 'source-over'; g.fillStyle = v; g.fillRect(0, 0, S, S);
  items.forEach((it, n) => {
    const d = layer(S), q = d.getContext('2d'); q.save(); q.scale(S / 1024, S / 1024);
    for (const h of it.hurt || autoHurt(it.bubble)) hurt(q, h);
    q.restore(); q.globalCompositeOperation = 'destination-in'; q.drawImage(ms[n], 0, 0, S, S); g.drawImage(d, 0, 0);
  });
  return c;
}
function drawHouse(canvas, img, house, done = [], now) {
  const S = canvas.width, g = canvas.getContext('2d'), items = houseItems(house), left = items.filter(i => !done.includes(i.key));
  g.clearRect(0, 0, S, S); g.drawImage(img, 0, 0, S, S);
  if (left.length) {
    const ms = masks(items), w = worn(img, S, items, ms), u = layer(MS), q = u.getContext('2d');
    q.globalCompositeOperation = 'lighter'; items.forEach((it, n) => { if (left.includes(it)) q.drawImage(ms[n], 0, 0); });
    const x = w.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(u, 0, 0, S, S);
    g.drawImage(w, 0, 0);
  }
  const it = now && items.find(i => i.key === now);
  if (it && it.shape) { g.save(); g.scale(S / 1024, S / 1024); trace(g, it.shape); g.strokeStyle = '#ffd75e'; g.lineWidth = 9; g.lineJoin = 'round'; g.shadowColor = '#ffe9a0'; g.shadowBlur = 18; g.stroke(); g.restore(); }
}
window.HOUSE_ART = { drawHouse, houseItems, trace };
}
