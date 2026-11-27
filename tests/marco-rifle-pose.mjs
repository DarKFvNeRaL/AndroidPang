// Non-shipping regression for the user-supplied walking rig and separate gun.
// First generate 4K preview copies, then run:
//   CHROME_BIN=/path/to/chromium node tests/marco-rifle-pose.mjs <walk-4k.glb> <gun-4k.glb>
// Requires playwright-core, Chromium and WebGL. This does not test an APK.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';

const paths = {
  '/walk.glb': resolve(process.argv[2] || 'build/user-marco-animations/walking-preview-4k.glb'),
  '/gun.glb': resolve(process.argv[3] || 'build/user-marco-animations/gun-preview-4k.glb')
};
for (const path of Object.values(paths)) await stat(path);
const server = createServer(async (req, res) => {
  if (req.url === '/') { res.writeHead(200, {'Content-Type':'text/html'}); return res.end('<title>Marco rifle-pose regression</title>'); }
  if (paths[req.url]) {
    const path = paths[req.url]; res.writeHead(200, {'Content-Type':'model/gltf-binary', 'Content-Length':(await stat(path)).size});
    return createReadStream(path).on('error', () => res.destroy()).pipe(res);
  }
  res.writeHead(404); res.end();
});
await new Promise((done,reject) => { server.once('error',reject); server.listen(0,'0.0.0.0',done); });
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN,
  args:JSON.parse(process.env.CHROME_ARGS || JSON.stringify(['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']))});
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.addScriptTag({path:resolve('web/three.min.js')});
  await page.addScriptTag({path:resolve('web/GLTFLoader.js')});
  await page.addScriptTag({path:resolve('variants/marco-4k/pose.js')});
  const result = await page.evaluate(async () => {
    async function load(url) {
      const response = await fetch(url); if (!response.ok) throw new Error('HTTP '+response.status);
      const bytes = await response.arrayBuffer();
      return await new Promise((ok, fail) => new THREE.GLTFLoader().parse(bytes, '', ok, fail));
    }
    const walk = await load('/walk.glb'), rifle = await load('/gun.glb');
    if (!walk.animations.length) throw new Error('walking GLB has no clip');
    const scene = new THREE.Scene(), root = new THREE.Group(), hero = walk.scene, gun = rifle.scene;
    scene.add(root); root.add(hero); hero.rotation.x = .10; hero.add(gun); gun.scale.setScalar(.4);
    const mixer = new THREE.AnimationMixer(hero), action = mixer.clipAction(walk.animations[0]);
    action.play(); action.paused = true; action.time = .11; mixer.update(0); scene.updateMatrixWorld(true);
    const pose = MarcoRiflePose.create(THREE,scene,hero,gun);
    const lower = ['Hips','Spine','Spine1','Spine2','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
    const upper = ['RightShoulder','RightArm','RightForeArm','LeftShoulder','LeftArm','LeftForeArm'];
    const state = name => {const b=hero.getObjectByName(name);return [...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()];};
    let maxError=0,maxReach=0,maxLowerChange=0,maxStep=0,vertical=0;
    for(let gait=0;gait<32;gait++) {
      let previous=null;
      for(let stage=0;stage<=20;stage++) {
        action.time=gait*walk.animations[0].duration/32; mixer.update(0); scene.updateMatrixWorld(true);
        const before=Object.fromEntries(lower.map(n=>[n,state(n)]));
        const report=pose.update(stage/20);
        for(const part of ['right','left']) {maxError=Math.max(maxError,report[part].error); maxReach=Math.max(maxReach,report[part].reach);}
        for(const n of lower)state(n).forEach((v,i)=>{maxLowerChange=Math.max(maxLowerChange,Math.abs(v-before[n][i]));});
        const quats=Object.fromEntries(upper.map(n=>[n,hero.getObjectByName(n).quaternion.clone()]));
        if(previous)for(const n of upper)maxStep=Math.max(maxStep,previous[n].angleTo(quats[n]));
        previous=quats;
        if(stage===20) {
          const lo=gun.localToWorld(new THREE.Vector3(-.9,0,0));
          const hi=gun.localToWorld(new THREE.Vector3(.9,0,0));
          vertical=Math.min(vertical || 1, hi.clone().sub(lo).normalize().dot(new THREE.Vector3(0,1,0)));
        }
      }
    }
    // Render representative poses and ensure neither the figure nor rifle is
    // cut off by the 640px frame. This uses alpha, not a colored background.
    const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(640,640,false);renderer.setClearColor(0,0);renderer.outputEncoding=THREE.sRGBEncoding;
    scene.add(new THREE.HemisphereLight(0xffffff,0x445566,1.15));
    const key=new THREE.DirectionalLight(0xffffff,1);key.position.set(-2,4,5);scene.add(key);
    const camera=new THREE.OrthographicCamera(-1.12,1.12,1.12,-1.12,.01,100);camera.position.set(0,.84,6);camera.lookAt(0,.84,0);
    const copy=document.createElement('canvas');copy.width=copy.height=640;const ctx=copy.getContext('2d',{willReadFrequently:true});
    const boxes=[];
    for(const [gait,shot,yaw] of [[.11,0,0],[.11,1,Math.PI],[.11,1,0],[.11,1,-1.4],[.60,1,Math.PI],[.60,0,1.4],[.30,.5,-2.3]]) {
      action.time=gait;mixer.update(0);root.rotation.y=yaw;pose.update(shot);renderer.render(scene,camera);
      ctx.clearRect(0,0,640,640);ctx.drawImage(canvas,0,0);const pixels=ctx.getImageData(0,0,640,640).data;
      let left=640,right=-1,top=640,bottom=-1,count=0;
      for(let y=0;y<640;y++)for(let x=0;x<640;x++)if(pixels[(y*640+x)*4+3]>8){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++;}
      boxes.push({gait,shot,yaw,left,right,top,bottom,count});
    }
    renderer.dispose();
    return {maxError,maxReach,maxLowerChange,maxStep,vertical,boxes};
  });
  assert.deepEqual(errors, []);
  assert.ok(result.maxError < .0001, `wrist/weapon drift ${result.maxError}`);
  assert.ok(result.maxReach < .95, `arm overextended ${result.maxReach}`);
  assert.ok(result.maxLowerChange < 1e-7, `walk changed ${result.maxLowerChange}`);
  assert.ok(result.maxStep < .25, `pose discontinuity ${result.maxStep}`);
  assert.ok(result.vertical > .98, `muzzle not vertical/upward ${result.vertical}`);
  for (const box of result.boxes) {
    assert.ok(box.count > 3000, 'empty render '+JSON.stringify(box));
    assert.ok(box.left > 2 && box.right < 637 && box.top > 2 && box.bottom < 637, 'frame clipping '+JSON.stringify(box));
  }
  console.log('PASS: 672 gait/shot combinations, wrist-target residual, unchanged lower tracks, sampled joint continuity, upward muzzle and unclipped frame');
  console.log('WARNING: wrist-target proximity is not mesh contact; the prototype has a known rifle/hair intersection and must not be shipped.');
  console.log(JSON.stringify(result));
} finally { await browser.close(); server.close(); }
