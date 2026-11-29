/* Composite the selected walking GLB over the existing 2D game. The sprite
 * sheets are baked from the same model/clip/shader and are used while it loads,
 * in Low/recovery graphics and if WebGL or the model fails. */
'use strict';
let heroPaintRect = null;
const heroFrameSize = 76, heroFootGap = 9 / 320, heroWalkSpeed = 1.25;
const SHOOT_TIME = .15;
let heroLastActor = null, heroLastTick = null, heroWasMoving = false, heroWalkTime = 0;
let heroLastReal = null, heroSlowFrames = 0;

function drawPlayerShadow() {
 const height = Math.max(0, ground - player.feet), f = shadowFraction(height);
 drawGroundShade(player.x, height, 10 + 9*f, 2.7 + 2*f, .58*(1-f)**2);
}
function drawPlayer() {
 const shotPhase = mode === 'playing' && player.shoot > 0 ? 1 - player.shoot / SHOOT_TIME : 0;
 // Snap into the back-turn, then ease out so walking resumes right after.
 const shooting = shotPhase ? (shotPhase < .35 ? shotPhase / .35 : (1 - shotPhase) / .65) : 0;
 const moving = mode === 'playing' && !!player.moving && !shotPhase, direction = player.face < 0 ? -1 : 1;
 if (heroLastActor !== player) {heroLastActor = player; heroLastTick = null; heroLastReal = null;
   heroWasMoving = false; heroWalkTime = 0; heroSlowFrames = 0;}
 const elapsed = heroLastTick === null ? 0 : Math.max(0, Math.min(.25, tick - heroLastTick));
 const now = performance.now(), realElapsed = heroLastReal === null ? 0 : now - heroLastReal;
 // If a weak GPU repeatedly stalls real gameplay below ~22 FPS, switch to
 // identical baked walk frames. Ignore pauses, synthetic time jumps and isolated
 // slow frames; physics and player speed are never adjusted by this decision.
 if (WalkingModel.available() && elapsed > 0 && elapsed <= .05 &&
     realElapsed > 45 && realElapsed < 5000) heroSlowFrames++;
 else if (elapsed > 0) heroSlowFrames = 0;
 if (heroSlowFrames >= 6) {WalkingModel.useFallback('sustained slow rendering'); heroSlowFrames = 0;}
 if (!moving) heroWalkTime = 0;
 else if (heroWasMoving) heroWalkTime = (heroWalkTime + elapsed*heroWalkSpeed) % WalkingModel.duration;
 heroLastTick = tick; heroLastReal = now; heroWasMoving = moving;
 const frame = Math.min(WalkingModel.frames-1, Math.floor(heroWalkTime / WalkingModel.duration * WalkingModel.frames));
 let image = null, kind = 'live', sx = 0, sy = 0;
 if (!lowGraphics) { WalkingModel.ensure(); image = WalkingModel.renderFrame(moving, direction, frame, shooting); }
 if (!image) {
   kind = shooting ? 'shoot' : moving ? (direction < 0 ? 'left' : 'right') : 'idle';
   image = document.getElementById('walking-' + kind);
   if (image && image.dataset.src && !image.getAttribute('src')) image.src = image.dataset.src;
   if (!image || !image.naturalWidth) {kind = 'idle'; image = document.getElementById('walking-idle');}
   if (kind === 'shoot') sx = Math.round(Math.max(0, Math.min(1, shooting))*7)*320;
   else if (kind !== 'idle') {sx = frame%6*320; sy = Math.floor(frame/6)*320;}
 }
 if (!image || !(image.naturalWidth || image.width)) {heroPaintRect = null; return;}
 const size = heroFrameSize, x = player.x - size/2, y = player.feet + size*heroFootGap - size;
 const smooth = ctx.imageSmoothingEnabled, quality = ctx.imageSmoothingQuality;
 ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
 // The authored shoot pose turns away to the character's left, where the
 // held rifle stays visible. Mirror it when the shot follows rightward travel.
 const mirror = !!shooting && direction > 0;
 if (mirror) { ctx.save(); ctx.translate(2 * player.x, 0); ctx.scale(-1, 1); }
 ctx.drawImage(image, sx, sy, 320, 320, x, y, size, size);
 if (mirror) ctx.restore();
 ctx.imageSmoothingEnabled = smooth; ctx.imageSmoothingQuality = quality;
 heroPaintRect = {x:player.x, feet:player.feet, left:x, top:y, size, direction, moving, frame, shooting, source:kind};
}
