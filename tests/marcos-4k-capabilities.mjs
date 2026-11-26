// Smoke-test the two APKs with an emulated WebGL MAX_TEXTURE_SIZE.
// Run against extracted assets, with playwright-core and CHROME_BIN available:
// node tests/marcos-4k-capabilities.mjs build/apk-4k/assets/index.html build/apk-8k/assets/index.html
// Emulation tests the renderer's capability branch, not a physical GPU.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const variant = resolve(process.argv[2] || 'build/apk-4k/assets/index.html');
const original = resolve(process.argv[3] || 'build/apk-8k/assets/index.html');
const args = ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
              '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || JSON.stringify(args))});

try {
  for (const test of [
    {label: '4K APK at 2048', path: variant, limit: 2048, ready: false, message: '4096px test textures'},
    {label: '8K APK at 4096', path: original, limit: 4096, ready: false, message: 'original 8192px textures'},
    {label: '4K APK at 4096', path: variant, limit: 4096, ready: true},
  ]) {
    const context = await browser.newContext({viewport: {width: 1280, height: 720}});
    await context.addInitScript(limit => {
      window.textureLimitReads = [];
      window.marcoWarnings = [];
      window.marcoDraws = {live: 0, fallback: 0};
      const warn = console.warn;
      console.warn = (...args) => { marcoWarnings.push(args.join(' ')); warn.apply(console, args); };
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        const result = getContext.call(this, type, ...args);
        if (result && ['webgl', 'webgl2', 'experimental-webgl'].includes(type) && !result.fakeLimit) {
          const getParameter = result.getParameter.bind(result);
          result.getParameter = parameter => {
            if (parameter === result.MAX_TEXTURE_SIZE) {
              const actual = getParameter(parameter);
              textureLimitReads.push({actual, emulated: limit});
              return Math.min(actual, limit);
            }
            return getParameter(parameter);
          };
          result.fakeLimit = true;
        }
        return result;
      };
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
        if (this.canvas.id === 'game') {
          if (window.Marcos3D && source === Marcos3D.image()) marcoDraws.live++;
          if (source && ['hero-3d', 'hero-3d-left'].includes(source.id)) marcoDraws.fallback++;
        }
        return drawImage.call(this, source, ...args);
      };
    }, test.limit);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(test.path).href, {waitUntil: 'load', timeout: 180000});
    if (test.ready)
      await page.waitForFunction(() => Marcos3D.available(), null, {timeout: 240000});
    else
      await page.waitForFunction(message => marcoWarnings.some(warning => warning.includes(message)), test.message, {timeout: 90000});
    await page.waitForFunction(() => document.getElementById('hero-3d').naturalWidth > 0, null, {timeout: 90000});
    await page.evaluate(() => { beginStage(); advanceCountdown(3); draw(); });
    await page.waitForFunction(ready => ready ? marcoDraws.live > 0 : marcoDraws.fallback > 0, test.ready, {timeout: 90000});
    const result = await page.evaluate(() => ({available: Marcos3D.available(), draws: marcoDraws,
      textureLimits: textureLimitReads, low: lowGraphics}));
    assert.equal(result.low, false);
    assert.equal(result.available, test.ready);
    assert.ok(result.textureLimits.length > 0 && result.textureLimits.every(read => read.actual >= test.limit),
              'test browser must actually support the emulated texture size');
    if (test.ready) assert.ok(result.draws.live > 0);
    else assert.ok(result.draws.fallback > 0 && result.draws.live === 0);
    assert.deepEqual(errors, []);
    console.log('PASS', test.label, test.ready ? 'live model' : 'same-model fallback', JSON.stringify(result.draws));
    await context.close();
  }
} finally {
  await browser.close();
}
