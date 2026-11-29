// Minimal end-to-end smoke test for the offline-only review viewer.
// CHROME_BIN and LD_LIBRARY_PATH can point at an installed Chromium build.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/tmp/chromium',
  args: ['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
         '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'],
});
const url = pathToFileURL(resolve('research/animation-study/PopAttack-motion-preview.html')).href;
const errors = [], external = [];
const context = await browser.newContext({offline:true, viewport:{width:1440,height:1000}, acceptDownloads:true});
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
const snap = () => page.evaluate(() => window.motionLabState());
const click = selector => page.locator(selector).click();
async function speedSample() {
  await page.waitForTimeout(160);
  const first = await snap();
  await page.waitForTimeout(260);
  const last = await snap();
  return {first,last, speed:(last.worldX-first.worldX)/(last.clock-first.clock)};
}
try {
  await page.goto(url);
  await page.waitForFunction(() => window.motionLabState?.().ready);
  assert.equal((await snap()).mode, 'walk');
  assert.equal(await page.locator('[data-mode="walk"]').getAttribute('aria-pressed'), 'true');
  let sample = await speedSample();
  assert.ok(Math.abs(sample.speed-123.2)<.01, `base speed ${sample.speed}`);
  await click('[data-facing="-1"]');
  sample = await speedSample();
  assert.ok(Math.abs(sample.speed+123.2)<.01, `left speed ${sample.speed}`);
  await click('[data-facing="1"]');
  await click('[data-pace="boost"]');
  sample = await speedSample();
  assert.ok(Math.abs(sample.speed-154)<.01, `boost speed ${sample.speed}`);
  await click('[data-rate="0.25"]');
  assert.equal((await snap()).rate, .25);
  await click('[data-rate="1"]');
  await click('[data-mode="idle"]');
  await page.waitForTimeout(250);
  const idleA=await snap(); await page.waitForTimeout(150); const idleB=await snap();
  assert.equal(idleA.worldX,idleB.worldX);
  await click('[data-mode="fire"]');
  assert.equal((await snap()).mode,'fire');
  await click('[data-mode="move-fire"]');
  assert.equal((await snap()).mode,'move-fire');
  await click('[data-mode="climb-up"]');
  await page.waitForFunction(() => window.motionLabState().rearMix > .99, null, {timeout:5000});
  const upA=await snap(); await page.waitForTimeout(180); const upB=await snap();
  assert.ok(upB.climbDistance>upA.climbDistance && upB.rearMix>.99);
  assert.ok(Math.abs((upB.climbDistance-upA.climbDistance)/(upB.clock-upA.clock)-98)<.01);
  await click('[data-mode="climb-down"]'); await page.waitForTimeout(160);
  const downA=await snap(); await page.waitForTimeout(160); const downB=await snap();
  assert.ok(downB.climbDistance<downA.climbDistance);
  await click('[data-mode="reaction"]');
  assert.equal((await snap()).mode,'reaction');
  await click('#pause');
  const paused=await snap(); await page.waitForTimeout(180); assert.equal((await snap()).clock,paused.clock);
  await click('[data-mode="climb-up"]');
  assert.equal((await snap()).rearMix,1, 'selecting a pose while paused displays it');
  assert.equal(await page.locator('#step').isEnabled(),true);
  await click('#step'); assert.ok((await snap()).clock>paused.clock);
  const downloading=page.waitForEvent('download'); await click('#download');
  const download=await downloading; await mkdir('build',{recursive:true});
  await download.saveAs('build/PopAttack-motion-preview-saved.html');
  const savedPage=await context.newPage();
  savedPage.on('pageerror', error => errors.push(error.message));
  await savedPage.goto(pathToFileURL(resolve('build/PopAttack-motion-preview-saved.html')).href);
  await savedPage.waitForFunction(() => window.motionLabState?.().ready);
  assert.equal(await savedPage.locator('[data-mode="walk"]').getAttribute('aria-pressed'),'true');
  assert.equal((await savedPage.evaluate(() => window.motionLabState())).paused,false);
  await savedPage.close();
  await click('#pause'); await click('[data-mode="sequence"]');
  assert.equal((await snap()).mode,'idle');
  await page.waitForFunction(() => window.motionLabState().mode === 'walk', null, {timeout:6000});
  const mobile=await context.newPage();
  await mobile.setViewportSize({width:390,height:844});
  mobile.on('pageerror', error => errors.push(error.message));
  await mobile.goto(url); await mobile.waitForFunction(() => window.motionLabState?.().ready);
  const dimensions=await mobile.evaluate(() => [document.documentElement.scrollWidth,document.documentElement.clientWidth]);
  assert.equal(dimensions[0],dimensions[1], 'no horizontal scrolling on a 390px screen');
  await mobile.locator('[data-mode="move-fire"]').click();
  assert.equal(await mobile.evaluate(() => window.motionLabState().mode),'move-fire');
  if(process.env.SCREENSHOTS){
    await page.screenshot({path:'build/preview-desktop-final.png',fullPage:true});
    await mobile.screenshot({path:'build/preview-mobile-final.png',fullPage:true});
  }
  assert.deepEqual(external,[], 'offline viewer makes no external requests');
  assert.deepEqual(errors,[], 'no uncaught browser errors');
  console.log('PASS: offline load/download; modes, directions, speed, pause/step, sequence and mobile layout.');
} finally {
  await context.close();
  await browser.close();
}
