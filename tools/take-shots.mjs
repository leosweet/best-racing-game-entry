// Take EMBER CIRCUIT's screenshots with Playwright against the local server.
// Usage: node tools/take-shots.mjs [port]
// Writes screenshots/ in the entry repo. Prints console errors and any
// request that is not local (the game must make zero network requests).
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const ENTRY = '/home/hatch/workspace/makefun/best-racing-game-entry';
const PORT = Number(process.argv[2] ?? 8091);
const shots = JSON.parse(readFileSync(`${ENTRY}/shots.json`, 'utf8'));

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

let failures = 0;
try {
  await waitForServer();
  const browser = await chromium.launch({
    executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => failedRequests.push(`${request.url()} ${request.failure()?.errorText ?? ''}`));
  page.on('request', (request) => {
    if (!request.url().startsWith(`http://127.0.0.1:${PORT}`) && !request.url().startsWith('data:')) {
      failedRequests.push(`NON-LOCAL REQUEST: ${request.url()}`);
    }
  });

  for (const shot of shots) {
    await page.goto(`http://127.0.0.1:${PORT}/${shot.query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    await page.waitForTimeout(150);
    const path = `${ENTRY}/screenshots/${shot.name}`;
    await page.screenshot({ path, type: 'jpeg', quality: 85 });
    console.log(`shot ${shot.name} ok`);
  }
  console.log(`console errors: ${consoleErrors.length}`);
  for (const error of consoleErrors) console.log(`  CONSOLE: ${error}`);
  console.log(`failed/non-local requests: ${failedRequests.length}`);
  for (const failure of failedRequests) console.log(`  REQUEST: ${failure}`);
  if (consoleErrors.length > 0) failures += 1;
  if (failedRequests.length > 0) failures += 1;
  await browser.close();
} catch (err) {
  console.error(err);
  failures += 1;
} finally {
  server.kill();
}
process.exit(failures === 0 ? 0 : 1);
