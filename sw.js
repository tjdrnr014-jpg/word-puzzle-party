// 간단한 서비스 워커: PWA 설치(바탕화면 아이콘) 및 기본 캐시 지원
const CACHE = 'np-party-v68';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './account.js',
  './account.css',
  './audio.js',
  './economy.js',
  './cpu-skill.js',
  './pot.js',
  './minigames.js',
  './cards.js',
  './hwatu-fx.js',
  './tile-art.js',
  './hwatu-motion.js',
  './words.js',
  './clues.js',
  './quiz-extra.js',
  './quiz-spell.js',
  './quiz.js',
  './quiz-meta.js',
  './quiz-ui.js',
  './quiz.css',
  './chain-words.txt',
  './trip.js',
  './trip-art.js',
  './trip-meta.js',
  './trip-ui.js',
  './trip.css',
  './duel.js',
  './duel-puzzles.js',
  './bingo-core.js',
  './club-meta.js',
  './club-bingo.js',
  './poker-core.js',
  './poker-solo.js',
  './club-poker.js',
  './poker.css',
  './numt-core.js',
  './party-core.js',
  './table-meta.js',
  './club-table.js',
  './numt-ui.js',
  './party-ui.js',
  './table.css',
  './manual.js',
  './guide.js',
  './manual.css',
  './club-ui.js',
  './club.css',
  './whack.js',
  './whack-art.js',
  './whack-meta.js',
  './whack-ui.js',
  './whack.css',
  './bishi.js',
  './bishi-art.js',
  './bishi-meta.js',
  './bishi-ui.js',
  './bishi.css',
  './land.js',
  './land-art.js',
  './land-scene.js',
  './land-meta.js',
  './land-ui.js',
  './land.css',
  './spot-pics.js',
  './spot.js',
  './spot-ui.js',
  './spot.css',
  './boardgames.js',
  './boardfx.js',
  './race.js',
  './race-balls.js',
  './race-wood.js',
  './race-cars.js',
  './race-kit.js',
  './race-bank.js',
  './race-paper.js',
  './race-mouse.js',
  './race-garden.js',
  './race-golf.js',
  './race-rescue.js',
  './board.css',
  './puzzle.css',
  './img/puzzle/amb.webp',
  './img/puzzle/asphalt.webp',
  './img/puzzle/brickh.webp',
  './img/puzzle/brickv.webp',
  './img/puzzle/carh.webp',
  './img/puzzle/carv.webp',
  './img/puzzle/cell-dark.webp',
  './img/puzzle/cell-light.webp',
  './img/puzzle/cube.webp',
  './img/puzzle/felt.webp',
  './img/puzzle/lawn.webp',
  './img/puzzle/lawn2.webp',
  './img/puzzle/moss.webp',
  './img/puzzle/moss2.webp',
  './img/puzzle/oak.webp',
  './img/puzzle/paper.webp',
  './img/puzzle/road.webp',
  './img/puzzle/thing.webp',
  './img/puzzle/truckh.webp',
  './img/puzzle/truckv.webp',
  './img/puzzle/wood.webp',
  './house-art.js',
  './house-list.js',
  './house.js',
  './house.css',
  './places.css',
  './pets.js',
  './avatar.js',
  './look.js',
  './look.css',
  './friends.js',
  './news.js',
  './talk.js',
  './push.js',
  './talk.css',
  './voice-chat.js',
  './voice-chat.css',
  './look-pics.js',
  './look-send.js',
  './character-photo.js',
  './character.html',
  './character.js',
  './character.css',
  './character.json',
  './clothes/dress.webp',
  './clothes/suit.webp',
  './clothes/coat.webp',
  './faces/0-0.webp',
  './faces/0-1.webp',
  './faces/0-2.webp',
  './faces/0-3.webp',
  './faces/1-0.webp',
  './faces/1-1.webp',
  './faces/1-2.webp',
  './faces/1-3.webp',
  './faces/2-0.webp',
  './faces/2-1.webp',
  './faces/2-2.webp',
  './faces/2-3.webp',
  './faces/3-0.webp',
  './faces/3-1.webp',
  './faces/3-2.webp',
  './faces/3-3.webp',
  './game.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 휴대폰·컴퓨터 알림을 누르면 열려 있는 화면으로 가서 그 메시지를 연다 (talk.js)
// 알림 서버(push-server.js)가 보낸 알림. 앱이 닫혀 있어도 온다
self.addEventListener('push', e => {
  let m; try { m = e.data.json(); } catch { m = null; }
  m = m || { h: '우리의 게임', b: '새 알림이 있어요', go: 'msg' };
  e.waitUntil(self.registration.showNotification(String(m.h), { body: String(m.b || ''), icon: 'img/icon-192.png', tag: 'np-' + m.go, renotify: true, vibrate: [80, 60, 80], data: { go: m.go } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = e.notification.data && e.notification.data.go;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus().then(c => c.postMessage({ np: 'open', go })) : self.clients.openWindow(go ? './?open=' + encodeURIComponent(go) : './')));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  // 화면과 코드는 브라우저에 남은 옛 파일을 쓰지 않고 새것인지 늘 확인한다 (그림·소리는 그대로)
  const fresh = e.request.mode === 'navigate' || e.request.destination === 'script' || e.request.destination === 'style';
  e.respondWith(
    (fresh ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then(res => {
      if (res && res.status === 200) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
