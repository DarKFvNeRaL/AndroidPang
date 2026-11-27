Read `HANDOVER.md` and the current-state section of `README.md` before changing the game. For every build, add a dated handover entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update current-state and build instructions when they change. Do not commit signing keys or overwrite the original APK.

## Current player state

- The original animated title hero is restored at its exact previous left-side position, and the in-game model is replaced with `art/3dmarcosnoanimation.glb` from this branch. The source LFS pointer SHA-256 is `c859d4ce6ea7a038141e69adb2c59a140e82058c2389cdb59b3bbbc3082fa924`, size 50,304,712; an identical complete blob is available at `62b41a7:marcos3dwithgun.glb`. The model has no skeleton or animation; both 8192×8192 textures were resized to 2048×2048 for runtime without changing the mesh. The current signed APK and browser ZIP are `PopAttack-marcos-static.apk` and `PopAttack-marcos-static-browser.zip`.
- Preserve generic movement, controls, ladder/fall physics, collisions, firing, pickups and boost/status feedback. Keep an offline fallback depicting the same static model, not the previous walking model.
- Kika remains disabled. Do not restore unrelated voice lines or failed rifle prototypes.
- Preserve `PopAttack-test.apk`, `popattack4k.apk`, the recovered root `PopAttack-browser.zip`, and the prior no-player and walking-model APK/ZIP pairs. Preserve the newly delivered static-model APK/ZIP as well for future requests. Do not overwrite or delete them, the user's LFS pointer, Git history, or recovery archive.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Use a distinct filename, never one of the protected names. A build is not delivered until a working download link is in the message, and never send a link that has not been verified on the remote with `gh api`. Browser builds should use `tools/standalone.py`'s safe `build/browser` default, or another non-root directory.

The original 8K/4K signing key is missing; the later no-player/walking builds used a temporary test key outside the repository that may not persist. A different key cannot update an old installation with the same app ID; uninstalling first clears app data and the best score. Say so when shipping after a key change. Never commit any key.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
