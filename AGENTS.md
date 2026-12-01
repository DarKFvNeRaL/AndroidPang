Read the current-state section of `README.md` and the latest entry in `HANDOVER.md` before changing the game. For every new build, add a dated handover entry with the request, meaningful changes, artifacts, checks actually run, and remaining risks. Never commit signing keys.

The user prefers fast implementation and only the checks needed to ship safely.

## Immutable version 1

- The user approved the delivered energy-character build as **version 1**, which must remain byte-for-byte untouched throughout development. At the user's explicit request, its signed APK was renamed to `PopAttackV1.apk` (SHA-256 `abfc58f89225686b3223bdacece6e864526073fc014f3d2daa628cf259887124`); the matching offline browser ZIP is `PopAttack-energy-gull-ladder-match-test-browser.zip` (SHA-256 `7fec6ec2c0477c73ecb1ec19cb9839ba41d9d63ec36888aa8d71820fbed12165`). Do not overwrite, re-sign, replace, rename, or delete either artifact without an explicit user request. Use distinct filenames for all later releases.
- `tools/version1.py` verifies the pinned APK and blocks output to either v1 file, including links. `tools/package.py` reads the protected v1 Android shell and generates a separate unsigned APK under `build/`. `android/base-shell.dex` is the unpatched native source input; `tools/native_shell.py` reconstructs the optional dex-generation input without an old APK. `android/version1-cert.der` is the public verification certificate, not the signing key. Preserve these dependencies.
- The user authorized deleting older distributable builds and unused work from this branch and local checkout, including the untracked recovery snapshot and unused drafts. Keep the active game, assets and sources needed to build and maintain v1, and the user's 24-frame walk. Deletion from the current branch does not purge earlier Git history or other branches; do not rewrite history or touch other branches.

## Current game behavior

Keep the approved walking frames, 81.9-unit distance-driven gait, 0.42-second controlled-movement pause after successful shots, directional stick + Fire aiming and vertical ladder shots. Gulls stay above fixed standing-head height; ladder entry preserves x within the visible frame, continuous shafts allow intermediate-deck exits, and top transfers remain. Preserve gameplay, controls, physics, collisions, pickups, effects, and title art unless the user asks otherwise. Kika remains disabled in gameplay.

New idle, shooting, climbing and transition poses are best-effort matches to the supplied side-view walk; grips and still-key transitions are approximate. Lighting is inferred 2D. Sandbox performance varies, and stable 59–60 FPS or physical Android compatibility has not been established. Do not claim these limitations are resolved without evidence.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Never write a release over v1. A build is not delivered until its GitHub download has been byte-verified with `gh api`. Browser exports should use `tools/standalone.py`'s safe `build/browser` default or another non-root directory.

The v1 test key is temporary and is not in the repository. A different signing key cannot update a same-ID installation; uninstalling first clears app data and high scores. Keep keys outside Git.

Commit and push meaningful work on the current branch early; the sandbox may reset.
