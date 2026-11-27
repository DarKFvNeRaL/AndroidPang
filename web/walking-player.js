/* Composite the selected walking GLB over the existing 2D game. The sprite
 * sheets are baked from the same model/clip/shader and are used while it loads,
 * in Low/recovery graphics and if WebGL or the model fails. */
'use strict';
let heroPaintRect = null;
const heroFrameSize = 76, heroFootGap = 9 / 320, heroWalkSpeed = 1.25;
let heroLastActor = null, heroLastTick = null, heroWasMoving = false, heroWalkTime = 0;

function drawPlayerShadow() {
 const height = Math.max(0, ground - player.feet), f = shadowFraction(height);
 drawGroundShade(player.x, height, 10 + 9*f, 2.7 + 2*f, .58*(1-f)**2);
}
function drawPlayer() {
 const moving = mode === 'playing' && !!player.moving, direction = player.face < 0 ? -1 : 1;
 if (heroLastActor !== player) {heroLastActor = player; heroLastTick = null; heroWasMoving = false; heroWalkTime = 0;}
 const elapsed = heroLastTick === null ? 0 : Math.max(0, Math.min(.25, tick - heroLastTick));
 if (!moving) heroWalkTime = 0;
 else if (heroWasMoving) heroWalkTime = (heroWalkTime + elapsed*heroWalkSpeed) % WalkingModel.duration;
 heroLastTick = tick; heroWasMoving = moving;
 const frame = Math.min(WalkingModel.frames-1, Math.floor(heroWalkTime / WalkingModel.duration * WalkingModel.frames));
 let image = null, kind = 'live', sx = 0, sy = 0;
 if (!lowGraphics) { WalkingModel.ensure(); image = WalkingModel.renderFrame(moving, direction, frame); }
 if (!image) {
   kind = moving ? (direction < 0 ? 'left' : 'right') : 'idle';
   image = document.getElementById('walking-' + kind);
   if (image && image.dataset.src && !image.getAttribute('src')) image.src = image.dataset.src;
   if (!image || !image.naturalWidth) {kind = 'idle'; image = document.getElementById('walking-idle');}
   if (kind !== 'idle') {sx = frame%6*320; sy = Math.floor(frame/6)*320;}
 }
 if (!image || !(image.naturalWidth || image.width)) {heroPaintRect = null; return;}
 const size = heroFrameSize, x = player.x - size/2, y = player.feet + size*heroFootGap - size;
 const smooth = ctx.imageSmoothingEnabled, quality = ctx.imageSmoothingQuality;
 ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
 ctx.drawImage(image, sx, sy, 320, 320, x, y, size, size);
 ctx.imageSmoothingEnabled = smooth; ctx.imageSmoothingQuality = quality;
 heroPaintRect = {x:player.x, feet:player.feet, left:x, top:y, size, direction, moving, frame, source:kind};
}
