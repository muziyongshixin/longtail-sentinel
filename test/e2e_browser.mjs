import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from '../src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/lennoxlv/.gemini/antigravity/scratch/first-100-usd/track1-brix-harbor-rl/_shared/node_modules/playwright-core');

const executablePath = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));

const { server, url } = await startServer(0);
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('tr.pool-row');
  await page.waitForFunction(() => document.getElementById('agent-output').textContent.includes('AGENT BRIEFING:'));

  const rows = await page.locator('tr.pool-row').count();
  await page.click('.chip[data-q*="AIX1000"]');
  await page.waitForFunction(() => document.getElementById('agent-output').textContent.includes('AIX1000'));

  const agentText = await page.textContent('#agent-output');
  if (errors.length > 0 || rows < 3 || !agentText.includes('AVOID / RUG VECTOR')) {
    throw new Error(`E2E check failed: errors=${JSON.stringify(errors)}, rows=${rows}, agentText=${agentText}`);
  }
  console.log(`E2E PASS: Rendered ${rows} Solana long-tail pools, zero console errors, interactive rug-audit agent verified!`);
} finally {
  await browser.close();
  server.close();
}
