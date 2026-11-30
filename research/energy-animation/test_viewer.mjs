// Offline browser smoke test for the *unfinished* animation-study viewer.
import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';

const executablePath = process.env.CHROME_BIN || '/tmp/chromium';
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
  if (/^https?:/.test(request.url())) errors.push('Unexpected network request: ' + request.url());
});
const url = pathToFileURL(resolve(process.argv[2] || 'art/energy-character/animation-pack/preview.html')).href;
try {
  await page.goto(url);
  await page.waitForFunction(() => document.querySelectorAll('.thumb').length === 24);
  assert.equal(await page.locator('.action').count(), 8);
  assert.match(await page.title(), /motion study/i);
  const names = ['Idle', 'Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder',
                 'Shoot_Up', 'Shoot_Up_Left', 'Shoot_Up_Right'];
  for (const name of names) {
    await page.locator(`.action[data-action="${name}"]`).click();
    await page.waitForFunction(n => {
      const selected = document.querySelector(`.action[data-action="${n}"]`);
      return selected?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.thumb').length === 24;
    }, name);
    await page.waitForTimeout(120);
    assert.equal(await page.locator('#error').textContent(), '');
  }
  await page.locator('.action[data-action="Climb_Ladder"]').click();
  await page.waitForTimeout(200);
  await page.locator('#play').click();
  await page.locator('#scrub').fill('8');
  assert.match(await page.locator('#counter').textContent(), /09 \/ 24/);
  await page.locator('#next').click();
  assert.match(await page.locator('#counter').textContent(), /10 \/ 24/);
  await page.locator('#transition').selectOption('Shoot_Up_Right');
  await page.locator('#switch').click();
  assert.equal(await page.locator('#name').textContent(), 'Shoot Up Right');
  await page.waitForTimeout(300);
  await mkdir('build/energy-rig/prototype', { recursive: true });
  await page.screenshot({ path: 'build/energy-rig/prototype/viewer-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'build/energy-rig/prototype/viewer-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Offline viewer smoke test passed for eight states, navigation, stepping, state switch, desktop and mobile.');
} finally {
  await browser.close();
}
