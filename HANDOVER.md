# POP ATTACK — development handover

> The latest entry (V6-tweak1, on branch `worlds`) and the previous one (V6) are
> kept here. **Before any work, read the V6 sections "Bugs found and fixed",
> "Errors to avoid" and "Do not do".** The full log
> before them (117 entries, 2026-11-20 → 2026-12-08, ending with V4) is
> [`docs/history/HANDOVER-full.md`](docs/history/HANDOVER-full.md).
> The release binaries are GitHub Release assets (see README.md); the V2 shell
> is downloaded into `build/shell/` for builds.

## Earth gum and Mars smoking balls (latest)

The user approved Earth bubble-gum and Mars smoking-ball concepts, explicitly
requiring the existing colors. Earth and Mars now have 8-color atlas variants
using the existing 4 physical radii and visible-ball color cues; tiny/bomb red
and aura green are unchanged. Mars additionally draws a subtle animated
red-brown smoke plume without collision. Art uses original ball movement,
bounce, split, scores and drop logic. Both atlases lazy-load by world and use
cached mip chains; smoke is simplified in low graphics. Approved concepts are
`art/earth/bubblegum-ball-concept.png` and `art/mars/smoking-ball-concept.png`;
`tools/build_earth_mars_ball_art.py` generates the runtime atlases. Preview
screenshots `/home/user/earth-gum-balls-preview.png` and
`/home/user/mars-smoke-balls-preview.png` show the earlier smoke shape; see the
live game for the latest narrower plume. `tests/earth-mars-ball-art.mjs`
checks colors, sizes, trajectory parity, visual-only smoke and 20 stage starts.
All-stage physics, split, ladder, Moon trap, Mercury/Moon art, ground contact
and tutorial checks passed. Smoke costs extra drawing per ball; performance on
Android hardware has not been tested. Standalone rebuilt locally; no APK or
push requested.

## Venus and Moon ball artwork

The user explicitly chose 95% opacity (rather than 95% transparency) for both
Venus toxic balls and the newly implemented Moon rocks. Moon uses an irregular
rock silhouette with baked cool lighting and the game's moving sun reflection,
and eight palette variants preserve normal colors, tiny/bomb red and aura
green. The rock fits the original circular collision radius; silhouette and
hitbox may not align exactly. No motion, sizes, bounces, split, scoring or drop
rules changed. Assets load only when visiting their worlds. The Moon concept is
`art/moon/moon-rock-ball-concept.png`, runtime atlas
`web/assets/moon-rock-balls.webp`. `tests/moon-rock-balls.mjs` checks palette,
lighting rendering, original radii, trajectories and 95% draw opacity for
both worlds. Campaign physics, split trees, Moon 3 trap, ladder, ground contact,
50-stage smoke, Mercury and Moon gull tests pass. Pixel ground-contact test
passed for all four Moon sizes after aligning the painted bottom. Android device
performance and a full playthrough remain unverified. Standalone rebuilt
locally; no APK or push requested.

## Venus toxic ball artwork

The user approved the acid-holed rotten concept and required unchanged ball
sizes, behavior and existing colour cues. Venus only now paints an eight-colour
atlas of the approved orb (`web/assets/venus-toxic-balls.webp`), using the
existing 4 radii and `visibleBallColor` selection: red tiny/bomb, green aura,
and the existing palette for normal colours. Original physics, collisions,
splits, scoring, drops and pop effects are unchanged. The atlas is lazy-loaded
on entering Venus and uses cached per-colour mipmaps, with a normal sphere
fallback while loading. The source concept is `art/venus/toxic-ball-concept.png`.
`tests/venus-toxic-balls.mjs` covers colors, radii, visual selection, equal
Venus/Earth trajectories and ten Venus starts; campaign physics/split tests,
Mercury and all-stage smoke pass. Artwork was visually checked in the browser;
Android device performance and a full playthrough have not been verified.
Standalone rebuilt locally; no APK or push requested.

## Tutorial space visitors

Merged the visitor and overtime tutorial pages into a single animated page:
a pixel-art lineup of Earth gull, helmeted Moon gull, UFO, Mercury satellite
probe and Venus balloon probe is followed by the original flyer and overtime
demonstration. The main page no longer assigns visitors to worlds, and the details distinguish
gameplay flyers from harmless probes without specifying worlds. The tutorial has
nine pages.
Gameplay assets and rules are unchanged. `tests/tutorial-space-visitors.mjs` checks animation,
copy, navigation and desktop/portrait/landscape sizing; stage smoke and Moon
gull tests also pass. Standalone rebuilt locally. No push or APK requested.

## Glass-to-deck gap correction

The user identified visible gaps in Mercury 2 and asked for the same fix
across all stages. `planStairs()` now snaps same-height glass runs to adjacent
solid decks when the gap is at most 20 game units, including ladder ends. A
row between two decks can be slightly stretched to close both seams; its
collision widths follow the adjusted artwork. Larger separations remain as
layout features. Breaking glass still leaves gaps rather than rejoining the
remaining panes. Previewed Mercury 2's two joins in the running game. Across
50 stages and four widths, `tests/campaign-glass-row-alignment.mjs` checks
for these small gaps, split rows and solid overlaps; campaign ladder, physics,
trap, gold routes and ground-contact checks passed. This is not a complete
human playthrough; changes to some row spans may affect gameplay and need
playtesting. Standalone rebuilt; no APK or push requested.

## Glass rows joining decks

The user identified a lifted first pane and gap in Moon 4 and requested a
campaign-wide correction. `planStairs()` in `web/bricks.js` now reflows an
affected whole authored glass row to the nearest clear span, keeping panes at
one height and avoiding newly introduced ladder or glass-row obstructions. If
there is insufficient room on narrow screens, the intact row moves to a clear
course. The full authored row is considered even after panes are broken. This
changes positions and, in some narrow layouts, heights of affected rows; the
campaign remains a draft needing visual/playthrough validation.
`tests/campaign-glass-row-alignment.mjs` checks all 732 row instances at four
widths for split-height rows and deck overlap and checks Moon 4's flush join.
Campaign ladder routes, physics probe, split trees, gold routes, Moon 3 trap,
Mercury 7, ground contacts and all 50 loads passed; these are not a full
playthrough. Standalone rebuilt locally; no APK or push requested.

## Random brick life limit

At the user's request, ordinary brick life drops retain their 1% chance but
are capped at one **drop** per world per run. Gold brick lives are explicitly
extra; gull, ball and score lives are unchanged. The allowance is consumed
when the random life drops, even if not collected, and survives stage changes,
continues and returning to the same world. Fresh runs and dev-stage jumps reset
it. Implementation is in `web/boosts.js`, with fresh-run resets in
`web/game.js` and `web/dev-stage-selector.js`. The original random intervals
for other rewards remain unchanged. `tests/brick-life-world-limit.mjs` covers
per-world accounting, the gold/gull paths and reset. Standalone rebuilt locally;
no APK or push requested.

## Mars/Moon deck panel alignment

The user rejected changes to other worlds and approved a Mars/Moon-only fix
for partial panel fragments at deck ends. `worldMasonry` in `web/worlds.js`
now aligns the 50px panel pattern to the boundaries of the 300px source swatch
for Mars and Moon; Mercury keeps its prior varied offset, and Venus/Earth are
unchanged. Deck dimensions, physics and ladder logic are unchanged. Preview:
`/home/user/mars-moon-panel-alignment-preview.png` (workspace image; the
approved mockup shows whole free-standing segments). `tests/mars-moon-deck-
panels.mjs` checks source and full/trimmed prism variants;
`tests/mars-moon-deck-hatches.mjs` renders ladder hatch transfers at 4 widths.
Automated hatch rendering is not visual approval of every join; review on
actual devices remains useful. No APK or push requested; standalone rebuilt.

## Temporary in-game stage selector

The **STAGES DEV** button appears on the title screen and during gameplay or
pause while `DEV_UNLOCK_ALL_WORLDS` is enabled. It opens five world tabs and
ten named stage buttons per world. Selecting a stage replaces the current run,
resets score/lives and starts that stage directly. Cancelling restores the
previously playing state. A selector test run does not save best scores or
world unlocks, and continues across worlds without writing unlock progression;
returning to the main menu or starting a normal fresh run clears test mode.
The control is hidden when the dev-unlock flag is off. `web/dev-stage-selector.js`
contains the temporary UI, with support in `web/game.js` and
`web/game-events.js`; `tests/dev-stage-selector.mjs` checks 50 entries, jumps,
cancel/resume and saved-score/unlock isolation on desktop and mobile viewports.
Remove the selector and its test-mode hooks, or keep the dev flag off, before a
production release. No APK or push was requested; standalone was rebuilt locally.

## Campaign puzzle revision — development draft

The user asked for a 50-stage review, purposeful puzzle logic and progressive
difficulty without batch-review pauses. `design/campaign-puzzle-audit/review.md`
records all 50 design intentions and provisional retain/change decisions; the
first 30 draw on source layouts/comments, not 30 human playthroughs. Mercury 7
was changed to add a ladderless drop terrace; its ladder/drop route has an
isolated test. The 20 Mars/Moon maps were revised in
`tools/revise_draft_puzzles.py` and `design/mars-moon-stages.json`; regenerate
`web/next-world-drafts.js` via `python3 tools/generate_next_worlds.py`. The
script and JSON contain proposed stage-specific tactical intentions, NOT proven
solutions or playability for all stages. Moon 3 has a small ball confined by a
breakable glass wall: its real movement simulation passes closed/open tests at
four widths. Mars 5 and Moon 2 have fixed optional gold life routes: real beam
shots, ladder/climb/drop, life landing/collection and sampled ground bypass
checks pass at widths 185, 300, 536 and 850, with hazards removed. Mercury/Venus keep their
random gold spots; Earth retains stage 5 gold. Mars 5/Moon 2 currently give a
fixed gold life each run; this is a balancing choice that still needs review.

Actual ball/stone pace now rises over all 50 stages, including world
transitions; early Venus and Earth are notably faster than the prior baseline.
This addresses speed progression but does not prove actual progressive
challenge: starting ball counts still reset, and no full human playthrough or
balance review was done. `tests/campaign-ladder-routes.mjs` climbs every ladder
at widths 185/300/536/850 without hazards (Earth 10 portrait requires shooting one glass pane first); `tests/campaign-physics-probe.mjs`
checks spawns and 10 seconds of finite bounded movement at those widths;
`tests/campaign-split-tree.mjs` exhausts the split tree with scripted hits.
These tests do not prove stage completion, puzzle logic or fun. Per-stage route
and interaction tests are `tests/{moon3-ball-trap,moon2-puzzle-pilot,
mars5-gold-route,puzzle-ladder-climb,mercury7-drop-route}.mjs`.

Remaining: manually play all 50 stages, measure fairness and actual difficulty,
verify claimed puzzle mechanics and every alternate destruction order, test
touch and Android on physical devices, tune pace and rewards. Moon 3's wall
is breakable but its tests sample only four release times and four widths; a
release can take up to about 10 trajectory-seconds in those samples. Uncommitted
selector/gull changes must be preserved. No APK, push, or release requested.

## Moon helmeted gulls — local prototype

The Moon uses the existing Earth gull flight, shadow and drop sheets instead
of UFO sheets; Mercury, Venus and Mars still use UFOs and Earth retains its
ordinary gulls. A translucent glass bubble is drawn over the head in the same
local transform as the gull, so it mirrors and banks with all 24 flight frames.
The helmet was reduced 17% after user feedback. The existing Moon scenery, balls, items, flyer movement and interactions remain.
The shadow uses the original gull silhouette (helmet not included). User-selected
concept: `art/moon/gull-helmet-concept.png`. See `web/worlds.js`,
`web/play-gulls.js` and `tests/moon-gulls.mjs`. That test checks sheet switching
and the helmet draw path for all frames in both directions; it does not prove
perfect visual alignment or gameplay on a device. Visual review, manual Moon
playthrough and Android device testing remain. No APK, push or release requested.
Standalone browser export rebuilt locally.

## Modern world selector — local prototype

The user approved a smooth, hand-painted-inspired solar-system selector with
central sun, orbiting worlds and ship. The selected 1280×720 concept is
`art/world-selector/approved-concept.png`; the independently moving planet
art is cropped from that concept in `web/assets/selector-*.webp`. The selector
uses a 1280×720 canvas with 640×360 logical coordinates, smooth font and
vector-drawn sun, background and orbit paths. After rejecting the oval ship
and a toy-like rocket, the user requested a Ragnarok-inspired ship. The new
sleek crimson swept-wing sprite is `web/assets/selector-ship.webp`, sourced
from `art/world-selector/ship-concept.png`, enlarged 50% after user feedback,
and awaits visual review. `web/worlds.js` retains
world positions, flight, selector and unlock rules; Moon still follows Earth
and the dev unlock still applies. Hit selection prefers the closest overlapping
planet. `tests/world-selector-modern.mjs` checks assets, backing resolution,
keyboard, close and three viewport sizes; `tests/new-world-smoke.mjs` checks
world loading and picker. Standalone browser export rebuilt locally. Art and
layout are awaiting user review; planet labels can overlap during movement,
rendering and typography vary by device, and Android device performance and
complete progression/flight playthrough have not been verified. No APK, push,
or release was requested for this work.

## Mercury spinning hex stones — local prototype

Mercury uses spinning chrome hexagonal stones, constant straight-line motion
and surface ricochets, with no stone-to-stone collisions. Four sizes and the
existing split tree remain. Other worlds keep the original ball behaviour.
The selected original PNG is `art/mercury/mercury-stone-concept.png`; the clipped
runtime art is `web/assets/mercury-hex-stone.webp`. The rotating polygon is
used for hero/aura, beam and solid contacts; UFOs use a small contact box.
Swept translation uses SAT and rotation is sub-stepped, so rotational motion
is numerically approximated, not mathematically continuous. See
`web/mercury-stone.js` and `tests/mercury-stones.mjs`. The ten-stage automated
long probe tests 20 seconds per stage, not full playthroughs. Phone performance,
smallest-tier readability, balance, reachability and continuous corner cases
still require real-device and human playtesting. The user requested a Git push
but no APK or release. The ignored standalone browser export was rebuilt locally;
it is generated output, not part of the commit. Game and documentation changes
are development work, not a release.

## 2026-12-16 — local five-world development prototype

**User request:** build on the `worlds` branch locally; add Mars and the Moon,
20 unique draft stages, background motion, ground-alignment work, and finally
commit and push. No APK, browser ZIP, signing or release was requested. Remote
release assets are untouched. This is development work, not a release.

**Campaign:** local `main` was fast-forwarded to the former `worlds` tip
`38432e0`. Mercury, Venus and Earth remain; Mars and Moon each have 10 named
stages, playable from the selector, and progression now continues through Moon
10. The 20 maps are draft designs in `design/mars-moon-stages.json`; run
`python3 tools/generate_next_worlds.py` after editing and use `--check` to
verify `web/next-world-drafts.js`. Difficulty speeds rise within Mars/Moon,
but ball patterns reuse existing mechanics and balancing/playability has not
been verified by a full playthrough. The exact-geometry audit of 50 maps is not
a guarantee of conceptual uniqueness or reachability.

**Dev unlock is ON:** `DEV_UNLOCK_ALL_WORLDS=true` in `web/worlds.js`. The
selector shows all five and the Moon for local development; this must be
turned off and progression re-tested before a production build. It does not
write fake unlocks to saved progress.

**Visuals:** Mars/Moon use the locally generated stage and briefing images;
source images are 1376×768, **not native Full HD**, and each planet currently
reuses its one stage backdrop across all 10 stages. Mars has three small,
independently timed distant dust devils (the near one was removed per user),
red-brown changing colour, progressive reveal and soft ghosting. Both worlds
have five distinct painted scenery rocks plus a small travelling rock. Their
rolls, pauses and motion ranges vary, with less movement for larger rocks;
shadows use each rock's alpha silhouette. Moon has impact ejecta. Background
art remains on its own plane; these effects are hidden in Low graphics mode.
The current visual treatment is for user review and has not been checked on a
physical phone. Original Mars/Moon PNG concepts, the approved mockups and the recreated
tornado source are preserved in `art/mars-moon/`; the WebP runtime assets
remain separately under `web/assets/`.

**Gameplay drawing:** visible crate and gull/UFO drop bottoms were anchored to
their collision contact line without changing physics. Aura artwork is anchored
using painted-alpha bounds; after user review it is intentionally translated to
`actor.feet + 3` game units. The golden aura ball-contact hitbox was not shifted;
its visual-to-hitbox parity deserves targeted play-testing. A pre-existing
Venus stage 6 exception in `splitDeck` was fixed for ladderless split decks.
Existing Earth/Venus/Mercury stage layouts were not redesigned: the exact-layout
audit found no exact duplicates; it does not prove other stages feel distinct.

**Checks:** `python3 tools/generate_next_worlds.py --check`,
`node tests/stage-layout-audit.mjs`, `node tests/new-world-smoke.mjs`,
`node tests/environment-animation.mjs`, `node tests/ground-contact.mjs`, and
`python3 -m unittest discover -s tests -p 'test_preview_game_server.py'`.
Browser tests use a running preview on port 3004 and `CHROME_BIN` set to the
local Chromium executable. They exercise stage loading, not a complete win of
all 50 stages. No phone FPS, timing, atlas sharpness, final animation quality,
all-screen-size reachability or release signing has been established.

## 2026-12-06 — V6-TWEAK1 · PHASES 2 + 2c: five worlds, heliocentric travel map (previous)

**Branch `worlds` (built on V6 `7ece2bd`; plan §9/§10 in the local
`PopAttackV6-tweak1/PLAN-mercury-venus.md`).** Request (user): fold the
five-world campaign into the game — Mercury ×0.90 → Venus ×0.95 → Earth ×1.00 →
Mars ×1.00 → Moon ×1.05 (final; win after Moon 10) — with a pixel travel map
("old-arcade pixel art, SML2 style") replacing the card picker; then, on seeing
it: heliocentric layout ("the 4 planets circling the sun, pixel art as well"),
"sun way too small… the difference must be noticeable", "make the pixel art a
little bit better, more modern", and "this will be a product for a phone, there
is no enter nor esc key". Standing directives: "harbour/harbor" never
player-visible (only "Sunrise Harbor"); the Moon stays hidden until the other
four worlds are cleared; tapping/entering the docked planet starts that world;
after clearing a world the map auto-flies to the newly unlocked one before the
briefing.

| Commit | What changed |
| --- | --- |
| `c1cd134` | Phase 2: Mercury + Venus playable (20 stages: pace ×0.90/×0.95, Earth ball rows, baked sky/light keys from `tools/world_clock.py`, 20 clock backdrops, UFO sheets, world deck/glass/ladder skins, briefing, `worldGold` one gold spot per world) |
| `f2e4b70` | "harbour" wording purge (boot label → `LOADING…`) |
| `d081e75` | Phase 2c: `WorldMap` pixel travel map (localStorage unlocks, dock, flight, toasts) |
| `cce09d6` | docked world: Enter or tap enters it (was a dead end) |
| `3d84ed3` | heliocentric layout: planets orbit the sun, the Moon orbits Earth, pseudo-3D passes behind the sun, flight bézier bows away from the sun; floating labels removed (collisions) — info moved to the bottom bar |
| `dc149fe` | art pass 1: dominant layered sun, planets shaded by sun direction, Earth clouds |
| `79c3958` | art pass 2 — HD + touch: 640×360 canvas, spaced orbits (Mercury clears the corona), dithered sun bands and night-side terminators, rim-lit planets, on-screen close button, "TAP …" wording, doubled tap radii |

**Key facts for the next session:**

- `web/worlds.js`: `worldKeys`/`worldNames`/`worldPaceScale`;
  `worldStageTables` (pace = Earth raw × scale, same ball rows);
  `worldStageKeys` (baked light keys); `worldMaps` (20 maps from
  `tools/world_maps.py`); `setWorld` busts every per-stage cache;
  `swapFlyerSheets` swaps gull→UFO sheets; unlocks in
  `localStorage['pop-attack-worlds']` (a profile with best>0 defaults to
  `mercury,earth`), last world in `pop-attack-world-last`.
- `WorldMap`: canvas `#map-canvas` is **640×360** (2× pixel, `image-rendering:
  pixelated`; the `style.css` overrides `position:relative;inset:auto` are
  load-bearing against the generic `canvas` rule). Nodes carry
  `{rx,ry,a0,spd,r,paint}`; the Moon has `moonOrbit`+`hidden`. `drawSun` = 104 px
  dithered disc + rays + breathing halo. `drawNode` = outline, dithered
  terminator on the anti-sun side, rim light, padlock/flag/selection ring.
  Flight re-aims a quadratic bézier at the live target each frame. The on-screen
  close button runs the same path Esc always did (fresh run → title, after a
  clear → briefing). `_debug()` → `{dock,sel,flight,autoKey,close,pos}` is the
  test hook. `game-events.js` opens it with `{to:world+1}` (auto-flight 1400 ms
  after open; dock anchors at `worldKeys[to-1]`); `?map`/`?picker` needed in
  automation, `?world=` deep link bypasses.
- Map click tests must divide by the canvas size:
  `c.x + n.x * c.width / 640` (was `/320` before the HD pass) — keep in sync
  with `index.html` if it changes again.

**Checks run:** `mapflow` (7 steps), `dockenter` (A Enter-at-dock, B flight,
C tap-dock), `esctest`, `regress` — 0 page errors at `79c3958`;
`opt-replay` parity vs `replay-v6.json` STATES MATCH (re-run after each art
pass). No APK/zip built; the local `PopAttackV6-tweak1/web` mirror is
sha256-synced to HEAD.

**Next (awaiting user ok):** Phase 3 (UFO green goo, snacks, sounds) and the
Mars/Moon playable build-out (40 stages + per-planet art, plan §10). Builds on
request only, named `PopAttackV6-tweak1`.

## 2026-12-12 — VERSION 6 `PopAttackV6` (= V5 + PopAttackV5-tweak1) (previous)

**Request (user):** "save all changes, update everything to git, maintain V5 but
delete all older versions (that we don't need), build the PopAttackV6 APK and zip
browser, update handover and everything relevant", published as GitHub release
`v6`. On deleting: "As long as we won't need it for future builds, delete."

**Artifacts (protected; pinned in `tools/version2.py`, GitHub release `v6`):**

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttackV6.apk` | 44,219,957 bytes | `fe236777c1c0c130898c089362a2c88f04101133801405d453dea870a3a2d3d0` |
| `PopAttackV6-browser.zip` | 46,170,295 bytes | `d08f5e2d25634c8c41da55141f6e45f4a651380f7e85de3e3784d9d9027d5647` |

- **Built from** `web/` at `f2d578e` (this commit changes only docs, tools and
  tests) with the verified V2 shell (`tools/package.py`). Signed with the V2 key;
  verifies against `android/version2-cert.der`; installs over V2–V5 and keeps
  high scores. The browser zip holds one offline `PopAttack.html`.
- **Guard:** `refuse_v2_output` also blocks writes to both V6 file names;
  `tests/test_build_safety.py` pins V3–V6.
- **V6 is the base for all further work.** Name new builds `PopAttackV6-tweakN`.
  V5 and V2 stay untouchable; V3/V4 keep their pinned hashes.

### Lineage on `main` (after V5 `d3dc1f8`)

| Commit | What changed |
| --- | --- |
| `401c507` | cosmic title screen (stars, comets, galaxy; Yamcha and Kika on an asteroid) |
| `4219800` | Marcos's title medallion: launcher removed, shoulder bag back |
| `fc2a0ae` | gameplay: a green aura ending no longer grants the 2 s immunity |
| `50c61c5` | animated "How to play" tutorial, mini Marcos, corrected "All the details" |
| `58a0cd8` | tutorial round 2: no Back / "Play animations", no ball contact, higher bounces |
| `9bf2281` | round 2b: logo lettering (`.pa-word`) on titles and buttons |
| `83ea306` | World 3 / Earth: WORLD yellow, 3 red, EARTH blue (`.pa-solid`) |
| `7abd88f` | Earth line shows only "01 — 10" |
| `dab24a4` | tutorial buttons: blue rim, red body, yellow letters |
| `f2d578e` | tutorial step 9 "Meet Kika" |
| this commit | **PopAttackV6**: docs, V6 guard, changelog, history moved into `docs/history/` |

### What V6 contains (cumulative from V5)

Full list: [CHANGELOG-V6.md](CHANGELOG-V6.md).

- **Title:** painted deep-space sky, twinkling stars, two comets, a galaxy and a ringed planet. Yamcha and Kika bob on an asteroid. Only static images and transform/opacity CSS animations are used, and reduced motion turns them off. Marcos's medallion has his bag and no gun.
- **Gameplay:** no 2 s immunity after a green aura ending, and no aura ending grants it. The 2 s still follows a lost life, a broken blue shield and time-up with an aura. Everything else is identical to V5 (`opt-replay` identical).
- **Tutorial** (`web/tutorial.js`, `web/tutorial-sprite.js`; drawn in code, no image files):
  - Shown after START GAME on a fresh run, Play again or Enter. Skippable with SKIP ▶▶ or Escape. Continue? and Resume skip it. Options → How to play opens it without starting a game.
  - 9 auto-playing steps; the animation always plays, also with reduced motion. NEXT is kept and there is no Back button. The last step (9, Meet Kika) loops, and SKIP becomes LET'S POP!.
  - Mini Marcos never touches a ball (gap of at least 2 px in every frame), except in the gold-pop and Invencible scenes.
  - Titles and buttons use the logo lettering (`.pa-word`), and buttons have a blue rim, red body and yellow letters. The explanation text stays in Space.
  - "All the details" is corrected (shield safety 2 s, auras 4 s, clock 3 s, ending rules) and has a Kika section.
  - Automated browsers (`navigator.webdriver`) skip the tutorial unless the URL has `?tutorial`.
- **Kika step text (user's wording):** "Kika, the best dog in the world, comes to help! She eats tiny red bubbles for +150 each, even in mid-air, and barks gulls away. She can't hurt you."
- **World 3 / Earth intro:** WORLD yellow, 3 red, EARTH blue in the logo lettering; the line below reads only "01 — 10".

### Checks run for V6

- APK: v2 signature verified against `android/version2-cert.der`. All 93 tracked `web/` files match the APK assets; only `index.html` differs, by the packager's usual embedding of the item icons as data URIs.
- `stage-integration` passes on the extracted APK assets.
- Standalone `PopAttack.html?tutorial`: the tutorial opens with no page errors.
- `opt-replay` identical to `fc2a0ae`. The JS suite shows only the 9 known failures below. Python: 35 passed, and only the known `test_energy_assets` crop failure.
- Tutorial checks during tweak1: no-contact on all 9 scenes (Kika min gap 24 px), 9-step flows, and 5 viewports (844×390, 932×430, 1280×800, 1920×1080, 390×844) with no scrolling.
- The GitHub release downloads were byte-verified against the hashes above.

### Repo and release clean-up (2026-12-12, user request)

- **Deleted tags:** `title-build-2026-11-24` (`5e53fa5`), `title-build-2026-11-20` (`daefd14`), `marco-sheet-build-2026-11-20` (`900cd49`), `kika-classic-baseline` (`7f7d990`), `hero-art-r2` (`8b2de4c`), `build-2026-11-20` (`2371d58`). Every one of these commits is in `main` history, so nothing is lost. KIKA.md now names the commit instead of the tag.
- **Deleted branches:**
  - `arena/ae4936c0-androidpang` (`cb5642a`), which is in `main` history.
  - `archive` (`70375a9`). Its files are now in `docs/history/`.
- **Kept:** releases/tags `v6` (new), `v5-official` (V5 APK and zip) and `v2-newmodels` (the V2 APK). The V2 APK must stay because `tools/version2.py` downloads it as the Android shell for every build.
- History was not rewritten and nothing was force-pushed.

### Build recipe (unchanged)

```
TMPDIR=/var/tmp python3 tools/package.py       # -> build/PopAttack-unsigned.apk
python3 tools/sign_apkv2.py build/PopAttack-unsigned.apk build/release/<Name>.apk --key <key.pem> --cert <cert.pem>
python3 tools/sign_apkv2.py --verify build/release/<Name>.apk --cert android/version2-cert.der
TMPDIR=/var/tmp python3 tools/standalone.py    # -> build/browser/PopAttack-browser.zip
```

- **Signing key and GitHub token:** held outside the repository. Never commit them.
- **Gameplay check:** `CHROME_ARGS='["--allow-file-access-from-files","--no-sandbox"]' node tests/opt-replay.mjs web/index.html <out.json>`. Compare `states` with the base run; identical means unchanged gameplay.
- **Test setup:** JS tests need Playwright, `CHROME_BIN` and the `CHROME_ARGS` above. Run Python tests with a writable `TMPDIR`. Rebuild the standalone zip after any `web/` change.

### Standing user rules (still in force)

- **Untouchable:** the V6, V5 and V2 release assets. Never overwrite, re-sign, rename or delete them without an explicit request. New builds get distinct names.
- **Game changes:** plan first and get agreement. **Visual changes:** show one preview or mockup image before implementing, then get agreement.
- **Performance:** work must never reduce visual quality.
- **APKs and GitHub:** build an APK only when asked. Push or create releases only when explicitly asked.
- **Accepted as-is (don't "fix"):** the S5 gold can be hit with a floor diagonal in portrait. The planted foot doesn't drift on the phone. An item on an unreachable deck is lost after 5 s. Title animations run at 25 fps with 64 frames.

### Bugs found during V5-tweak1 / V6: cause and fix

| # | Bug | Cause | Fix (commit) |
| --- | --- | --- | --- |
| 1 | The old text-only "How to play" said the shield gives **1 s** of safety (it is 2 s), that green pops bubbles (only gold does), and that auras last "two to five seconds" (green 4 s, gold 4 s, clock 3 s). | Rules changed over V3–V5 and only the code, README and changelogs were updated, not the in-game help text. | The "All the details" page was rewritten from the code values (`50c61c5`) and gained a Kika section (`f2d578e`). |
| 2 | Round 1 tutorial: mini Marcos visibly **touched bubbles** in several scenes, which teaches the wrong thing (a touch costs a life). | Scenes were scripted by eye, with no collision check. | A no-contact planner keeps a gap of at least 2 px in every frame, checked frame by frame by a test (`58a0cd8`). Only the gold-pop and Invencible scenes touch, on purpose. Kika's scene has a 24 px minimum gap. |
| 3 | Round 2 used the **wrong title style** (white/yellow) for tutorial titles and the World 3 heading. | The style was copied from the hidden `<h1>` text title. The title players actually see is the image `web/assets/pop-attack.webp` (yellow → red → blue, navy ink, 3D drop). | The shared `.pa-word` lettering in `style.css` recreates the logo image (`9bf2281`), and `.pa-solid` with `.pa-yellow` / `.pa-red` / `.pa-blue` gives the single-colour versions (`83ea306`). |
| 4 | The first `.pa-word` attempt gave the letters a **blobby halo**. | A thick `-webkit-text-stroke` swells the glyph outlines. | A thin ink outline plus a separate drop/shadow layer. |
| 5 | The title medallion still showed Marcos holding the **old launcher (gun)**, which the game no longer uses. | The title art pipeline (commit `fe455bf`) composited the launcher step. | `tools/title_marcos_bag.py` replays that pipeline with only the launcher step skipped, which brings the shoulder bag back. With the step left on, the replay is byte-identical to V5, which proves the method (`4219800`). |
| 6 | A **green aura ending gave 1.9 s of immunity**; the user wants none (gold already gave none). | The V4/V5 rule "2 s immunity after a green ending". | Removed (`fc2a0ae`). Measured in the game: 1.9 s → 0. `opt-replay` did NOT catch it, because no scripted run has a green ending (see Errors to avoid). |
| 7 | On short landscape screens (height ≤ 560 px), Yamcha and Kika on the asteroid **covered the "Play menu music" button**. | Fixed bottom position. | A media query sits the pair lower on those screens (`401c507`). |
| 8 | Under the cosmic title, the **tide canvas kept painting** behind an opaque layer. | The title loop didn't know it was covered. | It skips the tide paint while the cosmic screen covers it (`401c507`). |
| 9 | The new tutorial would have **blocked every automated test** that presses START GAME. | A new modal on the start path. | Automated browsers (`navigator.webdriver`) skip it unless the URL has `?tutorial` (`wanted()` in `web/tutorial.js`, `50c61c5`). The tutorial checks open the page with `?tutorial`. |
| 10 | Step 9's dialog could **scroll or clip** on small screens. | More text plus the new scene. | Checked at 844×390, 932×430, 1280×800, 1920×1080 and 390×844 with no scrolling. Short landscape screens use a side-by-side layout. |

### Errors to avoid (process, tools, environment)

**Proving "no change"**
- `tests/opt-replay.mjs` (base vs new, `states` identical) proves only the 5 scripted scenarios. It cannot see rules on paths those scripts never reach: green endings, Kika rescues, the tutorial. For any rule change, also measure that rule directly (bug 6).
- Compare runs of the real RAF loop. Ad-hoc probes that let the page's RAF run between steps aren't reproducible, because draw-time effects consume `Math.random`.
- Headless Chromium here renders on the CPU. Trust JS timings, allocation, GC and decode counts; never trust frame gaps or FPS.
- Test frame pacing with ±1–3 ms jitter (`tests/frame-scheduler.mjs`). Headless timestamps are perfect, and the V3 tweak4/5 cap dropped real phones to ~50 FPS while the tests passed.

**Builds**
- Rebuild the standalone zip (`tools/standalone.py`) after ANY `web/` change; otherwise the zip ships stale code.
- After packaging, check the APK against `web/`: all tracked files must match. `index.html` always differs, because the packager embeds the item icons as data URIs. Run `stage-integration` on the extracted `assets/`.
- Sign, verify against `android/version2-cert.der`, upload, then **download the release asset and compare bytes**. A build isn't delivered until that matches.
- Python tests need a writable `TMPDIR` (`TMPDIR=/var/tmp`). JS tests need `CHROME_BIN` and `CHROME_ARGS='["--allow-file-access-from-files","--no-sandbox"]'`; without that flag `EnergyLighting.render` returns null on `file://`. `opt-replay` needs an output path argument.

**Styles and art**
- Before copying a "look", check which element is actually rendered (bug 3).
- Never re-save shipped images through PIL or any other re-encoder: it changes the bytes and quality. Rejected by the user.
- Don't swap `<img>` for `ImageBitmap` in `drawImage`: no mipmaps, so scaled sprites get jaggy (round 17, rejected).

**Rule changes**
- When a rule changes, update in the same commit:
  - the code;
  - the in-game help (the tutorial and "All the details");
  - README *Game mechanics*;
  - the changelog.

  Bug 1 came from skipping the help text.

**Sandbox (agent workspace)**
- `/var/tmp`, installed packages and running processes can vanish; only `/home/user` persists. Keep patches, a `PATCH-ORDER.txt`, changelogs and hash lists in `/home/user/AndroidPang-builds/<build>/`.
- To recover, clone `main`, check out a branch and `git am` the patches in order.
- `git format-patch` with a single commit names every file `0001-…`. Use `git format-patch <base>..HEAD -o <dir>` for numbered files, or keep a `PATCH-ORDER.txt`.
- In the blob:none partial clone, `git ls-tree -r -l` hangs (it lazy-fetches every blob). Use `git ls-tree -r` without `-l`.
- RAM is 2 GB. Run browser jobs one at a time, and don't start a server and Playwright in the same command.
- `pkill -f <pattern>` can kill the shell running it. Kill by PID.
- Keep the user's preview server on port 8090 running ("Game preview (dev)").
- Scripted text edits should assert exactly one match before replacing.

**GitHub**
- A push and a release were once made without being asked ("NO GIT PUSH! wtf"). A `v5-tweak1` release was also created by mistake and then deleted.
- Push, tag or release only when the user's current request says so. Then:
  - use a fast-forward push (check `merge-base --is-ancestor` first);
  - never force-push or rewrite history;
  - keep the token out of command output and files.
- Before deleting a branch or tag, check that its commits are in `main`. Anything that isn't (like `archive`) must be copied first; it now lives in `docs/history/`, with a bundle backup in the workspace.

### Do not do (standing)

- **Don't touch the protected releases:** `v6`, `v5-official` and `v2-newmodels`. Never overwrite, re-sign, rename or delete them. `v2-newmodels` is the Android shell that every build downloads; deleting it breaks all future builds.
- **Don't change gameplay without a plan the user agreed to.** Don't change visuals without one mockup image the user approved.
- **Don't reduce visual quality** for performance.
- **Don't build an APK** unless asked. Don't push, tag or release unless asked.
- **Don't "fix" the accepted behaviours:**
  - the S5 gold can be hit with a floor diagonal in portrait;
  - the planted-foot drift;
  - an item on an unreachable deck is lost after 5 s;
  - the title animations run at 25 fps with 64 frames.
- **Don't give any aura ending the 2 s immunity.**
- **Tutorial:**
  - Don't re-add a Back button or a "Play animations" button.
  - Don't make mini Marcos touch balls, except in the gold and Invencible scenes.
  - Don't put the logo lettering on the explanation text, which stays in Space.
  - Don't change the Kika step wording, which is the user's exact text.
- **Don't change Kika's pixels**; use the existing frames.
- **Don't commit** keys, tokens, `*.apk` or `*.zip` (gitignored). Publish binaries as release assets with new, distinct names.
- **Don't claim phone performance or compatibility** from headless results.

### Known issues (V6)

- **Not phone-tested yet:** the cosmic title and the tutorial were checked in headless Chromium at 5 viewports, not yet on a phone.
- **Pre-existing test failures** (old tests assert V1/V2 behaviour; not regressions):
  - JS: directional-energy, energy-lighting-parity, energy-player, energy-revisions, fullhd, ladder-shot-clearance, matched-walk-shot-lock and new-marcos-playtest.
  - `opt-replay` returns rc=1 inside `suite.sh` only.
  - Python: `test_energy_assets` crop border, and `test_foley_sources` needs `art/audio-sources`.
- **Stale comment:** `web/kika-dog.js:37` still says Kika is disabled; she is enabled.
- **Tutorial tests not in the repo:** the no-contact, 9-step flow and viewport checks were agent scripts in the sandbox's `/var/tmp`, not in `tests/`. Re-create them under `tests/` with `?tutorial` before changing the tutorial again.
- **README aiming:** README never states the aiming rule plainly (standing fires straight up, walking fires a 45° diagonal from the leading hand). The tutorial and the code are correct.
- **Visual check of the APK:** the cosmic title, the tutorial and the Earth intro were checked in the browser build. On a phone, check the tutorial dialog size and the title's CSS animations.

---

## 2026-12-10 — VERSION 5 `PopAttackV5official` (= PopAttackV4-tweak2 round 17) (previous)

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
| `0d720f0` | — | repo clean-up: binaries moved to GitHub Releases, `archive` branch (moved to `docs/history/` in V6) |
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
