/* Render the selected rifle-holding character's skinned walk and breathing
 * idle. The offline sprite fallback is baked from this exact same 2K GLB. */
(function () {
  'use strict';
  const SIZE = 320, WALK_DURATION = 1.0416666269302368, IDLE_DURATION = 3;
  let state = 'idle', reason = '', canvas = null, renderer = null, scene, camera, root, mixer, actions, active;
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
    // base64-decoded archive alongside the large model and textures.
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
      if (!input || !Number.isSafeInteger(input.decodedBytes) || input.decodedBytes < 28 || input.decodedBytes > 100000000)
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
    renderer = null; canvas = null; scene = camera = root = mixer = actions = active = null;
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
      // mesh. Use the same animated appearance from baked frames instead.
      // The override is for renderer diagnostics and the atlas bake only.
      if (!window.POP_ATTACK_FORCE_WEBGL && /swiftshader|llvmpipe|softpipe|swrast|software rasterizer|microsoft basic/i.test(gpu)) {
        useFallback('software WebGL'); return;
      }
      if (renderer.capabilities.maxTextureSize < 2048 || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 5 ||
          (!renderer.capabilities.isWebGL2 && !gl.getExtension('OES_element_index_uint')) ||
          (!renderer.capabilities.floatVertexTextures && gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 180))
        throw new Error('GPU cannot render the animated model');
      scene = new THREE.Scene(); root = new THREE.Group(); scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(-2, 4, 5); scene.add(key);
      camera = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.01, 100);
      camera.position.set(0, .83, 6); camera.lookAt(0, .83, 0);
      loadModel().then(data => {
        if (state !== 'loading') return;
        // Don't allocate the mesh if Low was selected during the asynchronous load.
        if (low() || !data) { dispose(); state = 'idle'; return; }
        if (new DataView(data).getUint32(0, true) !== 0x46546c67) throw new Error('Invalid animated GLB');
        new THREE.GLTFLoader().parse(data, '', gltf => {
          if (state !== 'loading') return;
          try {
            if (low()) { dispose(); state = 'idle'; return; }
            let mesh = null, meshes = 0;
            gltf.scene.traverse(object => {
              if (object.isSkinnedMesh) { mesh = object; meshes++; object.frustumCulled = false; }
            });
            const names = ['Idle', 'Walk_Left', 'Walk_Right'];
            const clips = Object.fromEntries(names.map(name => [name, THREE.AnimationClip.findByName(gltf.animations, name)]));
            if (meshes !== 1 || mesh.skeleton.bones.length !== 41 || names.some(name => !clips[name]))
              throw new Error('Expected the animated Marcos rig and clips');
            root.add(gltf.scene);
            mixer = new THREE.AnimationMixer(gltf.scene);
            actions = Object.fromEntries(names.map(name => [name, mixer.clipAction(clips[name])]));
            active = actions.Idle; active.play(); active.paused = true; active.time = 0; mixer.update(0);
            renderer.render(scene, camera);
            const programs = renderer.info.programs || [];
            if (gl.isContextLost() || !programs.length || programs.some(p => p.program && !gl.getProgramParameter(p.program, gl.LINK_STATUS)))
              throw new Error('Animated model shader could not be linked');
            details = {vertices: mesh.geometry.attributes.position.count, joints: mesh.skeleton.bones.length,
                       textures: [mesh.material.map.image.width, mesh.material.roughnessMap.image.width],
                       clips: names};
            state = 'ready'; lastKey = 'Idle:0'; lastYaw = 0;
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
  function renderFrame(moving, direction, seconds) {
    if (state !== 'ready') return null;
    const name = moving ? (direction < 0 ? 'Walk_Left' : 'Walk_Right') : 'Idle';
    const duration = moving ? WALK_DURATION : IDLE_DURATION;
    const time = Math.max(0, Number(seconds) || 0) % duration, key = name + ':' + time;
    if (key === lastKey) return canvas;
    try {
      if (active !== actions[name]) {
        if (active) active.stop();
        active = actions[name]; active.reset().play(); active.paused = true;
      }
      active.time = time; mixer.update(0); renderer.render(scene, camera);
      lastKey = key; lastYaw = moving ? (direction < 0 ? -1.4 : 1.4) : 0; return canvas;
    } catch (error) { fail(error); return null; }
  }
  window.MarcosModel = {
    ensure: start, renderFrame, useFallback,
    image: () => state === 'ready' ? canvas : null,
    available: () => state === 'ready',
    info: () => ({state, reason, yaw: lastYaw, details}),
    size: SIZE, walkDuration: WALK_DURATION, idleDuration: IDLE_DURATION
  };
})();
