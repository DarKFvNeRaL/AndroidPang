# Hero likeness study 01

A **static, textured 3D reconstruction** of the seven supplied views, separate from the shipped game's hero. `hero-study.glb` contains the mesh and texture; it has no skeleton, animation clips or runtime dependencies. It can be opened directly in a glTF 2 viewer. Lighting from the reference renders is baked into the atlas. A silhouette reconstruction cannot recover hidden surfaces, separated fingers or deformation-ready topology.

`turntable.gif` shows a full orbit of the mesh. `preview.jpg` shows the review page. To use the interactive version, serve the repository with a static HTTP server and open `/concepts/hero-study/`. Drag or use the arrow keys; Front, Side, Back, ¾ and Face detail help compare the proportions. The small inset draws the same mesh, not a source photo. No third-party scripts, remote textures or WebView changes are needed.

To regenerate the GLB, install the Python dependencies listed in `reconstruct.py` and run `python3 concepts/hero-study/reconstruct.py /path/to/references`. Input PNGs are expected under their supplied names (`image-42.png` to `image-48.png`), at original pixel sizes. The calibrated cameras apply to these seven images only.
