Read the current-state section of `README.md` (the V6 block at the top supersedes older notes) and the latest entry in `HANDOVER.md` before changing the game. For every new build, add a dated handover entry with the request, meaningful changes, artifacts, checks actually run, and remaining risks. Never commit signing keys.

The user prefers fast implementation and only the checks needed to ship safely.

## Release binaries (since the 2026-12-09 cleanup)

- **V6 (2026-12-12, current official):** `PopAttackV6.apk` + `PopAttackV6-browser.zip` (release `v6`, hashes in `README.md` and `tools/version2.py`) are protected the same way. All further work starts from V6; name new builds `PopAttackV6-tweakN`. In the 2026-12-12 clean-up the old non-release tags and the `archive` and `arena/ae4936c0-androidpang` branches were deleted; only the `v6`, `v5-official` and `v2-newmodels` releases remain.
- The protected release assets on GitHub are `PopAttackV5official.apk` + `PopAttackV5official-browser.zip` (tag `v5-official`) and `PopAttackV2NewModels.apk` (tag `v2-newmodels`, the build shell), no longer files in `main`. **Release clean-up (2026-12-10, user request):** the V3 and V4 releases, the V2 browser zip and the old test releases (`v4-tweak2`, `v4-tweak2-r17`, `arena-player-2026-11-29`, `hd720-horizontal-test`) were deleted from GitHub. Only `v5-official` (APK + browser zip) and the `v2-newmodels` APK remain; the V2 APK stays because every build uses it as the Android shell. The V3/V4 source stays in Git history (`7d27d72`, `e96b87f`), and their hashes stay pinned in `tools/version2.py` so a recovered copy can still be checked. Their SHA-256 values below, in `README.md` and in `tools/version2.py` are what protects them: do not delete, replace, re-upload or rename these assets without an explicit user request. Never commit `*.apk`/`*.zip` again (gitignored); publish new builds as releases with distinct names.
- Builds take the Android shell from the V2 APK, which `tools/version2.py` downloads from the `v2-newmodels` release into `build/shell/` and refuses unless its SHA-256 matches.
- History (full handover log, pre-V2 README notes) is in `docs/history/` (moved from the deleted `archive` branch).

## Immutable version 6 — PopAttackV6 (current official release)

- On 2026-12-12 the user asked to make the PopAttackV5-tweak1 work (cosmic title, medallion bag, no immunity after a green ending, animated 9-step tutorial with Kika, Earth intro colours) the new **version 6**, released as `v6`. V5 and V2 stay untouchable.
- Protected artifacts, byte-for-byte: `PopAttackV6.apk` (44,219,957 bytes, SHA-256 `fe236777c1c0c130898c089362a2c88f04101133801405d453dea870a3a2d3d0`) and `PopAttackV6-browser.zip` (46,170,295 bytes, SHA-256 `d08f5e2d25634c8c41da55141f6e45f4a651380f7e85de3e3784d9d9027d5647`). `refuse_v2_output` blocks both names. Full change list: `CHANGELOG-V6.md`.
- Working rules: game changes need a plan and agreement first; visual changes need one preview/mockup image and agreement first; never reduce visual quality; build APKs and push or release only when explicitly asked.

## Immutable version 5 — PopAttackV5official (previous official release)

- On 2026-12-10 the user designated the PopAttackV4-tweak2 round 17 build (byte-identical to `PopAttackV4-tweak2-r17.apk`) the new official, untouchable **version 5**, after testing it on their phone ("it's all good"). (Superseded: all further work now starts from V6.) Versions 4, 3 and 2 stay untouchable as well.
- Accepted by the user, do not change: the S5 gold can be hit with a floor diagonal in portrait (the life still lands on the garden and must be fetched there); the slower walk's planted foot shows no drift on the phone.
- Protected artifacts, byte-for-byte: `PopAttackV5official.apk` (44,056,564 bytes, SHA-256 `500a0eafd3ebb12ee06e2857d51fbb4916b0315b6db7b96d1f96309ac7cb7c79`) and `PopAttackV5official-browser.zip` (46,006,631 bytes, SHA-256 `1090f796a06d3f796e96301277b7d66f26c243c6cf58234c0f27c723b54d1dec`). Do not overwrite, re-sign, replace, rename, or delete either artifact without an explicit user request. Use distinct filenames for later builds (e.g. `PopAttackV5-tweak1`).
- `tools/version2.py` pins the V5 hashes and `refuse_v2_output` blocks output to the V2–V5 files (including links). The source on `main` matches V5. Same V2 shell and key.
- Working rules the user set during V4-tweak2: for game changes, **plan first and get agreement** before implementing; performance work must **not reduce visual quality**; prove "no change" with `tests/opt-replay.mjs` (base vs new). New test builds go out as GitHub Releases (prerelease), not committed files; push only when asked. The full change list is `CHANGELOG-V5.md`; the latest `HANDOVER.md` entry has lessons and known issues.

## Version 4 — PopAttackV4official (previous official release; release deleted 2026-12-10 at the user's request, source at `e96b87f`)

- On 2026-12-08 the user designated the PopAttackV3-tweak7 build (byte-identical) the new official, untouchable **version 4**. Versions 3 and 2 stay untouchable as well.
- Protected artifacts, byte-for-byte: `PopAttackV4official.apk` (44,040,010 bytes, SHA-256 `171868e669324b448e68310e6c5ab288235dcb56383ccba85ff586a47d937d40`) and `PopAttackV4official-browser.zip` (45,990,854 bytes, SHA-256 `41da653666d42282f72e3ec270cf1dc29b14eeb43893d4de6315d190c6b73119`). Do not overwrite, re-sign, replace, rename, or delete either artifact without an explicit user request. Use distinct filenames for later builds (e.g. `PopAttackV4-tweak1`).
- `tools/version2.py` pins the V4 hashes and `refuse_v2_output` blocks output to the V2, V3 and V4 files (including links). The V4 source is in history at `e96b87f`. Same V2 shell and key as V3.
- Standing rules, the frame-pacing lesson (test the 60 FPS cap with ±1–3 ms jitter), release recipe, checks and known issues are in the latest `HANDOVER.md` entry; the sections below are history where they disagree.

## Version 3 — PopAttackV3official (release deleted 2026-12-10 at the user's request, source at `7d27d72`)

- On 2026-12-08 the user designated this build the new official, untouchable **version 3**. Version 2 is NOT deleted and stays untouchable as well.
- Protected artifacts, byte-for-byte: `PopAttackV3official.apk` (55,721,619 bytes, SHA-256 `c15fbd3f8dce50befa53cbf03e9d1779778bd2640c56d8b539cd6978760040f5`) and `PopAttackV3official-browser.zip` (56,200,655 bytes, SHA-256 `fdcd89346ff2ebaee012fbbb48f877551e9f1eb75a9a40c567da230a595105f3`). Do not overwrite, re-sign, replace, rename, or delete either artifact without an explicit user request. Use distinct filenames for all later builds (e.g. `PopAttackV3-tweak1`).
- `tools/version2.py` pins the V3 hashes and its `refuse_v2_output` guard blocks output to the V2 and V3 files (including links). Builds still take the Android shell from the verified V2 APK. V3 is signed with the same key as V2 (`android/version2-cert.der`), so it updates a V2 install.
- The user does not want new APKs unless asked; get agreement on a simple phased plan before acting and do only what was asked.

## Version 2 — PopAttackV2NewModels (only the APK is kept, as the build shell; browser zip deleted 2026-12-10)

- On 2026-12-07 the user designated the new-models build as the official, untouchable **version 2** and asked for version 1 to be deleted. Version 1 (`PopAttackV1.apk`, `PopAttackV1-browser.zip`) is removed from `main` (it remains in Git history only).
- Protected artifacts, byte-for-byte: `PopAttackV2NewModels.apk` (55,920,785 bytes, SHA-256 `0ab36b33897cff3c32bf7df409b81ebec5a71a22150d8ae3a58bfea6ce854f7a`) and `PopAttackV2NewModels-browser.zip` (56,402,088 bytes, SHA-256 `4cd49275757f175703f8687b2c264771a80f1d4bc6504b34c64f1fcae30af4a9`). Do not overwrite, re-sign, replace, rename, or delete either artifact without an explicit user request. Use distinct filenames for all later releases.
- `tools/version2.py` verifies the pinned APK and blocks output to either v2 file, including links. `tools/package.py` reads the protected v2 Android shell and writes a separate unsigned APK under `build/` (`--shell/--shell-sha256` was used once to build v2 from the v1 shell). `android/base-shell.dex` is the unpatched native source input; `tools/native_shell.py` reconstructs the optional dex-generation input. `android/version2-cert.der` (SHA-256 `bbe95a4992caa6aa9bc8342bfb0f0e6a086269531c2a312180cf9030f987b25c`) is the public verification certificate, not the signing key.
- V2 is signed with a **new key** (not v1's): it cannot install as an update over v1 — uninstall v1 first. The private key is held by the user outside the repository. Never commit any key.
- The user authorized deleting older distributable builds and unused work from this branch; do not rewrite history or touch other branches.

## Current game behavior

Keep the approved walking frames, 81.9-unit distance-driven gait, 0.42-second controlled-movement pause after successful shots, directional stick + Fire aiming and vertical ladder shots. Gulls stay above fixed standing-head height; ladder entry preserves x within the visible frame, continuous shafts allow intermediate-deck exits, and top transfers remain. Preserve gameplay, controls, physics, collisions, pickups, effects, and title art unless the user asks otherwise. Kika is enabled again since V4-tweak1 (normal schedule; walks to her clear spot within 80 px).

New idle, shooting, climbing and transition poses are best-effort matches to the supplied side-view walk; grips and still-key transitions are approximate. Lighting is inferred 2D. Sandbox performance varies, and stable 59–60 FPS or physical Android compatibility has not been established. Do not claim these limitations are resolved without evidence.

## Shipping

Sign and verify every new APK; report its size and SHA-256. Never write a release over v1. A build is not delivered until its GitHub download (release asset) has been byte-verified. Browser exports should use `tools/standalone.py`'s safe `build/browser` default or another non-root directory.

The v1 test key is temporary and is not in the repository. A different signing key cannot update a same-ID installation; uninstalling first clears app data and high scores. Keep keys outside Git.

Commit and push meaningful work on the current branch early; the sandbox may reset.
