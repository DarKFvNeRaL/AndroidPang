/*
 * Marcos3D -- single-mesh hero with the supplied two-handed rifle hold.
 *
 * hero_upper.glb is the supplied posed model: right hand on the trigger, left
 * hand on the handguard. It has no skeleton, so its legs are swung in the
 * vertex shader from the same 1.04 s walk phase the rigged model used. That
 * keeps one continuous silhouette (no waist seam) while he walks.
 * The GLB is embedded as base64 by marcos3d-data.js: no network, works from
 * file:// and inside the APK.
 */
(function () {
  'use strict';

  var canvas = null, renderer = null, scene = null, camera = null, root = null;
  var hero = null, walkUniform = null;
  var ready = false, failed = false, walking = false, last = 0, phase = 0;
  var WALK_YAW = 1.40, kick = 0;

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
    if (hero) {
      ready = true;
      last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      render();
    }
  }

  function init() {
    try {
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined')
        throw new Error('three.js / GLTFLoader not loaded');
      if (typeof MARCOS_UPPER_BASE64 === 'undefined') throw new Error('marcos3d-data.js not loaded');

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

      new THREE.GLTFLoader().parse(decodeBase64(MARCOS_UPPER_BASE64), '', function (g) {
        hero = g.scene;
        hero.traverse(function (o) {
          if (!o.material) return;
          o.material.onBeforeCompile = function (shader) {
            shader.uniforms.walkPhase = { value: 0 };
            walkUniform = shader.uniforms.walkPhase;
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nuniform float walkPhase;')
              .replace('#include <begin_vertex>', [
                '#include <begin_vertex>',
                'if (position.y < -0.28) {',
                '  float w = clamp((-0.28 - position.y) / 0.62, 0.0, 1.0);',
                '  float side = step(0.0, position.x);',
                '  float a = sin(walkPhase + side * 3.14159265) * 0.42 * w;',
                '  float c = cos(a), s = sin(a);',
                '  vec3 rel = transformed - vec3(0.0, -0.28, 0.0);',
                '  transformed = vec3(rel.x, rel.y * c - rel.z * s, rel.y * s + rel.z * c) + vec3(0.0, -0.28, 0.0);',
                '}'
              ].join('\n'));
          };
        });
        root.add(hero);
        complete();
      }, function (e) { fail('hero: ' + (e && e.message ? e.message : e)); });
    } catch (err) {
      fail(err && err.message ? err.message : err);
    }
  }

  function setWalking(on) { walking = !!on; }

  function render() {
    if (!ready || failed || !renderer) return;
    var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    var yawTarget = walking ? WALK_YAW : 0;
    root.rotation.y += (yawTarget - root.rotation.y) * Math.min(1, dt * 9);
    if (walking) phase += dt * (2 * Math.PI / 1.0416667);
    if (walkUniform) walkUniform.value = walking ? phase : 0;
    kick = Math.max(0, kick - dt * 5);
    hero.position.set(0, walking ? Math.sin(phase * 2) * 0.012 - kick * 0.015 : -kick * 0.015, kick * 0.03);
    hero.rotation.x = -kick * 0.05;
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
