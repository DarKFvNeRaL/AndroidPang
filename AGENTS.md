Read `HANDOVER.md` and the current-state section of `README.md` before changing the game. For every build, add a dated handover entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update current-state and build instructions when they change. Do not commit signing keys or overwrite the original APK.

The user prefers fast implementation, without unnecessary code or testing. Do only checks needed to ship safely.

## Current player state

- The original animated title hero remains in its previous left-side position. The shipped player is the `Marcos-walk-breathe-2K.glb` held-gun rig rendered by `walking-model.js` with a 0.15 s gun-up back-turn on fire; the current build is `PopAttack-arena-player.apk` plus `build/browser/PopAttack-browser.zip`. The parallel `marcos-animated` build is preserved but no longer selected in `index.html`.
- Preserve movement, controls, ladder/fall physics, collisions, firing, pickups and boost/status feedback. Low/recovery and unsupported or slow WebGL must keep the animated fallback baked from this same model.
- Kika remains disabled. Do not restore unrelated voice lines or failed rifle prototypes.
- Preserve `PopAttack-test.apk`, `popattack4k.apk`, the recovered root `PopAttack-browser.zip`, and the prior no-player and walking-model APK/ZIP pairs. Preserve the static-model and animated-model APK/ZIP pairs as well for future requests. Do not overwrite or delete them, the user's LFS pointer, Git history, or recovery archive.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Use a distinct filename, never one of the protected names. A build is not delivered until a working download link is in the message, and never send a link that has not been verified on the remote with `gh api`. Browser builds should use `tools/standalone.py`'s safe `build/browser` default, or another non-root directory.

The original 8K/4K signing key is missing; the later no-player/walking/static/animated builds used a temporary test key outside the repository that may not persist. A different key cannot update an old installation with the same app ID; uninstalling first clears app data and the best score. Say so when shipping after a key change. Never commit any key.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
