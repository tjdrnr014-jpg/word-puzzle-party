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

  const SFX = {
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
    omok: ['오목!']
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
