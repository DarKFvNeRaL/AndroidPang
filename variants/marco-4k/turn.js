/*
 * NON-SHIPPING 4K shot-turn prototype; not wired into the game or either APK.
 * Yaw is presentation only. faceAtFire is a proposed input-direction latch for
 * an accepted shot; the existing game still uses player.face as of its last
 * simulation step, so it must be integrated and tested separately.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MarcoShotTurn = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var WALK_YAW = 1.40, MAX_YAW_RATE = 18;
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function ease(weight) {
    var t = clamp(Number(weight) || 0, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function faceAtFire(previousFace, leftDown, rightDown, analogX) {
    // Use the same combined horizontal intent as game.js step(), but read it
    // at the accepted fire event. A reversal and fire can otherwise arrive
    // before step() updates player.face. When inputs cancel or are released,
    // preserve the last facing just as the existing game does.
    var analog = Number(analogX);
    if (!Number.isFinite(analog)) analog = 0;
    var intent = Number(!!rightDown) - Number(!!leftDown) + analog;
    return intent < 0 ? -1 : intent > 0 ? 1 : (previousFace < 0 ? -1 : 1);
  }
  function target(moving, direction, shot, shotFace) {
    var travel = moving ? (direction < 0 ? -WALK_YAW : WALK_YAW) : 0;
    var face = shotFace < 0 ? -1 : 1;
    var rear = face * Math.PI;
    // Choose the back-facing equivalent in the requested turn direction.
    if (face > 0 && rear < travel) rear += 2 * Math.PI;
    if (face < 0 && rear > travel) rear -= 2 * Math.PI;
    return travel + (rear - travel) * ease(shot);
  }
  function delta(from, to) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
  }
  function advance(current, wanted, seconds) {
    if (!Number.isFinite(current)) current = 0;
    if (!Number.isFinite(wanted)) return current;
    var step = MAX_YAW_RATE * clamp(Number(seconds) || 0, 0, .05);
    return current + clamp(delta(current, wanted), -step, step);
  }
  return { WALK_YAW: WALK_YAW, MAX_YAW_RATE: MAX_YAW_RATE,
           ease: ease, faceAtFire: faceAtFire, target: target, delta: delta, advance: advance };
});
