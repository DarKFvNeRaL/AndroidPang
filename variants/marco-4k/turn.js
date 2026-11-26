/* Direction-aware 4K shot turn. This changes presentation only. */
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
           ease: ease, target: target, delta: delta, advance: advance };
});
