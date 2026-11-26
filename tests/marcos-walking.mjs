// Smoke-test the extracted APK's assets/index.html in Chromium.
// Needs playwright-core and CHROME_BIN; e.g. node tests/marcos-walking.mjs /tmp/apk/assets/index.html
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const entry = pathToFileURL(resolve(process.argv[2] || 'build/apk/assets/index.html')).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
         '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

try {
  for (const kind of ['low', 'no-webgl', 'normal']) {
    const context = await browser.newContext({viewport: {width: 1280, height: 720}});
    await context.addInitScript(kind => {
      if (kind === 'low') localStorage.setItem('pop-panic-low', 'on');
      window.marcoTest = {live: 0, fallback: 0, frames: [], glDraws: 0};
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        const isGL = type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl';
        if (isGL && kind === 'no-webgl') return null;
        const gl = getContext.call(this, type, ...args);
        if (isGL && gl && kind === 'normal' && !gl.marcoTestWrapped) {
          for (const method of ['drawElements', 'drawArrays']) {
            const draw = gl[method].bind(gl);
            gl[method] = (...values) => { marcoTest.glDraws++; return draw(...values); };
          }
          gl.marcoTestWrapped = true;
        }
        return gl;
      };
      const original = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
        if (this.canvas.id === 'game') {
          if (source && source.id === 'hero-3d') {
            marcoTest.fallback++;
            const cell = args[0] + ',' + args[1];
            if (!marcoTest.frames.includes(cell)) marcoTest.frames.push(cell);
          } else if (source && window.Marcos3D && source === Marcos3D.image()) marcoTest.live++;
        }
        return original.call(this, source, ...args);
      };
    }, kind);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(entry, {waitUntil: 'load', timeout: 180000});
    if (kind === 'normal') await page.waitForFunction(() => Marcos3D.available(), null, {timeout: 240000});
    await page.evaluate(() => {
      beginStage(); advanceCountdown(3);
      // Keep the ball out of the way for the presentation/input smoke test.
      balls.forEach(ball => { ball.x = 45; ball.dx = 0; ball.stride = 0; });
      invul = 0; hitFlash = 0; draw();
    });
    const initial = await page.evaluate(() => ({
      rect: heroPaintRect, low: lowGraphics, available: Marcos3D.available(),
      modelSize: Marcos3D.size(), temporaryRule1, counts: {...marcoTest}
    }));
    assert.equal(initial.rect.size, 56);
    assert.equal(initial.temporaryRule1, true);
    assert.equal(initial.low, kind === 'low');
    if (kind === 'normal') {
      assert.equal(initial.available, true);
      assert.deepEqual(initial.modelSize, {w: 640, h: 640});
      assert.ok(initial.counts.live > 0 && initial.counts.fallback === 0);
    } else {
      assert.equal(initial.available, false);
      assert.ok(initial.counts.fallback > 0 && initial.counts.live === 0);
      if (kind === 'low') assert.equal(initial.modelSize.w, 0);
    }
    const idle = kind === 'normal' ? await page.evaluate(() => Marcos3D.image().toDataURL()) : null;
    if (kind === 'normal') {
      const cache = await page.evaluate(() => {
        const before = marcoTest.glDraws, image = Marcos3D.image().toDataURL();
        for (let i = 0; i < 10; i++) { Marcos3D.setWalking(false); Marcos3D.render(); }
        return {before, after: marcoTest.glDraws, same: image === Marcos3D.image().toDataURL()};
      });
      assert.ok(cache.before > 0 && cache.before === cache.after && cache.same,
                'the unchanged idle pose should be reused without redrawing the mesh');
    }
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => player.moving && heroPaintRect.dir === 1, null, {timeout: 60000});
    const first = kind === 'normal' ? await page.evaluate(() => Marcos3D.image().toDataURL()) : null;
    await page.waitForTimeout(1200);
    const walking = await page.evaluate(() => ({x: player.x, moving: player.moving, frames: [...marcoTest.frames]}));
    assert.ok(walking.moving && walking.x > initial.rect.x);
    if (kind === 'normal') {
      const second = await page.evaluate(() => Marcos3D.image().toDataURL());
      assert.notEqual(first, idle);
      assert.notEqual(second, first);
    } else assert.ok(walking.frames.length > 1, 'same-model fallback walk must advance');
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => !player.moving, null, {timeout: 60000});
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(() => player.moving && heroPaintRect.dir === -1, null, {timeout: 60000});
    await page.keyboard.up('ArrowLeft');
    await page.waitForFunction(() => !player.moving, null, {timeout: 60000});
    assert.equal(await page.evaluate(() => stageFault), false);
    assert.deepEqual(errors, []);
    console.log('PASS', kind, 'idle, walking both directions, stopping, and single-model rendering');
    await context.close();
  }
} finally {
  await browser.close();
}
