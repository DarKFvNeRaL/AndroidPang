# Pop Attack motion study and browser integration

Open [PopAttack-motion-preview.html](PopAttack-motion-preview.html) in a browser.
It is a single self-contained HTML file; the images, fonts and scripts are
embedded, so it works offline after download. Alternatively, run:

```sh
python3 research/animation-study/preview_server.py --host 0.0.0.0 --port 3000
```

Use the action buttons, left/right controls, base/boost speed and ¼× playback.
Pause and Step allow individual moments to be inspected. The arena uses the
existing 402-unit game height and a 70-unit sprite box; the second view enlarges
the same instant. “Full sequence” cycles through the poses. The ladder view is
camera-followed. The scene and shot effects are illustrative, not gameplay.

## What is and isn't ready

The user authorized integrating this direction into the **browser game**. The
viewer itself remains a separate, illustrative experiment; its assets and
metadata have been copied into `web/`, where actual player travel and events
drive the renderer. `PopAttack-motion-browser.zip` contains the updated offline
browser game. No new APK was built, and all earlier builds remain untouched.
Controls, physics, collisions, levels and shot timing are unchanged.

- The lower body is retargeted from CMU walk take `07_01`, frames 55–186, to
  the existing 2D artwork. Its first, synthetic T-pose is not used. The source
  hierarchy reader is checked against known transforms and bone lengths.
- The full stride is approximately **49.776 game units**. Phase follows actual
  distance: at the game's 123.2-unit/s base speed one cycle is about 0.404 s;
  boost uses 154 units/s. Consequently this is a brisk gait at the current
  unchanged game speed. Flat-foot support windows are pinned to the world;
  a sub-frame correction reduces jitter from discrete sprite frames. The hip
  anticipates long steps instead of dropping suddenly at maximum extension.
  Starting and stopping use ten nonzero stride-intensity levels and are
  illustrative, not a guarantee of exact foot planting during the transition.
  Leg atlases crop empty space to reduce decoded image memory on phones.
- The side pose uses **one high-ready, vertically aimed rifle with both hands
  attached** for idle, movement and shooting. Recoil is visual. A separate
  low-to-high raise/lower animation is **not shown** yet.
- Ladder feet alternate according to the game's 10-unit rung spacing and its
  98-unit/s climb speed; descent reverses the cycle. Hands are only approximate,
  and the brief side-to-back pivot is a placeholder, not a finished
  reholstering action. The gun is visibly strapped on the rear pose.
- In the game, falling follows the actual physics position; landing squash and
  hit recoil are visual only. The preview's separate fall is illustrative.
  Neither version has been checked on a physical phone.
- The imagery remains a mesh-deformed 2D cutout, not a fully redrawn or 3D
  character. It still needs the user's visual feedback.

[RESEARCH.md](RESEARCH.md) records the five requested game references, movement
principles, provenance and limitations. In particular, game-reference research
is textual; no frame-by-frame gameplay-footage analysis is claimed.

## Rebuilding the study and copying it into the game

The generator requires Python, Pillow, NumPy and SciPy. It writes under
`research/animation-study/preview-assets/`; the HTML assembler embeds those
assets and existing game fonts/background. The separate standard-library
copier installs identical images and metadata into `web/` for the browser game.
The ten cropped gait sheets, full climb sheet and three small body sheets can
occupy roughly 81.6 MiB of decoded RGBA memory together. They are decoded
asynchronously ahead of play where supported, but browser eviction and actual
phone performance have not been measured.

```sh
python3 research/animation-study/build_preview_assets.py
python3 research/animation-study/assemble_preview.py
python3 tools/install_motion_assets.py
python3 tools/install_motion_assets.py --check
python3 -m unittest discover -s research/animation-study -p 'test_*.py' -v
# With playwright-core and a Chromium executable available:
CHROME_BIN=/path/to/chromium node research/animation-study/test_preview.mjs
# Start the game preview server first: python3 tools/preview_game.py --port 3004
CHROME_BIN=/path/to/chromium node tests/hero-2d.mjs http://127.0.0.1:3004/
```

The motion-capture files and converter notes are in `mocap/`. CMU asks for
this acknowledgment:

> The data used in this project was obtained from mocap.cs.cmu.edu. The
> database was created with funding from NSF EIA-0196217.

The generated preview embeds the existing game's Space Grotesk and IBM Plex
Mono fonts; their licenses remain in `web/assets/`.
