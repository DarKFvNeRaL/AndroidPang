'use strict';
// Pure presentation-state regression. Does not build or modify an APK.
const assert = require('node:assert/strict');
const turn = require('../variants/marco-4k/turn.js');
const {PI} = Math;
const close = (a,b,tol=1e-9) => assert.ok(Math.abs(turn.delta(a,b)) < tol, `${a} != ${b}`);

// The event-time direction matches the movement step's combined keyboard and
// analog intent. Releasing/cancelling all inputs retains the prior direction.
for (const previous of [-1, 1]) {
  for (const left of [false, true]) for (const right of [false, true])
    for (const analog of [-1, 0, 1]) {
      const intent = Number(right) - Number(left) + analog;
      const expected = intent < 0 ? -1 : intent > 0 ? 1 : previous;
      assert.equal(turn.faceAtFire(previous, left, right, analog), expected);
    }
}
assert.equal(turn.faceAtFire(-1, false, true, 0), 1, 'same-step right reversal');
assert.equal(turn.faceAtFire(1, true, false, 0), -1, 'same-step left reversal');
assert.equal(turn.faceAtFire(-1, false, false, NaN), -1);

assert.equal(turn.ease(-1), 0);
assert.equal(turn.ease(2), 1);
assert.equal(turn.ease(.5), .5);
close(turn.target(false, -1, 0, -1), 0);
close(turn.target(true, 1, 0, 1), 1.4);
close(turn.target(true, -1, 0, -1), -1.4);
close(turn.target(true, 1, 1, 1), PI);
close(turn.target(true, -1, 1, -1), -PI);
assert.ok(turn.target(false, -1, .5, -1) < 0);
assert.ok(turn.target(false, 1, .5, 1) > 0);

// A stopped or moving shot reaches a rear view while the game's .23 s hold is
// active, then returns to the current walk/idle target. Test both turn paths.
for (const face of [-1, 1]) for (const moving of [false, true]) {
  let yaw = moving ? face * 1.4 : 0, shot = 0;
  const dt = 1/120;
  for (let frame = 0; frame < 28; frame++) {
    shot = Math.min(1, shot + 10 * dt);
    yaw = turn.advance(yaw, turn.target(moving, face, shot, face), dt);
  }
  close(yaw, face * PI, .025);
  for (let frame = 0; frame < 35; frame++) {
    shot = Math.max(0, shot - 8 * dt);
    yaw = turn.advance(yaw, turn.target(moving, face, shot, face), dt);
  }
  close(yaw, moving ? face * 1.4 : 0, .025);
}

// Reversing while a shot is held, including a second shot with a new latched
// facing, cannot cause an instantaneous spin; both ±π denote the same rear.
for (const initialFace of [-1, 1]) {
  let yaw = initialFace * 1.4, shot = 0, direction = initialFace, face = initialFace;
  const dt = 1/120, maxStep = turn.MAX_YAW_RATE * dt + 1e-9;
  for (let frame = 0; frame < 130; frame++) {
    if (frame === 17) direction = -initialFace;
    if (frame === 27) { face = direction; shot = 1; } // new accepted shot
    else if (frame < 27) shot = Math.min(1, shot + 10 * dt);
    else if (frame > 48) shot = Math.max(0, shot - 8 * dt);
    const next = turn.advance(yaw, turn.target(true, direction, shot, face), dt);
    assert.ok(Math.abs(turn.delta(yaw, next)) <= maxStep);
    yaw = next;
  }
  close(yaw, direction * 1.4, .025);
}
close(turn.advance(PI, -PI, .016), PI);
close(turn.advance(-PI, PI, .016), -PI);
assert.equal(turn.advance(.2, 1, 0), .2);
assert.ok(Number.isFinite(turn.advance(NaN, 0, .016)));
console.log('PASS: proposed fire-time input latch and prototype yaw-state continuity (not integrated gameplay)');
