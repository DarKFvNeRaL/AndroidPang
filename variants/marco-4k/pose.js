/*
 * NON-SHIPPING 4K rifle-pose prototype. Do not integrate as-is: collision
 * auditing found that this pose drives the rifle through Marco's hair, and
 * matching wrist targets does not prove a credible, collision-free grip.
 * The user's walking character and separately supplied rifle remain separate.
 * Lower-body tracks, game physics and projectiles are not changed here.
 *
 * Create after the supplied walk mixer has been evaluated at t=0.11; call
 * update after each subsequent mixer update. `weight` is 0 for the two-handed
 * carry and 1 for the vertically raised shooting pose.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MarcoRiflePose = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function create(THREE, scene, hero, gun) {
    if (!THREE || !scene || !hero || !gun) throw new Error('Marco pose requires a scene, character and rifle');
    var names = ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
                 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'];
    ['Right', 'Left'].forEach(function (side) {
      ['Index', 'Middle', 'Thumb'].forEach(function (finger) {
        for (var n = 1; n <= 4; n++) names.push(side + 'Hand' + finger + n);
      });
    });
    var bones = {}, base = {};
    names.forEach(function (name) {
      var bone = hero.getObjectByName(name);
      if (bone) { bones[name] = bone; base[name] = bone.quaternion.clone(); }
    });
    ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
     'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
     'RightHandIndex1', 'RightHandIndex4', 'RightHandThumb1',
     'LeftHandIndex1', 'LeftHandIndex4', 'LeftHandThumb1'].forEach(function (name) {
      if (!bones[name]) throw new Error('Marco pose missing bone ' + name);
    });
    var spine = hero.getObjectByName('Spine2');
    if (!spine) throw new Error('Marco pose missing Spine2');
    scene.updateMatrixWorld(true);
    function pos(object) { return object.getWorldPosition(new THREE.Vector3()); }
    var spineRest = hero.worldToLocal(pos(spine));
    var basis = {};
    ['Right', 'Left'].forEach(function (side) {
      var hand = bones[side + 'Hand'];
      var index = hand.worldToLocal(pos(bones[side + 'HandIndex1']));
      var tip = hand.worldToLocal(pos(bones[side + 'HandIndex4']));
      var thumb = hand.worldToLocal(pos(bones[side + 'HandThumb1']));
      var y = tip.sub(index).normalize(), x = thumb.sub(index);
      x.addScaledVector(y, -x.dot(y)).normalize();
      var z = x.clone().cross(y).normalize();
      basis[side] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    });

    function aim(bone, child, target) {
      scene.updateMatrixWorld(true);
      var start = pos(bone), from = pos(child).sub(start).normalize(), to = target.clone().sub(start).normalize();
      var delta = new THREE.Quaternion().setFromUnitVectors(from, to);
      var currentWorld = bone.getWorldQuaternion(new THREE.Quaternion());
      var parentInverse = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      bone.quaternion.copy(parentInverse.multiply(delta.multiply(currentWorld))).normalize();
      scene.updateMatrixWorld(true);
    }

    function liftShoulder(side, angle) {
      if (!angle) return;
      var shoulder = bones[side + 'Shoulder'], arm = bones[side + 'Arm'];
      scene.updateMatrixWorld(true);
      var start = pos(shoulder), offset = pos(arm).sub(start), length = offset.length(), direction = offset.normalize();
      var up = new THREE.Vector3(0, 1, 0).applyQuaternion(hero.getWorldQuaternion(new THREE.Quaternion()));
      up.addScaledVector(direction, -up.dot(direction)).normalize();
      var goal = start.clone().addScaledVector(direction, Math.cos(angle) * length)
                              .addScaledVector(up, Math.sin(angle) * length);
      aim(shoulder, arm, goal);
    }

    function solve(side, target, poleLocal) {
      var arm = bones[side + 'Arm'], elbow = bones[side + 'ForeArm'], hand = bones[side + 'Hand'];
      scene.updateMatrixWorld(true);
      var start = pos(arm), middle = pos(elbow), end = pos(hand);
      var l1 = start.distanceTo(middle), l2 = middle.distanceTo(end);
      var offset = target.clone().sub(start), distance = offset.length();
      var clamped = Math.min(l1 + l2 - 1e-5, Math.max(Math.abs(l1 - l2) + 1e-5, distance));
      var axis = offset.normalize();
      var pole = new THREE.Vector3().fromArray(poleLocal)
        .applyQuaternion(hero.getWorldQuaternion(new THREE.Quaternion()));
      pole.addScaledVector(axis, -pole.dot(axis));
      if (pole.lengthSq() < 1e-10) {
        pole.set(0, 1, 0).applyQuaternion(hero.getWorldQuaternion(new THREE.Quaternion()));
        pole.addScaledVector(axis, -pole.dot(axis));
      }
      pole.normalize();
      var along = (l1 * l1 - l2 * l2 + clamped * clamped) / (2 * clamped);
      var height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      var desired = start.clone().addScaledVector(axis, along).addScaledVector(pole, height);
      aim(arm, elbow, desired);
      aim(elbow, hand, target);
      return { error: pos(hand).distanceTo(target), reach: distance / (l1 + l2) };
    }

    function setHand(side, tilt) {
      var y = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), 0), z = new THREE.Vector3(0, 0, 1);
      var x = y.clone().cross(z);
      var target = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      var hand = bones[side + 'Hand'];
      var gunWorld = gun.getWorldQuaternion(new THREE.Quaternion());
      var parent = hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      hand.quaternion.copy(parent.multiply(gunWorld).multiply(target).multiply(basis[side].clone().invert()));
    }

    function curlBone(bone, axisInGun, radians) {
      var axis = axisInGun.clone().applyQuaternion(gun.getWorldQuaternion(new THREE.Quaternion()));
      axis.applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
      bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, radians));
      scene.updateMatrixWorld(true);
    }

    function update(weight) {
      weight = Math.max(0, Math.min(1, Number(weight) || 0));
      Object.keys(base).forEach(function (name) { bones[name].quaternion.copy(base[name]); });
      scene.updateMatrixWorld(true);
      var spineNow = hero.worldToLocal(pos(spine));
      gun.position.set(.07, 1.09, .20).lerp(new THREE.Vector3(-.06, 1.52, .19), weight)
        .add(spineNow.sub(spineRest));
      gun.rotation.set(0, 0, THREE.MathUtils.lerp(.20, Math.PI / 2, weight));
      scene.updateMatrixWorld(true);
      liftShoulder('Right', weight * .28);
      liftShoulder('Left', weight * .80);
      var rightTarget = gun.localToWorld(new THREE.Vector3(-.25, -.28, .12));
      var leftTarget = gun.localToWorld(new THREE.Vector3(.30, -.23, .12));
      var right = solve('Right', rightTarget, [-1, -.45, -.25]);
      var left = solve('Left', leftTarget, [1, -.45, -.25]);
      setHand('Right', .50); setHand('Left', 0);
      scene.updateMatrixWorld(true);
      ['Right', 'Left'].forEach(function (side) {
        var tilt = side === 'Right' ? .50 : 0;
        var axis = new THREE.Vector3(Math.cos(tilt), -Math.sin(tilt), 0);
        ['Index', 'Middle'].forEach(function (finger) {
          for (var n = 1; n <= 3; n++) {
            var bone = bones[side + 'Hand' + finger + n];
            if (bone) curlBone(bone, axis, -.65);
          }
        });
      });
      [1, 2].forEach(function (n) {
        var bone = bones['LeftHandThumb' + n];
        if (bone) curlBone(bone, new THREE.Vector3(1, 0, 0), -.8 * (n === 1 ? 1 : .35));
      });
      scene.updateMatrixWorld(true);
      return { right: right, left: left };
    }

    return { update: update };
  }
  return { create: create };
});
