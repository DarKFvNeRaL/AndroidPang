/*
 * The only live Marco model is the supplied walkingmarcostest.glb. Offline
 * builds embed that exact GLB with lossless gzip; the source checkout can load
 * it from the LFS path. The authored walk plays only while Marco is moving.
 */
(function () {
  'use strict';

  var canvas, renderer, scene, camera, root, hero = null, mixer = null, action = null;
  var ready = false, failed = false, started = false, walking = false, restingFrame = false, last = 0;
  var walkDirection = 1;
  // In the original clip, both soles are nearly flat and level at 0.11s.
  var IDLE_TIME = 0.11, WALK_YAW = 1.40, MODEL_BYTES = 121665676;

  function decodeChunk(text) {
    var raw = atob(text), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  function inflateModel(encoded, expected) {
    // Decode and decompress in chunks into one preallocated GLB. This avoids
    // keeping an additional 55 MB binary string and 55 MB byte array alive on
    // phones alongside the original 122 MB model and its full-size textures.
    if (typeof DecompressionStream === 'function' && typeof ReadableStream === 'function') {
      try {
        var offset = 0, chunkSize = 1024 * 1024;
        var source = new ReadableStream({
          pull: function (controller) {
            if (offset >= encoded.length) { encoded = null; controller.close(); return; }
            var part = encoded.slice(offset, offset + chunkSize);
            offset += part.length;
            controller.enqueue(decodeChunk(part));
          }
        });
        var reader = source.pipeThrough(new DecompressionStream('gzip')).getReader();
        var out = new Uint8Array(expected), written = 0;
        function read() {
          return reader.read().then(function (result) {
            if (result.done) {
              if (written !== expected) throw new Error('incomplete embedded model');
              return out.buffer;
            }
            if (written + result.value.length > expected) throw new Error('invalid embedded model size');
            out.set(result.value, written); written += result.value.length;
            return read();
          });
        }
        return read();
      } catch (e) {
        // Older WebViews can lack native gzip streams; use the bundled decoder.
      }
    }
    if (typeof fflate === 'undefined') throw new Error('gzip decoder not loaded');
    var padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
    var compressed = new Uint8Array(encoded.length / 4 * 3 - padding), at = 0;
    for (var pos = 0; pos < encoded.length; pos += 1024 * 1024) {
      var bytes = decodeChunk(encoded.slice(pos, pos + 1024 * 1024));
      compressed.set(bytes, at); at += bytes.length;
    }
    encoded = null;
    var unpacked = fflate.gunzipSync(compressed);
    if (unpacked.length !== expected) throw new Error('incomplete embedded model');
    return Promise.resolve(unpacked.byteOffset === 0 && unpacked.byteLength === unpacked.buffer.byteLength
      ? unpacked.buffer : unpacked.buffer.slice(unpacked.byteOffset, unpacked.byteOffset + unpacked.byteLength));
  }

  function loadModel() {
    if (typeof MARCOS_HERO_GZIP_BASE64 === 'string') {
      var text = MARCOS_HERO_GZIP_BASE64;
      // The compressed script is no longer needed after decoding begins.
      window.MARCOS_HERO_GZIP_BASE64 = null;
      return inflateModel(text, MODEL_BYTES);
    }
    if (typeof MARCOS_HERO_URL === 'string') {
      return fetch(MARCOS_HERO_URL).then(function (response) {
        if (!response.ok) throw new Error('model HTTP ' + response.status);
        return response.arrayBuffer();
      });
    }
    throw new Error('model data not loaded');
  }

  function fail(msg) {
    failed = true;
    if (typeof console !== 'undefined' && console.warn)
      console.warn('Marcos3D disabled:', msg);
  }

  function init() {
    if (started || failed) return;
    started = true;
    try {
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined')
        throw new Error('three.js / GLTFLoader not loaded');

      canvas = document.createElement('canvas');
      // The full stride in this model is wider than the old 320px viewport.
      // Widen only the frame; its 640px height stays unchanged.
      canvas.width = 640; canvas.height = 640;
      canvas.addEventListener('webglcontextlost', function (event) {
        event.preventDefault(); fail('WebGL context lost');
      });
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true,
                                           preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(640, 640, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;
      if (renderer.capabilities.maxTextureSize < 8192)
        throw new Error('GPU cannot use the original 8192px textures; using the same-model atlas');

      scene = new THREE.Scene();
      root = new THREE.Group(); scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      var key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(-2, 4, 5); scene.add(key);
      camera = new THREE.OrthographicCamera(-0.55, 0.55, 1.0, -1.0, 0.01, 100);
      camera.position.set(0, 0, 6); camera.lookAt(0, 0, 0);

      loadModel().then(function (data) {
        if (data.byteLength !== MODEL_BYTES || new DataView(data).getUint32(0, true) !== 0x46546c67)
          throw new Error('expected the original walkingmarcostest.glb (fetch its Git LFS object)');
        new THREE.GLTFLoader().parse(data, '', function (g) {
          try {
            hero = g.scene;
            // Frame by the mesh's own bounds so the boots are never cropped.
            var box = new THREE.Box3().setFromObject(hero),
                size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()),
                aspect = canvas.width / canvas.height, h = Math.max(size.y, 1e-6) * 0.60, w = h * aspect;
            camera.left = -w; camera.right = w; camera.top = h; camera.bottom = -h;
            camera.updateProjectionMatrix();
            // Preserve the branch's forward lean and ground-line framing.
            var framedY = ctr.y + 0.09;
            camera.position.set(ctr.x, framedY, 6); camera.lookAt(ctr.x, framedY, ctr.z);
            hero.rotation.x = 0.10;
            root.add(hero);
            if (g.animations && g.animations.length) {
              mixer = new THREE.AnimationMixer(hero);
              action = mixer.clipAction(g.animations[0]);
              action.timeScale = 1.25;
              action.play(); action.paused = true; action.time = IDLE_TIME; mixer.update(0);
            }
            ready = true;
            last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
            render();
          } catch (error) { fail(error && error.message ? error.message : error); }
        }, function (error) { fail('hero: ' + (error && error.message ? error.message : error)); });
      }).catch(function (error) { fail(error && error.message ? error.message : error); });
    } catch (error) {
      fail(error && error.message ? error.message : error);
    }
  }

  function setWalking(on, direction) {
    on = !!on;
    if (typeof direction === 'number' && direction !== 0)
      walkDirection = direction < 0 ? -1 : 1;
    if (walking !== on) restingFrame = false;
    walking = on;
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
    // Turn the actual rig, never mirror the image: the trigger hand stays the
    // same and the muzzle comes toward the camera when walking left.
    var target = walking ? WALK_YAW * walkDirection : 0, turn = target - root.rotation.y;
    // Once the idle pose and turn have settled, reuse the identical image
    // rather than redrawing the 500k-triangle mesh on every game frame.
    if (!walking && Math.abs(turn) < 0.00001) {
      root.rotation.y = target;
      if (restingFrame) return;
      restingFrame = true;
    } else {
      root.rotation.y += turn * Math.min(1, dt * 9);
      restingFrame = false;
    }
    if (mixer && walking) mixer.update(dt);
    renderer.render(scene, camera);
  }

  window.Marcos3D = {
    ensure: init,
    image: function () { return (ready && !failed) ? canvas : null; },
    render: render,
    available: function () { return ready && !failed; },
    setWalking: setWalking,
    yaw: function () { return root ? root.rotation.y : 0; },
    size: function () { return { w: canvas ? canvas.width : 0, h: canvas ? canvas.height : 0 }; }
  };

  // Low/recovery graphics can use the same-model atlas without allocating the
  // full model and 8K textures. Switching back to normal calls ensure().
  function startUnlessLow() {
    if (typeof lowGraphics === 'undefined' || !lowGraphics) init();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startUnlessLow);
  else startUnlessLow();
})();
