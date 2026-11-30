# Energy character animation study — unfinished

**This is a review prototype, not the requested finished, integration-ready animation pack.** It is separate from the existing game. The sheets and viewer exist so the current work can be inspected, not as a claim of professional-quality animation.

Extract the entire archive, then open **`preview.html`**. It runs locally without a web server or network connection in the tested Chromium environment. Select any of the eight states, pause, step or click a thumbnail; turn the landmarks and guides on or off. “Switch now” shows a direct cut to another state so the missing transition can be evaluated. The ladder, ground, coloured dots and direction arrows are viewer overlays; they are not baked into the sprites.

## What is still wrong

- The walking animation is a procedurally deformed cutout. Some limb shapes and joins need cleanup, the arm and satchel movement is subtle, and it has not been approved as a natural gait.
- The climb is back-facing and alternates limbs. The rig's **sampled landmarks** are aligned mathematically to the guide rungs when marked planted. That is not proof that the drawn gloves visibly wrap a rung or that no parts slide or deform: the hands and shoulder joins need cleanup and visual approval. Descent is the same frames in reverse.
- The attack sheets are mostly held, separately generated poses with slight recoil; they are not complete arm-raising/attack/recovery animations. Head/body proportions and details differ between source poses. The diagonal drawing's arm is steeper than 45° even though the direction marker is 45°.
- There are **no** change-of-facing, walk-start/stop, climb-entry/exit, or idle-to-shoot transition frames; direct switches visibly snap. No ghosted crossfades have been added to conceal this.
- The sprites contain no energy beams. The effect-origin points and direction vectors are approximate rig landmarks and need artistic checking on every frame before use.
- Cells are 384 × 640 pixels, not full-screen 1920 × 1080 images. Actual 1080p visual quality, 60 fps runtime behavior, subframe contact stability, and physical Android-device performance have not been verified. Do not infer production readiness from the viewer or passing mechanical tests.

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

The nominal ladder rung spacing is **45 cell pixels**, scaled along with the character. For the viewer's climb frame, the first guide rung is at `y = 207.5 + 90*ladderPhase`, with further rungs every 45 pixels. `ladderPhase` comes from that frame's metadata, including for reverse playback. In a game, the ladder's world position, character position and animation phase must be aligned rather than treating these guides as collisions. The displayed root motion and landmarks describe sampled frames only; a 60 fps game also needs a carefully tested subframe contact strategy. The study does not supply one.

## Source and checks in the repository

The original user-supplied six-panel sheet is preserved at `art/energy-character/reference/energy-actions-and-walk.png`. The separate generated pose drawings are in `art/energy-character/source/`. The study builder and tests are in `research/energy-animation/`:

```sh
# In an environment with Pillow, NumPy and opencv-python-headless installed:
python research/energy-animation/build_study.py
python -m unittest research/energy-animation/test_study.py -v
# Optional browser smoke test with playwright-core and a Chromium executable:
CHROME_BIN=/path/to/chromium node research/energy-animation/test_viewer.mjs
```

The Python checks cover sheet structure, mirroring, reverse order, palm locations and the **numerical** placement of sampled planted contacts. The browser check covers offline loading, controls and responsive layouts. Neither test suite judges drawing quality, transitions, real-device performance or actual visible grip.
