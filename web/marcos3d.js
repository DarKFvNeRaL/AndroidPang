/*
 * Marcos3D -- the Blender-rigged hero: one mesh, one skeleton, one walk clip.
 *
 * The supplied held-gun model was rigged in Blender with the supplied walk
 * skeleton; arm animation channels were removed so both hands stay on the
 * rifle while the legs walk. The GLB is embedded as base64 by
 * marcos3d-data.js: no network, works from file:// and inside the APK.
 * drawClip() composites the offscreen canvas through the sprite transform.
 */
(function () {
  'use strict';

  var canvas, renderer, scene, camera, root, hero = null, mixer = null, action = null;
  var footL = null, footR = null, legBind = {};
  var ready = false, failed = false, walking = false, last = 0;
  var IDLE_TIME = 0.0, WALK_YAW = 1.40;   // clip start has both feet planted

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

  function init() {
    try {
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined')
        throw new Error('three.js / GLTFLoader not loaded');
      if (typeof MARCOS_HERO_BASE64 === 'undefined') throw new Error('marcos3d-data.js not loaded');

      canvas = document.createElement('canvas');
      // Wider tile: the profile pose (and the rifle) is much broader than the
      // front view, so a 0.5-aspect tile clipped his boots and barrel.
      canvas.width = 480; canvas.height = 640;
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true,
                                           preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(canvas.width, canvas.height, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;

      scene = new THREE.Scene();
      root = new THREE.Group(); scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      var key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(-2, 4, 5); scene.add(key);
      camera = new THREE.OrthographicCamera(-0.55, 0.55, 1.0, -1.0, 0.01, 100);
      camera.position.set(0, 0, 6); camera.lookAt(0, 0, 0);

      new THREE.GLTFLoader().parse(decodeBase64(MARCOS_HERO_BASE64), '', function (g) {
        hero = g.scene;
        // Frame by the mesh's own bounds so the boots are never cropped.
        var box = new THREE.Box3().setFromObject(hero),
            size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()),
            aspect = canvas.width / canvas.height, h = Math.max(size.y, 1e-6) * 0.60, w = h * aspect;
        camera.left = -w; camera.right = w; camera.top = h; camera.bottom = -h;
        camera.updateProjectionMatrix();
        // Shift the view up so the lowest boot pixel sits on the tile bottom,
        // matching the ground/shadow line instead of floating above it.
        camera.position.set(ctr.x, ctr.y + 0.08, 6); camera.lookAt(ctr.x, ctr.y + 0.08, ctr.z);
        // Matte shading: the source atlas carries a metallic/roughness map that
        // produced odd shiny speckles at game size.
        hero.traverse(function (o) {
          if (o.material) {
            o.material.metalness = 0;
            o.material.roughness = 0.9;
            o.material.metalnessMap = null;
            o.material.roughnessMap = null;
            o.material.needsUpdate = true;
          }
        });
        hero.rotation.x = 0.10;   // ~6 deg forward lean, opposed to the bind pose
        footL = hero.getObjectByName('LeftFoot');
        footR = hero.getObjectByName('RightFoot');
        ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'].forEach(function (n) {
          var b = hero.getObjectByName(n);
          if (b) legBind[n] = { q: b.quaternion.clone(), p: b.position.clone() };
        });
        root.add(hero);
        if (g.animations && g.animations.length) {
          mixer = new THREE.AnimationMixer(hero);
          action = mixer.clipAction(g.animations[0]);
          action.timeScale = 1.25;   // match the clip cadence to travel speed
          action.play(); mixer.setTime(IDLE_TIME); action.paused = true;
        }
        ready = true;
        last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        render();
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
    // Stopped: hold the rig's bind pose for both legs, so both boots sit flat
    // and parallel instead of freezing wherever the walk cycle happened to be.
    if (!walking && Object.keys(legBind).length) {
      Object.keys(legBind).forEach(function (n) {
        var b = hero.getObjectByName(n), saved = legBind[n];
        if (b) { b.quaternion.copy(saved.q); b.position.copy(saved.p); }
      });
    }
    renderer.render(scene, camera);
  }

  window.Marcos3D = {
    image: function () { return (ready && !failed) ? canvas : null; },
    render: render,
    available: function () { return ready && !failed; },
    setWalking: setWalking,
    seek: function (t) {
      if (!action) return;
      action.paused = true; action.time = t;
      if (mixer) mixer.update(0);
      render();
    },
    feet: function () {
      if (!footL || !footR) return null;
      scene.updateMatrixWorld(true);
      var pl = new THREE.Vector3(), pr = new THREE.Vector3();
      footL.getWorldPosition(pl); footR.getWorldPosition(pr);
      return {
        ly: pl.y, ry: pr.y, dy: Math.abs(pl.y - pr.y),
        lq: footL.quaternion.toArray(), rq: footR.quaternion.toArray()
      };
    },
    bounds: function () {
      var c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
      var g = c.getContext('2d'); g.drawImage(canvas, 0, 0);
      var d = g.getImageData(0, 0, c.width, c.height).data;
      var minx = c.width, maxx = -1, miny = c.height, maxy = -1;
      for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 10) {
          if (x < minx) minx = x; if (x > maxx) maxx = x;
          if (y < miny) miny = y; if (y > maxy) maxy = y;
        }
      }
      return { minx: minx, maxx: maxx, miny: miny, maxy: maxy, w: c.width, h: c.height };
    },
    size: function () { return { w: canvas ? canvas.width : 0, h: canvas ? canvas.height : 0 }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
