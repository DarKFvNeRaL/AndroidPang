Read `HANDOVER.md` before changing the game. For every build, add a dated entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update the current-state and play/build instructions when they change. Do not commit signing keys or overwrite the original APK.

## Read first

`README.md` → "Current state — read this first" carries the known bugs, deliberate design decisions, and build instructions. The top HANDOVER entry describes the current build; entries below it are historical.

## Current Marco model

- Marco is the exact supplied `walkingmarcostest.glb`, with its original rig, walk and 8K textures. Do not replace it, resize its textures, or remove his aura without the user's direction.
- `web/marcos3d.js` renders the live model and walk. `web/sculpt-play.js` draws it at 61.6 field units; its low/no-WebGL atlas contains lossless frames of that same model. The 640-pixel render frame prevents stride clipping.
- The scaled collision dimensions are in `web/game.js`; see README before changing the model size or hitbox. `heroSpriteSize` is unassigned, so the aura itself remains unchanged.
- The GLB is in Git LFS. An LFS pointer is not a build input. The default builders embed the verified original bytes losslessly for offline play; see README for `MARCOS_HERO_GLB`.
- The user authorized a **separate** 4K-texture comparison APK, `popattack4k.apk`, built by `tools/build_popattack4k.py` from the verified original. Keep the original GLB, 8K `PopAttack-test.apk`, default builders, geometry, rig, walk, size, hitbox, aura, and fallback atlases unchanged. Read README/HANDOVER for its build, verification and installation implications.
- `web/hero3d.js`, `web/sculpt.js`, and the legacy still/run/idle art generators are not used for current Marco gameplay. Kika is disabled by `DOG_ENABLED=false`, but her assets and code are retained.
- Keep sprites transparent; never flatten RGBA onto a key colour or add an offset silhouette to fake a rim light.

## Shipping

Sign every build, verify it, and report the size and SHA-256. A build is not delivered until a working download link is in the message, and never send a link you have not confirmed exists on the remote:

```
gh api repos/DarKFvNeRaL/AndroidPang/contents/PopAttack-test.apk?ref=arena/ae4936c0-androidpang --jq .size
```

`PopAttack-test.apk` is the tracked 8K distributable APK; `popattack4k.apk` is its separate 4K comparison build. Verify each requested APK on the remote before providing a link. The browser ZIP may already be tracked despite the ignore rules; do not overwrite or stage a user's pre-existing modified output. `PopAttack.html` and the unsigned APK are ignored build outputs.

**Signing key.** The test key lives outside the repo (`/tmp/tkey`) and is lost when the sandbox resets, so it is regenerated per session. A build updates an installed APK only if their signing keys match; otherwise the phone must uninstall first, which clears the saved best score. Say so when shipping after a key change.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
