Read `HANDOVER.md` and the current-state section of `README.md` before changing the game. For every build, add a dated handover entry with the request, meaningful changes/tuning, artifacts, checks actually run, and remaining risks or feedback. Update current-state and build instructions when they change. Do not commit signing keys or overwrite the original APK.

The user prefers fast implementation, without unnecessary code or testing. Do only checks needed to ship safely.

## Current player state

- The user loves the weaponless energy-character build and has explicitly selected it as the primary development baseline. Build future work on the current `web/` source and the separately named energy APK/browser ZIP; their `WIP` filenames are historical and do not mean the user rejected this direction. Keep the original title hero and all earlier rifle builds preserved. See `DEVELOPMENT_BASELINE.md`, README and HANDOVER for the immutable baseline and its components.
- Preserve the user-accepted idle/shoot sheets and metadata, supplied reference images, prior rifle source and builds, and all controls, physics, collisions, projectile rules, pickups and boost/status feedback unless the user requests a change. The current directional-beam test implements the approved visible-only beam gap, fixed 45°/vertical shots and slower longer-stride walk; ladder shots remain vertical. The energy character still has provisional pivots/hand contacts and is not exactly foot-locked or sourced from full-HD character art. Sandbox SwiftShader stress runs remain variable with severe stalls and do not establish stable 59–60 FPS; physical Android performance is unknown. The game canvas and shadow buffers are capped at Full HD, but CSS/compositor allocations are not proven capped. See the latest README/HANDOVER measurements; do not claim these limitations are resolved without evidence.
- The preserved rifle version has breathing/blinking, CMU-adapted distance-driven walk, immediate standing/moving shots from a mirrored two-handed vertical-rifle pose, a back-strapped ladder rifle, and fall/landing/hit/clear reactions; do not overwrite it with the energy prototype.
- Kika remains disabled. Do not restore unrelated voice lines or failed rifle prototypes.
- Preserve `PopAttack-test.apk`, `popattack4k.apk`, the recovered root `PopAttack-browser.zip`, `PopAttack-motion-browser.zip`, `PopAttack-motion.html`, the energy WIP, 1080p performance-test and directional-beam-test APK/ZIP pairs and study ZIPs, and the no-player, walking-model, static-model, animated-model, arena-player, and all previous 2D APK/ZIP pairs (including v2, intermediate v3 and v4). Do not overwrite or delete them, the user's LFS pointer, Git history, or recovery archive.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Use a distinct filename, never one of the protected names. A build is not delivered until a working download link is in the message, and never send a link that has not been verified on the remote with `gh api`. Browser builds should use `tools/standalone.py`'s safe `build/browser` default, or another non-root directory.

The original 8K/4K signing key is missing; the later no-player/walking/static/animated builds used a temporary test key outside the repository that may not persist. A different key cannot update an old installation with the same app ID; uninstalling first clears app data and the best score. Say so when shipping after a key change. Never commit any key.

**Push early.** The sandbox resets and wipes uncommitted work. Commit and push before running anything long.
