/* 
 * 두더지 잡기 온라인 게임 코어 - 4단계
 * 기존 game.js의 O.room / presence에 연결하기 위한 네트워크 독립 로직.
 * 이 파일 자체는 Firebase/MQTT에 접속하지 않습니다.
 */
(function (root) {
  'use strict';

  const VERSION = 1;
  const MAX_PLAYERS = 4;
  const ROUND_MS = 60000;
  const TYPES = Object.freeze({
    normal:  { points: 1, label: '일반', icon: '🙂' },
    bonus:   { points: 3, label: '보너스', icon: '⭐' },
    hazard:  { points: -2, label: '방해', icon: '💣' }
  });

  const validSlot = n => Number.isInteger(n) && n >= 0 && n < MAX_PLAYERS;
  const validChar = n => Number.isInteger(n) && n >= 0 && n < 4;
  const validId = s => typeof s === 'string' && /^[a-z0-9_-]{1,32}$/i.test(s);

  function createSession({ gid, hostSlot, players, startedAt, duration = ROUND_MS }) {
    if (!validId(gid)) throw new Error('유효하지 않은 게임 ID입니다.');
    if (!validSlot(hostSlot)) throw new Error('방장 슬롯이 올바르지 않습니다.');
    const clean = (players || []).filter(p =>
      p && validSlot(p.slot) && validChar(p.char) &&
      typeof p.name === 'string'
    ).slice(0, MAX_PLAYERS).map(p => ({
      slot: p.slot, char: p.char, name: p.name.slice(0, 8),
      score: 0, hits: 0, misses: 0, active: true
    }));
    if (clean.length < 2) throw new Error('온라인 두더지 잡기는 2명 이상 필요합니다.');
    if (!clean.some(p => p.slot === hostSlot)) throw new Error('방장이 참가자 목록에 없습니다.');
    return {
      v: VERSION, gid, hostSlot,
      startedAt: Number.isFinite(startedAt) ? startedAt : Date.now(),
      duration: Math.max(15000, Math.min(180000, duration)),
      seq: 0, spawn: null, players: clean, over: false, endedAt: 0
    };
  }

  function clone(s) { return JSON.parse(JSON.stringify(s)); }

  function spawn(state, { now = Date.now(), hole, type, char, spawnId } = {}) {
    if (!state || state.over) return null;
    if (!Number.isInteger(hole) || hole < 0 || hole > 8) throw new Error('구멍 번호는 0~8이어야 합니다.');
    if (!Object.prototype.hasOwnProperty.call(TYPES, type)) throw new Error('캐릭터 종류가 올바르지 않습니다.');
    if (!validChar(char)) throw new Error('캐릭터 번호가 올바르지 않습니다.');
    const next = clone(state);
    next.seq += 1;
    next.spawn = {
      id: validId(spawnId) ? spawnId : `${state.gid}_${next.seq}`,
      seq: next.seq, hole, type, char,
      at: now, expiresAt: now + 1250, claimedBy: null
    };
    return next;
  }

  function hit(state, { spawnId, slot, now = Date.now(), actionId } = {}) {
    if (!state || state.over || !validSlot(slot) || !validId(spawnId)) return { state, accepted: false, reason: 'invalid' };
    const current = state.spawn;
    if (!current || current.id !== spawnId || current.claimedBy !== null || now > current.expiresAt) {
      return { state, accepted: false, reason: 'expired-or-claimed' };
    }
    const player = state.players.find(p => p.slot === slot && p.active);
    if (!player) return { state, accepted: false, reason: 'not-player' };
    const next = clone(state);
    const target = next.players.find(p => p.slot === slot);
    const points = TYPES[current.type].points;
    target.score = Math.max(0, target.score + points);
    target.hits += 1;
    next.spawn.claimedBy = slot;
    next.spawn.actionId = validId(actionId) ? actionId : '';
    return { state: next, accepted: true, slot, points, score: target.score };
  }

  function expire(state, now = Date.now()) {
    if (!state || state.over || !state.spawn || state.spawn.claimedBy !== null || now <= state.spawn.expiresAt) return state;
    const next = clone(state);
    next.spawn = null;
    return next;
  }

  function finish(state, now = Date.now()) {
    if (!state || state.over) return state;
    const next = clone(state);
    next.over = true;
    next.endedAt = now;
    next.spawn = null;
    return next;
  }

  function ranking(state) {
    return (state?.players || []).slice().sort((a, b) =>
      b.score - a.score || b.hits - a.hits || a.slot - b.slot
    ).map((p, i) => ({ rank: i + 1, slot: p.slot, char: p.char, name: p.name, score: p.score, hits: p.hits }));
  }

  function validateSnapshot(s, expectedGid) {
    if (!s || s.v !== VERSION || !validId(s.gid) || s.gid !== expectedGid ||
        !Array.isArray(s.players) || s.players.length < 2 || s.players.length > MAX_PLAYERS) return false;
    if (s.spawn && (!validId(s.spawn.id) || !Number.isInteger(s.spawn.hole) || s.spawn.hole < 0 || s.spawn.hole > 8 ||
        !Object.prototype.hasOwnProperty.call(TYPES, s.spawn.type) || !validChar(s.spawn.char))) return false;
    return s.players.every(p => validSlot(p.slot) && validChar(p.char) && Number.isFinite(p.score));
  }

  root.MoleOnlineCore = Object.freeze({
    VERSION, MAX_PLAYERS, ROUND_MS, TYPES,
    createSession, spawn, hit, expire, finish, ranking, validateSnapshot
  });
})(window);
