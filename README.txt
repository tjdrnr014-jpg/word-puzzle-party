낱말 퍼즐 파티 - 캐릭터 두더지 잡기 2차 개발 5단계

적용:
1) 기존 프로젝트 폴더를 백업합니다.
2) ZIP 안의 word-puzzle-party-main 폴더 내용을 기존 프로젝트 폴더에 덮어씁니다.
3) Firebase를 사용한다면 database.rules.json의 규칙을 Firebase Realtime Database Rules에 반영합니다.
4) 두 기기에서 같은 방으로 접속해 캐릭터 잡기, 망태기 애니메이션, 재등장, 점수 동기화를 확인합니다.

이번 단계:
- 최대 9개 구멍에서 최대 9개 캐릭터 동시 등장
- 같은 캐릭터 여러 개 동시 등장 가능
- 잡은 캐릭터가 구멍에서 플레이어별 망태기로 날아가는 애니메이션
- 2인 모드에서 잡힌 캐릭터는 약 1.1초 뒤 다시 등장
- 서비스 워커 캐시 np-party-v8

자세한 변경 이력과 남은 작업은 Mole-Game-Handoff.md를 확인하세요.

검증:
- game.js, minigames.js, mqtt-room.js, firebase-room.js JavaScript 문법 검사 통과
- database.rules.json JSON 파싱 검사 통과
- 실제 MQTT/Firebase 다중 기기 플레이 테스트는 별도 확인 필요
