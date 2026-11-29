// Bake 24 frames in each actual 3D direction, plus the planted idle frame,
// from the checked-in runtime GLB using the exact runtime renderer/shader.
// Requires playwright-core and CHROME_BIN pointing to a WebGL-capable Chromium.
// Run after tools/build_walking_model.py, from any working directory.
import {chromium} from 'playwright-core';
import {readFile, writeFile, mkdir, unlink} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temp = join(root, 'build', 'walking-atlas-bake');
await mkdir(temp, {recursive: true});
const gzip = await readFile(join(root, 'web/assets/walking-model.glb.gz'));
const decodedBytes = gunzipSync(gzip).length;
const dataPath = join(temp, 'model-data.js'), htmlPath = join(temp, 'index.html');
await writeFile(dataPath, `window.POP_ATTACK_WALK_MODEL={decodedBytes:${decodedBytes},gzipBase64:"${gzip.toString('base64')}"};`);
const source = name => pathToFileURL(join(root, 'web', name)).href;
await writeFile(htmlPath, `<!doctype html><meta charset="utf-8"><script>window.lowGraphics=false;window.POP_ATTACK_FORCE_WEBGL=true;</script>
<script src="${source('three.min.js')}"></script><script src="${source('GLTFLoader.js')}"></script>
<script src="${source('fflate.min.js')}"></script><script src="${source('walking-skin.js')}"></script>
<script src="${pathToFileURL(dataPath).href}"></script><script src="${source('walking-model.js')}"></script>`);
const defaultArgs = ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
                     '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'];
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || JSON.stringify(defaultArgs))});
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(htmlPath).href, {waitUntil: 'load', timeout: 180000});
  await page.evaluate(() => WalkingModel.ensure());
  await page.waitForFunction(() => ['ready', 'failed'].includes(WalkingModel.info().state), null, {timeout: 240000});
  const status = await page.evaluate(() => WalkingModel.info());
  if (status.state !== 'ready') throw Error(JSON.stringify(status));
  const images = await page.evaluate(() => {
    const n = WalkingModel.size, count = WalkingModel.frames;
    const make = (cols, rows) => {const c = document.createElement('canvas');c.width = cols*n;c.height = rows*n;return c;};
    const idle = make(1, 1), right = make(6, 4), left = make(6, 4), shoot = make(8, 1);
    const scratch = make(1, 1), s = scratch.getContext('2d', {willReadFrequently: true});
    function capture(target, moving, dir, frame) {
      const image = WalkingModel.renderFrame(moving, dir, frame);
      if (!image) throw Error('renderer failed while baking');
      s.clearRect(0, 0, n, n); s.drawImage(image, 0, 0);
      const pixels = s.getImageData(0, 0, n, n).data;
      for (let x = 0; x < n; x++) for (const y of [0, n-1])
        if (pixels[4*(y*n+x)+3] > 20) throw Error('top/bottom clipping in frame '+frame+' direction '+dir);
      for (let y = 0; y < n; y++) for (const x of [0, n-1])
        if (pixels[4*(y*n+x)+3] > 20) throw Error('side clipping in frame '+frame+' direction '+dir);
      target.getContext('2d').drawImage(image, (frame%6)*n, Math.floor(frame/6)*n);
    }
    capture(idle, false, 1, 0);
    for (let i=0; i<count; i++) {capture(right, true, 1, i);capture(left, true, -1, i);}
    // The shoot rotation is fast, so eight samples of the authored turn are
    // enough for the offline fallback; walking-player mirrors them when needed.
    for (let i=0; i<8; i++) {
      const amount = i/7;
      const image = WalkingModel.renderFrame(false, -1, 0, amount);
      if (!image) throw Error('renderer failed while baking shoot frame '+i);
      s.clearRect(0, 0, n, n); s.drawImage(image, 0, 0);
      shoot.getContext('2d').drawImage(image, i*n, 0);
    }
    return {idle:idle.toDataURL('image/webp', .95), right:right.toDataURL('image/webp', .95),
            left:left.toDataURL('image/webp', .95), shoot:shoot.toDataURL('image/webp', .95)};
  });
  if (errors.length) throw Error(errors.join('\n'));
  for (const [name, uri] of Object.entries(images)) {
    if (!uri.startsWith('data:image/webp;base64,')) throw Error('Chromium did not produce WebP');
    const path = join(root, `web/assets/walking-${name}.webp`);
    await writeFile(path, Buffer.from(uri.split(',')[1], 'base64'));
    console.log(path);
  }
} finally {
  await browser.close();
  await unlink(dataPath).catch(() => {});
  await unlink(htmlPath).catch(() => {});
}
