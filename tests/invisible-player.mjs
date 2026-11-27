// Run against web/index.html, extracted APK assets/index.html, or standalone HTML.
// Verifies that changing the player's pose/position paints no body or shadow,
// while actual controls, firing, collisions and active boost feedback still work.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const entry = pathToFileURL(resolve(process.argv[2] || 'web/index.html')).href;
const configurations = [
  {name: 'normal', low: false},
  {name: 'low', low: true},
  {name: 'no-webgl', low: false, noWebGL: true},
  {name: 'recovery', low: true, hash: '#recovery'},
  {name: 'reduced-motion', low: false, reduced: true},
];
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? {executablePath: process.env.CHROME_BIN} : {}),
  // Local extracted APK assets need file-to-file access for canvas readback.
  args: ['--allow-file-access-from-files', ...JSON.parse(process.env.CHROME_ARGS || '[]')],
});
try {
  for (const config of configurations) {
    const context = await browser.newContext({
      viewport: {width: 844, height: 390},
      reducedMotion: config.reduced ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({low, noWebGL}) => {
      localStorage.setItem('pop-panic-low', low ? 'on' : 'off');
      // Freeze the simulation for deterministic, same-frame pixel comparisons.
      window.requestAnimationFrame = () => 0;
      if (noWebGL) {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
          return /webgl/i.test(kind) ? null : get.call(this, kind, ...args);
        };
      }
    }, config);
    await page.goto(entry + (config.hash || ''), {waitUntil: 'load'});
    const title = await page.evaluate(() => {
      const mascot = document.querySelector('.menu-mascot');
      return {
        noBefore: getComputedStyle(mascot, '::before').content === 'none',
        vera: getComputedStyle(mascot, '::after').backgroundImage !== 'none',
        dogs: ['i', 'b'].every(s => getComputedStyle(document.querySelector('.menu-dogs ' + s)).backgroundImage !== 'none'),
        renderer: typeof drawPlayer,
        shadow: typeof drawPlayerShadow,
        oldModel: typeof Marcos3D,
        oldImages: document.querySelectorAll('[id^="hero-3d"]').length,
        companionDisabled: !DOG_ENABLED,
      };
    });
    assert.deepEqual(title, {noBefore: true, vera: true, dogs: true,
      renderer: 'undefined', shadow: 'undefined', oldModel: 'undefined', oldImages: 0,
      companionDisabled: true}, `${config.name}: title/presentation`);

    const pixels = await page.evaluate(() => {
      stage = 0; loadStage(); setMode('playing');
      balls=[]; bricks=[]; gulls=[]; snacks=[]; pickups=[]; pops=[]; labels=[]; shots=[]; reels=[];
      pup=null; shield=false; greenLeft=breakLeft=invul=heartTime=clearAura=0; lifeGrace=false;
      const snap = () => { draw(); return ctx.getImageData(0, 0, canvas.width, canvas.height).data; };
      const diff = (a,b) => { let n=0; for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++; return n; };
      const tests = {};
      for (const scene of ['playing', 'clear', 'knockout']) {
        setMode(scene);
        player.x=W*.3; player.feet=ground; player.face=1; player.moving=false; player.climb=null;
        const a=snap();
        player.x=W*.7; player.feet=ground-75; player.face=-1; player.moving=true;
        player.climb={deck:{u:.5,y:180,large:true},side:1};
        const b=snap();
        tests[scene]=diff(a,b);
      }
      setMode('playing'); player.x=W*.5; player.feet=ground; player.climb=null; player.moving=false;
      const unshielded=snap(); shield=true; const shielded=snap();
      tests.shieldPixels=diff(unshielded,shielded);
      return tests;
    });
    assert.deepEqual([pixels.playing, pixels.clear, pixels.knockout], [0,0,0],
      `${config.name}: no player body or shadow in any scene`);
    assert.ok(pixels.shieldPixels > 100, `${config.name}: shield feedback must still be visible`);

    // Use real keyboard events followed by deterministic simulation ticks.
    await page.evaluate(() => {
      loadStage(); setMode('playing'); bricks=[]; balls=[newBall(30,80,0,0,0)];
      player.x=W/2; ballStartHold=10; window.startX=player.x;
    });
    await page.keyboard.down('ArrowRight');
    await page.evaluate(() => { for(let i=0;i<24;i++) step(1/120); });
    await page.keyboard.up('ArrowRight');
    const movement = await page.evaluate(() => player.x-window.startX);
    assert.ok(Math.abs(movement-24.64)<1e-6, `${config.name}: movement speed (${movement})`);
    await page.keyboard.press('Space');
    const shot = await page.evaluate(() => ({n:shots.length,x:shots[0]?.x,playerX:player.x,tip:shots[0]?.tip}));
    assert.equal(shot.n,1,`${config.name}: immediate fire`);
    assert.equal(shot.x,shot.playerX,`${config.name}: projectile anchor`);
    await page.evaluate(() => step(.05));
    assert.ok(Math.abs(await page.evaluate(() => shots[0].tip) - (shot.tip - 321.4*.05)) < 1e-6,
      `${config.name}: projectile flight`);

    const collision = await page.evaluate(() => {
      loadStage(); setMode('playing'); bricks=[]; shield=false; invul=greenLeft=0; lives=3;
      const near=newBall(player.x,player.feet-20,1,0,1), far=newBall(20,20,1,0,1);
      const contact=[touchesHero(near),touchesHero(far)];
      balls=[near]; step(.001);
      const unshielded={lives, ballCount:balls.length, grace:lifeGrace};
      loadStage();setMode('playing');bricks=[];shield=true;speedBoots=true;lives=3;
      balls=[newBall(player.x,player.feet-20,1,0,1)];step(.001);
      return {contact,unshielded,protected:{lives,shield,breakLeft,speedBoots},stageFault};
    });
    assert.deepEqual(collision.contact,[true,false],`${config.name}: collision bounds`);
    assert.deepEqual(collision.unshielded,{lives:2,ballCount:2,grace:true},`${config.name}: life loss and split`);
    assert.equal(collision.protected.lives,3,`${config.name}: shield protection`);
    assert.equal(collision.protected.shield,false,`${config.name}: shield consumed`);
    assert.ok(collision.protected.breakLeft>0 && collision.protected.speedBoots,`${config.name}: shield feedback`);
    assert.equal(collision.stageFault,false);
    assert.deepEqual(errors,[],`${config.name}: uncaught browser errors`);
    console.log(`PASS ${config.name}: no character pixels; movement, firing, collision and boost feedback.`);
    await context.close();
  }
} finally {
  await browser.close();
}
