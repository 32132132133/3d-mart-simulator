import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console error]', m.text()); } });
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('http://localhost:5199/', { waitUntil: 'load' });
await page.waitForTimeout(6000);
await page.getByRole('button', { name: '새로 시작' }).click();
await page.waitForTimeout(1000);
for (let i = 0; i < 8; i++) {
  await page.waitForTimeout(5000);
  console.log(`t=${(i + 1) * 5}s queue=${await page.locator('#hud-queue').textContent()} money=${await page.locator('#hud-money').textContent()} toasts=${(await page.locator('#toasts').innerText()).replace(/\n/g, ' | ')}`);
}
// hold E to scan
await page.keyboard.down('KeyE');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyE');
await page.waitForTimeout(1000);
console.log('after scan money=', await page.locator('#hud-money').textContent(), 'queue=', await page.locator('#hud-queue').textContent(), 'served=', await page.locator('#hud-served').textContent());
await page.screenshot({ path: 'flow.png' });
console.log('errors:', errors.length);
await browser.close();
