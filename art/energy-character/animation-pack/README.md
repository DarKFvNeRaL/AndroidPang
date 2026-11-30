# Energy character animation study — revised review

**This is a review prototype, not a finished, integration-ready animation pack.** It is separate from the existing game.

Extract the entire archive, then open **`preview.html`**. It runs locally without a web server or network connection in the tested Chromium environment. Select any of the eight states, pause, step or click a thumbnail; turn the landmarks and guides on or off. “Switch now” shows a direct cut to another state. The ladder, ground, coloured dots and direction arrows are viewer overlays; they are not baked into the sprites.

## This revision

- Walk left/right use separately traced, fuller trouser shapes with a gentler stride. Left is mirrored from right. The passing shoes still overlap, and the procedural joins and movement need visual approval.
- Climbing uses a back-facing, alternating higher reach with less side-to-side arm movement. Descending uses a **separate lower-hand pose**, with its own cycle played in reverse; it is not just the climbing artwork played backwards. The back-facing poses follow the supplied ladder reference.
- The previously accepted **idle and three shooting sheets and their metadata are unchanged**. Shooting is still the earlier held/recoil study; no beam or new raise/recovery frames have been added.

## Remaining limitations

- The sprites are mesh-deformed cutouts, not hand-drawn frame-by-frame animation. In particular, shoulder/sleeve and trouser joins, shoe overlap and the visible glove/rung contact still need the user's artistic review. The contact dots are approximate landmarks, not proof that fingers wrap around a rung.
- There are **no** change-of-facing, walk-start/stop, climb-entry/exit, climb-to-descent, or idle-to-shoot transition frames; direct switches visibly snap. No ghosted crossfades have been added to conceal this.
- Cells are 384 × 640 pixels, not full-screen 1920 × 1080 images. Actual 1080p visual quality, 60 fps runtime behavior, subframe contact stability, and physical Android-device performance have not been verified. Do not infer production readiness from the viewer or passing mechanical tests.
- The effect-origin points and direction vectors are approximate rig landmarks and need artistic checking before use.

## Files and provisional data

All sheets are lossless transparent WebP, laid out in **4 columns × 6 rows**, with **24 frames at 24 fps** and a common cell/pivot of **384 × 640 / (192, 590)**. Every sheet is prefixed `WIP_`. One decoded sheet is about 22.5 MiB of RGBA data; a mobile game should avoid decoding every sheet simultaneously. The animations are:

| State | Loop | Nominal root motion per cycle, in cell pixels |
|---|---|---:|
| `Idle` | Yes | (0, 0) |
| `Walk_Left` | Yes | (−136.8, 0) |
| `Walk_Right` | Yes | (+136.8, 0) |
| `Climb_Ladder` | Yes | (0, −90) |
| `Descend_Ladder` | Yes | (0, +90) |
| `Shoot_Up` | No; hold last pose | (0, 0) |
| `Shoot_Up_Left` | No; hold last pose | (0, 0) |
| `Shoot_Up_Right` | No; hold last pose | (0, 0) |

`metadata.json` contains filenames, timing, cell size, pivot, root motion, and per-frame landmark positions in cell coordinates. `metadata.js` contains the same data for a `file://` preview without `fetch()`. Pixel coordinates use x right, y down. For frame `i`, the source rectangle begins at `((i % 4) * 384, floor(i / 4) * 640)`. To draw a sprite at logical world position `(x, y)` at scale `s`, put the frame's top-left at `(x - 192*s, y - 590*s)`.

The nominal ladder rung spacing is **45 cell pixels**, scaled along with the character. For a ladder frame, the viewer's first guide rung is at `y = 207.5 + 90*ladderPhase`, with further rungs every 45 pixels. `ladderPhase` comes from that frame's metadata, including for descending. In a game, the ladder's world position, character position and animation phase must be aligned rather than treating these guides as collisions. The displayed root motion and landmarks describe sampled frames only; a 60 fps game also needs a carefully tested subframe contact strategy. The study does not supply one.

## Source and checks in the repository

The user's original six-panel sheet and the newer eight-panel ladder reference are preserved in `art/energy-character/reference/`. The separate generated pose drawings are in `art/energy-character/source/`. The builder and tests are in `research/energy-animation/`:

```sh
# In an environment with Pillow, NumPy and opencv-python-headless installed:
python research/energy-animation/build_study.py
python -m unittest research/energy-animation/test_study.py -v
# Optional browser smoke test with playwright-core and a Chromium executable:
CHROME_BIN=/path/to/chromium node research/energy-animation/test_viewer.mjs
```

The default builder regenerates only the walk and ladder sheets and preserves the accepted idle/shooting sheets and metadata. Its explicit `--all` option also overwrites the accepted sheets; do not use it for this revision. The Python checks cover sheet structure, preserved hashes, mirroring, descent timing, sampled rung/floor coordinates, nearby visible soles and fingertip-coloured pixels, and a crude loop-boundary comparison. The browser check covers offline loading, actual looping, controls and responsive layouts. These are safeguards, **not** proof of natural motion, visible gripping, smooth transitions, subframe no-slip or physical-device performance.
