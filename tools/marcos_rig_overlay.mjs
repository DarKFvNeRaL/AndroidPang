// Render the original Marco mesh with its existing arm-bone origins marked.
// This is a rigging diagnostic, not a shooting-animation preview or a build.
//
// CHROME_BIN=/path/to/chromium node tools/marcos_rig_overlay.mjs \
//     /path/to/walkingmarcostest.glb build/marco-rig-audit/idle
//
// The verified 4K comparison GLB from tools/build_popattack4k.py is also
// accepted for a lower-texture-memory diagnostic. Requires playwright-core and
// WebGL. The small loopback server exists only during this local capture.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir, stat, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

if (!process.argv[2] || !process.argv[3])
  throw new Error('usage: marcos_rig_overlay.mjs <verified-original-or-4k.glb> <output-prefix>');
const modelPath = resolve(process.argv[2]);
const prefix = resolve(process.argv[3]);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const digests = new Map([
  ['fd2fd13043b93052ccfade669f4b1cd983ca5ae75171a5ab2710711dbebd67f9', 'original 8K'],
  ['31d7b0c1ef8c8b4c14c07a6b5cf27150d280727641269a754483c5b084d62488', '4K comparison'],
]);
const hash = createHash('sha256');
for await (const chunk of createReadStream(modelPath)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (!digests.has(modelHash)) throw new Error('expected the verified original GLB or the verified 4K test GLB');
const modelSize = (await stat(modelPath)).size;

// Do not expose arbitrary files: this short-lived server only serves the
// explicitly verified model and a blank document to the local browser.
const server = createServer((request, response) => {
  if (request.url === '/') {
    response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    response.end('<!doctype html><meta charset="utf-8"><title>Marco rig audit</title>');
  } else if (request.url === '/model.glb') {
    response.writeHead(200, {'Content-Type': 'model/gltf-binary', 'Content-Length': modelSize});
    createReadStream(modelPath).on('error', () => response.destroy()).pipe(response);
  } else {
    response.writeHead(404); response.end();
  }
});
await new Promise((done, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', done);
});
const defaultArgs = ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
                     '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROME_BIN,
    args: JSON.parse(process.env.CHROME_ARGS || JSON.stringify(defaultArgs))});
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load'});
  await page.addScriptTag({path: resolve(root, 'web/three.min.js')});
  await page.addScriptTag({path: resolve(root, 'web/GLTFLoader.js')});
  const result = await page.evaluate(async () => {
    const response = await fetch('/model.glb');
    if (!response.ok) throw new Error(`GLB HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    const gltf = await new Promise((resolve, reject) => new THREE.GLTFLoader().parse(bytes, '', resolve, reject));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 640;
    const renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true, preserveDrawingBuffer: true});
    renderer.setPixelRatio(1); renderer.setSize(640, 640, false); renderer.setClearColor(0, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene(), root = new THREE.Group(), hero = gltf.scene;
    scene.add(root);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.0);
    key.position.set(-2, 4, 5); scene.add(key);
    const camera = new THREE.OrthographicCamera(-.55, .55, 1, -1, .01, 100);
    // Match the game's framing before applying its 0.1-radian lean and walk.
    const box = new THREE.Box3().setFromObject(hero);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const half = Math.max(size.y, 1e-6) * .60;
    camera.left = -half; camera.right = half; camera.top = half; camera.bottom = -half;
    camera.updateProjectionMatrix();
    camera.position.set(center.x, center.y + .09, 6);
    camera.lookAt(center.x, center.y + .09, center.z);
    hero.rotation.x = .10; root.add(hero);
    const mixer = new THREE.AnimationMixer(hero);
    const action = mixer.clipAction(gltf.animations[0]);
    action.play(); action.paused = true; action.time = .11; mixer.update(0);
    const meshes = [];
    hero.traverse(object => { if (object.isSkinnedMesh) meshes.push(object); });
    if (meshes.length !== 1) throw new Error('expected one skinned mesh');
    const mesh = meshes[0];
    const names = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
                   'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
    const bones = names.map(name => mesh.skeleton.bones.find(bone => bone.name === name));
    if (bones.some(bone => !bone)) throw new Error('missing expected arm bone');
    const output = [], annotations = document.createElement('canvas');
    annotations.width = annotations.height = 640;
    const context = annotations.getContext('2d');
    for (const [view, angle] of [['front', 0], ['right', Math.PI / 2],
                                 ['back', Math.PI], ['left', -Math.PI / 2]]) {
      root.rotation.y = angle; scene.updateMatrixWorld(true); renderer.render(scene, camera);
      context.fillStyle = '#809da9'; context.fillRect(0, 0, 640, 640);
      context.drawImage(renderer.domElement, 0, 0);
      context.font = '12px sans-serif';
      context.fillStyle = '#ffffff';
      context.fillText(`Original arm-bone origins at 0.11 s — ${view}`, 12, 20);
      const points = {};
      for (const bone of bones) {
        const world = bone.getWorldPosition(new THREE.Vector3());
        const local = mesh.worldToLocal(world.clone());
        const projected = world.clone().project(camera);
        const x = (projected.x + 1) * 320, y = (1 - projected.y) * 320;
        const color = bone.name.startsWith('Left') ? '#34ff4f' : '#ffcf29';
        context.fillStyle = color; context.beginPath(); context.arc(x, y, 4, 0, 2 * Math.PI); context.fill();
        if (view === 'front') {
          const offsets = {LeftShoulder: [8, 32], RightShoulder: [-78, 32],
                           LeftArm: [5, -8], RightArm: [-45, -8],
                           LeftForeArm: [5, 18], RightForeArm: [5, 18],
                           LeftHand: [5, -8], RightHand: [5, -8]};
          const [dx, dy] = offsets[bone.name];
          const label = bone.name.replace('Left', 'L ').replace('Right', 'R ');
          context.lineWidth = 3; context.strokeStyle = '#162d35';
          context.strokeText(label, x + dx, y + dy);
          context.fillStyle = color; context.fillText(label, x + dx, y + dy);
        }
        points[bone.name] = local.toArray();
      }
      output.push({view, points, png: annotations.toDataURL('image/png')});
    }
    renderer.dispose();
    return output;
  });
  assert.deepEqual(errors, []);
  await mkdir(dirname(prefix), {recursive: true});
  const bones = result[0].points;
  for (const frame of result) {
    assert.ok(frame.png.startsWith('data:image/png;base64,'));
    await writeFile(`${prefix}-${frame.view}.png`, Buffer.from(frame.png.split(',')[1], 'base64'));
  }
  const report = {model_sha256: modelHash, variant: digests.get(modelHash), idle_time_seconds: .11,
                  bone_origins_in_mesh_coordinates: bones};
  await writeFile(`${prefix}-bones.json`, JSON.stringify(report, null, 2) + '\n');
  console.log(`Saved four 640px joint overlays and ${prefix}-bones.json (${digests.get(modelHash)}).`);
} finally {
  if (browser) await browser.close();
  await new Promise(done => server.close(done));
}
