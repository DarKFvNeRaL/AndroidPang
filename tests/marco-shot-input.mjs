// Non-shipping input probe. It patches a temporary copy of the extracted 4K
// APK's game.js to use the proposed faceAtFire helper; it does NOT modify an
// APK, the checkout's web sources, or the extracted assets. There is still no
// shooting pose to test. Requires playwright-core and CHROME_BIN.
//   python3 -m zipfile -e popattack4k.apk build/shot-input-apk
//   CHROME_BIN=/path/to/chromium node tests/marco-shot-input.mjs \
//     build/shot-input-apk/assets/index.html
// Set MARCO_INPUT_MODES=normal to also exercise the live 4K renderer; this is
// an input check only, not a shooting-animation, APK or performance test.
import assert from 'node:assert/strict';
import {cp, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const entry = resolve(process.argv[2] || 'build/shot-input-apk/assets/index.html');
const sourceDir = dirname(entry);
const modes = (process.env.MARCO_INPUT_MODES || 'low,no-webgl').split(',');
assert.ok(modes.length && modes.every(mode => ['low', 'no-webgl', 'normal'].includes(mode)),
  'MARCO_INPUT_MODES must contain low, no-webgl and/or normal');
const temp = await mkdtemp(join(tmpdir(), 'marco-shot-input-'));
let browser;
try {
  const game = await readFile(join(sourceDir, 'game.js'), 'utf8');
  const index = await readFile(entry, 'utf8');
  const needle = 'player.kick=1;player.shotHold=.23;player.shotFace=player.face;';
  const injection = 'player.kick=1;player.shotHold=.23;' +
    'player.shotFace=MarcoShotTurn.faceAtFire(player.face,held.left.size>0,held.right.size>0,analog.x);';
  const script = '<script src="game.js"></script>';
  assert.equal(game.split(needle).length, 2, 'expected one unchanged fire-time assignment');
  assert.equal(index.split(script).length, 2, 'expected one game.js script tag');
  // Copy rather than link: even a pre-existing file with the probe's name
  // must never make this test write back to the extracted APK assets.
  await cp(sourceDir, temp, {recursive: true, dereference: true});
  await writeFile(join(temp, 'game.js'), game.replace(needle, injection));
  await writeFile(join(temp, 'index.html'), index.replace(script,
    '<script src="marco-shot-turn-test.js"></script>' + script));
  await writeFile(join(temp, 'marco-shot-turn-test.js'),
    await readFile(resolve('variants/marco-4k/turn.js')));

  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    args: ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  for (const kind of modes) {
    const context = await browser.newContext({viewport: {width: 1280, height: 720}});
    await context.addInitScript(kind => {
      localStorage.setItem('pop-panic-low', kind === 'low' ? 'on' : 'off');
      localStorage.setItem('pop-panic-reverse', 'off');
      localStorage.setItem('pop-panic-sound', 'off');
      if (kind === 'no-webgl') {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (['webgl', 'webgl2', 'experimental-webgl'].includes(type)) return null;
          return original.call(this, type, ...args);
        };
      }
    }, kind);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(temp, 'index.html')).href, {waitUntil: 'load', timeout: 120000});
    if (kind === 'normal') await page.waitForFunction(() => Marcos3D.available(), null, {timeout: 240000});
    const result = await page.evaluate(() => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {code}));
      function reset(face) {
        loadStage(); setMode('playing');
        player.face = player.shotFace = face;
        bricks = []; balls = [newBall(30, 60, 0, 0, 0)];
        shots = []; reels = []; shotLock = resumeHold = 0;
      }
      function assertImmediate(face, label) {
        check(shots.length === 1 && shots[0].age === 0, label + ': arrow not launched immediately');
        check(player.shotFace === face, label + ': wrong accepted-shot facing');
        check(player.turn === 0 && player.shotHold === .23, label + ': initial shot state');
        check(shots[0].x === player.x && shots[0].base === player.feet - 1 &&
              shots[0].tip === player.feet - heroHeight + 4, label + ': initial arrow placement');
      }
      beginStage(); advanceCountdown(3);
      for (const face of [-1, 1]) {
        // Change direction and fire before any simulation step has occurred.
        reset(-face); player.moving = true;
        const dir = face < 0 ? 'ArrowLeft' : 'ArrowRight';
        key('keydown', dir); key('keydown', 'Space');
        assertImmediate(face, 'same-tick keyboard reversal ' + face);
        check(player.face === -face, 'probe unexpectedly advanced physics');
        const initialTip = shots[0].tip;
        step(1 / 120);
        check(player.face === face && player.shotFace === face, 'keyboard latch after step');
        check(shots.length === 1 && shots[0].tip < initialTip, 'arrow did not advance');
        key('keyup', dir); key('keyup', 'Space');

        reset(face); // no input: retain last facing for a stopped shot
        key('keydown', 'Space'); assertImmediate(face, 'stopped keyboard shot ' + face); key('keyup', 'Space');
      }
      // Two-finger input, with and without reversed touch layout. Move the
      // analog stick and fire before physics gets a chance to update face.
      const cab = document.getElementById('cabinet'), box = cab.getBoundingClientRect();
      const send = (type, id, x, y) => cab.dispatchEvent(new PointerEvent(type, {
        pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y, bubbles: true
      }));
      for (const reverse of [false, true]) for (const face of [-1, 1]) {
        reset(-face); reverseControls = reverse;
        const moveX = box.left + box.width * (reverse ? .75 : .25);
        const fireX = box.left + box.width * (reverse ? .25 : .75);
        const y = box.top + box.height * .8;
        send('pointerdown', 1, moveX, y);
        send('pointermove', 1, moveX + face * 30, y);
        check(analog.x === face, 'analog did not engage');
        send('pointerdown', 2, fireX, y);
        assertImmediate(face, 'same-tick touch reversal ' + face + ' reverse=' + reverse);
        send('pointerup', 2, fireX, y); send('pointerup', 1, moveX + face * 30, y);
      }
      reverseControls = false;

      // Repeat fire can latch the new direction only when a second slot exists;
      // rejected presses must not change the last accepted shot's direction.
      reset(-1); setTwinArrows(true);
      key('keydown', 'ArrowRight'); key('keydown', 'Space');
      check(shots.length === 1 && player.shotFace === 1 && !shots[0].gold, 'first twin shot');
      key('keyup', 'Space'); key('keyup', 'ArrowRight');
      key('keydown', 'ArrowLeft'); key('keydown', 'Space');
      check(shots.length === 2 && player.shotFace === -1 && shots[1].gold, 'second twin shot');
      key('keyup', 'Space'); key('keyup', 'ArrowLeft');
      key('keydown', 'ArrowRight'); key('keydown', 'Space');
      check(shots.length === 2 && player.shotFace === -1, 'full slot changed the latch');
      key('keyup', 'Space'); key('keyup', 'ArrowRight');

      reset(1); player.shotFace = 1; shotLock = 1;
      key('keydown', 'ArrowLeft'); key('keydown', 'Space');
      check(shots.length === 0 && player.shotFace === 1 && player.shotHold === 0, 'jam changed state');
      key('keyup', 'Space'); key('keyup', 'ArrowLeft');
      reset(-1); player.climb = {transfer: true};
      key('keydown', 'ArrowRight'); key('keydown', 'Space');
      check(shots.length === 0 && player.shotFace === -1 && player.shotHold === 0, 'transfer changed state');
      key('keyup', 'Space'); key('keyup', 'ArrowRight');
      return {low: lowGraphics, available: Marcos3D.available(), stageFault};
    });
    assert.equal(result.low, kind === 'low');
    assert.equal(result.available, kind === 'normal');
    assert.equal(result.stageFault, false);
    assert.deepEqual(errors, []);
    console.log(`PASS ${kind}: patched input probe (keyboard, touch, immediate shots, reversals, repeats and guards); no animation tested`);
    await context.close();
  }
} finally {
  if (browser) await browser.close();
  await rm(temp, {recursive: true, force: true});
}
