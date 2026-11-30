// Offline smoke test for the *unfinished* animation-study viewer.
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

async function select(name) {
  await page.locator(`.action[data-action="${name}"]`).click();
  await page.waitForFunction(n => {
    const selected = document.querySelector(`.action[data-action="${n}"]`);
    return selected?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.thumb').length === 24;
  }, name);
  assert.equal(await page.locator('#error').textContent(), '');
}
async function scrub(i) {
  await page.locator('#scrub').fill(String(i));
  assert.match(await page.locator('#counter').textContent(), new RegExp(`^${String(i+1).padStart(2, '0')} / 24$`));
  assert.equal(await page.locator('#play').textContent(), 'Play');
}
// file:// image draws taint canvas readback in Chromium; screenshots still
// inspect what the browser actually rendered without weakening its security.
const canvasData = () => page.locator('#stage').screenshot();

try {
  await page.goto(url);
  await page.waitForFunction(() => document.querySelectorAll('.thumb').length === 24);
  assert.equal(await page.locator('.action').count(), 8);
  assert.match(await page.title(), /motion study/i);
  const names = ['Idle', 'Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder',
                 'Shoot_Up', 'Shoot_Up_Left', 'Shoot_Up_Right'];
  for (const name of names) await select(name);

  await page.locator('#contacts').uncheck();
  await page.locator('#speed').selectOption('1');
  await mkdir('build/energy-rig/prototype', { recursive: true });
  for (const name of ['Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder']) {
    await select(name);
    // Test both manual stepping and real playback across the loop boundary.
    await scrub(23);
    const lastFrame = await canvasData();
    await page.locator('#next').click();
    assert.match(await page.locator('#counter').textContent(), /^01 \/ 24$/);
    assert.notDeepEqual(await canvasData(), lastFrame, name);
    await page.locator('#prev').click();
    assert.match(await page.locator('#counter').textContent(), /^24 \/ 24$/);
    await page.locator('#play').click();
    await page.waitForFunction(() => Number(document.querySelector('#counter').textContent.slice(0, 2)) <= 6,
                               null, { timeout: 3000 });
    await page.locator('#play').click();
    assert.equal(await page.locator('#play').textContent(), 'Play');
    assert.equal(await page.locator('.thumb[aria-current="true"]').count(), 1);
  }

  // Guides are switchable overlays, not pixels baked into the sheets.
  await select('Climb_Ladder');
  await scrub(12);
  const noDots = await canvasData();
  await page.locator('#contacts').check();
  assert.notDeepEqual(await canvasData(), noDots);
  await page.locator('#contacts').uncheck();
  await page.screenshot({ path: 'build/energy-rig/prototype/viewer-climb-desktop.png', fullPage: true });
  await select('Walk_Right');
  await scrub(3);
  await page.screenshot({ path: 'build/energy-rig/prototype/viewer-walk-desktop.png', fullPage: true });
  await select('Descend_Ladder');
  await scrub(12);
  await page.screenshot({ path: 'build/energy-rig/prototype/viewer-descend-desktop.png', fullPage: true });

  await page.locator('#transition').selectOption('Shoot_Up_Right');
  await page.locator('#switch').click();
  assert.equal(await page.locator('#name').textContent(), 'Shoot Up Right');
  await page.waitForFunction(() => document.querySelectorAll('.thumb').length === 24);
  await page.setViewportSize({ width: 390, height: 844 });
  await select('Climb_Ladder');
  await scrub(0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
            'mobile page should not overflow horizontally');
  await page.screenshot({ path: 'build/energy-rig/prototype/viewer-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Offline viewer: eight states, revised-state looping, guides, direct switch and desktop/mobile passed.');
} finally {
  await browser.close();
}
