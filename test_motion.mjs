import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console error]', m.text()); } });
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('http://localhost:5199/', { waitUntil: 'load' });
await page.waitForTimeout(6000);
await page.getByRole('button', { name: '새로 시작' }).click();
await page.waitForTimeout(1500);
console.log('initial player anim:', await page.evaluate(() => window.__mart.player.current));

// pickup crate at storage
await page.evaluate(() => window.__mart.player.setPos(-8.5, -5.6));
await page.waitForTimeout(300);
await page.keyboard.press('KeyE');
await page.waitForTimeout(500);
console.log('after pickup:', await page.evaluate(() => ({ anim: window.__mart.player.current, carry: window.__mart.carry && window.__mart.carry.count, money: window.__mart.money })));

// restock shelf
await page.evaluate(() => window.__mart.player.setPos(-6, 1.2));
await page.waitForTimeout(300);
await page.keyboard.press('KeyE');
await page.waitForTimeout(500);
console.log('after restock:', await page.evaluate(() => ({ anim: window.__mart.player.current, carry: window.__mart.carry && window.__mart.carry.count, stock: window.__mart.shelves[0].stock })));

// spawn customers and inspect idle animations
await page.evaluate(() => { const g = window.__mart; for (let i = 0; i < 3; i++) g.spawnCustomer(); });
await page.waitForTimeout(1500);
console.log('customers:', await page.evaluate(() => window.__mart.customers.map((c) => ({ state: c.state, anim: c.char.current }))));

// create a queue customer and scan
await page.evaluate(() => {
  const g = window.__mart;
  const c = g.customers[0];
  c.items = [g.shelves[0].product, g.shelves[0].product];
  c.state = 'queue';
  g.queue.push(c);
  g.updateQueueSlots();
  c.char.setPos(0, 3.7);
  g.player.setPos(0, 5.6);
});
await page.keyboard.down('KeyE');
await page.waitForTimeout(1200);
console.log('scanning:', await page.evaluate(() => ({ playerAnim: window.__mart.player.current, queueAnim: window.__mart.queue[0]?.char.current, queueLen: window.__mart.queue.length })));
await page.waitForTimeout(2500);
await page.keyboard.up('KeyE');
console.log('after scan:', await page.evaluate(() => ({ money: window.__mart.money, served: window.__mart.dayServed, queueLen: window.__mart.queue.length, playerAnim: window.__mart.player.current })));
await page.screenshot({ path: 'motion_test.png' });
console.log('errors:', errors.length);
await browser.close();
