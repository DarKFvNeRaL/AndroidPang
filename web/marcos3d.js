/*
 * Marcos3D -- two-part hero rendered with three.js.
 *
 * hero_upper.glb is the supplied posed model: both hands really hold the rifle.
 * hero_legs.glb is the supplied rig with only leg/hip triangles, driven by its
 * walk clip. A horizontal clipping plane removes the posed model's legs, so the
 * upper body stays a clean two-handed gun pose while the legs walk.
 * Both GLBs are embedded as base64 by marcos3d-data.js: no network, works from
 * file:// and inside the APK. drawClip() composites the offscreen canvas through
 * the same transform the 2D sprite used.
 */
(function () {
  'use strict';

  var canvas = null, renderer = null, scene = null, camera = null, root = null;
  var upper = null, legs = null, mixer = null, action = null, upperPlane = null;
  var ready = false, failed = false, walking = false, last = 0;
  var IDLE_TIME = 0.35;
  var WAIST = -0.05;      // world Y of the waist seam
  var LEG_OFFSET = -0.92; // rig root offset, measured from the source GLB
  var WALK_YAW = 1.40;
  var yaw = 0, targetYaw = 0, kick = 0;

  function decodeBase64(text) {
    var raw = atob(text), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes.buffer;
  }

  function fail(msg) {
    failed = true;
    if (typeof console !== 'undefined' && console.warn)
      console.warn('Marcos3D disabled:', msg);
  }

  function clipUpper(obj) {
    obj.traverse(function (o) {
      if (o.material) {
        o.material.clippingPlanes = [upperPlane];
        o.material.needsUpdate = true;
      }
    });
  }

  function complete() {
    if (upper && legs) {
      ready = true;
      last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      render();
    }
  }

  function init() {
    try {
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined')
        throw new Error('three.js / GLTFLoader not loaded');
      if (typeof MARCOS_UPPER_BASE64 === 'undefined' || typeof MARCOS_LEGS_BASE64 === 'undefined')
        throw new Error('marcos3d-data.js not loaded');

      canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 640;
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true,
                                           preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(320, 640, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.localClippingEnabled = true;

      scene = new THREE.Scene();
      root = new THREE.Group();
      scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      var key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(-2, 4, 5); scene.add(key);

      camera = new THREE.OrthographicCamera(-0.55, 0.55, 1.0, -1.0, 0.01, 100);
      camera.position.set(0, 0, 6);
      camera.lookAt(0, 0, 0);

      upperPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WAIST);
      var loader = new THREE.GLTFLoader();

      loader.parse(decodeBase64(MARCOS_UPPER_BASE64), '', function (g) {
        upper = g.scene;
        clipUpper(upper);
        root.add(upper);
        complete();
      }, function (e) { fail('upper: ' + (e && e.message ? e.message : e)); });

      loader.parse(decodeBase64(MARCOS_LEGS_BASE64), '', function (g) {
        legs = g.scene;
        legs.position.y = LEG_OFFSET;
        root.add(legs);
        if (g.animations && g.animations.length) {
          mixer = new THREE.AnimationMixer(legs);
          action = mixer.clipAction(g.animations[0]);
          action.play();
          mixer.setTime(IDLE_TIME);
          action.paused = true;
        }
        complete();
      }, function (e) { fail('legs: ' + (e && e.message ? e.message : e)); });
    } catch (err) {
      fail(err && err.message ? err.message : err);
    }
  }

  function setWalking(on) {
    walking = !!on;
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
    root.rotation.y = yaw;
    if (mixer && walking) mixer.update(dt);
    // Subtle gun bob from the real stride, plus the short recoil impulse.
    kick = Math.max(0, kick - dt * 5);
    if (upper) {
      var phase = walking && action ? (action.time / 1.0416667) * Math.PI * 2 : 0;
      upper.position.y = (walking ? Math.sin(phase * 2) * 0.012 : 0) - kick * 0.015;
      upper.position.z = kick * 0.03;
      upper.rotation.x = -kick * 0.05;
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
