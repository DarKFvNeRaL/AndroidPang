/* The selected GLB uses two four-influence joint/weight sets. Three.js r128
 * handles only the first set by default; use all eight for both positions and
 * normals, without renormalizing the first set independently. */
(function () {
  'use strict';
  function replace(source, marker, body) {
    if (!source.includes(marker)) throw new Error('Unsupported skinning shader: ' + marker);
    return source.replace(marker, body);
  }
  function addEightWeights(mesh) {
    const a = mesh.geometry.attributes;
    if (!a.skinIndex || !a.skinWeight || !a.joints_1 || !a.weights_1)
      throw new Error('The selected walking rig must contain both skin-weight sets');
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      material.onBeforeCompile = function (shader) {
        let source = shader.vertexShader;
        source = replace(source, '#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>
#ifdef USE_SKINNING
attribute vec4 joints_1;
attribute vec4 weights_1;
#endif`);
        source = replace(source, '#include <skinbase_vertex>', `#include <skinbase_vertex>
#ifdef USE_SKINNING
mat4 boneMatX1 = getBoneMatrix(joints_1.x);
mat4 boneMatY1 = getBoneMatrix(joints_1.y);
mat4 boneMatZ1 = getBoneMatrix(joints_1.z);
mat4 boneMatW1 = getBoneMatrix(joints_1.w);
#endif`);
        source = replace(source, '#include <skinning_vertex>', `#ifdef USE_SKINNING
vec4 skinVertex = bindMatrix * vec4(transformed, 1.0);
vec4 skinned = vec4(0.0);
skinned += boneMatX * skinVertex * skinWeight.x;
skinned += boneMatY * skinVertex * skinWeight.y;
skinned += boneMatZ * skinVertex * skinWeight.z;
skinned += boneMatW * skinVertex * skinWeight.w;
skinned += boneMatX1 * skinVertex * weights_1.x;
skinned += boneMatY1 * skinVertex * weights_1.y;
skinned += boneMatZ1 * skinVertex * weights_1.z;
skinned += boneMatW1 * skinVertex * weights_1.w;
transformed = (bindMatrixInverse * skinned).xyz;
#endif`);
        source = replace(source, '#include <skinnormal_vertex>', `#ifdef USE_SKINNING
mat4 skinMatrix = mat4(0.0);
skinMatrix += skinWeight.x * boneMatX;
skinMatrix += skinWeight.y * boneMatY;
skinMatrix += skinWeight.z * boneMatZ;
skinMatrix += skinWeight.w * boneMatW;
skinMatrix += weights_1.x * boneMatX1;
skinMatrix += weights_1.y * boneMatY1;
skinMatrix += weights_1.z * boneMatZ1;
skinMatrix += weights_1.w * boneMatW1;
skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
objectNormal = vec4(skinMatrix * vec4(objectNormal, 0.0)).xyz;
#ifdef USE_TANGENT
objectTangent = vec4(skinMatrix * vec4(objectTangent, 0.0)).xyz;
#endif
#endif`);
        shader.vertexShader = source;
      };
      material.customProgramCacheKey = function () { return 'pop-attack-walk-eight-weights-v1'; };
      material.needsUpdate = true;
    }
  }
  window.WalkingSkin = {apply: addEightWeights};
})();
