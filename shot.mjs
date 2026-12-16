import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:5199/viewer.html';
const out = process.argv[3] || 'viewer.png';
const waitMs = Number(process.argv[4] || 4000);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('console', (m) => console.log('[console]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(waitMs);
await page.screenshot({ path: out });
console.log('info:', await page.locator('#info').textContent().catch(() => ''));
await browser.close();
