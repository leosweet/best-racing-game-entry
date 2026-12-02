// Real playthrough test: drive EMBER CIRCUIT with the keyboard like a player
// would, and check the race actually progresses (laps, gates, speed).
// The driver steers from the car's position against the track centreline,
// using only the keys a player has. Usage: node tools/playthrough.mjs [port]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { CENTRELINE, SAMPLE_COUNT, nearestSample } from '../game/src/track.js';

const ENTRY = '/home/hatch/workspace/makefun/best-racing-game-entry';
const PORT = Number(process.argv[2] ?? 8095);

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ENTRY, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
server.stdout.on('data', (chunk) => { serverLog += chunk; });
server.stderr.on('data', (chunk) => { serverLog += chunk; });

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/`);
      if (response.ok) return;
    } catch { /* not up yet */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`server did not come up on ${PORT}: ${serverLog}`);
}

const failures = [];
try {
  await waitForServer();
  const browser = await chromium.launch({
    executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const read = () => page.evaluate(() => window.__emberState());
  let s = await read();
  console.log('title:', JSON.stringify(s));
  if (s.screen !== 'title') failures.push(`expected title screen, got ${s.screen}`);

  // Start the race.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(4200); // 3 s countdown + GO
  s = await read();
  console.log('after countdown:', JSON.stringify(s));
  if (s.screen !== 'play') failures.push(`expected play after countdown, got ${s.screen}`);

  // Drive: hold throttle, steer by reading the car's heading error is not
  // exposed, so steer with a simple rhythm that follows the loop's corners.
  await page.keyboard.down('ArrowUp');
  const t0 = Date.now();
  let steering = null; // 'left' | 'right' | null: key currently held
  async function setSteer(want) {
    if (want === steering) return;
    if (steering === 'left') await page.keyboard.up('ArrowLeft');
    if (steering === 'right') await page.keyboard.up('ArrowRight');
    steering = want;
    if (want === 'left') await page.keyboard.down('ArrowLeft');
    if (want === 'right') await page.keyboard.down('ArrowRight');
  }
  while (Date.now() - t0 < 45000) {
    s = await read();
    const { index } = nearestSample(s.x, s.y);
    const ahead = CENTRELINE.samples[(index + 30) % SAMPLE_COUNT];
    const want = Math.atan2(ahead[1] - s.y, ahead[0] - s.x);
    let diff = want - s.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    await setSteer(diff > 0.12 ? 'right' : diff < -0.12 ? 'left' : null);
    await page.waitForTimeout(100);
    if (s.lap >= 2) break;
  }
  await setSteer(null);
  await page.keyboard.up('ArrowUp');
  s = await read();
  console.log('after driving:', JSON.stringify(s));
  if (s.lap < 2) failures.push(`keyboard driving did not complete lap 1: lap ${s.lap}, gate ${s.nextGate}`);
  await page.screenshot({ path: `${ENTRY}/tools/playthrough-midrace.jpg`, type: 'jpeg', quality: 85 });

  // Pause / resume.
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  s = await read();
  console.log('paused:', JSON.stringify(s));
  if (s.screen !== 'paused') failures.push(`expected paused, got ${s.screen}`);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  s = await read();
  if (s.screen !== 'play') failures.push(`expected play after resume, got ${s.screen}`);

  // Restart.
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  s = await read();
  console.log('after restart:', JSON.stringify(s));
  if (s.screen !== 'countdown') failures.push(`expected countdown after R, got ${s.screen}`);

  console.log(`console errors: ${consoleErrors.length}`);
  for (const error of consoleErrors) console.log(`  CONSOLE: ${error}`);
  if (consoleErrors.length > 0) failures.push(`${consoleErrors.length} console errors`);
  await browser.close();
} catch (err) {
  console.error(err);
  failures.push(String(err));
} finally {
  server.kill();
}
if (failures.length > 0) {
  console.log('FAILURES:');
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('PLAYTHROUGH OK');
