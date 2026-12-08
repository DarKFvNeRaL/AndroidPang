// tweak4 (user): build web/assets/hero-basis-<state>.js, the Basis Universal (KTX2,
// UASTC LDR 4x4 + Zstandard) textures for Marcos's GPU lighting.
//
// For every frame of each full-set state it bakes exactly the 192x320 colour
// and material textures EnergyLighting's upload() builds on a 2D canvas (same
// crop, density, smoothing rule and neutral-normal fill, rows flipped like
// UNPACK_FLIP_Y_WEBGL), then encodes each state/map as one texture array.
//
//   BASISU=/path/to/basisu CHROME_BIN=/path/to/chrome [ONLY=state,...] node tools/build_hero_basis.mjs
//
// basisu is the official encoder (github.com/BinomialLLC/basis_universal).
// Flags: -uastc -uastc_level 4 (highest UASTC effort) -tex_type 2darray -ktx2;
// material maps add -linear (they hold normals/occlusion, not sRGB colour).
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdtempSync, writeFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname} from 'node:path';
import {execFileSync} from 'node:child_process';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const basisu = process.env.BASISU || 'basisu';
const work = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'hero-basis-'));
const W = 192, H = 320;
// Uncompressed 32-bit TGA, top-left origin (RGBA in, BGRA on disk).
function tga(path, rgba) {
  const head = Buffer.alloc(18); head[2] = 2; head.writeUInt16LE(W, 12); head.writeUInt16LE(H, 14); head[16] = 32; head[17] = 0x28;
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < px.length; i += 4) { px[i] = rgba[i + 2]; px[i + 1] = rgba[i + 1]; px[i + 2] = rgba[i]; px[i + 3] = rgba[i + 3]; }
  writeFileSync(path, Buffer.concat([head, px]));
}
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN, args: ['--allow-file-access-from-files', '--no-sandbox']});
const out = {};
try {
  const page = await (await browser.newContext({viewport: {width: 800, height: 360}})).newPage();
  await page.goto(pathToFileURL(join(root, 'web/index.html')).href, {waitUntil: 'load'});
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null; // optional: rebuild some states
  const names = (await page.evaluate(() => Object.keys(energyMeta.states).filter(k => !k.endsWith('-low'))))
    .filter(k => !only || only.includes(k));
  for (const name of names) {
    const frames = await page.evaluate(async ({name, W, H}) => {
      const st = energyMeta.states[name], ims = ['color', 'material'].map(m => document.getElementById(`energy-${name}-${m}`));
      for (const im of ims) { if (!im.getAttribute('src')) im.src = im.dataset.src; await im.decode(); }
      const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d', {willReadFrequently: true});
      const res = [];
      for (let frame = 0; frame < st.frameCount; frame++) for (let i = 0; i < 2; i++) {
        // Same drawing as EnergyLighting upload() (web/energy-lighting.js).
        const scale = st.scale || 1, columns = st.columns || 4, density = W / 384, [x, y, w, h] = st.crop;
        ctx.clearRect(0, 0, W, H);
        if (i) { ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, W, H); }
        ctx.imageSmoothingEnabled = scale === density;
        const [cw, ch] = i ? st.mapCell : [w * scale, h * scale], sx = (frame % columns) * cw, sy = Math.floor(frame / columns) * ch;
        ctx.drawImage(ims[i], sx, sy, cw, ch, Math.round(x * density), Math.round(y * density), Math.round(w * density), Math.round(h * density));
        const d = ctx.getImageData(0, 0, W, H).data, f = new Uint8Array(d.length);
        for (let r = 0; r < H; r++) f.set(d.subarray(r * W * 4, (r + 1) * W * 4), (H - 1 - r) * W * 4);
        let s = ''; for (let k = 0; k < f.length; k += 8192) s += String.fromCharCode.apply(null, f.subarray(k, k + 8192));
        res.push(btoa(s));
      }
      return res;
    }, {name, W, H});
    out[name] = {};
    for (const [m, map] of [[0, 'color'], [1, 'material']]) {
      const list = [];
      for (let f = 0; f * 2 + m < frames.length; f++) {
        const p = join(work, `${name}-${map}-${String(f).padStart(3, '0')}.tga`);
        tga(p, Buffer.from(frames[f * 2 + m], 'base64')); list.push(p);
      }
      writeFileSync(join(work, 'list.txt'), list.join('\n') + '\n');
      const ktx = join(work, `${name}-${map}.ktx2`);
      execFileSync(basisu, ['-uastc', '-uastc_level', '4', ...(map === 'material' ? ['-linear'] : []), '-tex_type', '2darray', '-ktx2',
        '@' + join(work, 'list.txt'), '-output_file', ktx], {stdio: 'ignore'});
      out[name][map] = readFileSync(ktx).toString('base64');
      console.log(name, map, list.length, 'frames', readFileSync(ktx).length, 'bytes');
    }
  }
} finally { await browser.close(); rmSync(work, {recursive: true, force: true}); }
for (const [name, maps] of Object.entries(out)) {
  writeFileSync(join(root, `web/assets/hero-basis-${name}.js`),
    '// Generated by tools/build_hero_basis.mjs: KTX2 (UASTC LDR 4x4, Zstandard) texture arrays\n' +
    '// (colour, material) for EnergyBasis (web/energy-basis.js).\n' +
    `(window.HERO_BASIS=window.HERO_BASIS||{})[${JSON.stringify(name)}]=${JSON.stringify(maps)};\n`);
  console.log(`wrote web/assets/hero-basis-${name}.js`);
}
