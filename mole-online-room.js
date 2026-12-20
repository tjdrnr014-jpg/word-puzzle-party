/*
 * 두더지 잡기 온라인 방 어댑터 - 5단계
 *
 * 기존 game.js의 O.room 인터페이스를 그대로 활용하도록 설계한 어댑터.
 * MQTT/Firebase provider 모두 room.presence(payload), room.onPeers(cb)를 제공한다.
 *
 * 주의: game.js의 O는 IIFE 내부 변수이므로 이 모듈에서 직접 접근하지 않습니다.
 * 게임 통합부에서 room / peers / 내 슬롯을 명시적으로 전달해야 합니다.
 */
(function(root){
  'use strict';
  const CORE=()=>root.MoleOnlineCore;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const safe=(v,max=6000)=>JSON.stringify(v).length<=max;

  function create({room, getPeers, getSelf, onState, onError}={}){
    if(!room||typeof room.presence!=='function'||typeof room.onPeers!=='function')
      throw new Error('기존 온라인 room 객체가 필요합니다.');
    if(typeof getPeers!=='function'||typeof getSelf!=='function')
      throw new Error('getPeers와 getSelf 콜백이 필요합니다.');
    let state=null, closed=false, lastGid='', unsubscribe=null;
    const emit=()=>{if(!closed&&typeof onState==='function')onState(state?clone(state):null);};
    const publish=extra=>{
      if(closed)return;
      const self=getSelf()||{};
      const payload=Object.assign({},self,{mole:extra||null});
      Promise.resolve(room.presence(payload)).catch(e=>onError&&onError(e));
    };
    const read=()=>{
      const peers=(getPeers()||[]).filter(p=>p&&!p.sameTab&&p.presence);
      const self=getSelf()||{};
      return peers.concat([{sameTab:true,presence:self}]);
    };
    function ingest(){
      if(closed)return;
      const rows=read();
      const host=rows.find(p=>p.presence&&p.presence.h&&p.presence.mole&&p.presence.mole.kind==='snapshot');
      if(!host)return;
      const snap=host.presence.mole.state;
      const C=CORE();
      if(!C||!C.validateSnapshot(snap,snap&&snap.gid))return;
      if(snap.gid===lastGid&&state&&snap.seq<state.seq)return;
      lastGid=snap.gid; state=clone(snap); emit();
    }
    function start({gid,hostSlot,players,duration}={}){
      const self=getSelf()||{};
      if(!self.h||self.s!==hostSlot)throw new Error('방장만 온라인 경기를 시작할 수 있습니다.');
      state=CORE().createSession({gid,hostSlot,players,startedAt:Date.now(),duration});
      lastGid=gid; publish({kind:'snapshot',state}); emit(); return clone(state);
    }
    function hostUpdate(next){
      const self=getSelf()||{};
      if(!state||!self.h||self.s!==state.hostSlot)throw new Error('방장 상태에서만 게임 상태를 갱신할 수 있습니다.');
      if(!safe(next))throw new Error('전송할 게임 데이터가 너무 큽니다.');
      state=next; publish({kind:'snapshot',state}); emit(); return clone(state);
    }
    function hit({spawnId,actionId}={}){
      const self=getSelf()||{};
      if(!state||!state.players.some(p=>p.slot===self.s))return false;
      // 클릭 의도만 제출합니다. 최종 점수 판정은 방장 측에서 처리해야 합니다.
      publish({kind:'hit-request',gid:state.gid,spawnId,slot:self.s,actionId:String(actionId||'').slice(0,32),at:Date.now()});
      return true;
    }
    function onHostPeerUpdate(){
      if(closed||!state)return;
      const self=getSelf()||{};
      if(!self.h||self.s!==state.hostSlot)return;
      const requests=read().map(p=>p.presence&&p.presence.mole).filter(m=>
        m&&m.kind==='hit-request'&&m.gid===state.gid&&m.spawnId&&Number.isInteger(m.slot));
      // 요청 큐의 실제 중복/순서 판정은 게임 통합 코드에서 원자적으로 수행.
      if(requests.length&&typeof onError==='function')
        onError(new Error('클릭 요청이 도착했습니다. 통합부에서 방장 권한으로 검증해야 합니다.'));
    }
    room.onPeers(()=>{ingest();onHostPeerUpdate();},e=>onError&&onError(e));
    function close(){closed=true;state=null;}
    return Object.freeze({start,hostUpdate,hit,getState:()=>state?clone(state):null,close});
  }
  root.MoleOnlineRoom=Object.freeze({create});
})(window);
