// 게임 중 설명서와 한 줄 안내의 공용 틀. 내용은 게임마다 따로 넣어요 (오셀로·오목·빙고·숫자 타일 등은 guide.js).
(() => {
  let tab = 0;
  window.Manual = {
    // 판 아래 한 줄: [📖 설명서] + 지금 할 일. open 에는 설명서를 여는 속성을 넣는다 (예: 'data-b="sheet:how"')
    strip: (text, open, off) => `<div class="mn-strip${off ? ' off' : ''}"><button class="mn-b" ${open} aria-label="설명서 열기">📖 설명서</button>${off ? '' : `<p aria-live="polite"><span>${text || ''}</span></p>`}</div>`,
    // 설명서 본문. goal: 이기는 법 한 줄, tabs: [{ t: 탭 이름, h: HTML }]
    html({ goal, tabs }) {
      const on = Math.min(tab, tabs.length - 1);
      return `<div class="mn">${goal ? `<p class="mn-goal"><b>🏁 목표</b><span>${goal}</span></p>` : ''}<div class="mn-tabs" role="tablist">${tabs.map((x, i) => `<button role="tab" data-mn="${i}" class="${i === on ? 'on' : ''}">${x.t}</button>`).join('')}</div>${tabs.map((x, i) => `<div class="mn-pg${i === on ? ' on' : ''}">${x.h}</div>`).join('')}</div>`;
    },
    // 그림이 붙은 차례 목록. rows: [[그림 HTML, 제목, 설명], ...]
    steps: rows => `<ol class="mn-steps">${rows.map(([pic, t, d]) => `<li>${pic ? `<div class="mn-pic">${pic}</div>` : ''}<p><b>${t}</b>${d ? `<span>${d}</span>` : ''}</p></li>`).join('')}</ol>`,
    // 번호 없는 표. 카드 뜻이나 점수처럼 짧은 것을 늘어놓을 때
    table: rows => `<div class="mn-table">${rows.map(([pic, t, d]) => `<div><i>${pic}</i><p><b>${t}</b>${d ? `<span>${d}</span>` : ''}</p></div>`).join('')}</div>`,
    list: rows => `<ul class="mn-list">${rows.map(x => `<li>${x}</li>`).join('')}</ul>`,
    reset() { tab = 0; }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-mn]'); if (!b) return; e.stopPropagation(); tab = +b.dataset.mn; const m = b.closest('.mn');
    m.querySelectorAll('[data-mn]').forEach((x, i) => x.classList.toggle('on', i === tab)); m.querySelectorAll('.mn-pg').forEach((x, i) => x.classList.toggle('on', i === tab)); m.querySelector('.mn-pg.on').scrollTop = 0;
  }, true);
})();
