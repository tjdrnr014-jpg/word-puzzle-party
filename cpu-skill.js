// 컴퓨터 상대의 실력: 판마다, 상대마다 고수와 달인 가운데 하나로 정해진다.
// 판 번호(gid)와 자리 번호로 정하므로 모든 기기에서 같고 따로 주고받지 않는다.
// 단계 지도와 연승 도전은 차례로 세지는 놀이라 쓰지 않는다 (상대 실력이 단계에 적힌 대로).
(function (root) {
  function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return (h ^ h >>> 15) >>> 0; }
  const isCpu = s => s >= 90, NAME = ['고수', '달인'];
  const top = (gid, slot) => hash(gid + '/' + slot) >>> 7 & 1; // 0 고수, 1 달인
  const four = (gid, slot) => 3 + top(gid, slot); // 네 단계로 된 게임에서
  const ten = (gid, slot) => top(gid, slot) ? 10 : 8; // 열 단계로 된 게임에서
  const best = (gid, pl, f) => Math.max(...pl.filter(isCpu).map(s => f(gid, s)));
  // "🎲 달인 민수·서연 / 고수 지훈"
  function text(gid, pl, nameOf) { const l = pl.filter(isCpu); return l.length ? '🎲 ' + [1, 0].map(k => [k, l.filter(s => top(gid, s) === k)]).filter(x => x[1].length).map(([k, x]) => `${NAME[k]} ${x.map(nameOf).join('·')}`).join(' / ') : ''; }
  const NOTE = '컴퓨터는 판마다 고수·달인 랜덤';
  const tell = (toast, gid, pl, nameOf) => { const t = text(gid, pl, nameOf); if (t) toast(t); }; // 판을 시작할 때 한 번 알린다
  const count = (gid, pl) => [1, 0].map(k => [NAME[k], pl.filter(s => isCpu(s) && top(gid, s) === k).length]).filter(x => x[1]).map(x => `${x[0]} ${x[1]}명`).join(' · ');
  root.CPU = { tell, count, top, four, ten, best, text, NOTE, NAME };
})(typeof window === 'undefined' ? globalThis : window);
