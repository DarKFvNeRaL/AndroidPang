/* Offline 2D character, animated independently of the unchanged game physics. */
'use strict';
let heroPaintRect = null;
const heroCellWidth = 256, heroCellHeight = 320, heroPaintHeight = 70;
const heroPaintWidth = heroPaintHeight * heroCellWidth / heroCellHeight;
const heroFloor = 304, heroWalkCycle = .84, heroIdleCycle = 3.2;
let heroLastActor = null, heroLastTick = null, heroLastFeet = null;
let heroWalkTime = 0, heroIdleTime = 0, heroClimbFrame = 0, heroFallTime = 0;

function drawPlayerShadow() {
 const height = Math.max(0, ground - player.feet), f = shadowFraction(height);
 drawGroundShade(player.x, height, 10 + 9*f, 2.7 + 2*f, .58*(1-f)**2);
}
function drawPlayer() {
 if (heroLastActor !== player) {
   heroLastActor = player; heroLastTick = heroLastFeet = null;
   heroWalkTime = heroIdleTime = heroClimbFrame = heroFallTime = 0;
 }
 const elapsed = heroLastTick === null ? 0 : Math.max(0, Math.min(.25, tick - heroLastTick));
 const active = mode === 'playing';
 const direction = player.face < 0 ? -1 : 1;
 const climbing = !!player.climb, falling = !!player.falling;
 const moving = active && !!player.moving && !climbing && !falling;
 if (active && moving) heroWalkTime = (heroWalkTime + elapsed) % heroWalkCycle;
 else if (!moving && !falling) heroWalkTime = 0;
 if (active && !moving && !climbing && !falling) heroIdleTime = (heroIdleTime + elapsed) % heroIdleCycle;
 else if (moving || climbing || falling) heroIdleTime = 0;
 if (active && climbing && heroLastFeet !== null) {
   // Tied to actual vertical travel: releasing the controls freezes the limbs;
   // descending naturally reverses the same alternating-hands-and-feet cycle.
   heroClimbFrame = (heroClimbFrame + (heroLastFeet - player.feet) * 16 / 56 + 1600) % 16;
 }
 heroFallTime = active && falling ? heroFallTime + elapsed : 0;
 heroLastFeet = player.feet; heroLastTick = tick;
 const shotAge = tick - (player.heroShotAt ?? -Infinity);
 const hitAge = tick - (player.heroHitAt ?? -Infinity);
 const shooting = active && shotAge >= 0 && shotAge < .38;
 const hit = hitAge >= 0 && hitAge < .42;
 const clearing = mode === 'clear' || mode === 'paused' && pausedFrom === 'clear' || mode === 'won';
 let kind, frame = 0;
 if (clearing) kind = 'clear';
 // Keep both hands on the ladder and the rifle on its back strap, including
 // when an allowed ladder shot launches; the projectile rules are unchanged.
 else if (climbing) {kind = 'climb'; frame = Math.floor(heroClimbFrame) % 16;}
 else if (shooting && moving) {kind = 'shoot-walk'; frame = Math.floor(heroWalkTime / heroWalkCycle * 16) % 16;}
 else if (shooting) kind = 'shoot-idle';
 else if (falling) {kind = 'walk'; frame = Math.floor(heroFallTime * 12) % 16;}
 else if (moving) {kind = 'walk'; frame = Math.floor(heroWalkTime / heroWalkCycle * 16) % 16;}
 else {kind = 'idle'; frame = Math.floor(heroIdleTime / heroIdleCycle * 24) % 24;}
 let image = document.getElementById('hero-2d-' + kind);
 if (!image || !image.naturalWidth) {
   image = document.getElementById('hero-2d-idle'); kind = 'idle'; frame = 0;
 }
 if (!image || !image.naturalWidth) {heroPaintRect = null; return;}
 const columns = image.naturalWidth / heroCellWidth;
 const mirror = direction < 0 && (kind === 'walk' || kind === 'shoot-walk' || kind === 'shoot-idle');
 const x = -heroPaintWidth / 2, y = -heroFloor * heroPaintHeight / heroCellHeight;
 ctx.save();
 ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
 ctx.translate(player.x, player.feet);
 // These are visual reactions only: collisions and the actor's position stay put.
 if (falling && !shooting && !clearing) ctx.rotate(direction * (.18 + .04*Math.sin(heroFallTime*12)));
 // Recoil moves down rather than tilting the gun away from vertical.
 if (shooting && !climbing) ctx.translate(0, 1.2 * Math.exp(-shotAge*12));
 if (hit && !clearing) {
   const strength = Math.exp(-hitAge*6), side = player.heroHitSide || 1;
   ctx.translate(side*2.2*strength, 0); ctx.rotate(side*.19*strength);
   if (Math.floor(hitAge*16)%2) ctx.globalAlpha = .65;
 }
 if (clearing && cheerTime < 1.5) ctx.translate(0, -1.8*Math.abs(Math.sin(cheerTime*7)));
 if (mirror) ctx.scale(-1, 1);
 ctx.drawImage(image, frame%columns*heroCellWidth, Math.floor(frame/columns)*heroCellHeight,
   heroCellWidth, heroCellHeight, x, y, heroPaintWidth, heroPaintHeight);
 // A brief muzzle flash makes the already-immediate shot readable on a phone.
 if (shooting && !climbing && shotAge < .09) {
   const mx = 0, my = -63; // centred on the vertical muzzle and projectile
   ctx.fillStyle = '#fff3a4'; ctx.beginPath();
   ctx.moveTo(mx, my-4); ctx.lineTo(mx+1.2, my-1); ctx.lineTo(mx+3.5, my);
   ctx.lineTo(mx+1.2, my+1); ctx.lineTo(mx, my+3); ctx.lineTo(mx-1.2, my+1);
   ctx.lineTo(mx-3.5, my); ctx.lineTo(mx-1.2, my-1); ctx.closePath(); ctx.fill();
 }
 ctx.restore();
 heroPaintRect = {x:player.x, feet:player.feet, left:player.x+x, top:player.feet+y,
   width:heroPaintWidth, height:heroPaintHeight, direction, moving, frame, source:kind,
   shooting, hit, falling, climbing, clearing, mirrored:mirror};
}
