# Hero likeness study 01 · high-resolution edition

This is the same static, unrigged likeness study, not a replacement for the game hero. The GLB is self-contained: **132,000 triangles** and one **4096 × 4096 lossless PNG** texture. The earlier edition had 34,000 triangles and an 1824 × 1312 JPEG. Fourfold neural texture enhancement infers sharper edges from the seven original views; it is not native 4K photography. Hidden geometry, finger separation and clean deformation topology would still benefit from the original model.

- `face-detail.png`: full-resolution close-up rendered from the GLB.
- `turntable-hd.mp4`: 1440 × 1440 full-color orbit, 96 frames. Prefer this to the thumbnail GIF when judging detail.
- `preview.jpg`: 2× pixel-density review-page still. `turntable.gif`: lightweight preview.
- `index.html`: serve the repository over HTTP and open `/concepts/hero-study/`. Drag to orbit or use the arrow keys (Shift for smaller steps), switch framing and compare the play-size inset. Both views share one GPU copy of the atlas. The game, APK and browser release do not load any of these assets.

## Rebuild the GLB

Input PNGs are expected under the supplied filenames `image-42.png` to `image-48.png`, at their original dimensions. Camera calibration and atlas layout are specific to these views. Install `numpy`, `scipy`, `pillow`, `scikit-image`, `fast-simplification` and the `ncnn` Python wheel in an offline-build environment. Obtain the [`realesr-animevideov3-x4` parameter and weights pair](https://github.com/upscayl/custom-models/tree/4b6d2cfa59c7442af115dfc6e50fd8d7d40b96ef/models) from the Real-ESRGAN ncnn model distribution; they are not required or distributed at runtime.

```
python enhance.py ORIGINAL_PNG_DIR /path/to/realesr-animevideov3-x4 ENHANCED_PNG_DIR
OPENBLAS_NUM_THREADS=1 python reconstruct.py ORIGINAL_PNG_DIR ENHANCED_PNG_DIR
```

The first pass processes overlapping tiles with a convolution halo, then blends the enhancement with the original shading. The second carves the silhouette on a finer grid, projects the sharpened views, removes studio-background fringes and packs cropped/rotated texture islands with gutters. Face highlights and markings remain in the atlas rather than being recreated as geometry.
