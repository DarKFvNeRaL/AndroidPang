Read `HANDOVER.md` and the current-state section of `README.md` before changing the game. For every build, add a dated handover entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update current-state and build instructions when they change. Do not commit signing keys or overwrite the original APK.

The user prefers fast implementation, without unnecessary code or testing. Do only checks needed to ship safely.

## Current player state

- The original animated title hero remains in its previous left-side position. The current gameplay character is the 2D interpretation in `web/assets/hero-2d-*.webp`, composited by `web/marcos-player.js`. Current builds are `PopAttack-2d-character-v4.apk` and `PopAttack-2d-character-v4-browser.zip`.
- Preserve breathing/blinking, balanced walking with alternating knee bends, and immediate shooting while standing or moving. Both shooting states use the same two-handed side pose with one vertical rifle; mirror it for left-facing play. Preserve the back-strapped rifle and alternating limbs on ladders, and falling/hit/clear reactions. Normal and Low use the same offline 2D art. Preserve controls, ladder/fall physics, collisions, projectiles, pickups and boost/status feedback.
- Kika remains disabled. Do not restore unrelated voice lines or failed rifle prototypes.
- Preserve `PopAttack-test.apk`, `popattack4k.apk`, the recovered root `PopAttack-browser.zip`, and the no-player, walking-model, static-model, animated-model, arena-player, and all previous 2D APK/ZIP pairs (including v2 and intermediate v3). Do not overwrite or delete them, the user's LFS pointer, Git history, or recovery archive.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Use a distinct filename, never one of the protected names. A build is not delivered until a working download link is in the message, and never send a link that has not been verified on the remote with `gh api`. Browser builds should use `tools/standalone.py`'s safe `build/browser` default, or another non-root directory.

The original 8K/4K signing key is missing; the later no-player/walking/static/animated builds used a temporary test key outside the repository that may not persist. A different key cannot update an old installation with the same app ID; uninstalling first clears app data and the best score. Say so when shipping after a key change. Never commit any key.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
