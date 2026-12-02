// COURT CLASH screenshot tool (fresh): serves game/ locally, drives the real
// game in Playwright Chromium (SwiftShader WebGL), captures 1280x720 JPEGs.
// Usage: node tools/shots.mjs [--playtest] [--out screenshots]
// Reads presets from shots.json next to the repo root.
import { createRequire } from 'node:module';
import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/shots-tool/node_modules/playwright-core');

const here = fileURLToPath(new URL('..', import.meta.url));
const root = resolve(here);
const gameDir = join(root, 'game');
const shotsJson = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const args = process.argv.slice(2);
const playtest = args.includes('--playtest');
const outDir = join(root, args.includes('--out') ? args[args.indexOf('--out') + 1] : 'screenshots');
mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  return new Promise((resolveServer) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      const path = join(gameDir, url === '/' ? 'index.html' : url);
      if (!path.startsWith(gameDir) || !existsSync(path) || !statSync(path).isFile()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
      createReadStream(path).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolveServer({ server, port: server.address().port }));
  });
}

async function shoot(page, url, name) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  let buf = await page.screenshot({ type: 'jpeg', quality: 85 });
  if (buf.length > 262144) buf = await page.screenshot({ type: 'jpeg', quality: 68 });
  const out = join(outDir, name);
  writeFileSync(out, buf);
  const state = await page.evaluate(() => window.__game.state());
  return { file: name, bytes: buf.length, state, errors };
}

const { server, port } = await serve();
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-gpu-sandbox'],
});
const results = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  for (const shot of shotsJson) {
    const url = `http://127.0.0.1:${port}/index.html${shot.query}`;
    results.push(await shoot(page, url, shot.name));
    console.log(`shot ${shot.name}: ${results.at(-1).bytes} bytes, errors=${results.at(-1).errors.length}`);
  }
  if (playtest) {
    // Real-input playthrough: title -> start -> move -> shoot -> state.
    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 30000 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(900); await page.keyboard.up('KeyD');
    await page.keyboard.down('KeyW'); await page.waitForTimeout(500); await page.keyboard.up('KeyW');
    await page.keyboard.press('Space');
    await page.waitForTimeout(1200);
    const st1 = await page.evaluate(() => window.__game.state());
    console.log('playtest after move+shoot:', JSON.stringify(st1));
    // Force the end screen via staging and confirm it renders with a score.
    await page.evaluate(() => window.__game.stageShot('end'));
    await page.waitForTimeout(600);
    const st2 = await page.evaluate(() => window.__game.state());
    console.log('playtest end screen:', JSON.stringify(st2));
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(400);
    const st3 = await page.evaluate(() => window.__game.state());
    console.log('playtest after restart:', JSON.stringify(st3));
    if (st1.state !== 'play') throw new Error('playtest: game did not enter play state');
    if (st2.state !== 'over' || st2.score !== 47) throw new Error('playtest: end screen wrong');
    if (st3.state !== 'play' || st3.score !== 0) throw new Error('playtest: restart failed');
    console.log('PLAYTEST OK');
  }
} finally {
  await browser.close();
  server.close();
}
const bad = results.filter((r) => r.errors.length > 0 || r.bytes > 262144);
if (bad.length > 0) {
  console.error('SHOTS WITH PROBLEMS:', JSON.stringify(bad, null, 2));
  process.exitCode = 1;
} else {
  console.log(`ALL ${results.length} SHOTS OK, 0 console errors`);
}
