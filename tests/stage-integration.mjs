// Stage integration: pass extracted APK assets/index.html or a standalone HTML.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || '[]'),
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve(process.argv[2] || 'PopAttack.html')).href);
  await page.evaluate(() => { requestAnimationFrame = () => 0; });
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    beginStage(); advanceCountdown(3); lowGraphics = false; dolphinAge = launchTime - .2;
  });
  for (const state of ['clear', 'paused', 'playing']) {
    const advanced = await page.evaluate(state => {
      setMode(state); const before = dolphinAge, boat = bayTime;
      for (let i = 0; i < 40; i++) step(1 / 120);
      return [dolphinAge - before, bayTime - boat];
    }, state);
    assert.ok(advanced[0] > .32 && Math.abs(advanced[0] - advanced[1]) < 1e-8);
  }
  const hits = await page.evaluate(() => {
    greenLeft = 3; shield = false;
    const pair = () => [newBall(player.x, player.feet - 15, 0, 1), newBall(player.x, player.feet - 18, 2, 1)];
    balls = pair(); const keep = balls.slice(); resolveAuraContact();
    const untouched = balls.length === 2 && balls.every((v, i) => v === keep[i]);
    shield = true; resolveAuraContact(); resolveAuraContact();
    return [untouched, ...balls.map(b => b.k)];
  });
  assert.deepEqual(hits, [true, 1, 1]);

  // Seek near the musical handoff rather than waiting 162 seconds twice.
  await page.evaluate(() => { syncMusic(); return music.play(); });
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => { window.oldDeck = music; music.currentTime = 161.75; joinStageMusic(); });
    await page.waitForFunction(() => {
      joinStageMusic(); return music !== window.oldDeck && !music.paused && music.currentTime > 1;
    }, null, {polling: 40, timeout: 12000});
  }
  await page.evaluate(() => { setMode('clear'); cheerTime = 3; syncMusic(); });
  assert.equal(await page.evaluate(() => trackKey === 'clear' && !joining && standby.paused), true);

  // Both directions use the same physical transfer path in reverse.
  const transfer = await page.evaluate(() => {
    stage = 4; loadStage(); setMode('playing');
    const deck = stairDecks[0], paths = [];
    let speed;
    try {
      for (const down of [false, true]) {
        const c = {deck, side: 1, transfer: {down, t: 0, rise: transferRise, deckX: deck.u * W}};
        player.climb = c;
        const samples = [];
        for (let i = 0; i < 3; i++) {
          moveTransfer(c, (down ? transferTime : transferTimeUp) / 4); draw();
          samples.push({t: c.transfer.t, feet: player.feet, x: player.x});
        }
        paths.push(samples);
      }
      // The mount itself is 25% faster: equal wall time advances t further up.
      const up = {deck, side: 1, transfer: {down: false, t: 0, rise: transferRise, deckX: deck.u * W}};
      const dn = {deck, side: 1, transfer: {down: true, t: 0, rise: transferRise, deckX: deck.u * W}};
      moveTransfer(up, transferTime / 4); moveTransfer(dn, transferTime / 4);
      speed = [up.transfer.t, dn.transfer.t];
    } finally {
      player.climb = null; player.feet = ground;
    }
    return {paths, speed, disabled: !DOG_ENABLED, hasPainter: typeof drawPlayer === 'function'};
  });
  assert.deepEqual(transfer.paths.map(path => path.map(s => s.t)), [[.25, .5, .75], [.25, .5, .75]]);
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(transfer.paths[0][i].feet - transfer.paths[1][2 - i].feet) < 1e-9);
    assert.ok(Math.abs(transfer.paths[0][i].x - transfer.paths[1][2 - i].x) < 1e-9);
  }
  assert.ok(Math.abs(transfer.speed[0] - 1 / 3) < 1e-9 && Math.abs(transfer.speed[1] - .25) < 1e-9,
    'hatch mount runs at 0.45 s (25% faster than the 0.6 s descent)');
  assert.equal(transfer.hasPainter, true);
  assert.deepEqual(errors, []);
  console.log('PASS: harbor clocks, aura contact, two music joins and bidirectional stair transfer.');
} finally {
  await browser.close();
}
