// 새 퍼즐의 입체 그림 뽑기: three를 깐 폴더에서  node make.js <three 폴더> <내보낼 폴더> [이름 일부]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), [, , lib, out, only] = process.argv;
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = u === '/' ? path.join(__dirname, 'scene.html') : path.join(lib, path.normalize(u)); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); s.end(b || ''); }); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.ready', null, { timeout: 30000 });
  for (const n of (await p.evaluate('names')).filter(n => !only || only.split(',').some(o => n.startsWith(o)))) { const u = await p.evaluate(n => shot(n, 288), n); fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); srv.close();
});
