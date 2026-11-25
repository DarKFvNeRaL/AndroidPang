/*
 * Marcos3D -- three.js renderer for the supplied hero and gun GLBs.
 *
 * The hero GLB is a 41-joint rig with one 1.04 s walk clip; the gun is a
 * separate static GLB held in front of the hero. Both are embedded as base64
 * by marcos3d-data.js, so this works from file:// and inside the APK with no
 * network requests. The resulting transparent offscreen canvas is composited
 * by drawClip() through the same transform the 2D sprite used.
 */
(function () {
  'use strict';

  var canvas = null, renderer = null, scene = null, camera = null, root = null;
  var hero = null, gun = null, mixer = null, action = null;
  var ready = false, failed = false, walking = false, last = 0;
  var IDLE_TIME = 0.35;   // both hands nearest the rifle in the walk clip
  var WALK_YAW = 1.40;    // ~80 deg: mostly profile, face still readable
  // The grip follows the animated right hand's position, but the barrel keeps a
  // fixed screen-facing orientation instead of inheriting the wrist twist.
  var GUN_OFFSET = [0.25, 0.06, 0.0];
  var GUN_TILT = 0.33;
  var GUN_SCALE = 0.38;
  var GUN_FLIP = 0;
  var handBone = null, handWorld = null;
  var yaw = 0, targetYaw = 0, kick = 0;

  function decodeBase64(text) {
    var raw = atob(text), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes.buffer;
  }

  function fail(msg) {
    failed = true;
    if (typeof console !== 'undefined' && console.warn) console.warn('Marcos3D disabled:', msg);
  }

  function applyGun(kickValue) {
    if (!gun || !handBone || !handWorld) return;
    var k = kickValue || 0;
    handBone.getWorldPosition(handWorld);
    root.worldToLocal(handWorld);
    gun.position.set(handWorld.x + GUN_OFFSET[0],
                     handWorld.y + GUN_OFFSET[1] - k * 0.02,
                     handWorld.z + GUN_OFFSET[2] + k * 0.08);
    // Counter-rotate against the hero yaw so the barrel keeps pointing along
    // travel, and ignore the wrist's own twist (it points the wrong way).
    gun.rotation.set(-k * 0.18, -yaw, GUN_TILT + GUN_FLIP + k * 0.08);
    scene.updateMatrixWorld(true);
  }

  function complete() {
    if (hero && gun) {
      ready = true;
      last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      render();
    }
  }

  function init() {
    try {
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined')
        throw new Error('three.js / GLTFLoader not loaded');
      if (typeof MARCOS_HERO_BASE64 === 'undefined' || typeof MARCOS_GUN_BASE64 === 'undefined')
        throw new Error('marcos3d-data.js not loaded');

      canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 640;
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true,
                                           preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(320, 640, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;

      scene = new THREE.Scene();
      root = new THREE.Group();          // hero + gun turn together
      scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      var key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(-2, 4, 5); scene.add(key);

      // The model is 1.8 units tall and centred on the origin once the rig's
      // ~0.92-unit root offset is removed. Fit that into a 0.5-aspect tile.
      camera = new THREE.OrthographicCamera(-0.55, 0.55, 1.0, -1.0, 0.01, 100);
      camera.position.set(0, 0, 6);
      camera.lookAt(0, 0, 0);

      var loader = new THREE.GLTFLoader();
      loader.parse(decodeBase64(MARCOS_HERO_BASE64), '', function (g) {
        hero = g.scene;
        hero.position.y = -0.92;          // rig root offset -> soles on y=0
        root.add(hero);
        if (g.animations && g.animations.length) {
          mixer = new THREE.AnimationMixer(hero);
          action = mixer.clipAction(g.animations[0]);
          action.play();
          mixer.setTime(IDLE_TIME);
          action.paused = true;
        }
        // Load the gun only after the rig exists, so its hand bone is present.
        loader.parse(decodeBase64(MARCOS_GUN_BASE64), '', function (gg) {
          gun = gg.scene;
          gun.scale.setScalar(GUN_SCALE);
          handBone = hero.getObjectByName('RightHand');
          if (!handBone) { fail('RightHand bone not found'); return; }
          handWorld = new THREE.Vector3();
          root.add(gun);
          applyGun(0);
          complete();
        }, function (e) { fail('gun: ' + (e && e.message ? e.message : e)); });
      }, function (e) { fail('hero: ' + (e && e.message ? e.message : e)); });

      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault(); failed = true;
      });
    } catch (err) {
      fail(err && err.message ? err.message : err);
    }
  }

  function setWalking(on) {
    walking = !!on;
    // Front view when standing, near-profile when travelling. drawClip() still
    // mirrors the tile for left-facing movement, so one yaw covers both ways.
    targetYaw = walking ? WALK_YAW : 0;
    if (action) {
      if (walking) { action.paused = false; action.play(); }
      else { action.paused = true; action.time = IDLE_TIME; if (mixer) mixer.update(0); }
    }
  }

  function render() {
    if (!ready || failed || !renderer) return;
    var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    yaw += (targetYaw - yaw) * Math.min(1, dt * 9);
    if (root) root.rotation.y = yaw;
    if (mixer && walking) mixer.update(dt);
    // Grip position follows the animated hand; orientation is stable, with only
    // the short recoil impulse added on top.
    kick = Math.max(0, kick - dt * 5);
    applyGun(kick);
    renderer.render(scene, camera);
  }

  window.Marcos3D = {
    image: function () { return (ready && !failed) ? canvas : null; },
    render: render,
    available: function () { return ready && !failed; },
    setWalking: setWalking,
    kick: function () { kick = 1; },

    size: function () { return { w: canvas ? canvas.width : 0, h: canvas ? canvas.height : 0 }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
