# Energy-character motion study (unfinished)

This is separate from the playable game and the older rifle-character animation study. The request is eight polished weaponless, open-palm animation sets based on `art/energy-character/reference/energy-actions-and-walk.png`; the user explicitly said not to trade quality for speed. **The current output is not finished or approved for integration.**

The working review assets, limitations and instructions are in `art/energy-character/animation-pack/README.md`. Its offline viewer shows all eight draft states, individual frames, planted/moving landmarks, the illustrative rung grid and the currently abrupt state changes. The source drawings under `art/energy-character/source/` are generated adaptations; the sheet was supplied by the user. The earlier `research/animation-study/` art is for a different rifle-holding design and is not interchangeable.

## What the code does

`build_study.py` keys five pose drawings, builds a side-view two-leg mesh gait, a rear-view mesh ladder study, and subtly deforms the idle/held-attack drawings. It produces 24-frame, 4×6 lossless-alpha WebP sheets and provisional metadata. It mirrors right-facing assets to the left and reverses the ladder frames for descent. The numerical root-motion/landmark data pins the **sampled** contact coordinates to a world floor or evenly spaced rungs, but that does not establish visually accurate finger grip or subframe no-slip behavior.

The builder requires Python, Pillow, NumPy and opencv-python-headless. It writes the review sheets and metadata to the persistent `art/energy-character/animation-pack/` folder. It also writes contact review PNGs under `build/energy-rig/prototype/`; `build/` is ignored and excluded from snapshots. Recreate those if needed. It does not modify the game.

## Remaining work before completion

1. Establish one consistent, approved character model/layer set across front, sides, rear and attacks. The independently generated front and attack art currently differs in head/body proportions. The diagonal arm is steeper than the requested 45°.
2. Replace or hand-clean the gait: joins around knees/hips, shape and depth of both legs, visible arm counter-swing, weight transfer and synchronized satchel motion need artistic review.
3. Rework the rear climbing limbs and gloves so the **drawn** hand grips and boot soles visibly contact specific rungs, with alternating limbs throughout; verify reverse descent, actual world motion, 60 fps subframe behavior and all frame boundaries. Current samples have cutout deformation and are not proof of physical contact.
4. Author complete attack raise, fire/hold and recovery motion. The current sheets are mostly held poses with small deformations and are not complete attacks. Keep energy effects separate, with their origin on the open palm.
5. Author and visually inspect state transitions, especially idle ↔ walk, side ↔ back, climb ↔ descent and idle ↔ attack. Current switches are direct cuts and can snap.
6. Inspect every full-size frame, anchors, looping and all transitions; measure 1080p presentation and actual 60 fps behavior on Android and desktop. Do not promote the WIP assets solely because the following mechanical tests pass.

## Tests

```sh
python research/energy-animation/build_study.py
python -m unittest research/energy-animation/test_study.py -v
CHROME_BIN=/path/to/chromium node research/energy-animation/test_viewer.mjs
```

The Python suite checks sheet dimensions/alpha, mirror and reverse equivalence, palm points, sampled rung/floor alignment and numerical world-space contact stability. The browser test loads the viewer through `file://`, tests all eight selections, stepping and a direct state switch, and captures desktop/mobile layouts. These are structural checks, not visual sign-off or physical-device testing.
