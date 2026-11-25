/*
 * Marcos3D -- minimal WebGL renderer for marcos.glb.
 *
 * Renders the low-poly model into an offscreen transparent canvas.  The game
 * draws that canvas through the same 2D transform it used for the old sprite,
 * so all gameplay (position, mirroring, lean, aura, celebration) is untouched.
 * No libraries, no network requests: the GLB is embedded by marcos3d-data.js.
 */
(function () {
  'use strict';

  var canvas = null, gl = null, parts = [], ready = false, failed = false;
  var aPosLoc = -1, aNormalLoc = -1, uColorLoc = null;
  var VSHADER = [
    'attribute vec3 aPos;',
    'attribute vec3 aNormal;',
    'uniform mat4 uProj;',
    'varying vec3 vN;',
    'void main(){ vN = aNormal; gl_Position = uProj * vec4(aPos, 1.0); }'
  ].join('\n');
  var FSHADER = [
    'precision mediump float;',
    'varying vec3 vN;',
    'uniform vec3 uColor;',
    'void main(){',
    '  vec3 n = normalize(vN);',
    '  float key = max(dot(n, normalize(vec3(-0.45, 0.85, 0.75))), 0.0);',
    '  float fill = max(dot(n, normalize(vec3(0.60, 0.30, -0.50))), 0.0);',
    '  vec3 c = uColor * (0.36 + 0.58 * key + 0.10 * fill);',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function decodeBase64(text) {
    var raw = atob(text), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  function parseGLB(bytes) {
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (dv.getUint32(0, true) !== 0x46546C67 || dv.getUint32(4, true) !== 2)
      throw new Error('not a glTF 2.0 GLB');
    var off = 12, json = null, bin = null;
    while (off + 8 <= bytes.length) {
      var len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      off += 8;
      if (type === 0x4E4F534A) {
        var chunk = bytes.subarray(off, off + len);
        var text = typeof TextDecoder !== 'undefined'
          ? new TextDecoder().decode(chunk)
          : String.fromCharCode.apply(null, chunk);
        json = JSON.parse(text);
      }
      else if (type === 0x004E4942)
        bin = bytes.subarray(off, off + len);
      off += len;
    }
    if (!json || !bin) throw new Error('GLB is missing JSON or BIN');
    return { json: json, bin: bin };
  }

  function accessorData(glb, index, expectedType, expectedComponent) {
    var a = glb.json.accessors[index];
    if (!a || a.type !== expectedType || (expectedComponent && a.componentType !== expectedComponent))
      throw new Error('unexpected accessor ' + index);
    var view = glb.json.bufferViews[a.bufferView];
    var start = (view.byteOffset || 0) + (a.byteOffset || 0);
    var size = a.componentType === 5126 ? 4 : a.componentType === 5125 ? 4 : 2;
    var stride = size * (expectedType === 'VEC3' ? 3 : 1);
    return {
      data: glb.bin.subarray(start, start + view.byteLength - (a.byteOffset || 0)),
      count: a.count,
      stride: stride,
      componentType: a.componentType
    };
  }

  function makeOrtho(bounds, aspect) {
    var minX = bounds[0], minY = bounds[1], maxX = bounds[3], maxY = bounds[4];
    var h = maxY - minY, w = maxX - minX;
    var halfH = h * 0.51, halfW = halfH * aspect;
    if (w * 0.51 > halfW) { halfW = w * 0.51; halfH = halfW / aspect; }
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var l = cx - halfW, r = cx + halfW, b = cy - halfH, t = cy + halfH;
    var n = -10, f = 10;
    return new Float32Array([
      2 / (r - l), 0, 0, 0,
      0, 2 / (t - b), 0, 0,
      0, 0, -2 / (f - n), 0,
      -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1
    ]);
  }

  function init() {
    try {
      if (typeof MARCOS_GLB_BASE64 === 'undefined') throw new Error('missing marcos3d-data.js');
      canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 640;
      gl = canvas.getContext('webgl', {
        alpha: true, depth: true, antialias: true, preserveDrawingBuffer: true
      }) || canvas.getContext('experimental-webgl', {
        alpha: true, depth: true, antialias: true, preserveDrawingBuffer: true
      });
      if (!gl) throw new Error('WebGL unavailable');

      var prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VSHADER));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FSHADER));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      aPosLoc = gl.getAttribLocation(prog, 'aPos');
      aNormalLoc = gl.getAttribLocation(prog, 'aNormal');
      var uProj = gl.getUniformLocation(prog, 'uProj');
      uColorLoc = gl.getUniformLocation(prog, 'uColor');

      var glb = parseGLB(decodeBase64(MARCOS_GLB_BASE64));
      var bounds = null;
      glb.json.meshes[0].primitives.forEach(function (p) {
        var pa = glb.json.accessors[p.attributes.POSITION];
        if (!bounds) bounds = pa.min.concat(pa.max);
        else {
          for (var k = 0; k < 3; k++) {
            bounds[k] = Math.min(bounds[k], pa.min[k]);
            bounds[k + 3] = Math.max(bounds[k + 3], pa.max[k]);
          }
        }
      });

      glb.json.meshes[0].primitives.forEach(function (p) {
        var pos = accessorData(glb, p.attributes.POSITION, 'VEC3', 5126);
        var nrm = accessorData(glb, p.attributes.NORMAL, 'VEC3', 5126);
        var idx = accessorData(glb, p.indices, 'SCALAR', 5125);
        var posBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, pos.data, gl.STATIC_DRAW);
        var nrmBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
        gl.bufferData(gl.ARRAY_BUFFER, nrm.data, gl.STATIC_DRAW);
        // WebGL1 has no guaranteed 32-bit indices; every material group here
        // has well under 65536 vertices, so narrow the uint32 GLB indices.
        var wide = new Uint32Array(idx.data.buffer, idx.data.byteOffset, idx.count);
        var narrow = new Uint16Array(idx.count);
        for (var k = 0; k < idx.count; k++) narrow[k] = wide[k];
        var idxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, narrow, gl.STATIC_DRAW);
        var c = (glb.json.materials[p.material].pbrMetallicRoughness.baseColorFactor);
        parts.push({ pos: posBuf, nrm: nrmBuf, idx: idxBuf, count: idx.count,
                     color: new Float32Array([c[0], c[1], c[2]]) });
      });

      var proj = makeOrtho(bounds, canvas.width / canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uProj, false, proj);
      gl.clearColor(0, 0, 0, 0);

      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault(); failed = true;
      });
      ready = true;
      render();
    } catch (err) {
      failed = true;
      if (typeof console !== 'undefined' && console.warn)
        console.warn('Marcos3D disabled:', err && err.message ? err.message : err);
    }
  }

  function render() {
    if (!ready || failed || !gl) return;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, p.pos);
      gl.enableVertexAttribArray(aPosLoc);
      gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.nrm);
      gl.enableVertexAttribArray(aNormalLoc);
      gl.vertexAttribPointer(aNormalLoc, 3, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(uColorLoc, p.color);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.idx);
      gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  window.Marcos3D = {
    image: function () { return (ready && !failed) ? canvas : null; },
    render: render,
    available: function () { return ready && !failed; },
    size: function () { return { w: canvas ? canvas.width : 0, h: canvas ? canvas.height : 0 }; }
  };

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})();
