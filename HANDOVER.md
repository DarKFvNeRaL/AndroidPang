# Pop Panic — development handover

## Start here

Work to date is on `arena/ae4936c0-androidpang`, not merged into `main` as of this build. In a fresh chat, use a checkout that includes this file and the latest build entry. Keep the original `Pop-Panic.apk` unchanged: we have editable WebView game assets, not an Android Studio project. `tools/package.py` copies the manifest, bytecode and resources from that APK and replaces its web assets. No native feature changes so far.

**What the player wants:** retain the reflective balls and coastal lighting they liked. Larger balls should rebound higher; small balls should stay low. The hero should be only moderately larger and recognizable from their supplied anime-style reference. No request to change stage layouts, speeds, scoring or controls. Ask for feedback on dodge clearance and character readability before further tuning.

## Where to edit and what to ship

- `web/game.js`: input, life/score/time, stages, world geometry, collision and rebound. The arena is 402 game units tall, floor at 368. The render width adapts to aspect ratio.
- `web/materials.js` shades the balls. `web/hero3d.js` defines the animated 3D mesh, hierarchical joints, light and depth-buffer renderer. `web/harpoon.js` renders the cable and reel effects; flight/collision and independent body timing live in `web/game.js`. `art/harbor-hero-legacy.webp` is the previous reference-derived atlas for comparison only (not shipped in the game).
- `web/index.html`, `web/style.css`, `web/assets/`: UI, scenery, fonts and licenses. Keep assets local so the game works offline.
- Browser preview: `python3 -m http.server 8000 --directory web`. For delivery, run `python3 tools/standalone.py`; this regenerates **both** `Pop-Panic.html` and `Pop-Panic-browser.zip`. The ZIP is the preferred user download: unzip, then open the enclosed HTML in a browser. GitHub raw HTML was shown as text and sandbox URLs have failed for this player. Inline any newly introduced external asset in the standalone generator.
- Android: `python3 tools/package.py`, then follow signing and verification in `README.md`. `Pop-Panic-Harbor-Test.apk` is the rebuilt test artifact; the original APK uses a different signer. Harbor test builds to date use test certificate SHA-256 `d81a95a0ecb4f96c708aaca5d0667b6a69cea78d874f4e4de12be7f17b2f015f`. No key in Git. A future sandbox may not have this test key: compare certificates before promising an in-place upgrade. A fresh key requires a clean install; uninstalling removes local progress. Do not request key material in chat.

## Build log (append an entry for every build)

### 2026-11-20 · Original (`2942944`)
User supplied `Pop-Panic.apk` on `main`. Offline WebView / Canvas 2D game, six stages, touch and keyboard controls. No standalone Android source project.

### 2026-11-20 · Harbor lighting (`eae3789`), standalone export (`b8c9652`)
Extracted `web/`, replaced the pixel sailor with a shaded sailor, added cached sphere materials, reflected skyline and water, sun glints and ground spill. Kept original ball physics. Verified APK signing and exercised renderer in desktop Chromium. Added a single-file offline HTML; the user subsequently tested the game and liked the visual changes. Do not rely on raw HTML downloads or a temporary live preview as the only playable artifact.

### 2026-11-20 · Higher rebounds + reference hero
- All four floor rebounds increased. Radii stay 11/19/29/43. Previous ideal rises ≈46/67/94/133; new targets **66/110/174/249** game units, measured as floor clearance of the ball's underside. Launch speed = `sqrt(2 * gravity * targetHeight)`, gravity 645 units/s². Split children retain the existing 0.63 launch-speed factor, now using their own new size tier. The largest floor bounce has room below the ceiling.
- Replaced the 38-unit sailor with a 45-unit hero (+18% nominal height): spiky hair, red/blue jacket, satchel, blue shoes and orange-tipped staff from the reference. Idle plus two alternating foot poses, mirrored facing, stage-colored light. Ground stays fixed; shot starts at the staff. Body collision height follows the torso/head with a small visual margin; staff and hair tips are not hit zones.
- Delivered regenerated offline HTML, browser ZIP, and same-test-key signed Harbor APK. Verified ZIP HTML matches standalone and packaged web assets match `web/`. APK verified with v2/v3 signatures. Ran the exported HTML via `file://` in Chromium: no HTTP requests or page errors, game starts, all 36 stage/facing/pose combinations render, largest ball splits and firing works. Measured actual rises through `step(1/120)`: **64.8/108.4/172.0/246.6** (discrete integration). Not tested on a physical Android device; all-stage difficulty and mobile readability still need playtesting.

### 2026-11-20 · Animated gait, back-facing shots and Full HD fullscreen
- User approved the hero/rebound build. Preserve its collision dimensions and rebound tuning. New priority: readable leg movement, a real rear view when shooting, 3D feel, outline and a 60 FPS Full HD target.
- `tools/hero_atlas.py` rigs the legs separately (hip swing, knee flex, lifted boot, darker far leg), adds a silhouette stroke and uses the actual back/raised-arm pose. Walk phase advances with distance (88 world units per cycle) and stops at walls. Accepted shots pivot to the back over 125 ms; hold while the harpoon is out or for at least 340 ms, then unwind. Facing is latched during the shot; movement still works. Foreshortening, tinted light and a shadow give sprite-based depth, not a 3D mesh.
- Fullscreen on large screens overlays the HUD and controls, giving the playfield all 1920 × 1080 pixels on a Full HD display. Smaller windows remain responsive; raster resolution is capped at the equivalent of Full HD, respecting aspect/DPR. Ball glints are cached; lit player frames are limited to the current stage. No new FPS guarantee on physical devices.
- Rebuilt ZIP/HTML and APK. Extracted HTML ran via `file://`; checked moving left, firing, completed rear turn and recovery. In desktop headless Chromium at **1920 × 1080** with 24 active balls, 240 warmed-up animation intervals averaged **60.0 FPS**, p95 **16.7 ms**, none above 25 ms. Narrow layout checked at 390 × 844. APK web assets compared byte-for-byte and same-signature v2/v3 verification passed. Physical Android, thermal throttling, cold-stage stalls and sustained performance across all six stages remain unmeasured.
- Repeat desktop measurement with `tests/fullhd.mjs` (Node, `playwright-core`, Chromium; set `CHROME_BIN` to browser executable, run `node tests/fullhd.mjs path/to/extracted/Pop-Panic.html`). Next useful feedback: does the stance read clearly on a phone and stay smooth during a long session?

### 2026-11-20 · Actual 3D hero and independently animated harpoon
- Player explicitly requested a three-dimensional character, not another 2D pose approximation. The new low-poly model retains the jacket, satchel, spiked hair, badge and blue shoes, with articulated hip/knee/ankle and shoulder/elbow/hand chains. The renderer rotates real XYZ vertices, projects and depth-tests triangles, lights their faces and inks the silhouette. It uses a small 152 × 200 software buffer and reuses unchanged poses; no network asset or WebGL requirement. The reference atlas is now archival.
- Body turn reaches rear in ~100 ms, begins unwinding 230 ms after trigger, and completes by ~355 ms regardless of projectile hit or miss. Stride still follows displacement. The shot extends at the existing 540 units/s; a launch ring, unfolding barbs and moving cable are followed by a 140 ms cosmetic reel on impact/expiry. Reels cannot hit balls or delay refiring. Confirmed rebound settings, hero collision box and one-live-shot rule unchanged.
- Rebuilt browser ZIP/HTML and same-test-key signed APK; v2/v3 verification passed. Tested extracted HTML in desktop Chromium. Regression covers full rear pose and completed turn while a shot is still in flight, miss/reel and refire during reel. Moving/firing 24-ball Full HD benchmark: **59.75 FPS**, p95 **16.7 ms**, one interval above 25 ms in 240; narrow layout also exercised. No physical-device FPS guarantee. Next feedback: model appearance in motion, cable readability, and turn duration on phone.

## Next-build checklist

1. Record feedback and tune editable `web/` sources, not generated HTML or APK bytes.
2. Test title → play, both facing directions, touch/keyboard movement and shooting, splitting, dodge clearance, and a narrow viewport. For physics changes, measure from floor contact to apex for each radius. For sprite changes, check both facing directions on dark and bright stages.
3. Rebuild standalone + ZIP and unsigned APK, sign with an appropriate key, run `apksigner verify --verbose --print-certs`. Test the **extracted HTML offline**, not just the dev server. Identify physical-device tests separately.
4. Append date/build, changes and rationale, numbers/paths touched, checks/results, shipped files, and untested areas. Deliver updated ZIP/APK with the notes on the working branch.
