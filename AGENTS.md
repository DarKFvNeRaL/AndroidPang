Read `HANDOVER.md` and the current-state section of `README.md` before changing the game. For every build, add a dated handover entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update current-state and build instructions when they change. Do not commit signing keys or overwrite the original APK.

## Current player state

- The user superseded the invisible-player request and selected exactly `marcos simple walking.glb` from `origin/main` (`db171ca`). Its supplied walk is now the player presentation. Do not substitute a different character or restore old title art, voice lines, rifle/pose experiments or unrelated models without direction.
- The original file is 53,508,964 bytes, SHA-256 `5018c0efb0cfcfd27ef227b347cff8fe45d80f523c04542a5430e793af7fef5f`. Keep the original unmodified on `origin/main`. The checked-in runtime GLB preserves every non-texture buffer byte (geometry, eight-influence skin and animation); its 8192px texture is resampled to 2048px for mobile memory. Keep the same-model animated fallback for Low, software/no/lost WebGL, slow GPUs and model errors; validate provenance and offline packaging.
- Preserve generic movement, controls, ladder/fall physics, collisions, firing, pickups and boost/status feedback. Hitbox dimensions and projectile anchors remain as in `web/game.js` unless the user says otherwise.
- Kika remains disabled (`DOG_ENABLED=false`) and her gameplay painter is a no-op. Retain her and Vera's unrelated art.
- `PopAttack-test.apk`, `popattack4k.apk`, the recovered root `PopAttack-browser.zip`, and the no-player and walking-model APK/ZIP pairs are existing artifacts; do not overwrite them. The user's separately modified ZIP remains missing. Git history and the recovery archive are not purged.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Use a distinct filename, never one of the protected names. A build is not delivered until a working download link is in the message, and never send a link that has not been verified on the remote with `gh api`. Browser builds should use `tools/standalone.py`'s safe `build/browser` default, or another non-root directory.

The original 8K/4K signing key is missing; the later no-player/walking builds used a temporary test key outside the repository that may not persist. A different key cannot update an old installation with the same app ID; uninstalling first clears app data and the best score. Say so when shipping after a key change. Never commit any key.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
