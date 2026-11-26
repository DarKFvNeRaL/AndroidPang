// Smoke-test the extracted APK's assets/index.html in Chromium.
// Needs playwright-core and CHROME_BIN; e.g. node tests/marcos-walking.mjs /tmp/apk/assets/index.html
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const entryPath = resolve(process.argv[2] || 'build/apk/assets/index.html');
const entry = pathToFileURL(entryPath).href;
// A file:// image taints a canvas in Chromium; a data URL keeps alpha readable.
const atlasURL = 'data:image/webp;base64,' + (await readFile(resolve(dirname(entryPath), 'assets/hero-3d.webp'))).toString('base64');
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
      window.marcoTest = {live: 0, fallback: 0, frames: [], lastCell: null, glDraws: 0, captureAura: false, auraSequence: []};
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
          const fallback = source && source.id === 'hero-3d';
          const live = source && window.Marcos3D && source === Marcos3D.image();
          if (fallback) {
            marcoTest.fallback++;
            const cell = args[0] + ',' + args[1];
            marcoTest.lastCell = cell;
            if (!marcoTest.frames.includes(cell)) marcoTest.frames.push(cell);
          } else if (live) marcoTest.live++;
          if (marcoTest.captureAura) {
            const id = fallback || live ? 'hero' : source && source.id;
            if (['hero', 'aura-icon', 'green-icon', 'gold-icon'].includes(id))
              marcoTest.auraSequence.push({id, alpha: this.globalAlpha});
          }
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
    assert.equal(initial.rect.size, 61.6);
    assert.equal(initial.temporaryRule1, true);
    const hitbox = await page.evaluate(() => {
      const x = player.x, feet = player.feet, y = feet - 25;
      const hit = (px, py) => touchesHero({x: px, y: py, r: 1.01});
      const top = feet - heroHeight + heroHitHeadInset, bottom = feet - heroHitFootInset;
      return {
        height: heroHeight, halfWidth: heroHitHalfWidth, headInset: heroHitHeadInset, footInset: heroHitFootInset,
        rightIn: hit(x + heroHitHalfWidth - .1, y), rightOut: hit(x + heroHitHalfWidth + .1, y),
        leftIn: hit(x - heroHitHalfWidth + .1, y), leftOut: hit(x - heroHitHalfWidth - .1, y),
        topIn: hit(x, top + .1), topOut: hit(x, top - .1),
        bottomIn: hit(x, bottom - .1), bottomOut: hit(x, bottom + .1)
      };
    });
    assert.deepEqual(hitbox, {height: 57.2, halfWidth: 11.88, headInset: 5.5, footInset: 2.2,
      rightIn: true, rightOut: false, leftIn: true, leftOut: false,
      topIn: true, topOut: false, bottomIn: true, bottomOut: false});
    await page.waitForFunction(() => ['aura-icon', 'green-icon', 'gold-icon', 'hero-3d'].every(id =>
      document.getElementById(id).naturalWidth > 0), null, {timeout: 60000});
    const idleSoles = await page.evaluate(async atlasURL => {
      // The last atlas cell is the front-facing idle pose. Check its two shoes
      // are level and close to the tile bottom without clipping either shoe.
      const img = new Image(); img.src = atlasURL; await img.decode();
      const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 640;
      const g = canvas.getContext('2d');
      g.drawImage(img, 3360, 3200, 480, 640, 0, 0, 480, 640);
      const data = g.getImageData(0, 0, 480, 640).data, bottom = [-1, -1];
      for (let y = 450; y < 640; y++) for (let x = 0; x < 480; x++)
        if (data[(y * 480 + x) * 4 + 3] > 128) bottom[x < 240 ? 0 : 1] = y;
      return bottom;
    }, atlasURL);
    assert.ok(Math.abs(idleSoles[0] - idleSoles[1]) <= 2 && Math.min(...idleSoles) >= 615 &&
              Math.max(...idleSoles) < 639, `idle shoes should be level and uncropped: ${idleSoles}`);
    const auras = await page.evaluate(() => {
      const results = [];
      for (const [hasShield, hasGreen] of [[true, false], [false, true], [true, true]]) {
        shield = hasShield; greenLeft = hasGreen ? 10 : 0;
        marcoTest.auraSequence = []; marcoTest.captureAura = true; draw(); marcoTest.captureAura = false;
        results.push({kind: heroAura(), sequence: [...marcoTest.auraSequence]});
      }
      shield = false; greenLeft = 0; draw();
      return results;
    });
    for (const [index, icon] of ['aura-icon', 'green-icon', 'gold-icon'].entries()) {
      const {kind: auraKind, sequence} = auras[index], hero = sequence.findIndex(item => item.id === 'hero');
      assert.equal(auraKind, index + 1);
      assert.ok(hero >= 0 && sequence.slice(0, hero).filter(item => item.id === icon && item.alpha > 0).length >= 2 &&
                sequence.slice(hero + 1).filter(item => item.id === icon && item.alpha > 0).length >= 2,
                `${icon} should be drawn behind and in front of the model`);
    }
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
    if (kind === 'normal')
      await page.waitForFunction(expected => Marcos3D.image().toDataURL() === expected, idle,
                                 {timeout: 90000, polling: 750});
    else await page.waitForFunction(() => marcoTest.lastCell === '3360,3200', null, {timeout: 60000});
    if (kind === 'low') {
      const impact = await page.evaluate(() => {
        loadStage(); setMode('playing'); resumeHold = 0; invul = greenLeft = 0; shield = true;
        const life = lives, y = player.feet - 25;
        function edgeBall(delta) {
          const ball = newBall(player.x, y, 0, 0, 0, 0, 0, 0);
          ball.x = player.x + heroHitHalfWidth + ball.r - 1 + delta;
          return ball;
        }
        const target = edgeBall(.1), spare = newBall(40, 90, 0, 0, 0, 0, 0, 0);
        balls = [target, spare]; step(0);
        const outside = {shield, lives, count: balls.length};
        target.x -= .2; step(0);
        const absorbed = {shield, lives, count: balls.length, invul};
        invul = 0; balls.push(edgeBall(-.1)); step(0);
        return {life, outside, absorbed, damaged: {lives, count: balls.length}};
      });
      assert.deepEqual(impact.outside, {shield: true, lives: impact.life, count: 2});
      assert.deepEqual(impact.absorbed, {shield: false, lives: impact.life, count: 1, invul: 1});
      assert.deepEqual(impact.damaged, {lives: impact.life - 1, count: 1});
    }
    assert.equal(await page.evaluate(() => stageFault), false);
    assert.deepEqual(errors, []);
    console.log('PASS', kind, 'hitbox edges, aura layers, planted idle, walking both directions and stopping');
    await context.close();
  }
} finally {
  await browser.close();
}
