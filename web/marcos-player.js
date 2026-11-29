/* Reviewed 2D motion study, rendered independently of game physics. */
'use strict';
let heroPaintRect = null;
const heroCellWidth = 256, heroCellHeight = 320, heroPaintHeight = 70;
const heroPaintWidth = heroPaintHeight * heroCellWidth / heroCellHeight;
const heroFloor = heroMotionMeta.floor, heroUnit = heroPaintHeight / heroCellHeight;
const heroMod = (value, n) => ((value % n) + n) % n;
const heroApproach = (value, target, amount) => value < target
 ? Math.min(target, value + amount) : Math.max(target, value - amount);
let heroLastActor = null, heroWalkDistance = 0, heroClimbDistance = 0;
let heroIntensity = 0, heroRearMix = 0, heroClock = 0, heroFallTime = 0;
let heroShotAge = Infinity, heroHitAge = Infinity, heroLandingAge = Infinity;
let heroMoving = false;

// Decoding a full atlas on the first step can stall input for tens of
// milliseconds. Start two asynchronous decode workers while the title and
// countdown are visible; until a sheet is ready, use the small resting pose.
// Browsers may evict decoded images under memory pressure.
const heroPendingDecode = new WeakSet();
const heroMotionWarmup = (() => {
 const names = ['upper', 'idle-legs', 'upper-blink', 'gait-100', 'climb',
   ...heroMotionMeta.gaits.slice(0,-1).map(g => g.file.replace(/\.webp$/, ''))];
 const queue = names.map(name => document.getElementById('hero-motion-' + name))
   .filter(image => image && typeof image.decode === 'function');
 for (const image of queue) heroPendingDecode.add(image);
 async function worker() {
   while (queue.length) {
     const image = queue.shift();
     try { await image.decode(); } catch {} finally { heroPendingDecode.delete(image); }
   }
 }
 return Promise.all([worker(), worker()]);
})();

function resetHeroMotionIfNeeded() {
 if (heroLastActor === player) return;
 heroLastActor = player;
 heroWalkDistance = heroClimbDistance = heroIntensity = heroRearMix = heroClock = heroFallTime = 0;
 heroShotAge = heroHitAge = heroLandingAge = Infinity;
 heroMoving = false;
}
function advanceHeroEffects(dt) {
 resetHeroMotionIfNeeded();
 heroClock += dt;
 heroShotAge += dt; heroHitAge += dt; heroLandingAge += dt;
}
function heroReactShot() { resetHeroMotionIfNeeded(); heroShotAge = 0; }
function heroReactHit() { resetHeroMotionIfNeeded(); heroHitAge = 0; }

// Called once per actual physics step, after movement has been resolved.
// The sprite never moves the actor, changes a hitbox, or delays a shot.
function advanceHeroMotion(dt, oldX, oldFeet, wasClimbing, wasFalling) {
 advanceHeroEffects(dt);
 const climbing = !!player.climb, falling = !!player.falling;
 const onFoot = !climbing && !wasClimbing && !falling && !wasFalling;
 const distance = Math.abs(player.x - oldX);
 heroMoving = onFoot && distance > 1e-7;
 if (heroMoving) heroWalkDistance = heroMod(heroWalkDistance + distance, heroMotionMeta.strideUnits);
 heroIntensity = heroApproach(heroIntensity, heroMoving ? 1 : 0, dt / .20);
 heroRearMix = heroApproach(heroRearMix, climbing ? 1 : 0, dt / .22);
 // Anchor to the actual level's rung grid, not the time the climb started.
 // This also reverses on descent and holds still when vertical motion stops.
 if (climbing || wasClimbing) heroClimbDistance = ground - player.feet;
 if (falling) heroFallTime += dt;
 else {
   if (wasFalling && !climbing && player.feet >= oldFeet) heroLandingAge = 0;
   heroFallTime = 0;
 }
}

function drawPlayerShadow() {
 const height = Math.max(0, ground - player.feet), f = shadowFraction(height);
 drawGroundShade(player.x, height, 10 + 9*f, 2.7 + 2*f, .58*(1-f)**2);
}
function heroImage(name) { return document.getElementById('hero-motion-' + name); }
function heroImageReady(image) {
 return !!(image && image.complete && image.naturalWidth && !heroPendingDecode.has(image));
}
function drawHeroSingle(image) {
 ctx.drawImage(image, -heroCellWidth/2*heroUnit, -heroFloor*heroUnit,
   heroPaintWidth, heroPaintHeight);
}
function drawHeroFrame(image, frame) {
 ctx.drawImage(image, (frame%heroMotionMeta.columns)*heroCellWidth,
   Math.floor(frame/heroMotionMeta.columns)*heroCellHeight, heroCellWidth, heroCellHeight,
   -heroCellWidth/2*heroUnit, -heroFloor*heroUnit, heroPaintWidth, heroPaintHeight);
}
function drawHeroGait(image, frame) {
 const [x0,y0,x1,y1] = heroMotionMeta.gaitCrop, width=x1-x0, height=y1-y0;
 ctx.drawImage(image, (frame%heroMotionMeta.columns)*width,
   Math.floor(frame/heroMotionMeta.columns)*height, width, height,
   (x0-heroCellWidth/2)*heroUnit, (y0-heroFloor)*heroUnit, width*heroUnit, height*heroUnit);
}
function drawHeroFlash(x, y, age) {
 if (age >= .08) return;
 ctx.save(); ctx.globalAlpha *= 1-age/.08; ctx.fillStyle = '#fff8c7';
 ctx.beginPath(); ctx.moveTo(x,y-5);ctx.lineTo(x+1.3,y-1);
 ctx.lineTo(x+3.8,y);ctx.lineTo(x+1.3,y+1);ctx.lineTo(x,y+3);
 ctx.lineTo(x-1.3,y+1);ctx.lineTo(x-3.8,y);ctx.lineTo(x-1.3,y-1);ctx.closePath();ctx.fill();
 ctx.restore();
}
function drawPlayer() {
 resetHeroMotionIfNeeded();
 const direction = player.face < 0 ? -1 : 1;
 const climbing = !!player.climb, falling = !!player.falling;
 const clearing = mode === 'clear' || mode === 'paused' && pausedFrom === 'clear' || mode === 'won';
 const playingView = mode === 'playing' || mode === 'paused' && pausedFrom === 'playing';
 const shooting = playingView && heroShotAge < .38;
 const hit = heroHitAge < .42;
 const rear = heroRearMix > .5;
 const turnWidth = Math.max(.60, Math.abs(1 - 2*heroRearMix));
 const phase = heroWalkDistance / heroMotionMeta.strideUnits;
 const gaitFrame = Math.floor(phase * heroMotionMeta.frames) % heroMotionMeta.frames;
 const climbPhase = heroMod(heroClimbDistance / heroMotionMeta.climbStride, 1);
 const climbFrame = Math.floor(climbPhase * heroMotionMeta.frames) % heroMotionMeta.frames;
 const level = Math.min(heroMotionMeta.gaits.length, Math.round(heroIntensity * heroMotionMeta.gaits.length));
 let kind = clearing ? 'clear' : climbing || rear ? 'climb' : shooting
   ? (heroMoving ? 'shoot-walk' : 'shoot-idle') : falling ? 'fall'
   : heroMoving ? 'walk' : 'idle';
 let frame = kind === 'climb' ? climbFrame : gaitFrame;
 let blink = false, supportCorrection = 0, renderedPose = 'side', muzzle = null;
 const clearImage = document.getElementById('hero-2d-clear');
 const idleLegs = heroImage('idle-legs'), upper = heroImage('upper');
 const fallback = document.getElementById('hero-2d-shoot-idle');
 const fullBody = clearing && heroImageReady(clearImage) ? clearImage : null;
 const rearImage = heroImage('climb');
 const canDrawSide = heroImageReady(idleLegs) && heroImageReady(upper);
 if (!fullBody && !(rear && heroImageReady(rearImage)) && !canDrawSide && !heroImageReady(fallback)) {
   heroPaintRect = null; return;
 }
 ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
 ctx.translate(player.x, player.feet);
 // All reactions are paint-only. The fall uses the real in-game feet position;
 // the small landing squash does not move the collision or the projectile.
 if (falling && !shooting && !clearing) ctx.rotate(direction * (.11 + .025*Math.sin(heroFallTime*10)));
 if (hit && !clearing) {
   const strength = Math.exp(-heroHitAge*6), side = player.heroHitSide || 1;
   ctx.translate(side*2.2*strength, 0); ctx.rotate(side*.16*strength);
   if (Math.floor(heroHitAge*16)%2) ctx.globalAlpha = .65;
 }
 if (clearing && cheerTime < 1.5) ctx.translate(0, -1.8*Math.abs(Math.sin(cheerTime*7)));
 if (!clearing && !climbing && heroLandingAge < .32) {
   const squash = .11 * Math.sin(Math.PI * heroLandingAge / .32);
   ctx.scale(1+squash*.35, 1-squash);
 }
 const mirror = !clearing && !rear && direction < 0;
 if (!clearing) ctx.scale((rear ? 1 : direction) * turnWidth, 1);
 if (fullBody) {
   renderedPose = 'clear'; drawHeroFrame(fullBody, 0);
 } else if (rear && heroImageReady(rearImage)) {
   renderedPose = 'climb'; drawHeroFrame(rearImage, climbFrame);
 } else if (canDrawSide) {
   let hip = heroMotionMeta.idleHipOffset;
   const gait = level > 0 ? heroMotionMeta.gaits[level-1] : null;
   const legs = gait && heroImage(gait.file.replace(/\.webp$/, ''));
   if (gait && heroImageReady(legs)) {
     const captureFrame = heroMotionMeta.sourceFrames[0] + gaitFrame/heroMotionMeta.frames *
       (heroMotionMeta.sourceFrames[1]-heroMotionMeta.sourceFrames[0]);
     const flatSupport = captureFrame >= 70 && captureFrame <= 115 || captureFrame >= 140 && captureFrame <= 165;
     // The atlas is discrete; move a fully planted shoe back by the distance
     // travelled since its sample, including at boost speed and while firing.
     supportCorrection = level === heroMotionMeta.gaits.length && flatSupport
       ? -(phase - gaitFrame/heroMotionMeta.frames)*heroMotionMeta.strideUnits : 0;
     ctx.save(); ctx.translate(supportCorrection, 0); drawHeroGait(legs, gaitFrame); ctx.restore();
     hip = gait.hipOffsets[gaitFrame];
   } else drawHeroSingle(idleLegs);
   const recoil = shooting && !climbing && heroShotAge < .45 ? 1.55*Math.exp(-heroShotAge*11) : 0;
   const breath = Math.sin(heroClock * 2*Math.PI/3.2) * (.010 - .006*heroIntensity);
   const pivotX = (heroMotionMeta.upperPivot[0]-heroCellWidth/2)*heroUnit;
   const pivotY = (heroMotionMeta.upperPivot[1]-heroFloor)*heroUnit;
   // Align the reviewed muzzle with the existing x=player.x harpoon, mirrored
   // in either direction. Its initial height is within the arrow-head art.
   const muzzleX = (heroMotionMeta.muzzle[0]-heroCellWidth/2)*heroUnit;
   ctx.save(); ctx.translate(-muzzleX, hip*heroUnit + recoil); ctx.translate(pivotX,pivotY);
   ctx.scale(1,1+breath); ctx.translate(-pivotX,-pivotY);
   blink = !shooting && heroMod(heroClock,3.7)>3.44 && heroMod(heroClock,3.7)<3.55;
   const blinkImage = heroImage('upper-blink');
   drawHeroSingle(blink && heroImageReady(blinkImage) ? blinkImage : upper);
   ctx.restore();
   if (shooting && !climbing) {
     const rawY = (heroMotionMeta.muzzle[1]-heroFloor)*heroUnit;
     const muzzleY = pivotY + (rawY-pivotY)*(1+breath) + hip*heroUnit + recoil;
     const transform = ctx.getTransform();
     muzzle = {x:(transform.c*muzzleY+transform.e)*W/canvas.width,
       y:(transform.d*muzzleY+transform.f)*H/canvas.height};
     drawHeroFlash(0, muzzleY, heroShotAge);
   }
 } else {
   // The small previous raised-rifle pose is a loading/error fallback only.
   renderedPose = 'fallback'; drawHeroFrame(fallback, 0); kind = 'fallback'; frame = 0;
 }
 ctx.restore();
 heroPaintRect = {x:player.x, feet:player.feet, left:player.x-heroPaintWidth/2,
   top:player.feet-heroFloor*heroUnit, width:heroPaintWidth, height:heroPaintHeight,
   direction, moving:heroMoving, frame, source:kind, shooting, hit, falling, climbing,
   clearing, mirrored:mirror, rear, rearMix:heroRearMix, gaitLevel:level, phase,
   walkDistance:heroWalkDistance, climbDistance:heroClimbDistance, blink, renderedPose,
   supportCorrection, muzzle, shotAge:heroShotAge, hitAge:heroHitAge, landingAge:heroLandingAge};
}
