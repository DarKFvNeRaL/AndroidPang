Read `HANDOVER.md` before changing the game. For every build, add a dated entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update the current-state and play/build instructions when they change. Do not commit signing keys or overwrite the original APK.

## Read first

`README.md` → "Current state — read this first". It carries the known bugs, the
deliberate design decisions, and the things that look broken but are not.

## Things that will waste your time if you skip them

- **The hero is one still image.** `web/assets/hero-stand.webp`, 28x56. Idle and run
  are *transforms* of it (breathing, side-on turn, bob, lean, limb swing). There is no
  second drawing, no walk cycle and no shoot pose. Do not claim otherwise.
- **`DRAWN_HEIGHT` (builder) and `heroSize` (renderer) must be equal.** 56 both. A
  mismatch rescales the sprite at runtime with nearest-neighbour and scatters its edge
  pixels into a white-looking fringe.
- **Never blit a bright silhouette offset from the sprite to fake a rim light.** That
  is exactly what shipped the white outline twice: a whole-figure silhouette rings him
  in light instead of lighting one side. Shade must be clipped to the sprite's own
  alpha (`coreShadow()` is the working example).
- **`web/hero3d.js` is not loaded** by `index.html`. Neither is `web/sculpt.js`.
  Several HANDOVER entries below describe a WebGL sculpt renderer that is not on
  screen in this build. Editing those files changes nothing.
- **`heroSpriteSize` is never assigned**, so the shield aura never scales and stays
  at 47 wide × 58 tall. That is the constraint the hero's `heroSize` (56) and
  `heroHeight` (52) were chosen to satisfy.
- **`tools/build_hero_art.py` is dead.** Its `hero-idle`/`hero-run`/`hero-shoot`
  output is loaded by nothing. `tools/build_hero_sprite.py` is the live one.
- **`tools/package.py` and `tools/standalone.py` are stdlib only.** Only
  `build_hero_sprite.py` (Pillow, NumPy) and `sign_apkv2.py` (`cryptography`)
  need a venv.
- **Never flatten the sprite.** It must stay RGBA. WebP supports alpha; flattening
  onto a key colour is what shipped an opaque white box once already.

## Shipping

Sign every build, verify it, and report the size and sha256. A build is not delivered
until a working download link is in the message, and never send a link you have not
confirmed exists on the remote:

```
gh api repos/DarKFvNeRaL/AndroidPang/contents/PopAttack-test.apk?ref=arena/ae4936c0-androidpang --jq .size
```

Only `PopAttack-test.apk` is tracked. `PopAttack.html`, `PopAttack-unsigned.apk` and
`PopAttack-browser.zip` are git-ignored by design — do not force-add them.

**Signing key.** The test key lives outside the repo (`/tmp/tkey`) and is lost when
the sandbox resets, so it is regenerated per session. This means a new build installs
**over** an old one only if the key matches; otherwise the phone must uninstall first,
which clears the saved best score. Say so when shipping after a key change.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before
running anything long.

## Hero rendering rules

- Marco's art comes from `tools/build_hero_atlas.py`, which writes
  `hero-run.webp` and `hero-idle.webp`. Do not hand-edit those WebPs; re-run the
  builder so the sheet→atlas step stays reproducible.
- All hero drawing goes through `drawAtlas()` in `web/sculpt-play.js`, with the
  cell size taken from the image height so cell and feet always agree. Do not
  reintroduce `drawRun`/`drawIdle` transforms.
- Never key these sheets with a global colour threshold — the backdrop is a navy
  gradient and the jeans are navy. The builder's per-row backdrop model is the
  working method.
- `MARCOS_3D` gates the static `marcos.glb`. The model has no skeleton or
  animation clips; leaving it on replaces an animation with a still image.
