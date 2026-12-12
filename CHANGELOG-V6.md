# PopAttackV6 — changelog (V5 official + the PopAttackV5-tweak1 work)

V6 (2026-12-12) is built from `main` at `f2d578e`. It is V5 official (`27987d0`)
plus everything delivered as PopAttackV5-tweak1. Same V2 shell and key: it
installs over V2–V5 and keeps high scores.

## V6 at a glance (final state)

- **Title screen:** painted cosmic sky with twinkling stars, two comets and a galaxy. Yamcha and Kika sit on a floating asteroid. Marcos's medallion has no gun; his shoulder bag is back.
- **Gameplay:** a green aura ending no longer gives the 2 s immunity. Everything else plays exactly as in V5: `opt-replay` is identical to V5.
- **How to play:** an animated 9-step tutorial with a pixel-art mini Marcos. It opens after START GAME and can be skipped, and Options → How to play opens it too.
  - Steps: 1 Pop them all; 2 Move; 3 Fire; 4 Ladders & decks; 5 Don't get touched (a dodge); 6 Grab the boxes; 7 Status effects; 8 Gulls, fruit & overtime; 9 Meet Kika.
  - The animations always play. There is no Back button and no "Play animations" button.
  - NEXT is kept. SKIP becomes LET'S POP! on the last step, which loops.
  - Mini Marcos never touches a bubble, except in the gold-pop and Invencible scenes. The bounces are higher.
  - Titles and buttons use the POP ATTACK logo lettering in yellow, red and blue; the explanation text stays in Space.
  - Buttons have a blue rim, a red body and yellow letters.
  - The "All the details" page is corrected, with a new Kika section.
- **World 3 / Earth intro:** WORLD is yellow, 3 is red, EARTH is blue, and the line below shows only "01 — 10".

The sections below are the build-by-build history. Where they disagree, later
sections win: round 2 removed the Back button and the "Play animations" chip
from round 1, and step 9 was added after the 8-step rounds.

## Cosmic title, medallion bag and green ending

Starts from V5 official (`27987d0`). Title screen only: gameplay, stages, world map and the pause/clear/over screens are unchanged (`tests/opt-replay.mjs` is identical to V5: 9,600 states and every pixel hash).

- **Background:** a painted deep-space sky (`title-cosmos.webp`) with nebulae, a spiral galaxy and a ringed planet replaces the harbor on the title. The planet sits upper right so Marcos's medallion never covers it. The existing vignette stays on top so the wordmark and buttons keep their contrast.
- **Twinkle:** two transparent star tiles fade in and out over each other (3.4 s and 2.6 s, opacity only).
- **Comets:** two CSS shooting stars cross the sky head-first towards the lower left (every 9 s and 13 s).
- **Yamcha and Kika** sit on a floating asteroid that rises from the bottom edge and bobs gently (4.2 s, 5 px, ±0.6°). Their own animations and sizes are unchanged. On short landscape screens (height ≤ 560 px) the pair sits lower so they never cover the "Play menu music" button.
- **Performance:** every effect is a static image or a transform/opacity CSS animation. The title no longer paints the tide canvas while the cosmic screen covers it. Reduced-motion turns all of it off and hides the comets.
- **Assets:** `tools/cosmic_title.py` bakes all four webp files from `art/title-cosmos/` (about +190 KB).
- **Marcos's medallion:** the old gameplay launcher (gun) is gone and his shoulder bag is back, as the game no longer uses a gun. Same art, same 64-frame wave and same still. `tools/title_marcos_bag.py` replays the original title pipeline (commit `fe455bf`) with only the launcher step skipped. With that step left on, the replay is byte-identical to the V5 files.
- **Gameplay (user): green ending no longer grants the 2 s immunity.** When a green aura runs out, Marcos can be hit straight away. Gold ending was already like this: the blue shield stays (round 16). The 2 s still follows a lost life, a broken blue shield and time-up with an aura on. Verified in the game: green ending gave 1.9 s of immunity in V5 and gives 0 now. The `opt-replay` run is still identical to V5, because none of its scripted games has a green aura ending.
- **How to play: animated tutorial (user).** START GAME on a fresh run (also Play again, or Enter) now opens an animated "How to play" before World 3. It is always shown and can be skipped at any time (SKIP ▶▶, Escape). LET'S POP! on the last step starts the game exactly as before. Continue? and Resume skip it. Options → How to play opens the same tutorial without starting a game (✕ / GOT IT closes it).
  - A pixel-art **mini Marcos** (`web/tutorial-sprite.js`, drawn in code, no image files) walks, blinks, shoots up or diagonally, climbs, flinches and cheers.
  - **8 auto-playing steps:** 1 Pop them all; 2 Move; 3 Fire (standing = straight up, walking = 45° diagonal); 4 Ladders & decks; 5 Don't get touched (hearts, 2 s safe ring); 6 Grab the boxes (shield, green, gold, boots, twin beams, clock, bomb, heart, shown with the game's real crate tiles); 7 Status effects (Invencible, Time manipulation, Jammed, Slowed, with the HUD-style label and countdown); 8 Gulls, fruit & overtime.
  - Bubbles bounce and split, beams fly, boxes drop and are grabbed, gulls fly and drop fruit and poop, auras pulse, the ring blinks and boots leave a trail.
  - **Controls:** tap the picture or press → to go ahead; ◀ Back, step dots, ← →. Reverse controls (Options) swaps "left/right half" and the on-screen stick/FIRE hints.
  - **"All the details":** the full rules page, corrected. The safety after a broken shield is 2 s (it said 1 s). Green does not pop bubbles; only gold does. Green is 4 s, gold 4 s and the clock 3 s (they said "two to five seconds"). The page also gives the green/gold ending rule, the bomb with only tiny bubbles left, and boots +25%.
  - **Reduced motion:** each step shows a still frame plus a "▶ Play animations" button, which is remembered.
  - **Automated browsers** (`navigator.webdriver`) skip the tutorial unless the page is opened with `?tutorial`, so the regression tests still start games directly.
  - **Layout:** fits 844×390, 932×430, 1280×800, 1920×1080 and 390×844 (side-by-side layout on short landscape screens).
  - **Verification:** `opt-replay` output is byte-identical to `fc2a0ae`.

## Tutorial round 2 — `58a0cd8`
Patch: `0001-V5-tweak1-tutorial-round-2-no-ball-contact-higher-bo.patch` (apply after the round-1 tutorial patch).
- Removed Back, ✕ and the "Play animations" chip; the animation always plays (also with reduced motion).
- SKIP (yellow, START GAME style) and NEXT (purple, Options style) stay. Scenes auto-advance; dots are a progress bar.
- Step 8 loops; from START GAME, SKIP becomes LET'S POP!. From Help, the button reads CLOSE, then GOT IT at the end.
- Higher tutorial bounces (46/54/56/58).
- No-contact planner: mini Marcos never touches a bubble; at least 2 px gap in every frame, checked frame by frame. Smallest gaps per scene: 3.0–15 px. Only the gold-pop and Invencible scenes touch, by design.
- Step 5 is a dodge (no hit). Step 4's deck is lower so he can shoot from it.
- Titles and buttons use the POP ATTACK Barlow lettering; explanations stay in Space.
- World 3 / EARTH intro heading uses the POP ATTACK wordmark colours: WORLD 3 in white with purple shadow, EARTH in yellow with orange/purple shadow.
- Gameplay unchanged: opt-replay identical to `fc2a0ae`; suite and pytest show only the known failures.

## Tutorial round 2b — `9bf2281`
Patch: `0001-V5-tweak1-tutorial-round-2b-lettering-in-the-POP-ATT.patch` (apply after round 2).
- The real title wordmark is the image `assets/pop-attack.webp`: yellow → red → blue, navy ink outline, coloured 3D drop. Round 2 had copied the old hidden text title (white/yellow) by mistake.
- New shared `.pa-word` lettering in `style.css` that recreates the logo.
- World 3 / EARTH (and "WORLD 3") use it.
- Tutorial titles and every button label use it; the buttons are navy with a yellow/red/blue rim.
- Gameplay unchanged (opt-replay identical to `fc2a0ae`).

## World 3 / Earth colours — round 2c
Patch: `0001-V5-tweak1-World-3-Earth-WORLD-yellow-3-red-EARTH-blu.patch` (apply after 2b). Built from the approved `MOCKUP-earth-yellow-red-blue.png`.
- WORLD is yellow, 3 is red, EARTH is blue, all in the logo lettering (ink outline, 3D drop, shine).
- New solid-colour variants: `.pa-solid` with `.pa-yellow`, `.pa-red` and `.pa-blue`. Gameplay unchanged (opt-replay identical).

## World 3 / Earth — round 2d
Patch: `0001-V5-tweak1-World-3-Earth-remove-Harbor-circuit-keep-o.patch` (apply after 2c).
- Removed "Harbor circuit"; the line now shows only `01 — 10` (screen-reader label updated to match). Gameplay unchanged (opt-replay identical).

## Tutorial buttons — `dab24a4`
Patch: `0001-V5-tweak1-tutorial-buttons-blue-rim-red-body-yellow-.patch` (apply after 2d). Built from the approved `MOCKUP2-buttons-blue-yellow-red.png`.
- All tutorial buttons have a blue rim, a red body and yellow logo letters; the ▶ arrows are yellow.

## Tutorial step 9 "Meet Kika" — `f2d578e`
Patch: `0001-V5-tweak1-tutorial-step-9-Meet-Kika-approved-mockup.patch` (apply after the buttons patch; see `PATCH-ORDER.txt`). Built from the approved `MOCKUP-kika-step.png` with the user's wording.
- New last step (9/9, loops until LET'S POP!) using the loading screen's running Kika (copied pixel for pixel). Scene: TIME 30 badge, then WOOF!; she leaps and eats the tiny bubbles (+150 each), then trails behind Marcos (GOOD GIRL!).
- Text: "Kika, the best dog in the world, comes to help! She eats tiny red bubbles for +150 each, even in mid-air, and barks gulls away. She can't hurt you." When: 30 s or less left, or 12+ tiny bubbles; from stage 6 also at random; she stays until the stage is clear.
- All the details: new Kika section with the exact game rules.
- Checks: no-contact test passes on all 9 steps (Kika step min gap 24 px); flows, 5 viewports, opt-replay identical, suite and pytest show only the known failures.
