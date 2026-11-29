/* Composite the rigged character's breathing idle and left/right walk over the
 * game. Low/no-WebGL uses frames baked from the very same model and clips. */
'use strict';
let heroPaintRect = null;
const heroFrameSize = 76, heroIdleFrames = 36, heroWalkFrames = 24;
// Lowest opaque pixel per walk sample keeps the visible feet on the floor/deck.
const heroWalkBottom = [294,293,288,289,289,289,291,295,302,301,294,293,293,290,290,290,290,290,292,296,304,301,297,296];
let heroLastActor = null, heroLastTick = null, heroLastReal = null;
let heroWasMoving = false, heroWalkTime = 0, heroIdleTime = 0, heroSlowFrames = 0;
function drawPlayerShadow() {
 const height = Math.max(0, ground - player.feet), f = shadowFraction(height);
 drawGroundShade(player.x, height, 10 + 9*f, 2.7 + 2*f, .58*(1-f)**2);
}
function drawPlayer() {
 const moving = mode === 'playing' && !!player.moving, direction = player.face < 0 ? -1 : 1;
 if (heroLastActor !== player) {heroLastActor = player; heroLastTick = heroLastReal = null;
   heroWasMoving = false; heroWalkTime = heroIdleTime = heroSlowFrames = 0;}
 const elapsed = heroLastTick === null ? 0 : Math.max(0, Math.min(.25, tick - heroLastTick));
 const now = performance.now(), realElapsed = heroLastReal === null ? 0 : now - heroLastReal;
 // Weak GPUs can render the same animation from pre-baked frames instead.
 if (mode === 'playing' && MarcosModel.available() && elapsed > 0 && elapsed <= .05 &&
     realElapsed > 45 && realElapsed < 5000) heroSlowFrames++;
 else if (elapsed > 0) heroSlowFrames = 0;
 if (heroSlowFrames >= 8) {MarcosModel.useFallback('sustained slow rendering'); heroSlowFrames = 0;}
 if (moving) {
   heroWalkTime = heroWasMoving ? (heroWalkTime + elapsed) % MarcosModel.walkDuration : 0;
   heroIdleTime = 0;
 } else {
   heroWalkTime = 0; heroIdleTime = (heroIdleTime + elapsed) % MarcosModel.idleDuration;
 }
 heroLastTick = tick; heroLastReal = now; heroWasMoving = moving;
 const idleFrame = Math.min(heroIdleFrames-1, Math.floor(heroIdleTime / MarcosModel.idleDuration * heroIdleFrames));
 const walkFrame = Math.min(heroWalkFrames-1, Math.floor(heroWalkTime / MarcosModel.walkDuration * heroWalkFrames));
 let image = null, kind = 'live', frame = moving ? walkFrame : idleFrame, sx = 0, sy = 0;
 if (!lowGraphics) {MarcosModel.ensure(); image = MarcosModel.renderFrame(moving, direction, moving ? heroWalkTime : heroIdleTime);}
 if (!image) {
   kind = moving ? (direction < 0 ? 'left' : 'right') : 'idle';
   image = document.getElementById('marcos-' + kind);
   if (image && image.dataset.src && !image.getAttribute('src')) image.src = image.dataset.src;
   if (!image || !image.naturalWidth) {kind = 'idle'; frame = idleFrame; image = document.getElementById('marcos-idle');}
   sx = frame%6*320; sy = Math.floor(frame/6)*320;
 }
 if (!image || !(image.naturalWidth || image.width)) {heroPaintRect = null; return;}
 const bottom = moving && kind !== 'idle' ? heroWalkBottom[walkFrame] : 288;
 const size = heroFrameSize, x = player.x - size/2, y = player.feet - (bottom+1)*size/320;
 const smooth = ctx.imageSmoothingEnabled, quality = ctx.imageSmoothingQuality;
 ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
 ctx.drawImage(image, sx, sy, 320, 320, x, y, size, size);
 ctx.imageSmoothingEnabled = smooth; ctx.imageSmoothingQuality = quality;
 heroPaintRect = {x:player.x, feet:player.feet, left:x, top:y, size, direction, moving, frame, source:kind};
}
