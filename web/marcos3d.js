/*
 * Marcos3D -- walking rig with a two-handed gun hold.
 *
 * The hero is the supplied animated GLB. Its arm bones are posed by code every
 * frame (after the mixer updates) so both hands stay on the rifle while the legs
 * keep their walk clip. The separate gun GLB is a child of the right hand bone.
 * The offscreen canvas is composited by drawClip() through the sprite transform.
 */
(function () {
  'use strict';

  var canvas, renderer, scene, camera, root, hero, gun, mixer, action;
  var ready = false, failed = false, walking = false, last = 0;
  var IDLE_TIME = 0.35, WALK_YAW = 1.40, kick = 0;
  var ARM = ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
             'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'];
  var bones = {};
  // Tucked across the chest, stock against the hip: trigger hand bends in and
  // the support arm comes across to the handguard. Set every frame after the
  // mixer so the walk clip never moves the arms off the rifle.
  var ARM_ROT = {
    RightArm: [2.0, 0, 0], LeftArm: [-1.6, 0, 0]
  };
  var GUN_POS = [-0.10, -0.05, -0.15], GUN_ROT = [0, 0, 0], GUN_SCALE = 0.5;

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

  function complete() {
    if (hero && gun) {
      ready = true;
      last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      render();
    }
  }

  function applyPose() {
    ARM.forEach(function (name) {
      var b = bones[name], r = ARM_ROT[name] || [0, 0, 0];
      if (b) b.rotation.set(r[0], r[1], r[2]);
    });
    gun.position.set(GUN_POS[0], GUN_POS[1] - kick * 0.02, GUN_POS[2] + kick * 0.08);
    gun.rotation.set(GUN_ROT[0] - kick * 0.18, GUN_ROT[1], GUN_ROT[2] + kick * 0.08);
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
      root = new THREE.Group(); scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      var key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(-2, 4, 5); scene.add(key);
      camera = new THREE.OrthographicCamera(-0.55, 0.55, 1.0, -1.0, 0.01, 100);
      camera.position.set(0, 0, 6); camera.lookAt(0, 0, 0);

      var loader = new THREE.GLTFLoader();
      loader.parse(decodeBase64(MARCOS_HERO_BASE64), '', function (g) {
        hero = g.scene;
        hero.position.y = -0.92;
        ARM.forEach(function (name) { bones[name] = hero.getObjectByName(name); });
        root.add(hero);
        if (g.animations && g.animations.length) {
          mixer = new THREE.AnimationMixer(hero);
          action = mixer.clipAction(g.animations[0]);
          action.play(); mixer.setTime(IDLE_TIME); action.paused = true;
        }
        loader.parse(decodeBase64(MARCOS_GUN_BASE64), '', function (gg) {
          gun = gg.scene;
          gun.scale.setScalar(GUN_SCALE);
          var hand = bones.RightHand;
          if (!hand) { fail('RightHand bone missing'); return; }
          hand.add(gun);
          applyPose();
          complete();
        }, function (e) { fail('gun: ' + (e && e.message ? e.message : e)); });
      }, function (e) { fail('hero: ' + (e && e.message ? e.message : e)); });
    } catch (err) {
      fail(err && err.message ? err.message : err);
    }
  }

  function setWalking(on) {
    walking = !!on;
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
    var target = walking ? WALK_YAW : 0;
    root.rotation.y += (target - root.rotation.y) * Math.min(1, dt * 9);
    if (mixer && walking) mixer.update(dt);
    kick = Math.max(0, kick - dt * 5);
    applyPose();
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
