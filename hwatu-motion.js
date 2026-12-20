/* 고스톱 화투 이동 연출 — 손·팔·손가락 없이 "화투패 자체"만 움직인다.
 * 방식: 화면을 다시 그리기 직전(snap)과 직후(play)의 카드 위치를 비교해서,
 *       움직인 패마다 화면 위에 카드만 복제한 '고스트'를 띄워 이동시킨다.
 *  - 패 내기: 손패 → 바닥(상대는 상대 패널 → 바닥, 뒷면에서 앞면으로 회전)
 *  - 더미 뒤집기: 더미 위에서 카드가 회전하며 바닥으로
 *  - 짝 맞춤: 낸 패/뒤집은 패가 같은 월 바닥패 위로 이동해 겹침
 *  - 먹은 패: 합쳐진 패가 내 점수 영역으로 부드럽게 이동
 */
(function () {
  'use strict';
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pending = null, lastKey = '';
  const running = new Map(); // id -> { anim, ghost, el }

  const css = document.createElement('style');
  css.textContent = `
.hwg{position:fixed;left:0;top:0;z-index:90;pointer-events:none;transform-origin:0 0;will-change:transform}
.hwg .fl{position:absolute;inset:0;transform-style:preserve-3d;transform-origin:50% 50%;will-change:transform}
.hwg .fr,.hwg .bk{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:6px}
.hwg .fr{box-shadow:0 8px 16px rgba(0,0,0,.38)}
.hwg .fr .hc{width:100%;height:100%;box-shadow:none}
.hwg .bk{transform:rotateY(180deg);background:repeating-linear-gradient(45deg,#c92a2a 0 4px,#a61e1e 4px 8px);border:2px solid #ffc9c9;box-shadow:0 8px 16px rgba(0,0,0,.38)}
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

  // 한 장의 고스트: pts = [{t(ms), r:{x,y,w,h}, rot(도)}]  (t 순서대로)
  function fly(id, el, face, pts) {
    const prev = running.get(id);
    if (prev) { try { prev.anim.cancel(); } catch (e) {} prev.ghost.remove(); if (prev.el) prev.el.style.visibility = ''; }
    const end = pts[pts.length - 1].r, total = pts[pts.length - 1].t || 1;
    const g = document.createElement('div');
    g.className = 'hwg';
    g.style.width = end.w + 'px'; g.style.height = end.h + 'px';
    const fl = document.createElement('div'); fl.className = 'fl';
    const fr = document.createElement('div'); fr.className = 'fr';
    const clone = face.cloneNode(true);
    clone.removeAttribute('data-hw'); clone.style.setProperty('--w', end.w + 'px');
    fr.appendChild(clone);
    const bk = document.createElement('div'); bk.className = 'bk';
    fl.append(fr, bk); g.appendChild(fl); document.body.appendChild(g);
    el.style.visibility = 'hidden';

    const T = (r, lift) => {
      const s = r.w / end.w;
      return `translate(${r.x}px,${r.y - (lift || 0)}px) scale(${s * (lift ? 1.12 : 1)})`;
    };
    const posKF = [], rotKF = [];
    pts.forEach((p, i) => {
      const off = Math.min(1, p.t / total);
      const moving = i > 0 && i < pts.length - 1 && (pts[i - 1].r !== p.r);
      posKF.push({ offset: off, transform: T(p.r, 0), easing: 'cubic-bezier(.25,.85,.3,1)' });
      rotKF.push({ offset: off, transform: `perspective(800px) rotateY(${p.rot || 0}deg)`, easing: 'cubic-bezier(.3,.7,.3,1)' });
    });
    // 이동 구간 가운데에서 살짝 떠오르게(공중에 들렸다 놓이는 느낌) — 높이 변화는 위치 키프레임에 삽입
    const withLift = [];
    for (let i = 0; i < posKF.length; i++) {
      withLift.push(posKF[i]);
      if (i < pts.length - 1) {
        const a = pts[i], b = pts[i + 1];
        const d = Math.hypot(a.r.x - b.r.x, a.r.y - b.r.y);
        if (d > 12) {
          const mid = (a.t + b.t) / 2 / total;
          withLift.push({ offset: mid, transform: T({ x: (a.r.x + b.r.x) / 2, y: (a.r.y + b.r.y) / 2, w: (a.r.w + b.r.w) / 2, h: 0 }, 14), easing: 'cubic-bezier(.25,.85,.3,1)' });
        }
      }
    }
    g.animate(withLift, { duration: total, fill: 'both' });
    const anim = fl.animate(rotKF, { duration: total, fill: 'both' });
    running.set(id, { anim, ghost: g, el });
    const done = () => {
      if (running.get(id) && running.get(id).ghost === g) running.delete(id);
      g.remove(); el.style.visibility = '';
    };
    anim.onfinish = done; anim.oncancel = done;
    setTimeout(done, total + 400); // 안전장치
  }

  function play(st) {
    const snapData = pending; pending = null;
    if (!snapData) return;
    const now = collect();
    if (!now) return;
    const mv = st && st.lastMv, key = mv ? snapData.gid + ':' + mv.n : '';
    const newMove = !!mv && key !== lastKey;
    if (newMove) lastKey = key;
    const deck = document.querySelector('.gtable .deck'), deckR = deck ? rectOf(deck) : snapData.deck;

    const T_PLAY = 460, T_FLIP_AT = newMove && mv.m != null ? 520 : 0, T_FLIP = 480;
    const phaseB = newMove ? (mv.f != null ? T_FLIP_AT + T_FLIP + 80 : T_PLAY + 80) : 0;
    const T_CAP = 580;
    const isCap = z => z && z.indexOf('cap') === 0;

    // 먹힌 패: 이번에 점수 영역(cap)으로 들어온 패 중, 이전 화면의 바닥/손/신규
    const captured = new Set();
    now.forEach((c, id) => {
      const o = snapData.cards.get(id);
      if (isCap(c.zone) && (!o || o.zone !== c.zone)) captured.add(id);
    });
    // 같은 월 바닥패(이전 화면 기준) — 낸 패/뒤집은 패가 겹쳐질 자리
    const meetOf = id => {
      const c = now.get(id); if (!c) return null;
      let best = null;
      snapData.cards.forEach((o, oid) => { if (!best && oid !== id && o.zone === 'floor' && o.month === c.month && captured.has(oid)) best = o.rect; });
      return best;
    };
    const hasOld = id => snapData.cards.has(id);

    now.forEach((c, id) => {
      const o = snapData.cards.get(id);
      const cap = captured.has(id);
      const isPlayed = newMove && id === mv.m, isFlipped = newMove && id === mv.f;
      const moved = o && (Math.abs(o.rect.x - c.rect.x) > 3 || Math.abs(o.rect.y - c.rect.y) > 3 || Math.abs(o.rect.w - c.rect.w) > 2);
      if (o && !moved && !cap) return;
      const face = c.el.querySelector('.hc') || c.el.closest('.hc') || c.el;
      const faceEl = c.el.classList.contains('hc') ? c.el : face;
      const meet = (isPlayed || isFlipped) && cap ? meetOf(id) : null;
      let pts;

      if (isFlipped && !hasOld(id)) {            // 더미에서 뒤집힌 패
        const s = deckR || c.rect;
        pts = [{ t: 0, r: s, rot: 180 }, { t: T_FLIP_AT, r: s, rot: 180 }];
        const landing = meet || c.rect;
        pts.push({ t: T_FLIP_AT + T_FLIP, r: landing, rot: 0 });
        if (cap && meet) { pts.push({ t: phaseB, r: meet, rot: 0 }); pts.push({ t: phaseB + T_CAP, r: c.rect, rot: 0 }); }
        else if (cap) { pts.push({ t: phaseB, r: landing, rot: 0 }); pts.push({ t: phaseB + T_CAP, r: c.rect, rot: 0 }); }
      } else if (isPlayed && !hasOld(id)) {      // 상대가 낸 패: 상대 패널 → 바닥(뒷면→앞면)
        const s = snapData.backs[mv.p] || deckR || c.rect;
        const sr = { x: s.x + s.w / 2 - c.rect.w / 2, y: s.y + s.h / 2 - c.rect.h / 2, w: c.rect.w, h: c.rect.h };
        const landing = meet || c.rect;
        pts = [{ t: 0, r: sr, rot: 180 }, { t: T_PLAY, r: landing, rot: 0 }];
        if (cap) { pts.push({ t: phaseB, r: landing, rot: 0 }); pts.push({ t: phaseB + T_CAP, r: c.rect, rot: 0 }); }
      } else if (isPlayed && o) {                // 내가 낸 패: 손패 → 바닥/겹칠 자리
        const landing = meet || c.rect;
        pts = [{ t: 0, r: o.rect, rot: 0 }, { t: T_PLAY, r: landing, rot: 0 }];
        if (cap) { pts.push({ t: phaseB, r: landing, rot: 0 }); pts.push({ t: phaseB + T_CAP, r: c.rect, rot: 0 }); }
      } else if (o && cap) {                     // 바닥에 있던 짝패 / 뺏긴 피: 가만히 있다가 점수 영역으로
        pts = [{ t: 0, r: o.rect, rot: 0 }, { t: phaseB, r: o.rect, rot: 0 }, { t: phaseB + T_CAP, r: c.rect, rot: 0 }];
      } else if (o && o.zone === 'hand' && c.zone === 'hand') {   // 손패 재정렬
        pts = [{ t: 0, r: o.rect, rot: 0 }, { t: 260, r: c.rect, rot: 0 }];
      } else if (o) {                            // 남은 패 자리 정리(먹힌 패가 빠진 뒤에)
        pts = [{ t: 0, r: o.rect, rot: 0 }, { t: phaseB, r: o.rect, rot: 0 }, { t: phaseB + 380, r: c.rect, rot: 0 }];
      } else if (newMove) {                      // 그 밖의 새 패(조커 등): 더미에서
        const s = deckR || c.rect;
        pts = [{ t: 0, r: s, rot: 180 }, { t: T_FLIP_AT, r: s, rot: 180 }, { t: T_FLIP_AT + T_FLIP, r: c.rect, rot: 0 }];
        if (cap) { pts.push({ t: phaseB, r: c.rect, rot: 0 }); }
      } else return;
      // 시간이 같은 연속 점 방지
      for (let i = 1; i < pts.length; i++) if (pts[i].t <= pts[i - 1].t) pts[i].t = pts[i - 1].t + 1;
      fly(id, c.el, faceEl, pts);
    });
  }

  window.HwMotion = { snap, play };
})();
