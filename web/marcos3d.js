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
  var CLIP_TIME = 1.0416667;
  var GUN_X = 0.05, GUN_Y = -0.10, GUN_Z = 0.22, GUN_TILT = 0.33;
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
        complete();
      }, function (e) { fail('hero: ' + (e && e.message ? e.message : e)); });

      loader.parse(decodeBase64(MARCOS_GUN_BASE64), '', function (g) {
        gun = g.scene;
        gun.position.set(GUN_X, GUN_Y, GUN_Z);
        gun.scale.setScalar(0.5);
        gun.rotation.set(0, 0, GUN_TILT);
        root.add(gun);
        complete();
      }, function (e) { fail('gun: ' + (e && e.message ? e.message : e)); });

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

    // Noticeable two-beat bob locked to the stride, plus a short recoil kick on
    // each shot. The gun counter-rotates so its barrel still points along travel.
    if (gun) {
      var phase = walking && action ? (action.time / CLIP_TIME) * Math.PI * 2 : 0;
      var bob = Math.sin(phase * 2) * 0.075;
      var sway = Math.sin(phase) * 0.075;
      kick = Math.max(0, kick - dt * 5);
      gun.position.set(GUN_X, GUN_Y + bob - kick * 0.025, GUN_Z + kick * 0.10);
      gun.rotation.set(-kick * 0.20, -yaw, GUN_TILT + sway + kick * 0.10);
    }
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
