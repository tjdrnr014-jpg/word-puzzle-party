/* 고스톱 화투 이동 연출 — 손·팔·손가락 없이 "화투패 자체"만 움직인다.
 * 방식: 화면을 다시 그리기 직전(snap)과 직후(play)의 카드 위치를 비교해서,
 *       움직인 패마다 화면 위에 카드만 복제한 '고스트'를 띄워 이동시킨다.
 *  - 패 내기: 손패 → 바닥(상대는 상대 패널 → 바닥, 뒷면에서 앞면으로 회전)
 *  - 더미 뒤집기: 더미 위에서 카드가 회전하며 바닥으로
 *  - 짝 맞춤: 낸 패/뒤집은 패가 같은 월 바닥패 위로 이동해 겹침
 *  - 먹은 패: 합쳐진 패가 내 점수 영역으로 부드럽게 이동
 *  - 패는 크게 떠올랐다가 내리꽂히고, 닿는 순간 HwFX.hit(타격)과 효과음, 이어서 외침(쪽!·3고!)이 나온다
 *  - 새 판: 더미에서 바닥과 손으로 패를 나누어 준다
 */
(function () {
  'use strict';
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ms = t => (window.MG && MG.fx ? MG.fx.ms(t) : t);
  let pending = null, lastKey = '', dealt = '';
  const running = new Map(); // id -> { anim, ghosts, el }

  const css = document.createElement('style');
  css.textContent = `
.hwg{position:fixed;left:0;top:0;z-index:90;pointer-events:none;transform-origin:0 0;will-change:transform}
.hwg .fl{position:absolute;inset:0;transform-style:preserve-3d;transform-origin:50% 50%;will-change:transform}
.hwg .fr,.hwg .bk{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:6px}
.hwg .fr{box-shadow:0 8px 16px rgba(0,0,0,.38)}
.hwg .fr .hc{width:100%;height:100%;box-shadow:none}
.hwg .bk{transform:rotateY(180deg);background:linear-gradient(135deg,#e8323a,#c81d26);border:2px solid #f36a6a;box-shadow:0 8px 16px rgba(0,0,0,.38)}
`;
  document.head.appendChild(css);

  const zoneOf = el => {
    if (el.closest('.ghand2')) return 'hand';
    if (el.closest('.gcap')) { const p = el.closest('.gpanel'); return 'cap' + (p ? p.dataset.seat : ''); }
    if (el.closest('.fgrp')) return 'floor';
    return 'other';
  };
  const rectOf = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  function collect() {
    const root = document.querySelector('.gtable'), map = new Map();
    if (!root) return null;
    root.querySelectorAll('[data-hw]').forEach(el => {
      const r = rectOf(el);
      if (r.w < 2 || r.h < 2) return;
      map.set(+el.dataset.hw, { el, rect: r, zone: zoneOf(el), month: +el.dataset.m });
    });
    return map;
  }

  function snap(gid) {
    pending = null;
    if (reduce() || document.hidden) return;
    const cards = collect();
    if (!cards) return;
    const deck = document.querySelector('.gtable .deck');
    const backs = {};
    document.querySelectorAll('.gtable .gpanel[data-seat]').forEach(p => {
      const b = p.querySelector('.backs') || p; backs[p.dataset.seat] = rectOf(b);
    });
    pending = { gid, cards, deck: deck ? rectOf(deck) : null, backs };
  }

  // 한 장의 고스트: pts = [{t(ms), r:{x,y,w,h}, rot(도), s(확대), e(easing)}]  (t 순서대로)
  // o.z: 겹치는 순서, o.trail: 잔상이 보이는 구간 [시작, 끝](ms)
  const EASE = 'cubic-bezier(.25,.85,.3,1)';
  function fly(id, el, face, pts, o) {
    o = o || {};
    const prev = running.get(id);
    if (prev) prev.stop();
    const end = pts[pts.length - 1].r, total = pts[pts.length - 1].t || 1;
    const make = opacity => {
      const g = document.createElement('div');
      g.className = 'hwg';
      g.style.width = end.w + 'px'; g.style.height = end.h + 'px'; g.style.zIndex = o.z || 90;
      const fl = document.createElement('div'); fl.className = 'fl';
      const fr = document.createElement('div'); fr.className = 'fr';
      const clone = face.cloneNode(true);
      clone.removeAttribute('data-hw'); clone.style.setProperty('--w', end.w + 'px');
      fr.appendChild(clone);
      fl.appendChild(fr);
      if (!opacity) { const bk = document.createElement('div'); bk.className = 'bk'; fl.appendChild(bk); }
      g.appendChild(fl); document.body.appendChild(g);
      return g;
    };
    // 가운데를 기준으로 확대되도록 위치를 맞춘다
    const T = p => {
      const k = p.r.w / end.w * (p.s || 1);
      return `translate(${p.r.x + p.r.w / 2 - end.w * k / 2}px,${p.r.y + p.r.h / 2 - end.h * k / 2}px) scale(${k})`;
    };
    const pos = pts.map(p => ({ offset: Math.min(1, p.t / total), transform: T(p), easing: p.e || EASE }));
    const rot = pts.map(p => ({ offset: Math.min(1, p.t / total), transform: `perspective(800px) rotateY(${p.rot || 0}deg)`, easing: 'ease-in-out' }));
    const ghosts = [];
    if (o.trail) for (let k = 2; k >= 1; k--) { // 잔상
      const g = make(true), a = o.trail[0] / total, b = Math.min(.999, o.trail[1] / total), v = k === 1 ? .4 : .22;
      g.animate(pos, { duration: total, delay: k * 34, fill: 'both' });
      g.animate([{ opacity: 0 }, { opacity: 0, offset: a }, { opacity: v, offset: Math.min(b, a + .01) }, { opacity: v, offset: b }, { opacity: 0, offset: Math.min(1, b + .001) }, { opacity: 0 }], { duration: total, delay: k * 34, fill: 'both' });
      ghosts.push(g);
    }
    const g = make(); ghosts.push(g);
    el.style.visibility = 'hidden';
    g.animate(pos, { duration: total, fill: 'both' });
    const anim = g.firstChild.animate(rot, { duration: total, fill: 'both' });
    const run = { el, stop() {
      if (running.get(id) === run) running.delete(id);
      ghosts.forEach(x => x.remove()); run.el.style.visibility = '';
    } };
    running.set(id, run);
    anim.onfinish = run.stop;
    setTimeout(run.stop, total + 400); // 안전장치
  }

  const later = (t, f) => setTimeout(() => { if (document.querySelector('.gtable')) f(); }, t);

  // cue = { card: 패를 낸 수인지, ev: 사건, combo: 새로 완성한 족보 }, io = { sfx, say(kind, extra), speak(text) }
  function shout(cue, io, at) {
    if (!cue) return;
    const go = (t, kind, extra, talk) => later(t, () => { window.HwFX && HwFX.event(kind, extra); talk(); });
    const say = () => cue.ev.kind === 'bomb' ? io.speak('폭탄!') : io.say(cue.ev.kind, cue.ev.extra);
    let t = at;
    const evCall = () => { if (cue.ev && cue.ev.kind) { go(t, cue.ev.kind, cue.ev.extra, say); t += ms(850); } };
    const last = cue.ev && cue.ev.kind === 'stop'; // 스톱은 족보를 외친 뒤에
    if (!last) evCall();
    (cue.combo || []).forEach(n => { go(t, 'combo', n, () => io.speak(n + '!')); t += ms(950); });
    if (last) evCall();
  }

  // 새 판: 더미에서 바닥 → 손 순서로 나누어 준다
  function deal(now, deckR, io) {
    let k = 0;
    ['floor', 'hand'].forEach(z => now.forEach((c, id) => {
      if (c.zone !== z) return;
      const t0 = ms(k++ * 42), t1 = t0 + ms(300);
      fly(id, c.el, c.el, [{ t: 0, r: deckR, rot: 180 }, { t: t0 + 1, r: deckR, rot: 180 }, { t: t1, r: c.rect, rot: 0 }], { z: 90 });
    }));
    if (io.sfx) for (let i = 0; i < k; i += 2) later(ms(i * 42), () => io.sfx.cardDeal());
    return ms(k * 42 + 300);
  }

  function play(st, cue, io) {
    io = io || { say() {}, speak() {} };
    const snapData = pending; pending = null;
    const gid = io.gid || '';
    const now = collect();
    const hitSound = () => io.sfx && io.sfx.hwatuSnap();
    if (!now) return;
    // 화면이 다시 그려져도 날아가던 패는 이어서 난다(새로 그려진 진짜 패는 도착할 때까지 숨김)
    running.forEach((r, id) => { const c = now.get(id); if (c && c.el !== r.el) { r.el = c.el; c.el.style.visibility = 'hidden'; } });
    const deck = document.querySelector('.gtable .deck');
    if (st.n === 0 && dealt !== gid) {
      dealt = gid;
      running.forEach(r => r.stop());
      const T = deck && !reduce() && !document.hidden ? deal(now, rectOf(deck), io) : 0;
      if (st.lastEv) shout({ ev: st.lastEv }, io, T + 100);
      return;
    }
    dealt = gid;
    if (!snapData) { if (cue) { if (cue.card) hitSound(); shout(cue, io, 0); } return; }
    const mv = st && st.lastMv, key = mv ? snapData.gid + ':' + mv.n : '';
    const newMove = !!mv && key !== lastKey && !!cue && cue.card;
    if (mv) lastKey = key;
    const deckR = deck ? rectOf(deck) : snapData.deck;

    const played = newMove ? mv.ms || [mv.m] : [], nP = played.length; // 폭탄은 3장을 연달아 친다
    const T_PLAY = ms(520), T_FLIP_AT = newMove ? (nP ? ms(640 + (nP - 1) * 130) : ms(60)) : 0, T_FLIP = ms(520);
    const phaseB = newMove ? (mv.f != null ? T_FLIP_AT + T_FLIP + ms(220) : T_PLAY + ms(160 + Math.max(0, nP - 1) * 130)) : 0;
    const T_CAP = ms(420);
    const isCap = z => z && z.indexOf('cap') === 0;

    // 먹힌 패: 이번에 점수 영역(cap)으로 들어온 패 중, 이전 화면의 바닥/손/신규
    const captured = new Set();
    now.forEach((c, id) => {
      const o = snapData.cards.get(id);
      if (isCap(c.zone) && (!o || o.zone !== c.zone)) captured.add(id);
    });
    // 같은 월 바닥패(이전 화면 기준) — 낸 패/뒤집은 패가 겹쳐질 자리(밑의 패가 보이게 살짝 비껴서)
    const meetOf = id => {
      const c = now.get(id); if (!c) return null;
      let best = null;
      snapData.cards.forEach((o, oid) => { if (!best && oid !== id && o.zone === 'floor' && o.month === c.month) best = o.rect; });
      return best && { x: best.x + best.w * .24, y: best.y + best.h * .1, w: best.w, h: best.h };
    };
    // 바닥에 짝이 없는데 먹은 패(쪽)는 더미 옆에 친다
    const floorEl = document.querySelector('.gtable .gfloor');
    const openSpot = () => { const f = rectOf(floorEl), w = deckR ? deckR.w * .9 : 40; return { x: f.x + f.w * .7 - w / 2, y: f.y + f.h * .47 - w * .88, w, h: w * 1.76 }; };
    const center = r => [r.x + r.w / 2, r.y + r.h / 2];
    // 크게 들어 올렸다가 내리꽂는 점들
    const slam = (t0, t1, to, rot0) => {
      const up = { x: to.x, y: to.y - to.h * .25, w: to.w, h: to.h }, d = t1 - t0;
      return [{ t: t0 + d * .52, r: up, s: 1.85, rot: rot0 ? 60 : 0 }, { t: t0 + d * .7, r: up, s: 1.95, rot: 0, e: 'cubic-bezier(.6,0,.95,.45)' }, { t: t1, r: to, rot: 0 }];
    };
    const strike = (t, r, big) => later(t, () => { hitSound(); if (window.HwFX) HwFX.hit(...center(r), r.w, big); });
    let nCap = 0;

    now.forEach((c, id) => {
      const o = snapData.cards.get(id);
      const cap = captured.has(id);
      const pi = played.indexOf(id), isPlayed = pi >= 0, isFlipped = newMove && id === mv.f;
      const moved = o && (Math.abs(o.rect.x - c.rect.x) > 3 || Math.abs(o.rect.y - c.rect.y) > 3 || Math.abs(o.rect.w - c.rect.w) > 2);
      if (o && !moved && !cap) return;
      const face = c.el;
      const capAt = phaseB + (cap ? ms(Math.min(6, nCap++) * 35) : 0);
      const toCap = from => [{ t: capAt, r: from }, { t: capAt + T_CAP, r: c.rect }];
      let pts, opt = {};

      if (isPlayed || isFlipped) {
        const meet = meetOf(id);
        // 쪽: 뒤집은 패는 방금 낸 패 위에 떨어진다
        const jjok = !meet && cap && isFlipped && now.get(mv.m) && now.get(mv.m).month === c.month ? openSpot() : null;
        const land = meet || (jjok ? { ...jjok, x: jjok.x + jjok.w * .24, y: jjok.y + jjok.h * .1 } : cap ? openSpot() : c.rect);
        if (pi > 0) { land.x += land.w * .2 * pi; land.y += land.h * .05 * pi; }
        const t0 = isFlipped ? T_FLIP_AT : ms(Math.max(0, pi) * 130), t1 = isFlipped ? T_FLIP_AT + T_FLIP : t0 + T_PLAY;
        let s, r0 = 0;
        if (isFlipped) { s = deckR || c.rect; r0 = 180; }
        else if (o) s = o.rect;
        else { // 상대가 낸 패: 상대 패널에서 뒷면으로 출발
          const b = snapData.backs[mv.p] || deckR || c.rect;
          s = { x: b.x + b.w / 2 - land.w / 2, y: b.y + b.h / 2 - land.h / 2, w: land.w, h: land.h }; r0 = 180;
        }
        pts = [{ t: 0, r: s, rot: r0 }];
        if (t0) pts.push({ t: t0, r: s, rot: r0 });
        pts.push(...slam(t0, t1, land, r0));
        if (cap) pts.push(...toCap(land));
        else if (land !== c.rect) pts.push({ t: phaseB, r: land }, { t: phaseB + ms(200), r: c.rect });
        opt = { z: isFlipped ? 95 : 92 + Math.max(0, pi), trail: [t0 + (t1 - t0) * .3, t1] };
        strike(t1, land, !!(meet || jjok));
      } else if (o && cap) {                     // 바닥에 있던 짝패 / 뺏긴 피: 가만히 있다가 점수 영역으로
        pts = [{ t: 0, r: o.rect }, ...toCap(o.rect)];
        opt = { z: 91 };
      } else if (o && o.zone === 'hand' && c.zone === 'hand') {   // 손패 재정렬
        pts = [{ t: 0, r: o.rect }, { t: ms(260), r: c.rect }];
      } else if (o) {                            // 남은 패 자리 정리(먹힌 패가 빠진 뒤에)
        pts = [{ t: 0, r: o.rect }, { t: phaseB, r: o.rect }, { t: phaseB + ms(300), r: c.rect }];
      } else if (cue && cue.card) {              // 그 밖의 새 패(조커, 보충 패): 더미에서. 상대가 낸 조커는 상대 손에서
        const b = !newMove && cap ? snapData.backs[c.zone.slice(3)] : null, s = b ? { x: b.x, y: b.y, w: c.rect.w, h: c.rect.h } : deckR || c.rect;
        pts = [{ t: 0, r: s, rot: 180 }, { t: T_FLIP_AT, r: s, rot: 180 }, { t: T_FLIP_AT + T_FLIP, r: c.rect, rot: 0 }];
        opt = { z: 91 };
      } else return;
      // 시간이 같은 연속 점 방지
      for (let i = 1; i < pts.length; i++) if (pts[i].t <= pts[i - 1].t) pts[i].t = pts[i - 1].t + 1;
      fly(id, c.el, face, pts, opt);
    });

    if (!cue) return;
    if (cue.card && !newMove) hitSound();
    if (nCap && io.sfx) later(phaseB + T_CAP, () => io.sfx.cardLand());
    shout(cue, io, newMove ? phaseB - ms(120) : 0);
    // 고/스톱 창과 고르기 창은 패가 다 움직인 뒤에 뜬다
    const gogo = document.querySelector('.gogo');
    if (gogo && newMove) gogo.animate([{ visibility: 'hidden', opacity: 0 }, { visibility: 'hidden', opacity: 0, offset: .85 }, { visibility: 'visible', opacity: 1 }], { duration: phaseB + T_CAP + ms(cue.ev || (cue.combo || []).length ? 700 : 100) });
  }

  window.HwMotion = { snap, play };
})();
