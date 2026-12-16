import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:5199/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console error]', m.text()); } });
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(6000);
console.log('title visible:', await page.locator('#title').isVisible().catch(() => false));
console.log('loading text:', await page.locator('#loading-text').textContent().catch(() => ''));
await page.screenshot({ path: 'title.png' });
await page.getByRole('button', { name: '새로 시작' }).click();
await page.waitForTimeout(3000);
console.log('hud visible:', await page.locator('#hud').isVisible());
console.log('hud money:', await page.locator('#hud-money').textContent());
console.log('prompt:', await page.locator('#prompt').innerText().catch(() => ''));
await page.screenshot({ path: 'game_start.png' });
// move toward storage: left and up
await page.keyboard.down('KeyA');
await page.keyboard.down('KeyW');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyA');
await page.keyboard.up('KeyW');
await page.waitForTimeout(500);
console.log('after move prompt:', await page.locator('#prompt').innerText().catch(() => ''));
await page.screenshot({ path: 'game_move.png' });
// interact
await page.keyboard.press('KeyE');
await page.waitForTimeout(800);
console.log('toasts:', await page.locator('#toasts').innerText().catch(() => ''));
console.log('carry visible:', await page.locator('#carry').isVisible().catch(() => false));
await page.screenshot({ path: 'game_interact.png' });
console.log('errors:', errors.length, errors.slice(0, 5));
await browser.close();
