/* Live rendering of the arena.ai held-gun player.  The model keeps its 41-joint
 * rig, four-weight skinning and Idle/Walk_Left/Walk_Right clips; Low graphics
 * and any load/WebGL failure use renders of this same model instead.  The game
 * simulation never depends on WebGL. */
(function () {
  'use strict';
  const FRAME_COUNT = 24, DURATION = 1.0416666666666667, SIZE = 320;
  const CLIPS = ['Idle', 'Walk', 'Walk_Left', 'Walk_Right'];
  // Turning away reveals the held rifle on the near side; the other direction
  // is drawn mirrored by walking-player.js, so one authored pose serves both.
  const SHOOT_TURN = Math.PI * 2 / 3, GUN_ARM = 1.4, SUPPORT_ARM = .6;
  let state = 'idle', reason = '', canvas = null, renderer = null, scene, camera, root, mixer;
  let actions = {}, current = '', bones = {}, lastKey = '', details = null;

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
        if (result.length !== expected) throw new Error('Incomplete walking model');
        return Promise.resolve(result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength));
      } catch (error) { return Promise.reject(error); }
    }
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
              if (written !== expected) throw new Error('Incomplete walking model');
              return out.buffer;
            }
            if (written + result.value.length > expected) throw new Error('Invalid walking model size');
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
    if (window.POP_ATTACK_WALK_MODEL) return Promise.resolve(window.POP_ATTACK_WALK_MODEL);
    const tag = document.getElementById('walking-model-data');
    if (!tag) return Promise.reject(new Error('Walking model descriptor missing'));
    if (tag.type === 'text/plain') {
      const input = {decodedBytes:Number(tag.dataset.bytes), gzipBase64:tag.textContent};
      window.POP_ATTACK_WALK_MODEL = input;
      return Promise.resolve(input);
    }
    if (!tag.dataset.src) return Promise.reject(new Error('Walking model descriptor missing'));
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = tag.dataset.src;
      script.onload = () => window.POP_ATTACK_WALK_MODEL ? resolve(window.POP_ATTACK_WALK_MODEL)
        : reject(new Error('Walking model descriptor did not initialize'));
      script.onerror = () => reject(new Error('Walking model descriptor could not be loaded'));
      document.head.appendChild(script);
    });
  }
  function loadModel() {
    return descriptor().then(input => {
      if (state !== 'loading' || low()) return null;
      if (!input || !Number.isSafeInteger(input.decodedBytes) || input.decodedBytes < 28 || input.decodedBytes > 40000000)
        throw new Error('Missing or invalid walking model descriptor');
      if (typeof input.gzipBase64 === 'string') return decompress(input.gzipBase64, input.decodedBytes);
      if (typeof input.url === 'string') {
        return fetch(input.url).then(response => {
          if (!response.ok) throw new Error('Walking model HTTP ' + response.status);
          return response.arrayBuffer();
        }).then(bytes => low() ? null : decompress(new Uint8Array(bytes), input.decodedBytes));
      }
      throw new Error('Walking model data unavailable');
    });
  }
  function low() { return typeof lowGraphics !== 'undefined' && lowGraphics; }
  function dispose() {
    if (scene) scene.traverse(object => {
      if (!object.isMesh) return;
      if (object.geometry) object.geometry.dispose();
      for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
        if (!material) continue;
        if (material.map) material.map.dispose();
        material.dispose();
      }
    });
    if (renderer) renderer.dispose();
    renderer = null; canvas = null; scene = camera = root = mixer = null;
    actions = {}; current = ''; bones = {}; details = null; lastKey = '';
  }
  function useFallback(why) {
    if (state === 'failed' || state === 'fallback') return;
    state = 'fallback'; reason = String(why); dispose();
    if (typeof console !== 'undefined' && console.info) console.info('Walking model: using sprite fallback:', reason);
  }
  function fail(error) {
    if (state === 'failed') return;
    state = 'failed'; reason = String(error && error.message || error);
    dispose();
    if (typeof console !== 'undefined' && console.warn) console.warn('Walking model: using offline sprite fallback:', reason);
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
      if (!window.POP_ATTACK_FORCE_WEBGL && /swiftshader|llvmpipe|softpipe|swrast|software rasterizer|microsoft basic/i.test(gpu)) {
        useFallback('software WebGL'); return;
      }
      if (renderer.capabilities.maxTextureSize < 2048 || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 6 ||
          (!renderer.capabilities.isWebGL2 && !gl.getExtension('OES_element_index_uint')) ||
          (!renderer.capabilities.floatVertexTextures && gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 180))
        throw new Error('GPU cannot render the walking rig');
      scene = new THREE.Scene(); root = new THREE.Group(); scene.add(root);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(-2, 4, 5); scene.add(key);
      camera = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.01, 100);
      camera.position.set(0, .9, 6); camera.lookAt(0, .9, 0);
      loadModel().then(data => {
        if (state !== 'loading') return;
        if (low() || !data) { dispose(); state = 'idle'; return; }
        if (new DataView(data).getUint32(0, true) !== 0x46546c67) throw new Error('Invalid walking GLB');
        new THREE.GLTFLoader().parse(data, '', gltf => {
          if (state !== 'loading') return;
          try {
            if (low()) { dispose(); state = 'idle'; return; }
            let mesh = null, meshes = 0;
            gltf.scene.traverse(object => {
              if (object.isSkinnedMesh) { mesh = object; meshes++; object.frustumCulled = false; }
            });
            if (meshes !== 1 || !gltf.animations) throw new Error('Unexpected walking model rig');
            root.add(gltf.scene);
            mixer = new THREE.AnimationMixer(gltf.scene);
            for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
            for (const name of CLIPS) if (!actions[name]) throw new Error('Missing animation: ' + name);
            for (const name of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
              'RightArm', 'LeftArm', 'RightForeArm', 'LeftForeArm', 'RightHand', 'LeftHand'])
              bones[name] = gltf.scene.getObjectByName(name);
            current = 'Idle'; actions.Idle.play(); actions.Idle.paused = true;
            actions.Idle.time = 0; mixer.update(0);
            renderer.render(scene, camera);
            const programs = renderer.info.programs || [];
            if (gl.isContextLost() || !programs.length || programs.some(p => p.program && !gl.getProgramParameter(p.program, gl.LINK_STATUS)))
              throw new Error('Walking shader could not be linked');
            details = {vertices: mesh.geometry.attributes.position.count, joints: mesh.skeleton.bones.length,
                       clips: gltf.animations.map(c => c.name), texture: mesh.material.map ? mesh.material.map.image.width : 0};
            state = 'ready'; lastKey = '';
            if (window.POP_ATTACK_WALK_MODEL) window.POP_ATTACK_WALK_MODEL.gzipBase64 = null;
            const dataTag = document.getElementById('walking-model-data');
            if (dataTag && dataTag.type === 'text/plain') dataTag.textContent = '';
          } catch (error) { fail(error); }
        }, fail);
      }).catch(fail);
    } catch (error) { fail(error); }
  }
  function setClip(name) {
    if (current === name) return;
    mixer.stopAllAction();
    const action = actions[name];
    action.reset(); action.play(); action.paused = true;
    current = name;
  }
  function rotateBone(name, x, y, z) {
    const bone = bones[name];
    if (bone) bone.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  }
  function renderFrame(moving, direction, frame, shoot = 0) {
    if (state !== 'ready') return null;
    const amount = Math.max(0, Math.min(1, shoot));
    const base = amount > 0 ? 'Idle' : moving ? (direction < 0 ? 'Walk_Left' : 'Walk_Right') : 'Idle';
    setClip(base);
    const action = actions[base];
    if (base === 'Idle') action.time = amount > 0 ? 0 : (performance.now() / 1000) % 3;
    else action.time = (Math.max(0, Math.min(FRAME_COUNT - 1, Math.floor(frame))) / FRAME_COUNT) * DURATION;
    root.rotation.y = 0;
    mixer.update(0);
    if (amount > 0) {
      const ease = amount * amount * (3 - 2 * amount);
      root.rotation.y = -SHOOT_TURN * ease;
      rotateBone('LeftArm', GUN_ARM * ease, 0, 0);
      rotateBone('RightArm', SUPPORT_ARM * ease, 0, 0);
    }
    const key = base + ':' + frame + ':' + Math.round(amount * 8) + ':' +
      (base === 'Idle' ? Math.floor(action.time * 10) : 0);
    if (key === lastKey) return canvas;
    try {
      renderer.render(scene, camera);
      lastKey = key;
      return canvas;
    } catch (error) { fail(error); return null; }
  }
  window.WalkingModel = {
    ensure: start, renderFrame, useFallback,
    image: () => state === 'ready' ? canvas : null,
    available: () => state === 'ready',
    info: () => ({state, reason, details}),
    frames: FRAME_COUNT, duration: DURATION, size: SIZE
  };
})();
