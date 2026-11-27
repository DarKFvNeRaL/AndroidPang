# Marco shooting-rig investigation — not a release

**Status, 2026-11-26:** the requested shooting animation is **not implemented**
and no new APK was built. The separately authorized 4K APK and the approved 8K
APK are unchanged. The images below are diagnostic poses, not gameplay captures
or approved art. The aim is to keep the supplied model and textures, authored
walk, displayed size, hitbox and aura; do not substitute another character.

![Diagnostic joint overlay and rejected deformation experiments](marco-rig-investigation.png)

## What the original actually contains

The exact original GLB (SHA-256
`fd2fd13043b93052ccfade669f4b1cd983ca5ae75171a5ab2710711dbebd67f9`)
has one skinned mesh, 41 joints and a walk clip, but no shooting clip. At the
game's 0.11-second idle pose, the `LeftHand` and `RightHand` bone origins in
mesh coordinates are approximately `(0.621, 1.231, 0.030)` and
`(-0.612, 1.238, 0.021)`; the entire posed mesh's x bounds are only about
`[-0.412, 0.413]`. The overlay above confirms these are the *posed* positions,
not simply an unevaluated animation. The hand-bone names and origins should
not be assumed to coincide with the visible hands for a new IK rig.

A spatial sample of the rear upper torso, `abs(x) < .20`, `1.22 < y < 1.40`,
`z < .05`, contains 95,835 vertex records. Within it, 8,293 records have
`LeftHand` weight above .5 and 28,870 have `RightHand` weight above .5. The box
is only a geometric probe, not a semantic hood segmentation; the GLB also has
many duplicated vertex records. Nevertheless it explains why directly rotating
the named hand bones moves unrelated rear clothing.

Rounding bind-position coordinates to 1e-5 gives 249,783 positions, 499,810
triangles and 749,715 edges, with two incident faces per edge and one connected
component. This is a **position-welded** topology check, not evidence that every
UV seam is welded or a prescription for cutting the model. The rifle, hands,
clothing and bag form part of this same surface rather than a detachable rifle
object. The idle positions at coincident bind positions have zero measured
coordinate residual with this weld.

## What was tried and rejected

- Skeletal rotations and screen-, color-, graph- and IK-based weight fields
  affected the hood, torso or rifle and produced stretching or disconnected
  surfaces. Raised-arm ARAP trials improved some silhouettes but pulled part of
  the pouch/strap into a conspicuous flap next to the head (B1 in the image).
- Excluding selected faces from an offline solve and retaining their original
  positions reduced the flap but introduced seam gaps and fragments; it did not
  delete those faces from the original GLB. Texture-island selections U1–U4
  (2,359 / 2,989 / 1,570 / 5,273 faces) still left loose geometry. The U2
  boundary had 441 edges in 11 connected groups, with a maximum opposing-side
  displacement of about 0.665 model units in the synthetic endpoint pose.
  It is not a small crack that can safely be stitched with a single bridge.
  A separate diagnostic cut along a closed graph-weight contour removed a
  328-face band with two boundary loops; it still pulled the flap upward.
  Anchoring the nearby pouch reduced that flap but stretched the sleeve and
  rifle into ribbons. This cut was only a probe, not a change to the GLB.
- Three lower rifle/arm targets still deformed the strap or placed the muzzle
  too low. Rejoining the U2 seam by blending a displacement field continuously
  over geodesic widths .03–.30 avoided that discontinuity but stretched the
  rifle into large ribbons (W3 in the image). Simple caps using the original
  texture created visible flat plates; reflected or synthetic garment patches
  also looked artificial. None of these is an acceptable repair.
- A nine-stage synthetic turn and eight endpoint walk samples were rendered for
  an earlier candidate; intermediate deformation stages were interpolated. That
  was **not** an integrated gameplay test and still showed damaged seams. No
  rapid-shot, reversal, recovery, Normal, Low, no-WebGL, offline or APK test of
  a new shooting animation has passed, because there is no shippable pose yet.

## Repeatable diagnostics

The following tools are investigation aids only; they do not modify game code,
models or APKs. They require the exact original LFS object (not its pointer).
The Python audit needs NumPy and SciPy. It writes arrays only if `--work-dir` is
specified; use ignored `build/` for those generated files:

```sh
OPENBLAS_NUM_THREADS=1 python tools/audit_marcos_rig.py \
  /path/to/walkingmarcostest.glb --work-dir build/marco-rig-audit

# Optional visual cross-check: requires playwright-core, Chromium and WebGL.
# The exact 4K test GLB is accepted too, reducing texture memory for the capture.
CHROME_BIN=/path/to/chromium node tools/marcos_rig_overlay.mjs \
  build/popattack4k.glb build/marco-rig-audit/idle

MARCOS_HERO_GLB=/path/to/walkingmarcostest.glb \
MARCOS_RIG_OVERLAY_BONES=build/marco-rig-audit/idle-bones.json \
  python tests/test_marcos_rig_audit.py -v
```

The JavaScript overlay accepts only the verified original or the exact 4K GLB
used by the comparison build. It reproduces the game's camera, lean, lighting
and idle time, and uses a short-lived local server solely to load that model.
The optional test compares its Three.js bone coordinates with the independent
Python evaluation. In the recorded run their largest coordinate difference
across the eight arm bones was `1.82e-7`; the independently skinned Python
positions differed from a Three.js skin-state capture by at most `3.58e-7`.
These are software-rendering/model diagnostics, not Android performance results.

## Motion references and T-pose transfer probe

The preserved GIFs and previously supplied six-pose still sheets are under
[`art/uploads/marco-shooting-reference/`](../art/uploads/marco-shooting-reference/).
The decoded GIFs are both 24 frames at 40 ms per frame. The following is a
visual interpretation, not a confirmed animation rig or user sign-off on input
mapping:

| Reference | Profile and raising behavior | End |
| --- | --- | --- |
| `rifle_turn_reversed.gif` | Faces screen-left around frames 6–12; the rifle stays relatively low through the side view. | Rear-facing with muzzle up near frame 23. |
| `Anime Rifle-Raising Character Animation.gif` | Faces screen-right around frames 5–8; the rifle is already rising in the side view, nearly vertical by about frame 12. | Near-rear muzzle-up view around frames 18–23. |

The game's `player.face` is negative for left movement and positive for right;
the approved model's `-1.4` and `+1.4` yaw views match those screen profiles.
Both references begin front-facing even though a moving shot begins from a side
walk in the game. They have no animated moving gait or return to idle/walk. The
left GIF has transparency, but the right GIF decodes to an opaque black
background despite its declared transparency index. Neither should be directly
keyed and shipped as a replacement for the same-model game art.

A gun-free, static `Marcos 3D Tpose.glb` was checked as a potential source. It
has no skin or animation, and its geometry and appearance differ from the
approved model. A non-shipping 4K preview borrowed the supplied walking model's
skeleton and clip: for each T-pose vertex, weights were interpolated from the
four nearest bind-space walk vertices by inverse squared distance (clamped at
`.001`), then the four strongest joints were retained. The nearest-distance
median, p90 and p99 were approximately `.0103`, `.0450` and `.0738` model
units; spatial proximity is not a valid anatomical correspondence. The
separate rifle and `try106` arm solution were used for the previews. The
result has deformed hands and sleeves, poor rifle contact and a different
appearance. It is rejected, not an animation candidate:

![Rejected T-pose transfer compared with the approved character](marco-tpose-transfer-diagnostic.png)

The unmodified 4K game's `fire()` also copies `player.face` before the next
simulation update. A keyboard reversal and fire dispatched in the same event
turn launched an arrow immediately but latched the previous direction. The
existing walk renderer ignores this stale `shotFace` while moving; a new
shot-turn renderer must not. `variants/marco-4k/turn.js` contains a proposed,
unintegrated `faceAtFire` helper based on the same combined keyboard/analog
intent used by the movement step. `tests/marco-shot-turn.cjs` tests the pure
helper and yaw controller. The following separate browser probe substitutes
that helper into a **temporary copy** of extracted APK assets, without
modifying the APK or game source:

```sh
python3 -m zipfile -e popattack4k.apk build/shot-input-apk
node tests/marco-shot-turn.cjs
CHROME_BIN=/path/to/chromium node tests/marco-shot-input.mjs \
  build/shot-input-apk/assets/index.html
MARCO_INPUT_MODES=normal CHROME_BIN=/path/to/chromium \
  node tests/marco-shot-input.mjs build/shot-input-apk/assets/index.html
```

Low, no-WebGL and desktop SwiftShader Normal passed keyboard and touch checks
for immediate launch, same-step direction reversal, stopped shots, twin-arrow
repeats and rejected jam/transfer/full-slot shots. This checks only the input
proposal: it does not prove shooting animation, rendering continuity, offline
packaging, Android performance or a signed build.

## Next work before a release

A credible repair needs deliberate separation and reconstruction of the fused
contact area, locally corrected weights or a new rig aligned to the visible
arms, and intact textured surfaces throughout the turn. Evaluate all angles,
intermediate poses and walk phases rather than only the rear silhouette. If a
clean pose becomes available, implement distinct left/right fire-time turns,
retain the last facing when stopped, launch arrows immediately, and return
naturally to the unchanged walk or idle. Test actual moving and stopped shots,
rapid repeat input, direction reversals and recovery in Normal, Low and
no-WebGL modes, plus offline/APK packaging. Only then rebuild/sign/verify the
**4K** APK, record the checks and remotely confirm the download; never overwrite
the approved 8K APK or the user's modified browser ZIP.
