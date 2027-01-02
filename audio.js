// 공통 효과음(Web Audio) 및 4종 캐릭터 음성 합성(TTS) 모듈
{
  const MUTE_KEY = 'nmpz:mute';
  let muted = false;
  try { muted = JSON.parse(localStorage.getItem(MUTE_KEY) || 'false') === true; } catch {}

  let ctx = null;
  function getCtx() {
    if (muted) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  }

  function unlock() {
    const c = getCtx();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    loadVoices();
  }
  window.addEventListener('pointerdown', unlock, { passive: true, once: false });

  function tone(freq, dur, type = 'sine', vol = 0.16, delay = 0, endFreq = null) {
    const c = getCtx(); if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.12, delay = 0, freq = 1800, q = 1.2) {
    const c = getCtx(); if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq, t0);
    flt.Q.setValueAtTime(q, t0);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // 두드리는 소리: 여러 높이의 짧은 울림을 겹쳐 나무·유리·돌의 느낌을 낸다 (세기가 바로 커졌다 사라진다)
  function ping(freq, dur, vol, delay = 0, type = 'sine') {
    const c = getCtx(); if (!c) return;
    const t0 = c.currentTime + delay, osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination); osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  const vary = (v, k = 0.12) => v * (1 + (Math.random() - 0.5) * 2 * k);
  function wood(f, vol, delay = 0) { // 나무끼리 "딱"
    f = vary(f); ping(f, 0.085, vol, delay); ping(f * 2.57, 0.05, vol * 0.55, delay); ping(f * 4.8, 0.028, vol * 0.3, delay);
    noise(0.014, vol * 0.9, delay, 3200, 0.8);
  }

  const SFX = {
    // ---- 윷놀이 ----
    yutRattle() { for (let i = 0; i < 5; i++) wood(1050 + i * 60, 0.07, i * 0.045); },
    yutWhoosh() { noise(0.28, 0.1, 0, 900, 0.7); noise(0.2, 0.06, 0.08, 1700, 0.9); },
    yutClack(v = 1) { wood(980, 0.3 * v); ping(vary(170), 0.1, 0.2 * v, 0.004, 'triangle'); },
    yutCall() { ping(587, 0.22, 0.12); ping(784, 0.3, 0.12, 0.09); },
    yutBig() { [523, 659, 784, 1047].forEach((f, i) => { ping(f, 0.4, 0.13, i * 0.08, 'triangle'); }); for (let i = 0; i < 3; i++) { ping(150, 0.22, 0.28, 0.02 + i * 0.16); noise(0.05, 0.12, 0.02 + i * 0.16, 420, 0.8); } },
    yutStep(i = 0) { wood(620 + Math.min(i, 5) * 45, 0.18); ping(210, 0.06, 0.16, 0, 'triangle'); },
    yutCarry() { wood(700, 0.2); wood(880, 0.2, 0.09); ping(988, 0.2, 0.09, 0.16); },
    yutCatch() { ping(110, 0.2, 0.34); noise(0.09, 0.24, 0, 700, 0.7); wood(760, 0.28, 0.02); tone(900, 0.32, 'triangle', 0.1, 0.1, 240); },
    yutGoal() { [784, 988, 1319, 1568].forEach((f, i) => ping(f, 0.32, 0.12, i * 0.07, 'triangle')); },
    // ---- 만칼라 ----
    beadScoop() { for (let i = 0; i < 4; i++) { ping(vary(3000, 0.2), 0.04, 0.05, i * 0.03); } noise(0.09, 0.05, 0, 2600, 1); },
    bead(store = false, i = 0) { // 유리구슬이 나무 구멍에 "톡"
      const f = vary(store ? 2300 : 2900, 0.1); ping(f, 0.075, 0.13); ping(f * 1.83, 0.045, 0.07); ping(f * 1.02, 0.04, 0.05, 0.055);
      ping(store ? 300 : 390, 0.07, 0.17, 0, 'triangle'); if (store) ping(1175, 0.25, 0.07, 0.03);
    },
    beadPour(n = 4) { for (let i = 0; i < Math.min(n, 10); i++) { const d = 0.16 + i * 0.03; ping(vary(2800, 0.18), 0.06, 0.1, d); ping(360, 0.05, 0.08, d, 'triangle'); } },
    beadAgain() { ping(1047, 0.18, 0.1, 0.08); ping(1568, 0.28, 0.1, 0.17); },
    // ---- 숫자 밀기 ----
    slide(k = 1, d = 0.13) { noise(d, 0.1, 0, 620, 0.8); noise(d * 0.8, 0.05, 0, 1500, 0.9); wood(560 + k * 30, 0.2, d); ping(180, 0.07, 0.18, d, 'triangle'); },
    slideOk() { ping(1175, 0.16, 0.07); ping(1568, 0.2, 0.05, 0.05); },
    slideNo() { ping(150, 0.07, 0.18, 0, 'triangle'); },
    // ---- 집 고치기 ----
    repair() { [0, 0.17, 0.34, 0.56].forEach((d, i) => { ping(i % 2 ? 250 : 210, 0.07, 0.3, d, 'triangle'); noise(0.04, 0.16, d, 2200, 0.9); }); [784, 988, 1175, 1568, 1976].forEach((f, i) => ping(f, 0.35, 0.08, 0.78 + i * 0.07)); },
    star() { [1319, 1760, 2637].forEach((f, i) => ping(f, 0.3, 0.1, i * 0.07)); },
    houseDone() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.22, 'triangle', 0.14, i * 0.13); ping(f * 2, 0.25, 0.05, i * 0.13); }); [1047, 1319, 1568].forEach(f => ping(f, 0.9, 0.08, 0.95)); },
    // ---- 나무 조각 맞추기 ----
    woodPick() { wood(820, 0.13); noise(0.05, 0.05, 0, 1400, 0.8); },
    woodBack() { wood(480, 0.13); },
    woodSet() { wood(640, 0.3); ping(165, 0.1, 0.28, 0, 'triangle'); ping(1319, 0.18, 0.05, 0.05); },
    // ---- 주차장 빼기 ----
    carGo(l = 2) { const f = l === 3 ? 62 : 88; tone(f, 0.5, 'sawtooth', 0.09, 0, f * 2.3); tone(f * 1.5, 0.45, 'triangle', 0.1, 0.02, f * 3); noise(0.45, 0.05, 0.05, 700, 0.6); if (l === 2) { ping(740, 0.07, 0.05); ping(930, 0.07, 0.05); } },
    carBump() { ping(85, 0.18, 0.4); noise(0.1, 0.28, 0, 900, 0.6); ping(vary(1700), 0.05, 0.1); tone(415, 0.16, 'square', 0.05, 0.12); tone(523, 0.16, 'square', 0.05, 0.12); },
    // ---- 공 색깔 맞추기 · 낱말 찾기 ----
    ballUp() { tone(520, 0.11, 'sine', 0.1, 0, 900); ping(1900, 0.06, 0.05, 0.05); },
    ball(c = 0) { const f = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319][c % 10] * 2; ping(f, 0.16, 0.12); ping(f * 2.01, 0.08, 0.05); ping(330, 0.05, 0.1, 0, 'triangle'); ping(f, 0.08, 0.05, 0.06); },
    ballDone() { [1047, 1319, 1568, 2093].forEach((f, i) => ping(f, 0.3, 0.09, i * 0.06)); ping(240, 0.08, 0.2, 0, 'triangle'); },
    wsTick(i = 0) { ping(620 + Math.min(i, 8) * 70, 0.05, 0.08); },
    wsFound(i = 1) { [0, 4, 7].forEach((k, j) => ping(587 * Math.pow(2, (k + Math.min(i, 10)) / 12), 0.22, 0.1, j * 0.07, 'triangle')); noise(0.12, 0.05, 0, 3800, 0.8); },
    // ---- 돌담길 ----
    hop() { tone(300, 0.1, 'sine', 0.1, 0, 520); },
    grass() { noise(0.07, 0.16, 0, 1500, 0.6); ping(130, 0.07, 0.2, 0, 'triangle'); },
    stone(i = 0) { noise(0.07, 0.3, 0, 520, 0.7); ping(vary(105), 0.12, 0.34); ping(vary(1250, 0.25), 0.02, 0.1); ping(vary(2100, 0.25), 0.012, 0.06); },
    // ---- 오목 · 오셀로 · 빙고 · 낱말 ----
    goStone() { ping(vary(1180, 0.05), 0.035, 0.24); ping(2450, 0.02, 0.13); ping(205, 0.13, 0.28, 0, 'triangle'); ping(410, 0.07, 0.1); noise(0.01, 0.2, 0, 4200, 0.8); },
    disc(i = 0) { ping(vary(760, 0.06), 0.04, 0.17, 0, 'triangle'); ping(1900, 0.02, 0.08); noise(0.02, 0.1, 0, 1700, 1); },
    discFlips(at) { for (const d of at.slice(0, 12)) { noise(0.022, 0.09, d, 2300, 1.2); ping(vary(880, 0.08), 0.035, 0.12, d + 0.02, 'triangle'); } },
    stamp() { noise(0.05, 0.2, 0, 380, 0.8); ping(140, 0.09, 0.26); ping(880, 0.12, 0.07, 0.04); },
    tile() { wood(1350, 0.13); ping(260, 0.06, 0.16, 0, 'triangle'); },
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, JSON.stringify(muted)); } catch {}
      if (muted && window.speechSynthesis) try { speechSynthesis.cancel(); } catch {}
      if (!muted) SFX.btn();
      return muted;
    },
    btn() { tone(620, 0.055, 'triangle', 0.11, 0, 740); },
    tick() { tone(880, 0.045, 'sine', 0.14, 0, 1080); tone(1240, 0.035, 'triangle', 0.06, 0.02); },
    clack() {
      // "착" 안착/착수음
      tone(210, 0.075, 'triangle', 0.24, 0, 88);
      noise(0.045, 0.18, 0, 1400, 1.8);
      tone(520, 0.03, 'sine', 0.08, 0, 310);
    },
    unplace() { tone(440, 0.075, 'sine', 0.11, 0, 260); },
    lift() { tone(420, 0.09, 'sine', 0.12, 0, 760); },
    flip() {
      noise(0.05, 0.11, 0, 2200, 1.4);
      tone(300, 0.06, 'triangle', 0.13, 0.02, 520);
    },
    // 메시지가 왔을 때: 게임 소리와 헷갈리지 않는 딩동 두 번
    msg() { [0, 0.42].forEach(d => { tone(1175, 0.2, 'sine', 0.34, d); tone(880, 0.32, 'sine', 0.34, d + 0.16); tone(2350, 0.12, 'triangle', 0.08, d); }); },
    correct() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, i * 0.075));
    },
    wrong() {
      tone(250, 0.16, 'sawtooth', 0.09, 0, 210);
      tone(190, 0.24, 'sawtooth', 0.09, 0.13, 145);
    },
    bingoPop() {
      // "뽕!" 통통 튀는 팝 소리
      tone(320, 0.14, 'sine', 0.22, 0, 920);
      tone(660, 0.11, 'triangle', 0.1, 0.05, 1180);
    },
    cardDeal() {
      // "샥" 카드 날아가는 소리
      noise(0.095, 0.16, 0, 2900, 1.1);
      tone(900, 0.05, 'sine', 0.03, 0, 1450);
    },
    cardLand() {
      // "착" 카드 바닥에 깔리는 소리
      noise(0.045, 0.17, 0, 1250, 1.6);
      tone(185, 0.055, 'triangle', 0.16, 0, 95);
    },
    chip() {
      tone(1900, 0.055, 'triangle', 0.09, 0, 1750);
      tone(2650, 0.07, 'sine', 0.07, 0.035, 2400);
    },
    hwatuSnap() {
      // 화투 "딱!" 소리
      noise(0.04, 0.24, 0, 1800, 2.0);
      tone(260, 0.06, 'square', 0.11, 0, 100);
      tone(720, 0.035, 'triangle', 0.09, 0, 280);
    },
    winFanfare() {
      // 승자 빵빠레
      const seq = [
        [523.25, 0.12, 0.0],
        [523.25, 0.12, 0.13],
        [523.25, 0.12, 0.26],
        [659.25, 0.22, 0.40],
        [783.99, 0.22, 0.62],
        [1046.5, 0.55, 0.86]
      ];
      seq.forEach(([f, d, t]) => {
        tone(f, d, 'triangle', 0.16, t);
        tone(f * 1.5, d * 0.9, 'sine', 0.07, t);
      });
      tone(523.25, 0.55, 'triangle', 0.11, 0.86);
      tone(659.25, 0.55, 'triangle', 0.1, 0.86);
      // 반짝임 차임
      [1318.5, 1567.98, 2093].forEach((f, i) => tone(f, 0.24, 'sine', 0.06, 0.95 + i * 0.08));
    },
    loseSound() {
      // 패자 좌절 소리
      tone(392, 0.26, 'sawtooth', 0.08, 0.0, 380);
      tone(370, 0.26, 'sawtooth', 0.08, 0.28, 355);
      tone(349, 0.28, 'sawtooth', 0.08, 0.56, 330);
      tone(330, 0.62, 'sawtooth', 0.09, 0.86, 210);
    },
    drawSound() {
      tone(440, 0.2, 'triangle', 0.12, 0);
      tone(440, 0.25, 'triangle', 0.12, 0.22, 392);
    },
    dealBurst(count = 4, gap = 90) {
      for (let i = 0; i < count; i++) {
        setTimeout(() => SFX.cardDeal(), i * gap);
        setTimeout(() => SFX.cardLand(), i * gap + 180);
      }
    }
  };

  // ---------- 4종 캐릭터 음성 합성 (TTS) ----------
  const PROFILES = [
    // 캐릭터 0: 명랑하고 활발한 톤
    { label: '명랑', pitch: 1.28, rate: 1.08, greet: '안녕! 가보자!' },
    // 캐릭터 1: 듬직하고 낮은 톤
    { label: '듬직', pitch: 0.76, rate: 0.94, greet: '좋아, 맡겨 줘!' },
    // 캐릭터 2: 귀엽고 통통 튀는 하이톤
    { label: '귀염', pitch: 1.48, rate: 1.14, greet: '반가워! 신나!' },
    // 캐릭터 3: 차분하고 여유로운 중저음
    { label: '차분', pitch: 0.96, rate: 0.98, greet: '잘 부탁해.' }
  ];

  let koVoices = [];
  function loadVoices() {
    try {
      if (!window.speechSynthesis) return;
      const all = speechSynthesis.getVoices() || [];
      koVoices = all.filter(v => /^ko([-_]|$)/i.test(v.lang));
    } catch {}
  }
  if (window.speechSynthesis) {
    loadVoices();
    try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch {}
  }

  let lastSpoke = 0;
  function speak(text, charIdx = 0, opts = {}) {
    if (muted || !window.speechSynthesis || !text) return;
    const now = Date.now();
    if (!opts.force && now - lastSpoke < 120) return;
    lastSpoke = now;
    try {
      if (opts.interrupt !== false) speechSynthesis.cancel();
      const idx = ((charIdx | 0) % 4 + 4) % 4;
      const pf = PROFILES[idx];
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'ko-KR';
      if (koVoices.length) u.voice = koVoices[idx % koVoices.length];
      u.pitch = Math.max(0.5, Math.min(2, pf.pitch + (opts.pitchDelta || 0)));
      u.rate = Math.max(0.6, Math.min(1.6, pf.rate + (opts.rateDelta || 0)));
      u.volume = opts.volume != null ? opts.volume : 0.9;
      speechSynthesis.speak(u);
    } catch {}
  }

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const LINES = {
    greet: c => [PROFILES[((c | 0) % 4 + 4) % 4].greet],
    correct: ['정답!', '좋았어!', '맞았다!', '오예!'],
    wrong: ['어라?', '아쉽다!', '틀렸네!'],
    hint: ['힌트!'],
    win: ['이겼다! 야호!', '승리! 최고야!', '우와, 내가 이겼어!'],
    lose: ['아깝다…', '으앙, 졌어…', '다음엔 이길 거야!'],
    draw: ['비겼네!'],
    check: ['체엑!', '첵!'],
    call: ['코올!', '콜!'],
    half: ['하압!', '합!'],
    full: ['푸울!', '풀!'],
    fold: ['따아이!', '따이!'],
    go: ['고!'],
    stop: ['스톱!'],
    jjok: ['쪽!'],
    ttadak: ['따닥!'],
    sseul: ['쓸!'],
    ppeok: ['뻑!'],
    shake: ['흔들기!'],
    chongtong: ['총통!'],
    joker: ['조커!'],
    steal4: ['네 장 먹기!'],
    pass: ['패스!'],
    omok: ['오목!'],
    yut1: ['도!'], yut2: ['개!'], yut3: ['걸!'], yut4: ['윷이다!'], yut5: ['모다!'], yut6: ['빽도…'], ycatch: ['잡았다!']
  };

  const VOICE = {
    profiles: PROFILES,
    speak,
    say(kind, charIdx = 0, extra) {
      if (kind === 'greet') return speak(PROFILES[((charIdx | 0) % 4 + 4) % 4].greet, charIdx, { force: true });
      if (kind === 'go' && extra) return speak(`${extra}고!`, charIdx, { force: true, pitchDelta: 0.08 });
      if (kind === 'bingo' && extra) return speak(`${extra}!`, charIdx, { force: true, pitchDelta: 0.06 });
      const arr = LINES[kind];
      if (!arr) return;
      const rateDelta = kind === 'fold' || kind === 'lose' ? -0.14 : (kind === 'check' || kind === 'half' || kind === 'full' || kind === 'call' ? -0.12 : 0);
      const pitchDelta = kind === 'lose' ? -0.12 : kind === 'win' ? 0.1 : 0;
      speak(pick(arr), charIdx, { force: true, rateDelta, pitchDelta });
    },
    bet(act, charIdx = 0) {
      if (act === '체크') return VOICE.say('check', charIdx);
      if (act === '콜') return VOICE.say('call', charIdx);
      if (act === '하프') return VOICE.say('half', charIdx);
      if (act === '풀') return VOICE.say('full', charIdx);
      if (act === '다이') return VOICE.say('fold', charIdx);
    }
  };

  window.SFX = SFX;
  window.VOICE = VOICE;
}
