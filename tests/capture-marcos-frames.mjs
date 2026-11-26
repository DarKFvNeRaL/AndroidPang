// Capture deterministic live-model poses from one extracted APK for a visual
// texture comparison. Run the two APKs separately to limit peak memory:
// CHROME_BIN=/path/to/chromium node tests/capture-marcos-frames.mjs APK/assets/index.html build/frames-4k
// Requires playwright-core and software or hardware WebGL.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

if (!process.argv[2] || !process.argv[3]) throw new Error('usage: capture-marcos-frames.mjs <index.html> <output-prefix>');
const path = resolve(process.argv[2]), prefix = resolve(process.argv[3]);
const args = ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
              '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || JSON.stringify(args))});
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}}), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(path).href, {waitUntil: 'load', timeout: 180000});
  await page.waitForFunction(() => Marcos3D.available(), null, {timeout: 240000});
  const frames = await page.evaluate(() => {
    // Run every sample in one synchronous evaluation so the animation clock,
    // turn and clip time are identical, independent of the actual browser FPS.
    let clock = performance.now();
    Object.defineProperty(performance, 'now', {value: () => clock, configurable: true});
    Marcos3D.setWalking(false, 1); Marcos3D.render();
    const capture = () => ({yaw: Marcos3D.yaw(), png: Marcos3D.image().toDataURL('image/png')});
    const idle = capture();
    const advance = (direction, steps) => {
      Marcos3D.setWalking(true, direction);
      for (let i = 0; i < steps; i++) { clock += 50; Marcos3D.render(); }
      return capture();
    };
    return {idle, right: advance(1, 8), left: advance(-1, 12)};
  });
  assert.deepEqual(errors, []);
  await mkdir(dirname(prefix), {recursive: true});
  for (const [name, frame] of Object.entries(frames)) {
    assert.ok(frame.png.startsWith('data:image/png;base64,'));
    await writeFile(`${prefix}-${name}.png`, Buffer.from(frame.png.split(',')[1], 'base64'));
    console.log(name, 'yaw', frame.yaw, '->', `${prefix}-${name}.png`);
  }
} finally {
  await browser.close();
}
