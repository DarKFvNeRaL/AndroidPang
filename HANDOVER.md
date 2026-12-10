# POP ATTACK — development handover

> The latest entry (V5) and the previous one (V4) are kept here. The full log
> (117 entries, 2026-11-20 → 2026-12-08) is `HANDOVER-full.md` on the
> [`archive`](https://github.com/DarKFvNeRaL/AndroidPang/tree/archive) branch.
> Since the 2026-12-09 cleanup the release binaries are GitHub Release assets
> (see README.md); the V2 shell is downloaded into `build/shell/` for builds.

## 2026-12-10 — VERSION 5 `PopAttackV5official` (= PopAttackV4-tweak2 round 17) (latest)

**Request (user):** after V4, the user iterated on separately named test builds:
V4-tweak1 (logical maps), then V4-tweak2 rounds 2–16 (gameplay rules, all
agreed one round at a time), then round 17 (FPS stability). The user then asked
to update all notes, write the handover, push to git and make it
**PopAttackV5official**. V4, V3 and V2 stay untouchable.

**Artifacts (protected; pinned in `tools/version2.py`, GitHub release `v5-official`):**

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttackV5official.apk` | 44,056,564 bytes | `500a0eafd3ebb12ee06e2857d51fbb4916b0315b6db7b96d1f96309ac7cb7c79` |
| `PopAttackV5official-browser.zip` | 46,006,631 bytes | `1090f796a06d3f796e96301277b7d66f26c243c6cf58234c0f27c723b54d1dec` |

- **Same bytes as round 17:** V5 is byte-identical to `PopAttackV4-tweak2-r17.apk`
  (release `v4-tweak2-r17`, deleted 2026-12-10 as a duplicate) and its browser zip; the files were renamed, not rebuilt.
- **Built from** the verified V2 shell (`tools/package.py`) plus this commit's
  `web/` (the docs/tools changes in this commit do not touch `web/`). Signed with
  the V2 key; verifies against `android/version2-cert.der`; updates V2/V3/V4
  installs and keeps high scores.
- **Guard:** `refuse_v2_output` also blocks writes to both V5 file names;
  `tests/test_build_safety.py` pins V3, V4 and V5.

### Lineage on `main`

| Commit | Build | What changed |
| --- | --- | --- |
| `7ec5e3c` | PopAttackV4-tweak1 | authored `stageMaps` for all 10 stages; temporary test rules removed; Kika back on her schedule (APK only) |
| `553b04d` | PopAttackV4-tweak2 (round 16) | rounds 2–16 (APK only) |
| `0d720f0` | — | repo clean-up: binaries moved to GitHub Releases, `archive` branch |
| `df4ff1d` | round 16 source | the tweak2 `web/` source (reproduces APK `a5494fd…` byte for byte) |
| `c9b5569` | round 17 | FPS stability |
| this commit | **PopAttackV5official** | docs, V5 guard, changelog |

### What V5 contains (cumulative from V4)

The full per-round description, numbers and test results are in
[CHANGELOG-V5.md](CHANGELOG-V5.md); the current rules are summarised at the top
of README's *Game mechanics*. In short:

- **Maps:** authored layouts. Stages 2–10 are redesigned around one idea each, and only S5 has a gold brick, which always drops a life onto the garden. Ball traps are down to 0 / 2,880, and every ball can be shot from the floor within 7 s.
- **Difficulty:** 15 % gentler, then −2 % at S3 … −9 % at S10. Gulls are eased by the same factors.
- **Marcos:** the hazard box is 5 % smaller, and on a ladder he uses two boxes. Walk animation −25 %, climb animation +15 %, both at unchanged speeds.
- **Beam:** 289.26 u/s and frees its slot on contact. A vertical beam ignores glass underfoot and passes a hatch only from that shaft's ladder.
- **Items:** land on decks; intact glass holds them and shooting it drops them. A bomb guarantees one extra twin beam.
- **Auras and immunity:** the gold aura hitbox matches the flame, and when gold ends the blue shield stays. A 2 s immunity with the ring follows a broken shield, a green ending, a lost life or overtime.
- **Other:** hatches are solid for balls. Arcade loader, with the next stage pre-built during the clear freeze. Kika walks to her clear spot within 80 px.
- **Round 17, FPS:**
  - Marcos's shadow silhouettes are cached per pose frame (`heroShadowCache`, ~12 MB) and pre-built during the briefing, countdown and clear (`warmHeroShadows`). This removed the main-thread WebP re-decodes of his colour sheet mid-play, the user's random FPS drops.
  - Hot-path garbage is down 55 %.
  - Measured on stage 3: in-loop decodes 4 → 0; worst frame script 14.8 → 7.0 ms; allocation 2,522 → 1,144 KB/s; minor GCs 80 → 38.
  - `tests/opt-replay.mjs` output is **identical** to round 16 (every frame's state hash and every pixel hash, 5 scenarios).

### Lessons from round 17 (performance)

- **Don't swap `<img>` for `ImageBitmap` in `drawImage`.** Chrome draws a scaled-down `<img>` with mipmaps and a bitmap without. Dolphins, auras and Marcos's 1/4-scale shadow came out jaggier. Tried and removed.
- **Check visuals with `tests/opt-replay.mjs` (base vs new).** It drives the real RAF loop with seeded input and is reproducible run to run. Ad-hoc probes that let the page's RAF run between steps aren't reproducible, because draw-time effects consume `Math.random`.
- **Headless Chromium here renders on the CPU.** Trust JS timings, allocation and GC, and decode counts, not frame gaps. Commit-time decodes of DOM images are a sandbox artefact; on phones they run on raster threads.
- **Still not done:** a real-phone measurement. `MajorGC` pauses (max ~4–7 ms desktop) remain; the next candidates are `arrowContact`/`energyPath` result objects, `drawHarborLife`, and the energy-software worker messages.

### Checks run for V5 (= round 17)

- APK v2 verification passed, and the GitHub download is byte-identical.
- `opt-replay` identical to round 16 (states and pixels, 5 scenarios).
- JS suite: same pass/fail set as round 16 (the 8 known failures below). `opt-replay` needs an output path argument.
- `stage-integration` passes on the extracted APK assets.
- Python: `test_build_safety` with the V5 pins (below); the other 2 known failures are unchanged.

### Phone test and sign-off (2026-12-10)

The user tested V5 on their Android phone: **"it's all good"**. V5 is confirmed as
the official, untouchable version and the **base for all further work**. Name
new builds `PopAttackV5-tweakN`.

Accepted as-is (user decisions; don't "fix"):
- **S5 gold, floor diagonal in portrait (390 px):** keep it. The extra life still lands on the ladderless garden, so the player must still go there to catch it.
- **Planted foot with the slower walk:** no drift visible on the phone at the current speed. Not an issue.

- **Item on an unreachable deck:** it is lost after 5 s (e.g. the S7 high pier after its bridge breaks). Intended, user decision.
- **Title animations:** they stay at 25 fps with 64 frames, unchanged. The stutter seen only in the CPU-only desktop test browser does not happen on the phone.

### Release clean-up (2026-12-10)

**Release clean-up (2026-12-10, user request):** the V3 and V4 releases, the V2 browser zip and the old test releases (`v4-tweak2`, `v4-tweak2-r17`, `arena-player-2026-11-29`, `hd720-horizontal-test`) were deleted from GitHub. Only `v5-official` (APK + browser zip) and the `v2-newmodels` APK remain; the V2 APK stays because every build uses it as the Android shell. The V3/V4 source stays in Git history (`7d27d72`, `e96b87f`), and their hashes stay pinned in `tools/version2.py` so a recovered copy can still be checked.
Local work copies, old APKs/zips and probe scripts in the agent workspace were removed too
(reports and hash lists kept).

### Known issues (V5)

None open.
- The comment at `web/kika-dog.js:37` still says Kika is disabled (`DOG_ENABLED=true`). It was left untouched so the shipped bytes stay identical.

---

## 2026-12-08 — VERSION 4 `PopAttackV4official` (= PopAttackV3-tweak7): optimizations, new shadows, smaller Marcos (previous)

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
