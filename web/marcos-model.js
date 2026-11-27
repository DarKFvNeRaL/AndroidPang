/* Live rendering of the exact static 3dmarcosnoanimation.glb. Its mesh and
 * material properties are retained, with both textures resized to 2K. Offline
 * image fallbacks are rendered from the same model, never the old walk rig. */
(function () {
  'use strict';
  const YAW = 1.40, SIZE = 320;
  let state = 'idle', reason = '', canvas = null, renderer = null, scene, camera, root;
  let lastKey = '', lastYaw = 0, details = null;

  function decodeChunk(text) {
    const raw = atob(text), out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function decodeAll(text) {
    const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
    const out = new Uint8Array(text.length / 4 * 3 - padding);
    let at = 0;
    for (let pos = 0; pos < text.length; pos += 1024 * 1024) {
      const part = decodeChunk(text.slice(pos, pos + 1024 * 1024));
      out.set(part, at); at += part.length;
    }
    return out;
  }
  function decompress(input, expected) {
    function fallback() {
      try {
        if (typeof fflate === 'undefined') throw new Error('Gzip decoder unavailable');
        const result = fflate.gunzipSync(typeof input === 'string' ? decodeAll(input) : input);
        if (result.length !== expected) throw new Error('Incomplete Marcos model');
        return Promise.resolve(result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength));
      } catch (error) { return Promise.reject(error); }
    }
    // Modern WebViews can inflate incrementally. This avoids an extra complete
    // base64-decoded 14 MB copy alongside the 20 MB model and textures.
    if (typeof DecompressionStream === 'function' && typeof ReadableStream === 'function') {
      try {
        const isText = typeof input === 'string';
        let at = 0;
        const source = new ReadableStream({pull(controller) {
          if (at >= input.length) { controller.close(); return; }
          const end = Math.min(input.length, at + 1024 * 1024);
          const chunk = isText ? decodeChunk(input.slice(at, end)) : input.subarray(at, end);
          at = end; controller.enqueue(chunk);
        }});
        const reader = source.pipeThrough(new DecompressionStream('gzip')).getReader();
        const out = new Uint8Array(expected);
        let written = 0;
        function read() {
          return reader.read().then(result => {
            if (result.done) {
              if (written !== expected) throw new Error('Incomplete Marcos model');
              return out.buffer;
            }
            if (written + result.value.length > expected) throw new Error('Invalid Marcos model size');
            out.set(result.value, written); written += result.value.length;
            return read();
          });
        }
        return read().catch(fallback);
      } catch (error) { return fallback(); }
    }
    return fallback();
  }
  function descriptor() {
    if (window.POP_ATTACK_MARCOS_MODEL) return Promise.resolve(window.POP_ATTACK_MARCOS_MODEL);
    const tag = document.getElementById('marcos-model-data');
    if (!tag) return Promise.reject(new Error('Marcos model descriptor missing'));
    if (tag.type === 'text/plain') {
      // Standalone HTML keeps the compressed data inert until Normal play.
      const input = {decodedBytes:Number(tag.dataset.bytes), gzipBase64:tag.textContent};
      window.POP_ATTACK_MARCOS_MODEL = input;
      return Promise.resolve(input);
    }
    if (!tag.dataset.src) return Promise.reject(new Error('Marcos model descriptor missing'));
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = tag.dataset.src;
      script.onload = () => window.POP_ATTACK_MARCOS_MODEL ? resolve(window.POP_ATTACK_MARCOS_MODEL)
        : reject(new Error('Marcos model descriptor did not initialize'));
      script.onerror = () => reject(new Error('Marcos model descriptor could not be loaded'));
      document.head.appendChild(script);
    });
  }
  function loadModel() {
    return descriptor().then(input => {
      // Switching to Low while the lazy descriptor loads must not inflate it.
      if (state !== 'loading' || low()) return null;
      if (!input || !Number.isSafeInteger(input.decodedBytes) || input.decodedBytes < 28 || input.decodedBytes > 40000000)
        throw new Error('Missing or invalid Marcos model descriptor');
      if (typeof input.gzipBase64 === 'string') return decompress(input.gzipBase64, input.decodedBytes);
      if (typeof input.url === 'string') {
        return fetch(input.url).then(response => {
          if (!response.ok) throw new Error('Marcos model HTTP ' + response.status);
          return response.arrayBuffer();
        }).then(bytes => low() ? null : decompress(new Uint8Array(bytes), input.decodedBytes));
      }
      throw new Error('Marcos model data unavailable');
    });
  }
  function low() { return typeof lowGraphics !== 'undefined' && lowGraphics; }
  function dispose() {
    if (scene) scene.traverse(object => {
      if (!object.isMesh) return;
      if (object.geometry) object.geometry.dispose();
      for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
        if (!material) continue;
        for (const key of ['map','metalnessMap','roughnessMap']) if (material[key]) material[key].dispose();
        material.dispose();
      }
    });
    if (renderer) renderer.dispose();
    renderer = null; canvas = null; scene = camera = root = null;
    details = null; lastKey = '';
  }
  function useFallback(why) {
    if (state === 'failed' || state === 'fallback') return;
    state = 'fallback'; reason = String(why); dispose();
    if (typeof console !== 'undefined' && console.info) console.info('Marcos model: using sprite fallback:', reason);
  }
  function fail(error) {
    if (state === 'failed') return;
    state = 'failed'; reason = String(error && error.message || error);
    dispose();
    if (typeof console !== 'undefined' && console.warn) console.warn('Marcos model: using offline sprite fallback:', reason);
  }
  function start() {
    if (state !== 'idle' || low()) return;
    state = 'loading';
    try {
      if (typeof THREE === 'undefined' || !THREE.GLTFLoader)
        throw new Error('3D loader unavailable');
      canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); fail('WebGL context lost'); });
      renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true, preserveDrawingBuffer: true});
      renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
      renderer.setClearColor(0x000000, 0); renderer.outputEncoding = THREE.sRGBEncoding;
      const gl = renderer.getContext();
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) || '') : '';
      // Software rasterizers can take seconds per frame for this 500k-triangle
      // mesh. Keep the same static appearance using the baked views.
      // The override is for renderer diagnostics and the atlas bake only.
      if (!window.POP_ATTACK_FORCE_WEBGL && /swiftshader|llvmpipe|softpipe|swrast|software rasterizer|microsoft basic/i.test(gpu)) {
        useFallback('software WebGL'); return;
      }
      if (renderer.capabilities.maxTextureSize < 2048 ||
          (!renderer.capabilities.isWebGL2 && !gl.getExtension('OES_element_index_uint')))
        throw new Error('GPU cannot render the static model');
      scene = new THREE.Scene(); root = new THREE.Group(); scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(-2, 4, 5); scene.add(key);
      camera = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.01, 100);
      camera.position.set(0, 0, 6); camera.lookAt(0, 0, 0);
      loadModel().then(data => {
        if (state !== 'loading') return;
        // Don't allocate the mesh if Low was selected during the asynchronous load.
        if (low() || !data) { dispose(); state = 'idle'; return; }
        if (new DataView(data).getUint32(0, true) !== 0x46546c67) throw new Error('Invalid static GLB');
        new THREE.GLTFLoader().parse(data, '', gltf => {
          if (state !== 'loading') return;
          try {
            if (low()) { dispose(); state = 'idle'; return; }
            let mesh = null, meshes = 0;
            gltf.scene.traverse(object => {
              if (object.isMesh) { mesh = object; meshes++; object.frustumCulled = false; }
            });
            if (meshes !== 1 || mesh.isSkinnedMesh || (gltf.animations && gltf.animations.length))
              throw new Error('Expected the unanimated static Marcos model');
            root.add(gltf.scene);
            renderer.render(scene, camera);
            const programs = renderer.info.programs || [];
            if (gl.isContextLost() || !programs.length || programs.some(p => p.program && !gl.getProgramParameter(p.program, gl.LINK_STATUS)))
              throw new Error('Model shader could not be linked');
            details = {vertices: mesh.geometry.attributes.position.count,
                       textures: [mesh.material.map.image.width, mesh.material.roughnessMap.image.width],
                       animationClips: 0};
            state = 'ready'; lastKey = 'idle'; lastYaw = 0;
            // Release the compressed payload (including standalone inert text)
            // after parsing. Low mode never requests or decodes it.
            if (window.POP_ATTACK_MARCOS_MODEL) window.POP_ATTACK_MARCOS_MODEL.gzipBase64 = null;
            const dataTag = document.getElementById('marcos-model-data');
            if (dataTag && dataTag.type === 'text/plain') dataTag.textContent = '';
          } catch (error) { fail(error); }
        }, fail);
      }).catch(fail);
    } catch (error) { fail(error); }
  }
  function renderFrame(moving, direction) {
    if (state !== 'ready') return null;
    const yaw = moving ? (direction < 0 ? -YAW : YAW) : 0;
    const key = moving ? (direction < 0 ? 'L' : 'R') : 'idle';
    if (key === lastKey) return canvas;
    try {
      root.rotation.y = yaw; renderer.render(scene, camera);
      lastKey = key; lastYaw = yaw; return canvas;
    } catch (error) { fail(error); return null; }
  }
  window.MarcosModel = {
    ensure: start, renderFrame, useFallback,
    image: () => state === 'ready' ? canvas : null,
    available: () => state === 'ready',
    info: () => ({state, reason, yaw: lastYaw, details}), size: SIZE
  };
})();
