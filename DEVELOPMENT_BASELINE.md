# POP ATTACK — version 1 development baseline

The user designated the delivered gull/ladder/character-match game as
**version 1**. Its two files are immutable: do not overwrite, re-sign, rename
or remove them without an explicit user request, even when developing or
releasing later versions.

| Tracked artifact | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttackV1.apk` | 49,465,169 bytes | `abfc58f89225686b3223bdacece6e864526073fc014f3d2daa628cf259887124` |
| `PopAttack-energy-gull-ladder-match-test-browser.zip` | 49,974,487 bytes | `7fec6ec2c0477c73ecb1ec19cb9839ba41d9d63ec36888aa8d71820fbed12165` |

The files were first committed at `51150640a3a6753d68f6a167ec8b8f46cc9bc414`;
the APK then had the filename `PopAttack-energy-gull-ladder-match-test.apk`.
At the user's request it was renamed without changing its bytes. The browser
ZIP contains a single offline `PopAttack.html`. The APK has a verified v2
signature. Its public certificate (`android/version1-cert.der`)
has SHA-256 fingerprint
`78fb04883e76e13daae37b06641e9ee7d586d9b700af7d8fa71ea7b70f853cbc`.
The private test key is not in Git; without the same key a later APK cannot
update an installed v1 without uninstalling it and clearing its data.

## Continuing development

- Work from the current branch and the editable game in `web/`. Generate new
  packages under `build/` and give all future deliveries distinct names.
  `tools/version1.py` pins the hashes and protects v1 output paths, including
  symlinks and hardlinks. `tools/package.py` validates and uses v1's non-asset
  Android shell plus `android/menu-audio.dex`; the optional native generator
  additionally needs `android/base-shell.dex` and `tools/native_shell.py`.
- Retain the accepted 24-frame user-supplied walking atlas under
  `art/energy-character/reference/matched-walk/`, its derived walk sheet, the
  matched-pose sources and `tools/build_*` generators. After cleanup, the
  active runtime files match v1 except for removal of unused metadata states;
  the ten active states and all referenced art are unchanged.
- Keep the 81.9-unit distance-driven gait, immediate shots and 0.42-second
  controlled-movement pause, stick + Fire directional aiming and vertical
  ladder fire. Gulls stay above the **standing** character's head; ladder
  entry preserves x, with intermediate-deck exits and top transfers intact.
  Preserve other gameplay, controls, physics and title art unless requested.
- The front-facing idle and new rear/shot/transition poses are best-effort
  matches to the side-view walk, not exact unseen model views. Grips, foot
  locking and transitions remain approximate. Lighting is inferred 2D; the
  asynchronous software worker can temporarily display an unlit or older
  same-pose frame. Kika remains disabled during gameplay.
- The game targets 60 FPS but stable 59–60 FPS, physical Android installation,
  device GPU performance and memory behavior have not been established.
  The Full-HD test's narrow-stage probe is clean at every tested width as of
  2026-12-02 (it earlier warned about stages 6, 8--10 at widths 160--402
  before the probe modelled mount-lock decay, intermediate shaft landings
  and fall routes).

The user authorized removal of superseded builds, prototypes, recovery copies
and unused drafts from the current branch and sandbox. They are **not** kept as
local backups in the current tree. Git history was not rewritten and other
branches were not changed, so old commits may still contain them. The historical
entries in [HANDOVER.md](HANDOVER.md) describe what existed at the time and are
not a current file inventory. See [README.md](README.md) for build, signing,
regeneration and test commands.
