# AI 인수인계 - 캐릭터 두더지 잡기 통합 (10단계)

## 기준 프로젝트
사용자가 올린 `word-puzzle-party-main.zip`을 기준으로 수정한 통합본. 기존 GitHub 원본에 직접 push/commit하지 않았다.

## 핵심 기능
- 기존 프로필 캐릭터를 사용 (`img/emo/{캐릭터번호}-4.webp`)
- 2~4명 온라인 실시간 대결, 60초
- 일반 +1, 보너스 +3, 방해 -2 (최저 0)
- 방장이 등장/점수/종료를 판정하고 상태를 presence로 동기화
- 선착순 1회만 점수 반영, 최종 순위 표시

## 누적 변경 파일
- `game.js`: 두더지 잡기 게임 상태/화면/점수/방장 처리, `mole.hit` 이벤트 수신, 실제 참가자 peer와 presence slot 검증, 방장 이탈 후 새 방장이 선출되면 진행 중 판을 중단하고 대기실로 복귀
- `minigames.js`: `MG.games.mole` 등록
- `index.html`: 게임 UI 스타일 및 설명
- `mqtt-room.js`: 기존 room 이벤트 API (`emit`/`on`) 제공 (이 통합본에서 파일 변경 여부 확인 필요)
- `firebase-room.js`: Firebase 이벤트 API, 이벤트 TTL 검사 및 이벤트 노드 15초 후 삭제, 재접속 시 오래된 이벤트 정리
- `database.rules.json`: Firebase events 경로 규칙과 `at` 인덱스
- `sw.js`: 캐시 버전 `np-party-v4`

## 9단계
- 클릭 요청을 `room.emit({type:'mole.hit', data:{gid,spawnId}})`로 송신
- 방장은 이벤트의 `from` peer가 현재 참가자와 일치하는지 확인하고 슬롯은 presence에서 확인
- 게임 ID/spawn ID/만료/중복 검증
- Firebase 사용 시 `database.rules.json`을 Realtime Database Rules에 반영해야 함

## 10단계 변경
1. `onPeersUpdate()`에서 이전 host 상태를 기억한다.
2. 진행 중 방장이 이탈하고 새 방장이 선출되면 새 방장은 기존 판을 이어받지 않고 `O.mole`, 클릭 상태 및 타이머를 초기화한다.
3. 새 방장은 `pushPresence()`로 `ms:null`을 게시한다. 나머지 참가자는 이를 받아 대기실로 돌아간다.
4. Firebase 이벤트는 15초 TTL을 적용한다. 이벤트 수신 시 `at`이 TTL 안에 있는지 확인하고, 발신 이벤트 노드는 15초 뒤 삭제한다.
5. Firebase 재접속 시 15초보다 오래된 이벤트 노드를 정리하며 `events.at` 인덱스를 추가했다.
6. 서비스 워커 캐시를 `np-party-v4`로 올렸다.

## 검증
- `node --check game.js`
- `node --check minigames.js`
- `node --check mqtt-room.js`
- `node --check firebase-room.js`
- `python -m json.tool database.rules.json`
- 위 정적 문법/JSON 검사는 통과.
- 실제 브라우저 및 MQTT/Firebase 2~4대 다중 기기 테스트는 수행하지 않았다.

## 설치
1. 기존 프로젝트를 백업한다.
2. ZIP 안의 `word-puzzle-party-main` 폴더 내용을 기존 프로젝트 폴더에 덮어쓴다.
3. Firebase를 사용하면 `database.rules.json` 내용을 Firebase Realtime Database Rules에 반영한다.
4. 두 기기 이상으로 같은 방에 접속해 시작/클릭/점수/방장 이탈을 테스트한다.

## 남은 작업
- 서로 다른 기기 2~4대로 MQTT 및 Firebase 실전 테스트
- 방장 이탈/재선출 시나리오에서 모든 클라이언트가 대기실로 복귀하는지 확인
- Firebase rules 실제 배포 후 이벤트 생성/삭제 권한 확인
- 연결이 끊겼다가 복구될 때 게임 상태 처리 검토
- 사용자가 승인하면 GitHub에 반영 (현재 자동 push하지 않음)

## 알려진 제한
- MQTT QoS 1은 전달 중복 가능성이 있어 앱의 spawn 검증/첫 유효 클릭 처리에 의존한다.
- 이벤트의 `from`은 클라이언트가 생성하는 식별자이므로 인증된 사용자 신원 증명은 아니다. 이 게임은 로그인 없는 공개 방 구조이며 치트 방지를 위한 강한 보안은 제공하지 않는다.
- Firebase TTL은 클라이언트 정리 방식이므로 모든 클라이언트가 장시간 종료된 경우 오래된 노드가 남을 수 있다. 재접속 시 오래된 노드를 정리한다.
- 실제 다중 기기 네트워크 검증은 미실행이다.
