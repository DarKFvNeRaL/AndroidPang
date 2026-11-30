# Energy-character motion study (unfinished)

This independent study is separate from the older rifle-character animation study. It reviews eight weaponless character states based on `art/energy-character/reference/energy-actions-and-walk.png` and the later back-facing ladder reference `art/energy-character/reference/energy-actions-climb-reference.png`. The user loves the integrated energy-character build and selected it as the **primary development baseline**, while acknowledging further improvements remain. This does not by itself establish finished contacts, transitions, source resolution or device performance. See the root README and `DEVELOPMENT_BASELINE.md` for the integrated keys, lighting, limitations and packages.

The working review assets, limitations and instructions are in `art/energy-character/animation-pack/README.md`. Its offline viewer shows all eight states, individual frames, planted/moving landmarks, the illustrative rung grid and the currently abrupt state changes. The source drawings under `art/energy-character/source/` are generated adaptations; the two reference sheets were supplied by the user. `back-neutral.png`, `back-climb-no-ladder.png` and `back-climb-raised-arm.png` are preserved exploration candidates only; the current generator does not use them. The earlier `research/animation-study/` art is for a different rifle-holding design and is not interchangeable.

## Current limb revision

`build_study.py` keys the pose drawings and builds 24-frame, 4×6 lossless-alpha WebP sheets with provisional metadata. The side gait now uses distinct, wider trouser masks and a gentler stride; left-facing assets mirror right. The rear climb has a higher alternating reach, while descent uses its own lower-hand arms and reversed timing. Rear legs still use the prior pose. The sampled root-motion/landmark data pins planted coordinates to a world floor or evenly spaced rungs; it does not establish visibly accurate finger grip or subframe no-slip behavior.

The user accepted idle and shooting. The default builder **preserves their existing sheets and metadata** and regenerates only the walk/ladder states. `--all` also overwrites idle/shooting and is not appropriate for this revision. The builder requires Python 3.10+, Pillow, NumPy and opencv-python-headless. It writes the review sheets and metadata to `art/energy-character/animation-pack/`. Contact review PNGs go under `build/energy-rig/prototype/`; `build/` is ignored and excluded from snapshots. It does not modify the game.

`package_study.py` creates the separately named `Energy-character-motion-WIP-v2.zip`, preserving the previous `Energy-character-motion-WIP.zip`. Extract the archive and open `preview.html` to review it offline.

## Remaining work before completion

1. Get artistic review of the revised walk and ladder frames: passing shoes overlap and some procedural joins remain. In particular, inspect drawn glove/rung contact rather than assuming the dots prove a grip.
2. Author and visually inspect state transitions, especially idle ↔ walk, side ↔ back, climb ↔ descent and idle ↔ attack. Current switches are direct cuts and can snap. Idle/shoot sheets remain unchanged by this revision.
3. Validate a subframe contact strategy, 1080p presentation and actual 60 fps behavior on Android and desktop. The viewer runs the 24 sampled frames, and no physical phone has been tested.
4. Check the provisional effect-origin points before using them and keep energy effects separate. Do not promote the WIP assets solely because mechanical tests pass.

## Tests

```sh
python research/energy-animation/build_study.py
python -m unittest research/energy-animation/test_study.py -v
CHROME_BIN=/path/to/chromium node research/energy-animation/test_viewer.mjs
python research/energy-animation/package_study.py
```

The Python suite checks dimensions and alpha, unchanged idle/shooting hashes, mirroring, separate descent arms/reversed leg timing, sampled rung/floor alignment and world-space contact stability including the loop boundary. It checks nearby visible soles and fingertip-coloured pixels, and uses a simple pixel-jump guard; these are only proxies. The browser test loads the viewer through `file://`, exercises all eight selections, actual looping and manual wrap, overlays, a direct state switch, and desktop/mobile layouts. Neither suite judges natural movement, actual finger wrapping, state transitions, subframe behavior or physical-device performance.
