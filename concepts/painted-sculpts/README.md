# Hero & Kika — title-screen color study

[Hero GLB](Harbor-Hero.glb) · [Kika GLB](Kika.glb)

Standalone, static review models. Each GLB embeds a 4096 × 4096 base-color atlas, 2048 × 2048 tangent-space normal map, and 2048 × 2048 metallic/roughness map. Open either in a glTF 2.0 viewer with an environment light to see the material response while orbiting. `tools/sculpt_lod.py` bakes the low-poly, painted versions that the game ships (`web/assets/hero-lod.js`, `kika-lod.js`); these full-resolution files are only the review source for those bakes.

| Model | Source upload at `31993882` | Original triangles | Treatment |
| --- | --- | ---: | --- |
| Hero | `1ff495b44991f39a80a3716c927d78b3.glb` | 324,904 | Registered the colored hero references to the uploaded sculpt, then repainted the bag, boots and jacket panels. Cloth, leather and metal have different roughness. |
| Kika | `1ade6a5e943beb7af511c719ba135787.glb` | 463,564 | Painted honey and copper fur in model space, with lighter muzzle and chest, dark eye rims, amber irises and a pebbled, glossy nose. |

The triangle positions and order match the uploads. Vertices are split at UV chart boundaries for painting; the poses were not changed, and neither export has a rig or animation. Neither export has a rig or animation.
