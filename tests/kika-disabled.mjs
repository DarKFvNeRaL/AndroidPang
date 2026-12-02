// Kika stays disabled in the current game; the retained pose helper is finite.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || '[]'),
});
try {
  const page = await browser.newPage({viewport: {width: 844, height: 390}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve(process.argv[2] || 'PopAttack.html')).href);
  const result = await page.evaluate(() => {
    loadStage(); setMode('playing');
    const disabled = !DOG_ENABLED;
    const attempts = [];
    for (const remaining of [90, 30, 0]) {
      time = remaining;
      balls = Array.from({length: 15}, () => newBall(40, ground - 8, 0, 1, 0));
      resetDog(); pupWait = 0; advanceDog(1);
      attempts.push(pup === null);
    }
    const counters = (resetDog(), [kikaBites, kikaSplits]);
    // Check the retained companion helper without enabling her.
    pup = {x: player.x, age: 1, dir: 1, facing: 1, bite: 0, bark: 0};
    const standing = dogPose();
    setMode('clear'); cheerTime = clearLeadIn + .5;
    const celebrating = dogPose();
    pup = null;
    return {disabled, attempts, counters, limits: [stageBiteLimit, stageSplitLimit], standing: [standing.x, standing.scale, standing.phase], celebrating: [celebrating.x, celebrating.scale, celebrating.phase]};
  });
  assert.equal(result.disabled, true);
  assert.deepEqual(result.attempts, [true, true, true]);
  assert.deepEqual(result.limits, [8, 3], 'stage caps: 8 tiny bites and 3 bigger-ball splits');
  assert.deepEqual(result.counters, [0, 0], 'resetDog zeroes both stage counters');
  for (const value of [...result.standing, ...result.celebrating])
    assert.ok(Number.isFinite(value), 'retained companion pose must be finite');
  assert.deepEqual(errors, []);
  console.log('PASS: Kika remains disabled; retained pose data are finite.');
} finally {
  await browser.close();
}
