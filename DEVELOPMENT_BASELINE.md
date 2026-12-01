# POP ATTACK — development baseline

The user selected the weaponless energy-character build as the **primary base
for future development**. The existing `WIP` filenames are retained so the
accepted artifacts are not overwritten or silently changed. This is a starting
point to improve, not a claim that every animation or performance target is
finished.

## Pinned snapshot

- Branch: `arena/ae4936c0-androidpang` (the baseline is not a merge to `main`).
- Source/build snapshot: `809c472603913aa608d10a1d9dc506c96db1e010`.
- Packaged artifacts first committed at `0d6c69d560de6b37d664ec6872bcd8de30f2b662`:
  - `PopAttack-energy-character-WIP.apk` — 46,239,845 bytes; SHA-256
    `617e159897ccd24df58fdc750b96c3ed30ec63b39d4352bccd3f7790be910c42`.
  - `PopAttack-energy-character-WIP-browser.zip` — 46,753,843 bytes; SHA-256
    `ee8bed66f72f9a7a73c362f51d64f5029a4c23531b621328458ce4640fda3f26`.
    Extract its single `PopAttack.html` to play offline.
- Independent animation review: `Energy-character-motion-WIP-v2.zip` —
  SHA-256 `487e3e7eb6abb2471374edd4c35555d2016bffccd4f04b86e2c3b5cd30ca54ca`.

The playable source is `web/`; `web/energy-player.js`, `energy-lighting.js`,
`energy-effects.js`, `energy-motion-data.js`, and `web/assets/hero-energy-*`
implement the character. The user-supplied reference sheets, accepted
idle/shoot sheets and metadata, study sources and generators are in
`art/energy-character/`, `research/energy-animation/` and
`tools/build_energy_assets.py`. The previous rifle-character versions, their
sources and all original/backup APKs and ZIPs remain preserved separately.

## Current gull, ladder and pose-match revision

The current `web/` source caps foreground gulls above the standing hero's head,
whether spawning, diving or moving normally. Ladder entry is more forgiving
across the full painted frame and preserves the player's horizontal position.
Side exits and top transfers are retained. New idle, shot, rear ladder and
turning poses are best-effort approximations matching the supplied side-view
walking art; grips, transitions and exact unseen front/rear appearance remain
provisional. The user-supplied walk and previous pose packs are preserved.

The current separately named artifacts, first committed at
`51150640a3a6753d68f6a167ec8b8f46cc9bc414`, are
`PopAttack-energy-gull-ladder-match-test.apk` (SHA-256
`abfc58f89225686b3223bdacece6e864526073fc014f3d2daa628cf259887124`)
and `PopAttack-energy-gull-ladder-match-test-browser.zip` (SHA-256
`7fec6ec2c0477c73ecb1ec19cb9839ba41d9d63ec36888aa8d71820fbed12165`).
The new pose study and generator are in `art/energy-character/character-match/`
and `tools/build_character_match.py`. See README/HANDOVER for validation and
remaining risks.

## Earlier matched-walk and shot-pause revision

The current `web/` source builds on the motion-revisions test. It uses the
user's cleaned, mirrored 24-frame 2D walk at an 81.9-unit distance-driven cycle
(about 0.665 s at unchanged base speed). Controlled movement, including ladder
movement, pauses for 0.42 s after each successful shot; gravity, collisions
and the world continue. Stick + Fire aiming, vertical ladder shots, continuous
stacked shafts, optional sideways deck exits and all other earlier revisions
remain. Previous artifacts are `PopAttack-energy-matched-walk-test.apk`
(SHA-256 `468534db2026139bb5b1b98101ebfc5625dd51849995a2c1de8090382a3697ec`)
and `PopAttack-energy-matched-walk-test-browser.zip` (SHA-256
`25dfcaa2dc9aef95557a326be4cc2a37d2d5dcb64a3f0d23e3c52210f2ac48b1`).
The separate prior motion-revisions and directional test APK/ZIP pairs,
accepted idle/shoot sheets and all older builds remain untouched. The new art
and metadata are under `art/energy-character/matched-walk/`; the preserved
user source atlas is under `art/energy-character/reference/matched-walk/`.
See the latest README/HANDOVER for verification and remaining risks.

## Continuing development

- Start from the current branch and preserve this snapshot and its package
  names. Make later builds under distinct names; never overwrite the original
  `Pop-Panic.apk` or commit signing keys.
- Keep the established controls, physics, collision/projectile rules, pickups
  and feedback unless the user requests otherwise. The game title retains its
  existing character art and Kika remains disabled in gameplay.
- The user likes the overall result but expects more refinement. Turning,
  walk foot locking, ladder grips and transitions remain approximate; original
  character cells are 384×640. Lighting and parallax are inferred 2D effects.
- No physical Android installation or performance test has been made. The
  accepted baseline measured ~6.1 FPS Normal and ~55 FPS Low in an earlier
  24-ball, 1920×1025 sandbox SwiftShader sample. A later, separately named
  performance-test build improves some software runs but does not establish
  stable 59–60 FPS; see the current measurements and limitations in README and
  HANDOVER. Record real-device performance and visual feedback before claiming
  either target is met.
- The baseline APK's v2 test certificate matches the prior v4 APK. The private
  test key is temporary and is **not** stored in this repository; preserve it
  securely outside Git if in-place updates are needed. An installed build with
  a different signer must be uninstalled first, clearing app data.

Build, test, signing and historical details are in [README.md](README.md) and
[HANDOVER.md](HANDOVER.md). The offline exporter writes under `build/`; the
tracked packages are the already-verified baseline, not output targets to replace.
