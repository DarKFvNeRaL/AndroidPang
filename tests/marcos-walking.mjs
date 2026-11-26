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
const defaultArgs = ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
                     '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const modes = (process.env.MARCO_MODES || 'low,no-webgl,normal').split(',');
assert.ok(modes.length && modes.every(kind => ['low', 'no-webgl', 'normal'].includes(kind)),
          'MARCO_MODES must contain low, no-webgl and/or normal');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || JSON.stringify(defaultArgs))
});

try {
  for (const kind of modes) {
    const context = await browser.newContext({viewport: {width: 1280, height: 720}});
    await context.addInitScript(kind => {
      if (kind === 'low') localStorage.setItem('pop-panic-low', 'on');
      window.marcoTest = {live: 0, fallback: 0, frames: [], lastCell: null, lastSprite: null,
                          mirrored: 0, glDraws: 0, captureAura: false, auraSequence: []};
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
          const fallback = source && ['hero-3d', 'hero-3d-left'].includes(source.id);
          const live = source && window.Marcos3D && source === Marcos3D.image();
          if (fallback || live) {
            const matrix = this.getTransform();
            if (matrix.a * matrix.d - matrix.b * matrix.c < 0) marcoTest.mirrored++;
            marcoTest.lastSprite = {source: fallback ? source.id : 'live', args: [...args],
              matrix: {a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d, e: matrix.e, f: matrix.f}};
          }
          if (fallback) {
            marcoTest.fallback++;
            const cell = args[0] + ',' + args[1];
            marcoTest.lastCell = cell;
            const frame = source.id + ':' + cell;
            if (!marcoTest.frames.includes(frame)) marcoTest.frames.push(frame);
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
      // The last atlas cell is the 0.11s front-facing pose from the walk clip.
      const img = new Image(); img.src = atlasURL; await img.decode();
      const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 640;
      const g = canvas.getContext('2d');
      g.drawImage(img, 3360, 3200, 480, 640, 0, 0, 480, 640);
      const data = g.getImageData(0, 0, 480, 640).data, bottom = [-1, -1];
      for (let y = 450; y < 640; y++) for (let x = 0; x < 480; x++)
        if (data[(y * 480 + x) * 4 + 3] > 128) bottom[x < 240 ? 0 : 1] = y;
      return bottom;
    }, atlasURL);
    assert.deepEqual(idleSoles, [609, 609], 'both uncropped shoes should meet the same idle baseline');
    if (kind === 'normal') {
      const liveSoles = await page.evaluate(() => {
        const image = Marcos3D.image(), canvas = document.createElement('canvas');
        canvas.width = image.width; canvas.height = image.height;
        const g = canvas.getContext('2d'); g.drawImage(image, 0, 0);
        const data = g.getImageData(0, 0, canvas.width, canvas.height).data, bottom = [-1, -1];
        for (let y = 450; y < 640; y++) for (let x = 0; x < 640; x++)
          if (data[(y * 640 + x) * 4 + 3] > 128) bottom[x < 320 ? 0 : 1] = y;
        return bottom;
      });
      assert.deepEqual(liveSoles, idleSoles, 'live and fallback idle use the same planted animation frame');
    }
    const groundContacts = await page.evaluate(bottom => {
      // Check the actual game draw transform, not only pixels inside the tile:
      // each shoe's bottom edge should land at player.feet on floor or deck.
      player.moving = false; player.landing = 0; hitFlash = 0;
      const contacts = [ground, ground - 80].map(feet => {
        player.feet = feet; draw();
        const sprite = marcoTest.lastSprite, m = sprite.matrix, a = sprite.args;
        return {source: sprite.source, tilt: m.b, floor: feet * canvas.height / H,
          shoes: bottom.map(y => m.f + m.d * (a[5] + (y + 1) / a[3] * a[7]))};
      });
      player.feet = ground; draw();
      return contacts;
    }, idleSoles);
    for (const contact of groundContacts) {
      assert.ok(Math.abs(contact.tilt) < 1e-8);
      for (const shoe of contact.shoes)
        assert.ok(Math.abs(shoe - contact.floor) < .25,
                  `idle shoe should meet the floor: ${JSON.stringify(contact)}`);
    }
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
    if (kind === 'normal')
      await page.waitForFunction(() => Marcos3D.yaw() > 1.2, null, {timeout: 90000});
    else await page.waitForFunction(() => marcoTest.lastSprite.source === 'hero-3d' &&
                                           marcoTest.frames.filter(f => f.startsWith('hero-3d:')).length > 1,
                                    null, {timeout: 60000});
    const walking = await page.evaluate(() => ({x: player.x, moving: player.moving, yaw: Marcos3D.yaw(),
                                                sprite: marcoTest.lastSprite, frames: [...marcoTest.frames]}));
    assert.ok(walking.moving && walking.x > initial.rect.x);
    if (kind === 'normal') {
      const second = await page.evaluate(() => Marcos3D.image().toDataURL());
      assert.equal(walking.sprite.source, 'live');
      assert.ok(walking.yaw > 1.2, 'rightward walking turns the 3D rig right');
      assert.notEqual(first, idle);
      assert.notEqual(second, first);
    } else assert.ok(walking.frames.filter(f => f.startsWith('hero-3d:')).length > 1,
                     'same-model right-facing fallback walk must advance');
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => !player.moving, null, {timeout: 60000});
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(() => player.moving && heroPaintRect.dir === -1, null, {timeout: 60000});
    if (kind === 'normal')
      await page.waitForFunction(() => Marcos3D.yaw() < -1.2, null, {timeout: 90000});
    else await page.waitForFunction(() => marcoTest.lastSprite.source === 'hero-3d-left' &&
                                           marcoTest.frames.filter(f => f.startsWith('hero-3d-left:')).length > 1,
                                    null, {timeout: 60000});
    const leftWalking = await page.evaluate(() => ({x: player.x, yaw: Marcos3D.yaw(), sprite: marcoTest.lastSprite}));
    assert.ok(leftWalking.x < walking.x, 'leftward input moves left');
    if (kind === 'normal') {
      assert.equal(leftWalking.sprite.source, 'live');
      assert.ok(leftWalking.yaw < -1.2, 'leftward walking turns the actual 3D rig left');
    } else assert.equal(leftWalking.sprite.source, 'hero-3d-left', 'left fallback is a real opposite-facing render');
    const shotReversal = await page.evaluate(() => {
      // A shot fired to the right must not keep the character facing right
      // after actual movement has reversed left.
      const turn = player.turn, shotFace = player.shotFace;
      player.turn = 1; player.shotFace = 1; draw();
      const result = {face: player.face, moving: player.moving, direction: heroPaintRect.dir,
                      source: marcoTest.lastSprite.source};
      player.turn = turn; player.shotFace = shotFace;
      return result;
    });
    assert.equal(shotReversal.moving, true);
    assert.equal(shotReversal.face, -1);
    assert.equal(shotReversal.direction, -1, 'walking direction takes priority over a stale shot facing');
    if (kind !== 'normal') assert.equal(shotReversal.source, 'hero-3d-left');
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
    assert.equal(await page.evaluate(() => marcoTest.mirrored), 0, 'the hero must never be mirrored');
    assert.equal(await page.evaluate(() => stageFault), false);
    assert.deepEqual(errors, []);
    console.log('PASS', kind, 'hitbox, aura, grounded idle, genuine unmirrored turns and stopping');
    await context.close();
  }
} finally {
  await browser.close();
}
