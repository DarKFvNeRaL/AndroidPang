# POP ATTACK — development handover

> Only the latest entry is kept here. The full log (117 entries, 2026-11-20 →
> 2026-12-08) is `HANDOVER-full.md` on the
> [`archive`](https://github.com/DarKFvNeRaL/AndroidPang/tree/archive) branch.
> Since the 2026-12-09 cleanup the release binaries are GitHub Release assets
> (see README.md); the V2 shell is downloaded into `build/shell/` for builds.

## 2026-12-08 — VERSION 4 `PopAttackV4official` (= PopAttackV3-tweak7): optimizations, new shadows, smaller Marcos (latest)

**Request (user):** after V3, a series of separately named builds (opt1, opt2,
tweak3–tweak7). The user then asked to update the handover, push everything
(docs **and** source) to git, and make the tweak7 build the new official,
untouchable **version 4**. **V3 and V2 are kept** and stay untouchable.

**Artifacts (protected; pinned in `tools/version2.py`):**

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttackV4official.apk` | 44,040,010 bytes | `171868e669324b448e68310e6c5ab288235dcb56383ccba85ff586a47d937d40` |
| `PopAttackV4official-browser.zip` | 45,990,854 bytes | `41da653666d42282f72e3ec270cf1dc29b14eeb43893d4de6315d190c6b73119` |

- **Same bytes as tweak7:** V4 is byte-identical to `PopAttackV3-tweak7.apk` and its browser zip. The tweak7 file on `main` was renamed to V4, not rebuilt.
- **Built from:** the verified V2 shell (`tools/package.py`) plus this commit's `web/`.
- **Signing:** signed with the V2 key and verifies against `android/version2-cert.der`. It installs as an update over V2/V3 and keeps high scores.
- **Guard:** `refuse_v2_output` now also blocks writes to both V4 files. `tests/test_build_safety.py` pins V3 and V4 and checks the guard.
- **Source on `main` matches V4:** `web/`, `tools/` and `tests/` were pushed with this entry. The V3 source stays in history at `7d27d72`.

### Lineage on `main` (pushed APK-only until this entry)

| Commit | Build | What changed |
| --- | --- | --- |
| `5396c51` | PopAttackV3-opt1 | first optimization pass (see below); later folded into tweak4 |
| `4ec7cd1` | PopAttackV3-opt2 | Kika silhouette, 80 % shadows, 90 FPS cap, tide — **rejected** by the user |
| `e9d3f04` | PopAttackV3-tweak3 | V3 + 80 % silhouettes for Marcos and Kika + boot/paw blobs (opt1/opt2 APKs removed) |
| `fe67505` | PopAttackV3-tweak4 | optimizations (Basis, Opus, lazy loading, 60 FPS cap, dynamic res 95 %), Kika paws 30 % |
| `da65888` | — | repo cleanup (below) |
| `15f0b45` | PopAttackV3-tweak5 | Kika paw blobs removed, silhouette anchored to her paws; climb animation +25 % |
| `399ae99` | PopAttackV3-tweak6 | jitter-tolerant 60 FPS cap; dynamic resolution removed |
| `828770e` | PopAttackV3-tweak7 | Marcos −5 % drawing and hitbox; Marcos/Kika shadows 68 % |
| this commit | **PopAttackV4official** | tweak7 renamed V4 + all source and docs |

### What V4 contains (cumulative from V3)

**Shadows (Marcos and Kika; Full graphics only, none in Low)**
- **Marcos:** one sharp silhouette from his current animation cell, cast south (sun on his back), plus small blobs under his boots. The blobs shrink and fade as a boot lifts. Silhouette and blobs are painted into one layer, so their union is never darker than the layer.
- **Kika:** a silhouette from her real animation cell, no paw blobs (removed in tweak5).
  - Her far-side paws stand up to 6 art rows higher (depth), so each cell's silhouette is anchored at its highest planted paw (`kikaContactRise` in `kika-dog.js`, from `kika-paw-data.js`).
  - Measured over 123 cells × 2 facings: 209/226 touch (gap 0), worst 0.91 px. Before the fix: median 1.81 px, worst 3.63 px.
- **Darkness:** `SHADOW_OPACITY = .68` (`materials.js`), matching the balls' ground-contact shadow (`drawBallShadow` .68 at height 0). Until tweak6 it was .80. The jump fade is unchanged.
- **Ball shadows:** unchanged.

**Marcos (tweak7, `game.js`)**
- **Scale:** `HERO_SCALE = 1.265*.95` (1.20175) and `HERO_HIT_SCALE = 1.21*.95` (1.1495).
- **Hitbox:** height 65.75, half-width 13.66, head/foot inset 6.32/2.53.
- **Speeds:** walk 83.776 u/s and ladder 83.3 u/s are unchanged. The walk animation steps ~5 % quicker so the feet stay planted. The harpoon starts from his (lower) hand.
- **Climb animation (tweak5, `energy-player.js`):** `heroClimbStride = 95*.85/1.15/1.25`, so one loop per 56.17 units: 1.483 loops/s (≈70 frames/s) at the same 83.3 u/s. Descending still reverses and holding still still freezes it; the hatch climb-out uses the same loop.

**Frame pacing (`game.js` `renderDue`)**
- **60 FPS cap**, never above the panel; physics still steps on every refresh.
- **≤ ~65 Hz screens:** the refresh period is a smoothed estimate. Such screens, or a device too busy to go faster, paint every refresh and never skip one.
- **Faster screens:** a fractional 60 FPS deadline with half a refresh of tolerance.
- **Lesson (tweak4/5 → tweak6):** the first cap accepted a refresh only within 0.3–0.5 ms of the expected time.
  - Real phones jitter ±1–2 ms, so 60 Hz screens dropped to ~50 FPS with 33 ms holds. The user found it unplayable.
  - Headless Chromium has perfect timestamps, so tests passed.
  - `tests/frame-scheduler.mjs` now simulates ±1–3 ms jitter at 59.94/60/90/120/144 Hz. **Always test pacing with jitter.**
- **No dynamic resolution:** removed in tweak6. Each 100↔95 % switch resized the canvas and rebuilt layers (11–16 ms hitches).

**Optimizations (opt1 + tweak4; gameplay identical, graphics loss ≤ 10 % rule)**
- **Backgrounds:** stage art, key light and floor shade are painted once per stage into `canvas#backdrop` (`paintBackdrop`).
- **Bricks:** a static layer cache, redrawn only when bricks change.
- **Tide:** the 48-frame sheet (`tide-sheet.webp`) is painted into the backdrop band (soft-light 12 %, 32 ms throttle). It's off on stages 8–10 and in Low graphics.
- **Basis Universal hero lighting textures** (`energy-basis.js`, `assets/hero-basis-<state>.js` ×7, `basis-transcoder.js`, Apache-2.0 licence):
  - UASTC level 4, transcoded to ASTC > ETC2 > BC7 > BC3.
  - All 386 textures are GPU-resident ~4.3 s after leaving the title, so a frame change is just a bind.
  - WebP is the fallback, and the textures are rebuilt after context loss.
  - In-browser error ≤ 1.8 % (ASTC/BC7) and ≤ 3.4 % (ETC2/BC3).
- **Opus audio:**
  - Music: 128k stereo VBR, 8.08 → 5.12 MB (≤ .16 dB).
  - 17 SFX: `sample-bank-opus.js`, 1,015 → 240 KB (≤ .26 dB).
  - The music deck and the 157/161.7 s loop join are unchanged. `package.py` stores audio uncompressed.
- **Lazy loading:**
  - 6 play-only images (`kika-motions-y`, `ball-preview`, `pop-frames`, the 3 gull sheets) load when the title is left (`requestPlayArt`).
  - The briefing map prefetches and decodes the next stage's art (`prefetchStageArt`).
  - The title now loads 13.7 MB instead of 30.2 MB.
- **Smaller tweaks:** CSS backdrop blurs removed, hot-path allocations reduced, HUD/DOM writes only on change.
- **Size:** the APK went from 55.7 MB (V3) to 44.0 MB. Unused Kika sheets, `tide.webp`, the MP3s and `sample-bank.js` are no longer packaged.
- **Performance** (CPU ×4 throttle, 800×360 @ DPR 3; frame ms mean/p95, V3-tweak3 → tweak4):

| | tweak3 | tweak4 |
|---|---|---|
| Full graphics, stage 1 | 293.8/852.9 | 18.2/24.6 |
| Full graphics, stage 4 | 549.9/1003.6 | 17.1/25.1 |
| Full graphics, stage 10 | 240.8/959.5 | 24.3/31.8 |
| Low graphics, stage 4 | 315.1/897.8 | 10.9/16.7 |

- **Tried and not kept:**
  - Baking `#arcade-neon` and the HUD drop-shadows: they're static, so no gain.
  - `preserveDrawingBuffer:false`: the lighting renderer reuses its canvas.
  - Startup decode tweaks: no effect, and they changed pixels.
  - Typed-array game state: it changes physics.
  - A 1.5× Kika atlas: it looked worse than SD.

### Repo cleanup (`da65888`, user-approved)
- **Deleted from `main`:** the duplicate root MP3s, `kika.glb`, `girl_character_game_ready.glb`, `character_sprite_stack_balanced.zip`, `art/energy-character/`, `art/hero animations/` and `art/kika animations/` (~446 MB).
- **Kept:** `FG intro video.mp4`, `art/audio-sources`, `art/title-heroes` and `art/world-3-earth.jpg`.
- **Consequence:** without the source frames, `tools/build_marcos.py`, `build_kika.py`, `build_character_match.py`, `build_matched_walk.py` and `tests/test_energy_assets.py` can no longer run.
- **Restoring:** everything is restorable from `fe67505`.

### Build, sign, verify

```
python3 tools/package.py                       # -> build/PopAttack-unsigned.apk (refuses repo root/__pycache__)
python3 tools/sign_apkv2.py build/PopAttack-unsigned.apk build/<Name>.apk --key <key.pem> --cert <cert.pem>
python3 tools/sign_apkv2.py build/<Name>.apk --verify --cert android/version2-cert.der
python3 tools/standalone.py                    # -> build/browser/PopAttack-browser.zip
```

- **Signing key:** held outside the repository. Never commit keys or tokens.
- **Gameplay check:** `tests/opt-replay.mjs <web/index.html> <out.json> [dumpDir]` replays 5 scripted scenarios (9,600 frames). Compare `states` with a previous run: 0 mismatches means identical gameplay. Pixel dumps must be compared numerically; hashes always change.
- **Performance:** `tests/opt-perf.mjs` runs performance scenarios.
- **Test setup:** JS tests take `<root>/web/index.html` and need Playwright, `CHROME_BIN` and `CHROME_ARGS='["--allow-file-access-from-files","--no-sandbox"]'`. Without that flag, `EnergyLighting.render` returns null on `file://`. Run Python tests with a writable `TMPDIR`.
- **Lazy loading in tests:** tests that skip the title must call `requestPlayArt()` and wait for `naturalWidth`.

**Checks run for V4 (= tweak7):**
- APK v2 verification passed, and the GitHub download is byte-identical.
- 5 replay scenarios ran with 0 errors. Gameplay differs from tweak6 by design (smaller hitbox).
- JS suite: 15 pass; 8 fail, pre-existing (below).
- Python: 2 fail, pre-existing (below).

**Pre-existing test failures (not regressions; old tests assert V1/V2 behaviour):**
- **JS:**
  - `directional-energy`, `energy-lighting-parity`, `energy-revisions`, `ladder-shot-clearance`, `matched-walk-shot-lock`, `new-marcos-playtest`.
  - `energy-player`: "base movement 5.585 != 8.213".
  - `fullhd`: line ~219 expects V1's 123.2 u/s walk.
- **Python:**
  - `test_energy_assets`: crop border 232 vs 231.
  - `test_foley_sources`: needs `art/audio-sources`.

### Standing user rules (still in force)
- **Untouchable:** V4, V3 and V2 APKs and browser zips. Never overwrite, re-sign, rename or delete them.
- **Naming:** new builds get distinct names (e.g. `PopAttackV4-tweak1`).
- **Plan first:** share a simple phased plan and get agreement before acting, then deliver in one go. Do only what was asked; report other problems as known issues.
- **Quality rule:** gameplay identical unless the user asks otherwise; graphics may lose at most 10 %.
- **Builds and pushes:** don't build an APK unless asked; push only when asked. When replacing a test APK on `main`, remove the previous one in the same push if the user says so.
- **Verification:** verify numerically. No screenshots or stored images.
- **Shadows:** Marcos and Kika in Full graphics only.
- **Kika:** her pixels are unaltered; use all clean frames (walk 31, idle 17, run 17, pounce 20).
- **Frame rate:** cap at 60 FPS, never above the display; don't follow the refresh rate (120 FPS felt choppy).

### Known issues
- **Untested hardware:** compressed texture formats were tested only on SwiftShader; real phone GPUs are unverified.
- **Early sound:** an SFX fired before the async Opus decode finishes is silent.
- **Startup:** 50–100 ms long tasks during start (image decode/raster; V3 had them too).
- **Shadows:** Marcos and Kika shadows overlapping each other are darker than one shadow. A fading boot blob can show under a lifted boot.
- **Kika contact:** a residual gap of ≤ 0.91 px under one near paw in 17 of 226 cells.
- **Climb above 60 FPS:** the climb plays ≈70 frames/s, so with the cap ~1 frame in 7 is skipped.
- **90 Hz screens:** 60 FPS necessarily alternates 1- and 2-refresh gaps there.
- **Hitbox:** the smaller hitbox (tweak7) makes the game slightly easier.
- **Older issues:** walk frame 21 has a smudge; the idle crop is off by 1 px; `harbor_water.py` frame durations differ from the shipped tide sheet.
