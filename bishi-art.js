// 비시바시게임 그림 도구: 360×400 가상 화면에 그리는 붓(d), 캐릭터 그림, 버튼 모양
(function () {
  const INK = '#2b2140', FONT = '"Jua","Gowun Dodum",sans-serif';
  // ---------- 캐릭터 그림: avatar.js 의 SVG 를 작은 그림판에 한 번만 그려 두고 쓴다 ----------
  const pics = new Map(), faces = {};
  const face64 = src => faces[src] || (faces[src] = fetch(src).then(r => r.blob()).then(b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); })).catch(() => ''));
  async function draw(svg, w, h) {
    for (const src of new Set(svg.match(/(faces\/\d-\d|clothes\/[a-z]+)\.webp/g) || [])) svg = svg.split(src).join(await face64(src));
    if (window.LookPics && svg.includes('data-pic')) svg = await LookPics.fill(svg); // 캐릭터에 넣은 사진
    const im = new Image(); svg = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" `);
    await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); return c;
  }
  // 한 번 부르면 만들기 시작하고, 다 될 때까지는 아무 표정이나 있는 그림을 대신 준다
  function pic(av, view, ex, pose) {
    const code = AV.enc(av), k = `${code}|${view}|${ex}|${pose}`; let p = pics.get(k);
    if (!p) { if (pics.size > 260) pics.delete(pics.keys().next().value); p = { c: null, code, view }; pics.set(k, p); const o = { view, solo: 1 }; if (ex != null) o.ex = ex; if (view === 'stand') o.pose = pose || 0; const box = view === 'face' ? [240, 240] : [288, 597]; draw(AV.svg(av, o), box[0], box[1]).then(c => { p.c = c; }, () => {}); }
    if (p.c) return p.c; for (const q of pics.values()) if (q.c && q.code === code && q.view === view) return q.c; return null;
  }
  const warm = avs => { avs.forEach((av, i) => { [0, 1, 2, 3, 4, 5].forEach(ex => pic(av, 'face', ex)); [[0, 0], [0, 2], [2, 0], [4, 0], [5, 2], [1, 0], [0, 6], [1, 6], [4, 2], [3, 0], [5, 0]].forEach(([ex, p]) => { if (!i || p !== 6) pic(av, 'stand', ex, p); }); }); };

  function brush(ctx, avOf) { // avOf(번호): 0 나, 1~ 다른 사람
    const TAU = Math.PI * 2; let sh = 0;
    const done = (fill, stroke, lw) => { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke !== '') { ctx.strokeStyle = stroke || INK; ctx.lineWidth = lw || 3; ctx.stroke(); } };
    const d = {
      now: 0, stun: 0, sx: 0, sy: 0,
      save: () => ctx.save(), restore: () => ctx.restore(), alpha: a => { ctx.globalAlpha = a; },
      clip(x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); },
      shift(x) { ctx.translate(x - sh, 0); sh = x; return d; },
      bg(a, b) { const g = ctx.createLinearGradient(0, -20, 0, 400); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(-900, -900, 2160, 2400); },
      floor(y, col) { ctx.fillStyle = col; ctx.fillRect(-900, y, 2160, 1500); ctx.fillStyle = 'rgba(43,33,64,.18)'; ctx.fillRect(-900, y, 2160, 4); },
      r(x, y, w, h, rad = 0, fill, stroke, lw) { ctx.beginPath(); rad ? ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.min(rad, Math.abs(w) / 2, Math.abs(h) / 2)) : ctx.rect(x, y, w, h); done(fill, stroke, lw); },
      c(x, y, r, fill, stroke, lw) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); done(fill, stroke, lw); },
      el(x, y, rx, ry, fill, stroke, lw, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); done(fill, stroke, lw); },
      path(p, fill, stroke, lw) { const q = new Path2D(p); ctx.lineJoin = ctx.lineCap = 'round'; if (fill) { ctx.fillStyle = fill; ctx.fill(q); } if (stroke !== '') { ctx.strokeStyle = stroke || INK; ctx.lineWidth = lw || 3; ctx.stroke(q); } },
      line(p, col, w) { ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); },
      t(s, x, y, size, fill = '#fff', out = fill === INK ? '' : INK, ow) { ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; if (out) { ctx.strokeStyle = out; ctx.lineWidth = ow || Math.max(4, size * .2); ctx.strokeText(s, x, y); } ctx.fillStyle = fill; ctx.fillText(s, x, y); },
      e(s, x, y, size, rot = 0) { if (size < 1) return; ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.font = `${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(s, 0, size * .06); ctx.restore(); },
      g(x, y, rot, sx, sy, fn) { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy); const o = sh; sh = 0; fn(); sh = o; ctx.restore(); },
      who(i, x, y, h, o = {}) { const c = pic(avOf(i), 'stand', o.ex, o.pose); if (!c) return; const w = h * 288 / 597; ctx.save(); ctx.translate(x, y); if (o.rot) { ctx.translate(0, -h / 2); ctx.rotate(o.rot); ctx.translate(0, h / 2); } ctx.scale((o.flip ? -1 : 1) * (o.sx || 1), 1); ctx.drawImage(c, -w / 2, -h, w, h); ctx.restore(); },
      me(x, y, h, o) { d.who(0, x, y, h, o); },
      face(i, x, y, s, o = {}) { const c = pic(avOf(i), 'face', o.ex); if (!c) return; ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); ctx.drawImage(c, -s / 2, -s / 2, s, s); ctx.restore(); },
      bar(x, y, w, h, p, col, up) { d.r(x, y, w, h, 10, 'rgba(43,33,64,.45)', '#fff', 3); p = Math.max(0, Math.min(1, p)); if (up) d.r(x + 3, y + h - 3 - (h - 6) * p, w - 6, (h - 6) * p, 7, col, ''); else d.r(x + 3, y + 3, (w - 6) * p, h - 6, 7, col, ''); },
      next(b) { const x = [66, 180, 294][b], y = 372 + Math.sin(d.now * 12) * 6; d.path(`M${x - 22},${y - 14}H${x + 22}L${x},${y + 14}Z`, ['#ff4d5e', '#ffc91f', '#2f8dff'][b], '#fff', 4); },
      poop(x, y, s) { d.g(x, y, 0, s, s, () => { d.path('M-26,20Q-34,4 -18,0Q-24,-14 -8,-16Q-4,-28 6,-34Q4,-24 12,-18Q24,-14 18,0Q34,4 26,20Q0,28 -26,20Z', '#9c6238'); d.c(-8, 2, 6, '#fff', INK, 2); d.c(8, 2, 6, '#fff', INK, 2); d.c(-7, 3, 2.5, INK, ''); d.c(9, 3, 2.5, INK, ''); d.path('M-7,13Q0,19 7,13', '', INK, 2.5); }); }
    };
    return d;
  }

  // 버튼 모양: [이름, 값, 단추 위 그림 셋]
  const SKINS = {
    arcade: ['오락실 버튼', 0, ['', '', '']], jelly: ['젤리', 20000, ['', '', '']], heart: ['하트', 30000, ['❤️', '💛', '💙']], fruit: ['과일', 40000, ['🍎', '🍋', '🫐']], paw: ['고양이 발', 60000, ['🐾', '🐾', '🐾']],
    donut: ['도넛', 80000, ['🍩', '🍩', '🍩']], flower: ['꽃밭', 100000, ['🌹', '🌻', '🪻']], robot: ['로봇', 200000, ['🤖', '🤖', '🤖']], gold: ['황금 버튼', 500000, ['👑', '👑', '👑']]
  };
  window.BishiArt = { brush, pic, warm, SKINS };
})();
