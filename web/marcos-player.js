/* Composite the selected unanimated GLB, or its exact pre-rendered views, over
 * the game. Turning changes the rigid model's direction; no walk is invented. */
'use strict';
let heroPaintRect = null;
const heroFrameSize = 76, heroFootGap = 29 / 320;
function drawPlayerShadow() {
 const height = Math.max(0, ground - player.feet), f = shadowFraction(height);
 drawGroundShade(player.x, height, 10 + 9*f, 2.7 + 2*f, .58*(1-f)**2);
}
function drawPlayer() {
 const moving = mode === 'playing' && !!player.moving, direction = player.face < 0 ? -1 : 1;
 let image = null, kind = 'live';
 if (!lowGraphics) { MarcosModel.ensure(); image = MarcosModel.renderFrame(moving, direction); }
 if (!image) {
   kind = moving ? (direction < 0 ? 'left' : 'right') : 'idle';
   image = document.getElementById('marcos-' + kind);
   if (image && image.dataset.src && !image.getAttribute('src')) image.src = image.dataset.src;
   if (!image || !image.naturalWidth) {kind = 'idle'; image = document.getElementById('marcos-idle');}
 }
 if (!image || !(image.naturalWidth || image.width)) {heroPaintRect = null; return;}
 const size = heroFrameSize, x = player.x - size/2, y = player.feet + size*heroFootGap - size;
 const smooth = ctx.imageSmoothingEnabled, quality = ctx.imageSmoothingQuality;
 ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
 ctx.drawImage(image, 0, 0, 320, 320, x, y, size, size);
 ctx.imageSmoothingEnabled = smooth; ctx.imageSmoothingQuality = quality;
 heroPaintRect = {x:player.x, feet:player.feet, left:x, top:y, size, direction, moving, source:kind};
}
