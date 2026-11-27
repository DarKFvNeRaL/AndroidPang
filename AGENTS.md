Read `HANDOVER.md` and the current-state section of `README.md` before changing the game. For every build, add a dated handover entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update current-state and build instructions when they change. Do not commit signing keys or overwrite the original APK.

## Current player state

- At the user's direction the player is invisible. Do not restore a character, placeholder, player shadow, model-specific presentation, voice lines, or related assets without the user's direction.
- Preserve generic movement, controls, ladder/fall physics, collisions, firing, pickups and boost/status feedback. Hitbox dimensions and projectile anchors remain as in `web/game.js`.
- Kika remains disabled (`DOG_ENABLED=false`) and her gameplay painter is a no-op. Retain her and Vera's unrelated art. The build uses no 3D model or LFS input.
- `PopAttack-test.apk`, `popattack4k.apk` and the recovered root `PopAttack-browser.zip` are protected backups containing the old character; do not overwrite them. The user's separately modified ZIP remains missing. Git history and the recovery archive are not purged.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Use a distinct filename, never one of the protected names. A build is not delivered until a working download link is in the message, and never send a link that has not been verified on the remote with `gh api`. Browser builds should use `tools/standalone.py`'s safe `build/browser` default, or another non-root directory.

The previous test signing key is missing. A new key cannot update an old installation with the same app ID; uninstalling first clears app data and the best score. Say so when shipping after a key change. Never commit any key.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
